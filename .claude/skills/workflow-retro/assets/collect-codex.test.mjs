import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { collectCodex } from './collect-codex.mjs';

test('Codex collector binds child threads, checks workflow, and marks absent commits', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hrm-retro-'));
  const cwd = '/synthetic/hrm';
  const dir = path.join(root, '2026', '12', '01');
  fs.mkdirSync(dir, { recursive: true });
  const parent = '12345678-1234-1234-1234-123456789abc';
  const child = '87654321-1234-1234-1234-123456789abc';
  const write = (id, entries) => fs.writeFileSync(path.join(dir, `rollout-2026-12-01T10-00-00-${id}.jsonl`), entries.map((e) => JSON.stringify(e)).join('\n') + '\n');
  const event = (timestamp, type, payload) => ({ timestamp, type, payload });
  write(parent, [
    event('2026-12-01T10:00:00Z', 'session_meta', { cwd, source: 'vscode' }),
    event('2026-12-01T10:00:01Z', 'event_msg', { type: 'user_message', message: 'Authentication & Sign-in' }),
    event('2026-12-01T10:00:02Z', 'response_item', { type: 'function_call', name: 'spawn_agent', arguments: JSON.stringify({ task_name: 'review' }) }),
    event('2026-12-01T10:00:03Z', 'token_usage_record', { usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 10, reasoning_output_tokens: 2 } }),
    event('2026-12-01T10:00:04Z', 'event_msg', { type: 'agent_message', message: 'commit abc123' }),
    event('2026-12-01T10:10:00Z', 'token_usage_record', { usage: { input_tokens: 50, cached_input_tokens: 30, output_tokens: 5 } }),
  ]);
  write(child, [
    event('2026-12-01T10:00:02Z', 'session_meta', { cwd, source: { subagent: { thread_spawn: { parent_thread_id: parent, agent_path: '/root/review' } } } }),
    event('2026-12-01T10:00:03Z', 'token_usage_record', { usage: { input_tokens: 60, cached_input_tokens: 20, output_tokens: 6, reasoning_output_tokens: 1 } }),
  ]);
  try {
    const args = ['--session', parent, '--codex-root', root, '--match', 'Authentication & Sign-in', '--expect-commits', 'abc123,def456', '--until', '2026-12-01T10:00:05Z', '--json'];
    const report = JSON.parse(collectCodex(args, cwd));
    assert.equal(report.session, parent);
    assert.equal(report.totals.agents_launched, 1);
    assert.equal(report.totals.agents_started, 1);
    assert.equal(report.totals.all.input, 100);
    assert.equal(report.totals.all.cache_read, 60);
    assert.equal(report.totals.all.output, 16);
    assert.deepEqual(report.commit_coverage.map((c) => c.recorded), [true, false]);
    assert.throws(() => collectCodex(args.map((a) => a === 'Authentication & Sign-in' ? 'unrelated workflow' : a), cwd), /no user message/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
