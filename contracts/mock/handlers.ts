import { http, HttpResponse, type HttpHandler } from 'msw';
import spec from '../dist/openapi.json' with { type: 'json' };
import {
  DEFAULT_SCENARIOS, MOCK_DATA_SOURCE, MOCK_DATA_SOURCE_HEADER, NETWORK_ERROR, NEVER_ANSWERS,
  MOCK_MISS, MOCK_MISS_HEADER, type MockConfig, type ScenarioKey, type ScenarioSelection,
} from './config.ts';
import { MATCHERS, type Matcher, type WriteOutcome } from './matches.ts';

/**
 * Thin MSW handlers generated from the bundled contract (`npm run bundle`).
 * Each documented response example is one scenario; bodies and headers come only from the contract,
 * and `npm test` catches drift (Ajv conformance and the generated-zod parse of every body).
 * Verified with `setupServer` (Node) and with `setupWorker` in the slice 3 Angular browser smoke.
 */

type Json = unknown;
interface ExampleObject { readonly value?: Json; readonly $ref?: string }
interface HeaderObject { readonly required?: boolean; readonly example?: Json; readonly $ref?: string }
interface MediaObject { readonly examples?: Readonly<Record<string, ExampleObject>> }
interface ResponseObject {
  readonly $ref?: string;
  readonly headers?: Readonly<Record<string, HeaderObject>>;
  readonly content?: Readonly<Record<string, MediaObject>>;
  readonly 'x-hrm-problem-headers'?: Readonly<Record<string, readonly string[]>>;
}
interface OperationObject { readonly operationId: string; readonly responses: Readonly<Record<string, ResponseObject>> }

const METHODS = ['get', 'post'] as const;
type Method = (typeof METHODS)[number];

export interface Scenario {
  readonly operationId: string;
  readonly method: Method;
  readonly path: string;
  readonly key: ScenarioKey;
  readonly status: number;
  readonly mediaType?: string;
  readonly body?: Json;
  readonly headers: Readonly<Record<string, string>>;
}

const components = spec.components as unknown as {
  readonly responses: Readonly<Record<string, ResponseObject>>;
  readonly headers: Readonly<Record<string, HeaderObject>>;
  readonly examples: Readonly<Record<string, ExampleObject>>;
};
const BASE = (spec.servers as ReadonlyArray<{ readonly url: string }>)[0]?.url ?? '';
/** Sequence positions of every handler set, keyed by request path, so each resource (for example each optimizationId) polls its own sequence. */
const SEQUENCE_STATE = new Set<WeakRef<Map<string, number>>>();

/** Restarts every scenario sequence. Call it in `afterEach` when handlers are reused across tests (for example after `server.resetHandlers()`). */
export function resetMockSequences(): void {
  for (const ref of SEQUENCE_STATE) {
    const positions = ref.deref();
    if (positions) positions.clear();
    else SEQUENCE_STATE.delete(ref); // the handler set was garbage-collected
  }
}
/** What identifies one confirmation: the receipt must name these, or a client cannot take it as its answer. */
interface Identity { readonly assignmentId: string; readonly shiftId: string; readonly employeeId: string }
/** The write outcome of each handler set (CC-1) and the commands it confirmed, cleared by `resetMockState()`. */
interface WriteState { outcome: WriteOutcome; readonly confirmed: Map<string, Identity>; readonly removed: Set<string> }
const WRITE_STATE = new Set<WeakRef<WriteState>>();

/**
 * Restarts the stateful part of the mock: the scenario sequences and the write outcome, so the matched reads serve the
 * before-state again. Call it between tests and, in the browser, between scripts.
 */
export function resetMockState(): void {
  resetMockSequences();
  for (const ref of WRITE_STATE) {
    const state = ref.deref();
    if (state) { state.outcome = 'none'; state.confirmed.clear(); state.removed.clear(); }
    else WRITE_STATE.delete(ref);
  }
}

/** What an answered `confirmAssignment` or `removeAssignment` means for the reads that follow (CC-1, CC-R5); `undefined` when it decides nothing (400, 401, 403, 404, 500, 503, 409 `ASSIGNMENT_ID_REUSED`, 409 `SHIFT_STARTED`). */
function outcomeOf(scenario: Scenario | undefined, operationId = 'confirmAssignment'): WriteOutcome | undefined {
  if (!scenario) return undefined;
  if (scenario.status === 200 || scenario.status === 201) return operationId === 'removeAssignment' ? 'removed' : 'confirmed';
  const code = (scenario.body as { code?: string } | undefined)?.code;
  if (scenario.status !== 409) return undefined;
  return code === 'SHIFT_FULL' ? 'shiftFull' : code === 'SHIFT_VERSION_CONFLICT' ? 'shiftChanged' : code === 'CANDIDATE_INELIGIBLE' ? 'candidateIneligible' : undefined;
}

const NOT_SIMULATED = new Set([MOCK_DATA_SOURCE_HEADER, 'Set-Cookie']);

function deref<T extends { readonly $ref?: string }>(value: T, section: 'responses' | 'headers' | 'examples'): T {
  if (!value.$ref) return value;
  const name = value.$ref.split('/').pop() ?? '';
  const target = (components[section] as Readonly<Record<string, T>>)[name];
  if (!target) throw new Error(`Unresolved ${section} reference ${value.$ref}`);
  return target;
}

/**
 * Headers of one scenario: the mock label, every required header, and the optional headers that the
 * response's `x-hrm-problem-headers` lists for the body's `code` (for example `Retry-After`).
 * Cookies are not simulated.
 */
function scenarioHeaders(response: ResponseObject, body: Json): Record<string, string> {
  const headers: Record<string, string> = { [MOCK_DATA_SOURCE_HEADER]: MOCK_DATA_SOURCE };
  const code = typeof body === 'object' && body !== null ? (body as { code?: unknown }).code : undefined;
  const byCode = typeof code === 'string' ? response['x-hrm-problem-headers']?.[code] ?? [] : [];
  for (const [name, raw] of Object.entries(response.headers ?? {})) {
    if (NOT_SIMULATED.has(name)) continue;
    const header = deref(raw, 'headers');
    if (header.required || byCode.includes(name)) {
      if (header.example === undefined) throw new Error(`Header ${name} has no example`);
      headers[name] = String(header.example);
    }
  }
  return headers;
}

/** Every documented response of every operation, as a mock scenario. */
export function listScenarios(): Scenario[] {
  const scenarios: Scenario[] = [];
  for (const [path, item] of Object.entries(spec.paths as Readonly<Record<string, Partial<Record<Method, OperationObject>>>>)) {
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      for (const [statusText, raw] of Object.entries(op.responses)) {
        if (!/^[1-5]\d\d$/.test(statusText)) throw new Error(`${op.operationId}: response key "${statusText}" is not a concrete status`);
        const response = deref(raw, 'responses');
        const status = Number(statusText);
        const media = Object.entries(response.content ?? {});
        if (media.length === 0) {
          scenarios.push({ operationId: op.operationId, method, path, key: `${status}:empty`, status, headers: scenarioHeaders(response, undefined) });
          continue;
        }
        for (const [mediaType, mediaObject] of media) {
          for (const [name, rawExample] of Object.entries(mediaObject.examples ?? {})) {
            const example = deref(rawExample, 'examples');
            if (!('value' in example)) throw new Error(`${op.operationId} ${status} ${name}: example has no inline value`);
            const body = example.value;
            scenarios.push({ operationId: op.operationId, method, path, key: `${status}:${name}`, status, mediaType, body, headers: scenarioHeaders(response, body) });
          }
        }
      }
    }
  }
  const keys = new Set<string>();
  for (const s of scenarios) {
    const id = `${s.operationId} ${s.key}`;
    if (keys.has(id)) throw new Error(`Duplicate scenario ${id}: example names must be unique per status`);
    keys.add(id);
  }
  return scenarios;
}

function defaultSelection(candidates: readonly Scenario[]): ScenarioKey {
  // Prefer the "new resource" outcome (201/202) over a replay 200 when both exist.
  const chosen = candidates.filter((s) => s.status >= 200 && s.status < 300).sort((a, b) => b.status - a.status)[0];
  if (!chosen) throw new Error(`No success scenario for ${candidates[0]?.operationId ?? 'unknown operation'}`);
  return chosen.key;
}

function respond(key: ScenarioKey, candidates: readonly Scenario[], identity?: Identity): Response | Promise<Response> {
  if (key === NETWORK_ERROR) return HttpResponse.error();
  if (key === NEVER_ANSWERS) return new Promise<Response>(() => undefined);
  const scenario = candidates.find((s) => s.key === key);
  if (!scenario) throw new Error(`Unknown scenario ${key}`);
  const headers = new Headers(scenario.headers);
  if (scenario.mediaType === undefined) return new HttpResponse(null, { status: scenario.status, headers });
  headers.set('Content-Type', scenario.mediaType);
  const body = identity && scenario.status < 300 ? { ...(scenario.body as object), ...identity } : scenario.body;
  return new HttpResponse(JSON.stringify(body), { status: scenario.status, headers });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The identity of a `confirmAssignment` request, or `undefined` when its body names no valid one. */
async function commandIdentity(request: Request, shiftId: unknown): Promise<Identity | undefined> {
  const body = (await request.clone().json().catch(() => undefined)) as Partial<Identity> | undefined;
  const { assignmentId, employeeId } = body ?? {};
  if (typeof shiftId !== 'string' || !UUID.test(shiftId) || !assignmentId || !employeeId || !UUID.test(assignmentId) || !UUID.test(employeeId)) return undefined;
  return { assignmentId, shiftId, employeeId };
}

/** The employee of each seeded assignment of the fixture night shift, read from the contract's own example (CC-R6): the mock knows no other seed. */
const FIXTURE_EMPLOYEES: ReadonlyMap<string, string> = (() => {
  const example = (components.examples as unknown as Readonly<Record<string, { readonly value?: unknown }>>)['ShiftsIcuWeekBeforeConfirmation'];
  const shifts = (Array.isArray(example?.value) ? example.value : []) as ReadonlyArray<{ readonly assignedEmployees?: ReadonlyArray<{ readonly id: string; readonly assignmentId: string }> }>;
  return new Map(shifts.flatMap((s) => (s.assignedEmployees ?? []).map((e) => [e.assignmentId, e.id] as const)));
})();

/** The identity of a removal: the path names the assignment and the shift, the employee comes from the fixture or from a command confirmed since the last reset. */
function removalIdentity(params: Readonly<Record<string, unknown>>, write: WriteState): Identity | undefined {
  const { assignmentId, shiftId } = params;
  if (typeof assignmentId !== 'string' || typeof shiftId !== 'string' || !UUID.test(assignmentId) || !UUID.test(shiftId)) return undefined;
  const employeeId = FIXTURE_EMPLOYEES.get(assignmentId) ?? write.confirmed.get(assignmentId)?.employeeId;
  return employeeId ? { assignmentId, shiftId, employeeId } : undefined;
}

/** The answer of a matched read: the example listed for these parameters, otherwise a labelled 404 miss. */
function match(matcher: Matcher, set: NonNullable<MockConfig['exampleSet']>, outcome: WriteOutcome, candidates: readonly Scenario[], request: Request, params: Readonly<Record<string, unknown>>): Response | Promise<Response> {
  const lookup = matcher.key({ params: params as Record<string, string>, query: new URL(request.url).searchParams });
  const followUp = lookup === undefined || set !== 'default' || outcome === 'none' ? undefined : matcher.afterWrite?.[outcome]?.[lookup];
  const key = followUp ?? (lookup === undefined ? undefined : matcher.entries[set][lookup]);
  if (key !== undefined) return respond(key, candidates);
  const notFound = candidates.find((s) => s.status === 404);
  if (!notFound) throw new Error(`No 404 example for ${candidates[0]?.operationId ?? 'unknown operation'}`);
  const response = respond(notFound.key, candidates) as Response;
  response.headers.set(MOCK_MISS_HEADER, MOCK_MISS);
  return response;
}

/** MSW handlers for the whole contract. Use with `setupServer` (Node); see `MockConfig.origin` for a browser worker. */
export function createHandlers(config: MockConfig): HttpHandler[] {
  if (config.dataSource !== MOCK_DATA_SOURCE) throw new Error('The contract mock must be configured with dataSource "mock"');
  const byOperation = new Map<string, Scenario[]>();
  for (const s of listScenarios()) byOperation.set(s.operationId, [...(byOperation.get(s.operationId) ?? []), s]);

  const selections: Record<string, ScenarioSelection> = { ...DEFAULT_SCENARIOS, ...config.scenarios };
  for (const operationId of Object.keys(config.scenarios ?? {})) {
    if (!byOperation.has(operationId)) throw new Error(`Unknown operationId "${operationId}" in mock scenarios`);
  }

  const origin = config.origin === undefined ? '*' : new URL(config.origin).origin;
  if (origin === 'null' || !/^https?:/.test(origin === '*' ? 'http:' : origin)) throw new Error(`Mock origin must be an http(s) URL, got "${String(config.origin)}"`);
  const write: WriteState = { outcome: 'none', confirmed: new Map(), removed: new Set() };
  WRITE_STATE.add(new WeakRef(write));
  return [...byOperation.entries()].map(([operationId, candidates]) => {
    const selection = selections[operationId] ?? defaultSelection(candidates);
    const sequence: readonly ScenarioKey[] = typeof selection === 'string' ? [selection] : selection;
    if (sequence.length === 0) throw new Error(`Empty scenario sequence for ${operationId}`);
    for (const key of sequence) {
      if (key !== NETWORK_ERROR && key !== NEVER_ANSWERS && !candidates.some((s) => s.key === key)) throw new Error(`Unknown scenario ${key} for ${operationId}`);
    }
    const first = candidates[0];
    if (!first) throw new Error(`No scenarios for ${operationId}`);
    const url = `${origin}${BASE}${first.path.replace(/\{([^}]+)\}/g, ':$1')}`;
    const matcher = config.scenarios?.[operationId] === undefined ? MATCHERS[operationId] : undefined;
    if (matcher) {
      for (const entries of Object.values(matcher.entries)) for (const key of Object.values(entries)) {
        if (!candidates.some((s) => s.key === key)) throw new Error(`Unknown matched scenario ${key} for ${operationId}`);
      }
      return http[first.method](url, ({ request, params }) => match(matcher, config.exampleSet ?? 'default', write.outcome, candidates, request, params));
    }
    const positions = new Map<string, number>();
    SEQUENCE_STATE.add(new WeakRef(positions));
    return http[first.method](url, async ({ request, params }) => {
      const key = new URL(request.url).pathname;
      const call = positions.get(key) ?? 0;
      positions.set(key, call + 1);
      const chosen = sequence[Math.min(call, sequence.length - 1)] as ScenarioKey;
      // CC-1: the answer of a confirmation decides what the matched reads serve next. A request that fails, is rejected, is lost or never answers decides nothing.
      if (operationId === 'confirmAssignment') {
        const scenario = candidates.find((s) => s.key === chosen);
        write.outcome = outcomeOf(scenario) ?? write.outcome;
        const identity = await commandIdentity(request, params['shiftId']);
        if (identity && scenario && scenario.status < 300) write.confirmed.set(identity.assignmentId, identity);
        return respond(chosen, candidates, identity);
      }
      // CC-R5: a committed removal turns the matched reads to the state that follows it and makes `getAssignment` report `removedAt`.
      if (operationId === 'removeAssignment') {
        const scenario = candidates.find((s) => s.key === chosen);
        write.outcome = outcomeOf(scenario, operationId) ?? write.outcome;
        const identity = removalIdentity(params, write);
        if (identity && scenario && scenario.status < 300) write.removed.add(identity.assignmentId);
        return respond(chosen, candidates, identity);
      }
      if (operationId === 'getAssignment') {
        if (write.removed.has(String(params['assignmentId'])) && candidates.some((s) => s.key === '200:removed')) {
          return respond('200:removed', candidates, removalIdentity(params, write));
        }
        const known = write.confirmed.get(String(params['assignmentId']));
        return respond(chosen, candidates, known?.shiftId === params['shiftId'] ? known : undefined);
      }
      return respond(chosen, candidates);
    });
  });
}
