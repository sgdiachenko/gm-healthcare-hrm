import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { setupServer } from 'msw/node';
import * as Z from '../generated/zod/hrm-api.zod.ts';
import { createHandlers, listScenarios, resetMockSequences, type Scenario } from '../mock/handlers.ts';
import { MOCK_DATA_SOURCE, NETWORK_ERROR, type MockConfig } from '../mock/config.ts';
import { compile, deref, loadSpec, makeAjv, responses, type Spec } from './support/checks.ts';

/* Contract mode, mock only: the mock answers exactly what the contract documents. Says nothing about the live API. */

const spec = loadSpec();
const ajv = makeAjv(spec);
const scenarios = listScenarios();
const server = setupServer();
const ORIGIN = 'http://mock.local';
const SAMPLE_ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

/* A real loopback server answers 200 to anything that slips past MSW, so "rejected" proves MSW stopped the request. */
let loopback: Server;
let LOOPBACK = '';
beforeAll(async () => {
  loopback = createServer((_req, res) => { res.writeHead(200); res.end('reached the network'); });
  await new Promise<void>((resolve) => loopback.listen(0, '127.0.0.1', resolve));
  LOOPBACK = `http://127.0.0.1:${(loopback.address() as AddressInfo).port}`;
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => { server.resetHandlers(); resetMockSequences(); });
afterAll(async () => { server.close(); await new Promise((resolve) => loopback.close(resolve)); });

const concrete = (path: string) => path.replace(/\{[^}]+\}/g, SAMPLE_ID);
const call = (s: Pick<Scenario, 'path' | 'method'>, origin = ORIGIN) =>
  fetch(`${origin}/api/v1${concrete(s.path)}`, { method: s.method.toUpperCase(), body: s.method === 'post' ? '{}' : null });
const schemaFor = (s: Scenario) => {
  const r = deref(spec, spec['paths'][s.path][s.method].responses[String(s.status)], 'responses');
  return r.content?.[s.mediaType ?? '']?.schema;
};
const pascal = (id: string) => id[0]!.toUpperCase() + id.slice(1);
const zodFor = (s: Scenario) => (Z as Record<string, any>)[`${pascal(s.operationId)}${s.status}Response`];

/** Documented (operation, status, code) triples without a mock scenario. */
function uncovered(s: Spec, list: readonly Scenario[]): string[] {
  return responses(s).flatMap((x) => (x.r['x-hrm-problem-codes'] ?? [])
    .filter((code: string) => !list.some((sc) => sc.operationId === x.o.op.operationId && String(sc.status) === x.status && (sc.body as { code?: string })?.code === code))
    .map((code: string) => `${x.o.op.operationId} ${x.status} ${code}`));
}

describe('mock scenarios cover the contract', () => {
  it('every documented response example (and every empty response) is a scenario', () => {
    const documented = responses(spec).flatMap((x) => {
      const ex = Object.values<any>(x.r.content ?? {}).flatMap((m) => Object.keys(m.examples ?? {}));
      return (ex.length ? ex : ['empty']).map((n) => `${x.o.op.operationId} ${x.status}:${n}`);
    }).sort();
    expect(scenarios.map((s) => `${s.operationId} ${s.key}`).sort()).toEqual(documented);
  });

  it('every listed problem code of every operation has a scenario', () => expect(uncovered(spec, scenarios)).toEqual([]));

  it('every listed problem code of every operation has a scenario (negative control: one scenario removed)', () => {
    const fewer = scenarios.filter((s) => !(s.operationId === 'confirmAssignment' && s.key === '409:shiftFull'));
    expect(uncovered(spec, fewer)).toEqual(['confirmAssignment 409 SHIFT_FULL']);
  });

  it('refuses a configuration that is not explicitly the mock (AC-022)', () => {
    expect(() => createHandlers({ dataSource: 'live' } as unknown as MockConfig)).toThrow(/mock/);
  });

  it('F1: refuses an unknown operationId or scenario key instead of serving the default', () => {
    expect(() => createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { confirmAssigment: '409:shiftVersionConflict' } })).toThrow(/Unknown operationId/);
    expect(() => createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { confirmAssignment: '409:noSuchExample' } })).toThrow(/Unknown scenario/);
  });

  it('round 3: refuses an origin without an http(s) scheme instead of matching nothing', () => {
    expect(() => createHandlers({ dataSource: MOCK_DATA_SOURCE, origin: 'localhost:4200' })).toThrow(/http\(s\) URL/);
  });
});

describe('mock behaviour', () => {
  const statusOp = scenarios.find((s) => s.operationId === 'getScheduleOptimization')!;
  const confirmOp = scenarios.find((s) => s.operationId === 'confirmAssignment')!;

  it('F31: status polling reaches a terminal state by default (queued → running → completed, then repeats)', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE }));
    const seen = [];
    for (let i = 0; i < 4; i++) seen.push(((await (await call(statusOp)).json()) as { status: string }).status);
    expect(seen).toEqual(['QUEUED', 'RUNNING', 'COMPLETED', 'COMPLETED']);
  });

  it('F31: a sequence simulates a lost response and its reconciliation (AC-017 flow)', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { confirmAssignment: [NETWORK_ERROR, '200:replay'] } }));
    await expect(call(confirmOp)).rejects.toThrow();
    const replay = await call(confirmOp);
    expect(replay.status).toBe(200);
  });

  it('F7: with an explicit origin (normalized), requests to another origin are not answered with mock data', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, origin: `${ORIGIN}/app/` }));
    expect((await call(statusOp)).status).toBe(200);
    await expect(call(statusOp, LOOPBACK)).rejects.toThrow();
  });

  it('F23: an unhandled request fails instead of reaching the network unlabelled', async () => {
    expect((await fetch(`${LOOPBACK}/health`, { headers: {} }).catch(() => null))).toBeNull();
    await expect(fetch(`${LOOPBACK}/api/v1/not-in-contract`)).rejects.toThrow();
  });

  it('round 2: each request path has its own sequence, and resetMockSequences restarts them', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE }));
    const status = async (id: string) => ((await (await fetch(`${ORIGIN}/api/v1/schedule-optimizations/${id}`)).json()) as { status: string }).status;
    const a = 'd785b6d9-f335-4c96-a7a7-197f41ddc22d', b = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
    expect([await status(a), await status(a), await status(b)]).toEqual(['QUEUED', 'RUNNING', 'QUEUED']);
    resetMockSequences();
    expect(await status(a)).toBe('QUEUED');
  });
});

describe('F10: Problem schema couples reasonCodes to CANDIDATE_INELIGIBLE (Ajv)', () => {
  const validate = compile(ajv, { $ref: '#/components/schemas/Problem' });
  const ineligible = spec['components']['examples']['ProblemCandidateIneligible'].value;
  const notFound = spec['components']['examples']['ProblemResourceNotFound'].value;
  it('accepts the documented bodies', () => {
    expect(validate(ineligible)).toBe(true);
    expect(validate(notFound)).toBe(true);
  });
  it('rejects reasonCodes on another code and a CANDIDATE_INELIGIBLE without them (negative controls)', () => {
    expect(validate({ ...notFound, reasonCodes: ['ABSENCE'] })).toBe(false);
    const { reasonCodes: _r, ...withoutReasons } = ineligible;
    expect(validate(withoutReasons)).toBe(false);
  });
});

describe('F28: generated zod schemas accept every contract body', () => {
  const withBody = scenarios.filter((s) => s.mediaType !== undefined);
  it.each(withBody.map((s) => [`${s.operationId} ${s.key}`, s] as const))('%s', (_l, s) => {
    const schema = zodFor(s);
    expect(schema, `${pascal(s.operationId)}${s.status}Response`).toBeDefined();
    const result = schema.safeParse(s.body);
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
  });

  it('zod stays non-strict, rejects unknown enum values and non-RFC-9562 UUIDs (negative controls)', () => {
    const receipt = spec['components']['examples']['AssignmentReceiptAnna'].value;
    expect(Z.ConfirmAssignment201Response.safeParse({ ...receipt, futureMember: 1 }).success).toBe(true);
    expect(Z.ConfirmAssignment201Response.safeParse({ ...receipt, employeeId: '00000000-0000-0000-0000-000000000101' }).success).toBe(false);
    const queued = spec['components']['examples']['OptimizationStatusQueued'].value;
    expect(Z.GetScheduleOptimization200Response.safeParse({ ...queued, status: 'PAUSED' }).success).toBe(false);
  });
});

describe.each(scenarios.map((s) => [`${s.operationId} ${s.key}`, s] as const))('mock %s', (_label, s) => {
  it('answers the documented status, headers and a conforming body', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { [s.operationId]: s.key } }));
    const res = await call(s);

    expect(res.status).toBe(s.status);
    expect(res.headers.get('x-hrm-data-source')).toBe('mock');
    expect(res.headers.get('cache-control')).toMatch(/(^|,)\s*no-store\s*(,|$)/);
    expect(res.headers.has('etag')).toBe(false);
    expect(res.headers.has('last-modified')).toBe(false);
    for (const [name, value] of Object.entries(s.headers)) expect(res.headers.get(name)).toBe(value);
    if (s.status === 201 || s.status === 202 || (s.status === 200 && s.method === 'post' && s.operationId !== 'applyScheduleOptimization')) {
      expect(res.headers.get('location')).toMatch(/^\/api\/v1\//);
    }
    // Optional headers per problem code come from x-hrm-problem-headers; cookies are not simulated by the mock.
    const response = deref(spec, spec['paths'][s.path][s.method].responses[String(s.status)], 'responses');
    const code = (s.body as { code?: string } | undefined)?.code;
    const perCode: string[] = (code && response['x-hrm-problem-headers']?.[code]) ?? [];
    for (const name of Object.keys(response.headers ?? {})) {
      if (name === 'Set-Cookie' || response.headers[name].$ref === '#/components/headers/CacheControl' || name === 'X-HRM-Data-Source' || name === 'Location') continue;
      const required = deref(spec, response.headers[name], 'headers').required === true;
      expect(res.headers.has(name.toLowerCase()), `${name}`).toBe(required || perCode.includes(name));
    }
    expect(res.headers.has('set-cookie')).toBe(false);

    if (s.mediaType === undefined) {
      expect(await res.text()).toBe('');
      return;
    }
    expect(res.headers.get('content-type')).toBe(s.mediaType);
    const body = await res.json();
    const validate = compile(ajv, schemaFor(s));
    expect(validate(body), ajv.errorsText(validate.errors)).toBe(true);
  });
});
