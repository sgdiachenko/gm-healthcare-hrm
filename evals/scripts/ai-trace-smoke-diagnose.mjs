#!/usr/bin/env node
/**
 * Failure-only diagnostic for the AI-TRACE-01 smoke workflow (KAN-2). When the Claude Code step
 * fails, the action still leaves its execution file on the runner. This script reads the final
 * `result` message of that file and prints a classification plus a few safe numbers, so a
 * "success / is_error / 0 turns" failure can be told apart (no credential, rejected credential,
 * usage limit, unavailable model, missing structured output) without publishing the transcript.
 *
 * Safety rules (guarded by evals/src/ai-trace-smoke.test.ts):
 *  - the file is read only from the runner's temp directory (opened O_NOFOLLOW, checked and read
 *    through one descriptor) and is never printed or uploaded;
 *  - the free-text `result` is matched against fixed patterns to pick a class and is never echoed;
 *  - every printed value is a number, a boolean or a member of a fixed allowlist, so nothing the
 *    model, a tool result or a server error produced can reach the log or the job summary.
 *
 * CLI:  EXECUTION_FILE=<path> RUNNER_TEMP=<dir> node evals/scripts/ai-trace-smoke-diagnose.mjs
 * Exit: always 0. The job already failed; a diagnostic must not hide or change that.
 */
import { appendFileSync, closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** The only file name the action writes (base-action/src/execution-file.ts). */
export const EXECUTION_FILENAME = "claude-execution-output.json";
const MAX_BYTES = 64 * 1024 * 1024;

export const SUBTYPES = [
  "success",
  "error_max_turns",
  "error_during_execution",
  "error_max_budget_usd",
  "error_max_structured_output_retries",
];
/** `TerminalReason` of @anthropic-ai/claude-agent-sdk 0.3.337. */
export const TERMINAL_REASONS = [
  "blocking_limit",
  "rapid_refill_breaker",
  "prompt_too_long",
  "image_error",
  "model_error",
  "api_error",
  "malformed_tool_use_exhausted",
  "aborted_streaming",
  "aborted_tools",
  "stop_hook_prevented",
  "hook_stopped",
  "tool_deferred",
  "max_turns",
  "background_requested",
  "completed",
  "budget_exhausted",
  "structured_output_retry_exhausted",
  "tool_deferred_unavailable",
  "turn_setup_failed",
];
export const HTTP_STATUSES = [400, 401, 403, 404, 408, 413, 422, 429, 500, 502, 503, 504, 529];

/** What each class means and what to do about it. Fixed text: the only prose that is printed. */
export const CLASSES = {
  completed: "Claude Code finished without an error; look at the other steps.",
  "no-structured-output": "Claude Code finished but returned no structured output for the schema.",
  "not-logged-in":
    "No credential reached Claude Code (it answered locally, without a network call). Check that the environment secret CLAUDE_CODE_OAUTH_TOKEN holds a complete token from `claude setup-token`, with no blank value.",
  "credentials-rejected":
    "The service rejected the credential. Re-create CLAUDE_CODE_OAUTH_TOKEN from a fresh `claude setup-token`.",
  "usage-or-rate-limit":
    "The subscription's usage or rate limit was hit. Wait for the limit to reset and run again.",
  "model-unavailable": "The model is not available to this subscription token. Check the --model value.",
  "request-rejected": "The service rejected the request (HTTP 400). Check the flags and the schema.",
  "service-unavailable": "The service was unavailable or overloaded. Run again later.",
  "max-turns": "Claude Code stopped at the turn limit.",
  "structured-output-retries-exhausted": "The model could not produce output that fits the schema.",
  budget: "Claude Code stopped at its budget limit.",
  "unclassified-error": "Claude Code reported an error that matches no known class.",
  "no-result-message": "The execution file has no result message.",
  "execution-file-unusable": "The execution file is missing, too large, a symlink, outside the runner temp directory or not JSON.",
};

const pick = (value, allowed, fallback = "other") => (allowed.includes(value) ? value : fallback);
const count = (value, max) => (Number.isFinite(value) ? Math.min(Math.max(Math.trunc(value), 0), max) : 0);

/** Pick the class from the result message. The `result` text only selects a class; it is not kept. */
export function classify(result) {
  if (!result) return "no-result-message";
  const text = typeof result.result === "string" ? result.result : "";
  const status = result.api_error_status;
  if (!result.is_error) {
    if (result.subtype === "error_max_turns") return "max-turns";
    if (result.subtype === "error_max_structured_output_retries") return "structured-output-retries-exhausted";
    if (result.subtype === "error_max_budget_usd") return "budget";
    if (result.subtype !== "success") return "unclassified-error";
    const out = result.structured_output;
    return out === undefined || out === null ? "no-structured-output" : "completed";
  }
  if (/^Not logged in/i.test(text)) return "not-logged-in";
  if (status === 401 || status === 403 || /^Failed to authenticate/i.test(text)) return "credentials-rejected";
  if (status === 429 || /(session|usage|weekly|rate) limit/i.test(text)) return "usage-or-rate-limit";
  if (status === 404 || /model.{0,60}(not exist|may not exist|access)/i.test(text)) return "model-unavailable";
  if (status === 400) return "request-rejected";
  if (typeof status === "number" && status >= 500) return "service-unavailable";
  if (result.subtype === "error_max_turns") return "max-turns";
  if (result.subtype === "error_max_structured_output_retries") return "structured-output-retries-exhausted";
  if (result.subtype === "error_max_budget_usd") return "budget";
  return "unclassified-error";
}

/** The last `result` message of the execution file (an array of SDK messages), or `undefined`. */
function lastResult(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m !== null && typeof m === "object" && m.type === "result") return m;
  }
  return undefined;
}

/**
 * @param {string | undefined} executionFile path from the action's `execution_file` output
 * @param {string | undefined} runnerTemp directory the file must be in (the runner's RUNNER_TEMP)
 * @returns {{ class: string, fields: Record<string, string | number | boolean> }}
 */
export function diagnose(executionFile, runnerTemp) {
  const unusable = (reason) => ({ class: "execution-file-unusable", fields: { reason } });
  if (!executionFile || !runnerTemp) return unusable("missing");
  const expected = join(resolve(runnerTemp), EXECUTION_FILENAME);
  if (resolve(executionFile) !== expected) return unusable("outside-runner-temp");

  if (constants.O_NOFOLLOW === undefined) return unusable("unreadable"); // no symlink protection on this platform
  let messages;
  let fd;
  try {
    // One descriptor for the whole read: O_NOFOLLOW refuses a symlink at open time, O_NONBLOCK
    // keeps a FIFO from hanging the step, and fstat/read use the same file that was opened.
    fd = openSync(expected, constants.O_RDONLY | constants.O_NOFOLLOW | (constants.O_NONBLOCK ?? 0));
    const info = fstatSync(fd);
    if (!info.isFile()) return unusable("not-a-regular-file");
    if (info.size > MAX_BYTES) return unusable("too-large");
    const buffer = Buffer.alloc(info.size);
    let filled = 0;
    while (filled < buffer.length) {
      const n = readSync(fd, buffer, filled, buffer.length - filled, filled);
      if (n === 0) break;
      filled += n;
    }
    messages = JSON.parse(buffer.toString("utf8", 0, filled));
  } catch (error) {
    const code = error && typeof error === "object" ? error.code : undefined;
    return unusable(code === "ENOENT" ? "missing" : code === "ELOOP" ? "not-a-regular-file" : "unreadable");
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // nothing to do: the file is only read
      }
    }
  }
  if (!Array.isArray(messages)) return unusable("not-an-array");

  const result = lastResult(messages);
  const cls = classify(result);
  if (!result) return { class: cls, fields: { messages: count(messages.length, 100000) } };
  const status = result.api_error_status;
  return {
    class: cls,
    fields: {
      subtype: pick(result.subtype, SUBTYPES),
      is_error: result.is_error === true,
      api_error_status: status === null || status === undefined ? "none" : pick(status, HTTP_STATUSES),
      terminal_reason: result.terminal_reason === undefined ? "none" : pick(result.terminal_reason, TERMINAL_REASONS),
      num_turns: count(result.num_turns, 1000),
      duration_ms: count(result.duration_ms, 86_400_000),
      cost_usd: Number.isFinite(result.total_cost_usd) ? Math.round(Math.min(Math.max(result.total_cost_usd, 0), 1000) * 10000) / 10000 : 0,
      models_used: count(Object.keys(result.modelUsage ?? {}).length, 50),
      permission_denials: count(Array.isArray(result.permission_denials) ? result.permission_denials.length : 0, 1000),
      structured_output: result.structured_output !== undefined && result.structured_output !== null,
    },
  };
}

const SAFE_LINE = /^[a-z0-9_=. -]+$/;

/** One log line, `key=value` pairs from the safe alphabet only. */
export function formatLine(d) {
  const line = ["class=" + d.class, ...Object.entries(d.fields).map(([k, v]) => `${k}=${v}`)].join(" ");
  return SAFE_LINE.test(line) ? line : "class=unclassified-error reason=unsafe-output";
}

function main() {
  let d;
  try {
    d = diagnose(process.env.EXECUTION_FILE, process.env.RUNNER_TEMP);
  } catch {
    d = { class: "execution-file-unusable", fields: { reason: "unreadable" } };
  }
  const line = formatLine(d);
  const hint = CLASSES[d.class] ?? CLASSES["unclassified-error"];
  console.log(`ai-trace-smoke diagnostic: ${line}`);
  console.log(hint);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `### AI-TRACE smoke test: Claude Code step failed\n\nClass: \`${d.class}\`\n\n${hint}\n\nSafe metadata (no transcript): \`${line}\`\n`,
      );
    } catch {
      // The summary is a convenience; the log line above is already printed.
    }
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
