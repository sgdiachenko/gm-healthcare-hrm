import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const idleGapMs = 5 * 60 * 1000;
const option = (args, name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const readLines = (file) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => {
  try { return JSON.parse(line); } catch { return null; }
}).filter(Boolean);
const firstLine = (file) => {
  const fd = fs.openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(64 * 1024);
    const n = fs.readSync(fd, buffer, 0, buffer.length, 0);
    return JSON.parse(buffer.subarray(0, n).toString().split('\n')[0]);
  } finally { fs.closeSync(fd); }
};
const listJsonl = (dir) => {
  if (!fs.existsSync(dir)) return [];
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listJsonl(file));
    else if (entry.name.endsWith('.jsonl')) result.push(file);
  }
  return result;
};
export function latestCodexMtime(cwd = process.cwd(), root = path.join(os.homedir(), '.codex', 'sessions')) {
  return Math.max(0, ...listJsonl(root).filter((file) => {
    try { const meta = firstLine(file).payload; return meta?.cwd === cwd && !meta.source?.subagent; } catch { return false; }
  }).map((file) => fs.statSync(file).mtimeMs));
}
const threadId = (file) => path.basename(file, '.jsonl').match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/)?.[1];
const textOf = (value) => typeof value === 'string' ? value : JSON.stringify(value || '');
const duration = (events) => {
  const times = events.map((e) => Date.parse(e.timestamp)).filter(Number.isFinite).sort((a, b) => a - b);
  let active = 0;
  for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] <= idleGapMs) active += times[i] - times[i - 1];
  return { active_ms: active, wall_ms: times.length ? times.at(-1) - times[0] : 0, start: times[0], end: times.at(-1) };
};
const emptyUsage = () => ({ input: 0, cache_read: 0, cache_write: 0, output: 0, thinking: 0 });
const addUsage = (target, usage) => {
  target.input += (usage.input_tokens || 0) - (usage.cached_input_tokens || 0);
  target.cache_read += usage.cached_input_tokens || 0;
  target.cache_write += usage.cache_write_input_tokens || 0;
  target.output += usage.output_tokens || 0;
  target.thinking += usage.reasoning_output_tokens || 0;
};
const rates = (() => { try { return JSON.parse(fs.readFileSync(new URL('./prices.json', import.meta.url))).rates || []; } catch { return []; } })();
const costOf = (model, u) => {
  const rate = rates.find((r) => model?.includes(r.match));
  if (!rate || ['input', 'cache_read', 'cache_write', 'output'].some((key) => typeof rate[key] !== 'number')) return null;
  return (u.input * rate.input + u.cache_read * rate.cache_read + u.cache_write * rate.cache_write + u.output * rate.output) / 1e6;
};

export function collectCodex(args = process.argv.slice(2), cwd = process.cwd()) {
  if (option(args, '--handback')) throw new Error('Codex hand-back extraction is unavailable; use the checked-in reviewer report');
  const root = option(args, '--codex-root') || path.join(os.homedir(), '.codex', 'sessions');
  const requested = option(args, '--session');
  const candidates = listJsonl(root);
  if (requested && fs.existsSync(requested) && !candidates.includes(path.resolve(requested))) candidates.push(path.resolve(requested));
  const files = candidates.map((file) => ({ file, id: threadId(file), meta: firstLine(file).payload })).filter((x) => x.id && x.meta?.cwd === cwd);
  const mains = files.filter((x) => !x.meta.source?.subagent);
  const matches = requested ? mains.filter((x) => x.id.startsWith(requested) || x.id.endsWith(requested) || x.file === path.resolve(requested)) : mains;
  if (matches.length !== 1 && requested) throw new Error(`Codex session ${requested}: ${matches.length} matching main transcripts in ${root}; use a longer thread ID`);
  const main = requested ? matches[0] : mains.sort((a, b) => fs.statSync(b.file).mtimeMs - fs.statSync(a.file).mtimeMs)[0];
  if (!main) throw new Error(`no Codex main transcript for ${cwd} in ${root}`);
  const parentId = main.id;
  const children = files.filter((x) => x.meta.source?.subagent?.thread_spawn?.parent_thread_id === parentId);
  const untilArg = option(args, '--until');
  const until = untilArg ? Date.parse(untilArg) : Infinity;
  if (untilArg && !Number.isFinite(until)) throw new Error(`invalid --until timestamp: ${untilArg}`);
  const parseThread = (entry) => {
    const events = readLines(entry.file).filter((e) => Date.parse(e.timestamp) <= until);
    const usage = emptyUsage();
    const calls = {};
    const errors = [];
    let model;
    for (const event of events) {
      const payload = event.payload || {};
      if (event.type === 'token_usage_record') addUsage(usage, payload.usage || {});
      if (event.type === 'event_msg' && payload.type === 'thread_settings_applied') model = payload.thread_settings?.model || model;
      if (event.type === 'response_item' && ['function_call', 'custom_tool_call'].includes(payload.type)) calls[payload.name] = (calls[payload.name] || 0) + 1;
      if (event.type === 'event_msg' && payload.type === 'task_complete' && payload.error) errors.push(payload.error.codex_error_info || 'task_complete error');
    }
    const role = entry.meta.source?.subagent?.thread_spawn?.agent_path || 'main';
    const time = duration(events);
    return { id: entry.id, role, model: model || null, tokens: usage, tool_uses: Object.values(calls).reduce((a, b) => a + b, 0), tools: calls, errors, ...time, cost_usd: costOf(model, usage) };
  };
  const mainThread = parseThread(main);
  const agents = children.map(parseThread).filter((x) => x.start !== undefined).sort((a, b) => a.start - b.start);
  const mainEvents = readLines(main.file).filter((e) => Date.parse(e.timestamp) <= until);
  const launches = mainEvents.filter((e) => e.type === 'response_item' && e.payload?.name === 'spawn_agent').map((e) => {
    let input = {};
    try { input = JSON.parse(e.payload.arguments || '{}'); } catch { /* encrypted or unavailable */ }
    return { at: Date.parse(e.timestamp), task: input.task_name || 'unknown', type: input.agent_type || 'default' };
  });
  const started = new Set(agents.map((a) => a.role.split('/').at(-1)));
  let batch = 0; let previous = -Infinity;
  for (const launch of launches) { if (launch.at - previous > 60000) batch++; launch.batch = batch; launch.started = started.has(launch.task); previous = launch.at; }
  const combined = emptyUsage();
  for (const thread of [mainThread, ...agents]) for (const key of Object.keys(combined)) combined[key] += thread.tokens[key];
  const match = option(args, '--match');
  if (match && !mainEvents.some((e) => e.payload?.type === 'user_message' && textOf(e.payload.message).includes(match))) throw new Error(`session ${parentId} has no user message containing ${JSON.stringify(match)}`);
  const expected = (option(args, '--expect-commits') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const raw = expected.length ? mainEvents.map((e) => JSON.stringify(e)).join('\n') : '';
  const commitCoverage = expected.map((commit) => ({ commit, recorded: raw.includes(commit) }));
  const report = {
    host: 'codex', session: parentId, main: mainThread, agents, totals: { all: combined, agents_launched: launches.length, agents_started: agents.length, unmatched_launches: launches.filter((l) => !l.started).length, batches: batch },
    launches, commit_coverage: commitCoverage, until: untilArg || null,
    limitations: ['Codex launch prompts may be encrypted; shared prompt sentences are unavailable.', 'Path-level file overlap and normalized tool-error totals are unavailable.', 'A commit string found in the transcript proves mention, not that all work for the commit is covered.'],
  };
  if (args.includes('--json')) return JSON.stringify(report, null, 2) + '\n';
  const fmt = (u) => `${u.input + u.cache_write} in-new · ${u.cache_read} cache-read · ${u.output} out`;
  const dur = (ms) => `${(ms / 60000).toFixed(1)}m`;
  const out = [`# Workflow metrics — Codex session ${parentId.slice(0, 8)}`, '', `Main: ${fmt(mainThread.tokens)}; active ${dur(mainThread.active_ms)} / wall ${dur(mainThread.wall_ms)}`, `All: ${fmt(combined)}; thinking ${combined.thinking}`, `Agents: ${agents.length} started / ${launches.length} launched; ${report.totals.unmatched_launches} unmatched launch(es)`, '', '## Launch order', '| batch | task | type | result |', '|---|---|---|---|'];
  for (const l of launches) out.push(`| ${l.batch} | ${l.task} | ${l.type} | ${l.started ? 'started' : 'no matching child transcript'} |`);
  out.push('', '## Per agent', '| agent | model | active / wall | tool uses | tokens | cost |', '|---|---|---|---:|---|---|');
  for (const a of agents) out.push(`| ${a.role} | ${a.model || '—'} | ${dur(a.active_ms)} / ${dur(a.wall_ms)} | ${a.tool_uses} | ${fmt(a.tokens)} | ${a.cost_usd === null ? '—' : `$${a.cost_usd.toFixed(2)}`} |`);
  out.push('', `Cost: ${[mainThread, ...agents].every((x) => x.cost_usd !== null) ? `$${[mainThread, ...agents].reduce((sum, x) => sum + x.cost_usd, 0).toFixed(2)}` : '— (one or more models have no rate in prices.json)'}`);
  if (commitCoverage.length) { out.push('', '## Requested commit coverage'); for (const c of commitCoverage) out.push(`- ${c.commit}: ${c.recorded ? 'mentioned in this transcript' : 'no matching record in this transcript'}`); }
  out.push('', '## Limits', ...report.limitations.map((x) => `- ${x}`));
  return out.join('\n') + '\n';
}
