import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';

/* Contract checks as pure functions over a bundled spec. Each returns violations, so the tests can
 * run them on the real contract (expect none) and on broken copies (expect some: negative controls). */

export type Spec = Record<string, any>;
export const loadSpec = (): Spec => JSON.parse(readFileSync(new URL('../../dist/openapi.json', import.meta.url), 'utf8'));
export const clone = <T>(v: T): T => structuredClone(v);

const addFormats = addFormatsModule as unknown as (ajv: Ajv2020) => Ajv2020;
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

export function makeAjv(spec: Spec): Ajv2020 {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  ajv.addSchema({ $id: 'hrm', components: spec['components'] });
  return ajv;
}
/** Rewrites local refs so a schema fragment compiles against the registered `hrm` document. */
const anchor = (schema: unknown): unknown => JSON.parse(JSON.stringify(schema).replaceAll('"#/components/', '"hrm#/components/'));
export const compile = (ajv: Ajv2020, schema: unknown) => ajv.compile(anchor(schema) as object);

const refName = (r: string) => r.split('/').pop() ?? '';
export function deref(spec: Spec, value: any, section: string): any {
  return value && value.$ref ? spec['components'][section][refName(value.$ref)] : value;
}

export interface Op { path: string; method: string; op: any }
export function operations(spec: Spec): Op[] {
  return Object.entries(spec['paths'] as Record<string, any>).flatMap(([path, item]) =>
    METHODS.filter((m) => item[m]).map((method) => ({ path, method, op: item[method] })));
}
export interface Resp { o: Op; status: string; r: any }
export function responses(spec: Spec): Resp[] {
  return operations(spec).flatMap((o) => Object.entries(o.op.responses).map(([status, r]) => ({ o, status, r: deref(spec, r, 'responses') })));
}
const where = (x: Resp) => `${x.o.op.operationId} ${x.status}`;

/** Every media, header and parameter example validates against its schema (Redocly skips header examples). */
export function checkExamples(spec: Spec): string[] {
  const ajv = makeAjv(spec);
  const v: string[] = [];
  const test = (label: string, schema: unknown, value: unknown) => {
    if (schema === undefined) { v.push(`${label}: no schema`); return; }
    const fn = compile(ajv, schema);
    if (!fn(value)) v.push(`${label}: ${ajv.errorsText(fn.errors)}`);
  };
  for (const x of responses(spec)) {
    for (const [name, h] of Object.entries(x.r.headers ?? {})) {
      const header = deref(spec, h, 'headers');
      if (header.example !== undefined) test(`${where(x)} header ${name}`, header.schema, header.example);
    }
    for (const [mt, media] of Object.entries<any>(x.r.content ?? {})) {
      for (const [name, e] of Object.entries(media.examples ?? {})) test(`${where(x)} ${mt} ${name}`, media.schema, deref(spec, e, 'examples').value);
    }
  }
  for (const { op } of operations(spec)) {
    for (const [mt, media] of Object.entries<any>(op.requestBody?.content ?? {})) {
      for (const [name, e] of Object.entries(media.examples ?? {})) test(`${op.operationId} request ${mt} ${name}`, media.schema, deref(spec, e, 'examples').value);
    }
    const item = Object.values<any>(spec['paths']).find((it) => Object.values(it).includes(op));
    for (const p of [...(item?.parameters ?? []), ...(op.parameters ?? [])]) {
      const param = deref(spec, p, 'parameters');
      if (param.example !== undefined) test(`${op.operationId} parameter ${param.name}`, param.schema, param.example);
    }
  }
  return v;
}

/** Problem responses: problem+json only, a non-empty `x-hrm-problem-codes`, one example per listed code with matching status and code. */
export function checkProblemResponses(spec: Spec): string[] {
  const v: string[] = [];
  const details = new Map<string, string>();
  for (const x of responses(spec)) {
    if (Number(x.status) < 400) continue;
    const codes: string[] = x.r['x-hrm-problem-codes'] ?? [];
    const content = Object.keys(x.r.content ?? {});
    if (content.length !== 1 || content[0] !== 'application/problem+json') v.push(`${where(x)}: content must be only application/problem+json`);
    if (codes.length === 0) v.push(`${where(x)}: missing x-hrm-problem-codes`);
    const bodies = Object.values<any>(x.r.content?.['application/problem+json']?.examples ?? {}).map((e) => deref(spec, e, 'examples').value);
    for (const code of codes) if (!bodies.some((b) => b.code === code)) v.push(`${where(x)}: no example for ${code}`);
    for (const b of bodies) {
      if (!codes.includes(b.code)) v.push(`${where(x)}: example code ${b.code} not listed`);
      if (String(b.status) !== x.status) v.push(`${where(x)}: example status ${b.status}`);
      if (b.code !== 'VALIDATION_FAILED') {
        const seen = details.get(b.code);
        if (seen !== undefined && seen !== b.detail) v.push(`${b.code}: detail is not static`);
        details.set(b.code, b.detail);
      }
      if ('reasonCodes' in b !== (b.code === 'CANDIDATE_INELIGIBLE')) v.push(`${where(x)}: reasonCodes only on CANDIDATE_INELIGIBLE`);
    }
  }
  return v;
}

/** SPEC-01-AC-361/363 (contract part) and AC-022: every response declares Cache-Control and the mock label header; none declares ETag or Last-Modified. */
export function checkHeaders(spec: Spec): string[] {
  const v: string[] = [];
  for (const x of responses(spec)) {
    const names = Object.keys(x.r.headers ?? {});
    if (!names.includes('Cache-Control')) v.push(`${where(x)}: no Cache-Control`);
    if (!names.includes('X-HRM-Data-Source')) v.push(`${where(x)}: no X-HRM-Data-Source`);
    for (const n of names) if (/^(etag|last-modified)$/i.test(n)) v.push(`${where(x)}: declares ${n}`);
  }
  const cc = spec['components']['headers']['CacheControl'];
  const re = new RegExp(cc?.schema?.pattern ?? '$^');
  if (!cc?.required || !re.test('no-store') || !re.test('no-cache, no-store, max-age=0, must-revalidate') || re.test('no-cache')) v.push('CacheControl header must be required and must demand no-store');
  return v;
}

/** SPEC-01-AC-88: only the 15 designed operations, no PUT/PATCH/DELETE, nothing writes reference data. */
export function checkOperationSet(spec: Spec, expected: Record<string, [string, string]>): string[] {
  const v: string[] = [];
  const ops = operations(spec);
  for (const o of ops) {
    if (!['get', 'post'].includes(o.method)) v.push(`${o.method.toUpperCase()} ${o.path}: only GET and POST are allowed`);
    const e = expected[o.op.operationId];
    if (!e) v.push(`unexpected operation ${o.op.operationId}`);
    else if (e[0] !== o.method.toUpperCase() || e[1] !== o.path) v.push(`${o.op.operationId}: ${o.method.toUpperCase()} ${o.path} differs from ${e.join(' ')}`);
  }
  if (ops.length !== Object.keys(expected).length) v.push(`expected ${Object.keys(expected).length} operations, found ${ops.length}`);
  return v;
}

/** Status/code matrix of plan D1. */
export function checkMatrix(spec: Spec, expected: Record<string, Record<string, string[]>>): string[] {
  const v: string[] = [];
  for (const o of operations(spec)) {
    const want = expected[o.op.operationId];
    if (!want) { v.push(`${o.op.operationId}: no matrix entry`); continue; }
    const got: Record<string, string[]> = {};
    for (const [status, r] of Object.entries(o.op.responses)) got[status] = [...(deref(spec, r, 'responses')['x-hrm-problem-codes'] ?? [])].sort();
    const norm = (m: Record<string, string[]>) => JSON.stringify(Object.fromEntries(Object.entries(m).sort().map(([k, c]) => [k, [...c].sort()])));
    if (norm(got) !== norm(want)) v.push(`${o.op.operationId}: ${norm(got)} != ${norm(want)}`);
  }
  const ids = new Set(operations(spec).map((o) => o.op.operationId));
  for (const id of Object.keys(expected)) if (!ids.has(id)) v.push(`matrix entry ${id} matches no operation`);
  return v;
}

/** An object schema: `type: object`, a type list containing object, or `properties` without a type. */
const isObjectSchema = (n: any) => n.type === 'object' || (Array.isArray(n.type) && n.type.includes('object')) || (n.type === undefined && 'properties' in n);
/** `if`/`then`/`else`/`not` subschemas constrain an object; they are not object shapes of their own. */
const isApplicator = (path: string) => /\/(if|then|else|not)$/.test(path);

function walk(node: unknown, visit: (n: any, path: string) => void, path = '#'): void {
  if (Array.isArray(node)) node.forEach((c, i) => walk(c, visit, `${path}/${i}`));
  else if (node && typeof node === 'object') {
    visit(node, path);
    for (const [k, c] of Object.entries(node)) walk(c, visit, `${path}/${k}`);
  }
}

/** Schema rules: closed objects (D10), no `null` type (optional members are omitted), no internal planning fields (SPEC-01-AC-211). */
export function checkSchemas(spec: Spec): string[] {
  const v: string[] = [];
  const forbidden = /fingerprint|affectedwindow|contextformversion|formversion|targetshift|snapshot/i;
  walk(spec['components']['schemas'], (n, path) => {
    if (isObjectSchema(n) && !isApplicator(path) && n.additionalProperties !== false) v.push(`${path}: object schema must set additionalProperties: false`);
    const types = Array.isArray(n.type) ? n.type : [n.type];
    if (types.includes('null') || n.nullable === true || n.const === null || (Array.isArray(n.enum) && n.enum.includes(null))) v.push(`${path}: null is not allowed`);
    if (isObjectSchema(n)) for (const prop of Object.keys(n.properties ?? {})) if (forbidden.test(prop)) v.push(`${path}: forbidden field ${prop} (AC-211)`);
  });
  return v;
}

/** SPEC-01-AC-213 / AC-410: PROPOSAL_STALE carries no category and no stored-record ID other than the request's `optimizationId`, and no instant. */
export function checkProposalStale(spec: Spec, ownOptimizationIds: string[]): string[] {
  const v: string[] = [];
  const props = Object.keys(spec['components']['schemas']['Problem'].properties ?? {});
  for (const p of props) if (/categor/i.test(p)) v.push(`Problem declares ${p} (AC-213: no category)`);
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  const instant = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
  for (const [name, e] of Object.entries<any>(spec['components']['examples'])) {
    const b = e.value;
    if (b?.code !== 'PROPOSAL_STALE') continue;
    const { traceId: _t, ...rest } = b;
    const text = JSON.stringify(rest);
    for (const id of text.match(uuid) ?? []) if (!ownOptimizationIds.includes(id.toLowerCase())) v.push(`${name}: foreign ID ${id} (AC-410)`);
    if (instant.test(text)) v.push(`${name}: contains an instant (AC-410)`);
  }
  return v;
}

/** The pinned enums of plan D1. */
export function checkEnums(spec: Spec, expected: Record<string, string[]>): string[] {
  const v: string[] = [];
  const s = spec['components']['schemas'];
  for (const [path, values] of Object.entries(expected)) {
    const node = path.split('.').reduce<any>((n, k) => n?.[k], s);
    const got = node?.enum;
    if (JSON.stringify(got) !== JSON.stringify(values)) v.push(`${path}: ${JSON.stringify(got)} != ${JSON.stringify(values)}`);
  }
  return v;
}

/* ---------- review round 1 additions (F2–F4, F8, F17, F25, F26, F36, F43–F45, F49, F56, F58) ---------- */

/** F2: response keys are concrete three-digit statuses (no `default`, no `4XX`). */
export function checkStatusKeys(spec: Spec): string[] {
  return operations(spec).flatMap((o) => Object.keys(o.op.responses).filter((k) => !/^[1-5]\d\d$/.test(k)).map((k) => `${o.op.operationId}: response key ${k}`));
}

/** F3/F36: closed objects, no null and no internal planning fields in every schema of the document, not only components.schemas. */
export function checkAllSchemas(spec: Spec): string[] {
  const v: string[] = [];
  const forbidden = /fingerprint|window|contextformversion|formversion|targetshift|snapshot/i;
  const isSchemaNode = (n: any) => typeof n.type === 'string' || Array.isArray(n.type) || 'properties' in n;
  walk({ paths: spec['paths'], components: spec['components'] }, (n, path) => {
    if (path.includes('/examples/') || path.endsWith('/example') || !isSchemaNode(n) || path.includes('/securitySchemes/')) return;
    if (isObjectSchema(n) && !isApplicator(path) && n.additionalProperties !== false) v.push(`${path}: object schema must set additionalProperties: false`);
    const types = Array.isArray(n.type) ? n.type : [n.type];
    if (types.includes('null') || n.nullable === true || n.const === null || (Array.isArray(n.enum) && n.enum.includes(null))) v.push(`${path}: null is not allowed`);
    if (isObjectSchema(n)) for (const prop of Object.keys(n.properties ?? {})) if (forbidden.test(prop)) v.push(`${path}: forbidden field ${prop} (AC-211)`);
  });
  return v;
}

/** Every example reachable from a response (inline or `$ref`), with its location. */
export function responseExamples(spec: Spec): Array<{ where: string; status: string; value: any }> {
  return responses(spec).flatMap((x) => Object.entries<any>(x.r.content ?? {}).flatMap(([, m]) =>
    Object.entries<any>(m.examples ?? {}).map(([name, e]) => ({ where: `${x.o.op.operationId} ${x.status} ${name}`, status: x.status, value: deref(spec, e, 'examples').value }))));
}

/** F4 / AC-410: like `checkProposalStale`, over inline and referenced response examples. */
export function checkProposalStaleInline(spec: Spec, ownOptimizationIds: string[]): string[] {
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  return responseExamples(spec).filter((e) => e.value?.code === 'PROPOSAL_STALE').flatMap((e) => {
    const { traceId: _t, ...rest } = e.value;
    const text = JSON.stringify(rest);
    return [
      ...(text.match(uuid) ?? []).filter((id) => !ownOptimizationIds.includes(id.toLowerCase())).map((id) => `${e.where}: foreign ID ${id}`),
      ...(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text) ? [`${e.where}: contains an instant`] : []),
      ...('instance' in e.value ? [`${e.where}: instance present`] : []),
    ];
  });
}

/** F8: every media type with examples, and every header with an example, declares a schema. */
export function checkExampleSchemas(spec: Spec): string[] {
  const v: string[] = [];
  for (const [n, h] of Object.entries<any>(spec['components']['headers'] ?? {})) if (h.examples) v.push(`header ${n}: use \`example\`, not \`examples\` (the mock and checkExamples read the singular)`);
  for (const [n, p] of Object.entries<any>(spec['components']['parameters'] ?? {})) if (p.examples) v.push(`parameter ${n}: use \`example\`, not \`examples\``);
  for (const [path, item] of Object.entries<any>(spec['paths'])) for (const p of [...(item.parameters ?? []), ...Object.values<any>(item).flatMap((o: any) => (o && typeof o === 'object' && Array.isArray(o.parameters) ? o.parameters : []))]) if (!p.$ref && p.examples) v.push(`${path} parameter ${p.name}: use \`example\``);
  for (const x of responses(spec)) for (const [n, h] of Object.entries<any>(x.r.headers ?? {})) if (!h.$ref && h.examples) v.push(`${x.o.op.operationId} ${x.status} header ${n}: use \`example\``);
  for (const x of responses(spec)) {
    for (const [mt, m] of Object.entries<any>(x.r.content ?? {})) if (m.examples && !m.schema) v.push(`${x.o.op.operationId} ${x.status} ${mt}: examples without schema`);
    for (const [n, h] of Object.entries<any>(x.r.headers ?? {})) { const hd = deref(spec, h, 'headers'); if (hd.example !== undefined && !hd.schema) v.push(`${x.o.op.operationId} ${x.status} header ${n}: example without schema`); }
  }
  return v;
}

/** F36 / AC-248, AC-249: a 400 `detail` names one field in quotes and contains no submitted value. */
export function checkValidationDetails(spec: Spec): string[] {
  const rule = /^The (path parameter|query parameter|body field) '[A-Za-z]+' is (invalid|not allowed)\.$/;
  return responseExamples(spec).filter((e) => e.value?.code === 'VALIDATION_FAILED' && !rule.test(e.value.detail)).map((e) => `${e.where}: detail "${e.value.detail}"`);
}

/** F36: no `Location` on 4xx/5xx (none on `ASSIGNMENT_ID_REUSED`); 201/202 declare it. */
export function checkLocation(spec: Spec): string[] {
  return responses(spec).flatMap((x) => {
    const has = Object.keys(x.r.headers ?? {}).includes('Location');
    if (Number(x.status) >= 400 && has) return [`${x.o.op.operationId} ${x.status}: Location on an error`];
    const replay = x.status === '200' && x.o.method === 'post' && x.o.op.operationId !== 'applyScheduleOptimization' && x.o.op.operationId !== 'logout';
    if ((x.status === '201' || x.status === '202' || replay) && !has) return [`${x.o.op.operationId} ${x.status}: Location missing`];
    return [];
  });
}

/** F17: concealment — every 401 except login, every 403 and every 404 is the shared component, so header sets and bodies are equal. */
export function checkSharedErrorComponents(spec: Spec): string[] {
  const v: string[] = [];
  for (const o of operations(spec)) for (const [status, r] of Object.entries<any>(o.op.responses)) {
    const shared = ['401', '403', '404'].includes(status) && !(status === '401' && o.op.operationId === 'login');
    if (!shared) continue;
    const allowed = status === '401' ? ['Unauthenticated'] : status === '403' ? ['CsrfRejected', 'Forbidden'] : ['NotFound'];
    if (!r.$ref) v.push(`${o.op.operationId} ${status}: inline response; use the shared component`);
    else if (!allowed.includes(refName(r.$ref))) v.push(`${o.op.operationId} ${status}: refers to ${refName(r.$ref)}, expected ${allowed.join(' or ')}`);
  }
  return v;
}

/** F58: `x-hrm-problem-headers` names only listed codes and declared optional headers. */
export function checkProblemHeaderRules(spec: Spec): string[] {
  const v: string[] = [];
  for (const x of responses(spec)) {
    const rules = x.r['x-hrm-problem-headers'];
    if (!rules) continue;
    for (const [code, names] of Object.entries<string[]>(rules)) {
      if (!(x.r['x-hrm-problem-codes'] ?? []).includes(code)) v.push(`${x.o.op.operationId} ${x.status}: header rule for unlisted ${code}`);
      for (const n of names) if (!(x.r.headers ?? {})[n]) v.push(`${x.o.op.operationId} ${x.status}: rule names undeclared header ${n}`);
    }
  }
  const retry = responses(spec).filter((x) => Object.keys(x.r.headers ?? {}).includes('Retry-After'));
  for (const x of retry) if (!x.r['x-hrm-problem-headers']) v.push(`${x.o.op.operationId} ${x.status}: Retry-After without a per-code rule`);
  return v;
}

/* ---------- example semantics (domain review) ---------- */

const ex = (spec: Spec, name: string): any => spec['components']['examples'][name]?.value;
const codePoints = (s: string) => [...s].map((c) => c.codePointAt(0) ?? 0);
export function compareCodePoints(a: string, b: string): number {
  const x = codePoints(a), y = codePoints(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return (x[i] ?? 0) - (y[i] ?? 0);
  return x.length - y.length;
}
/** UUIDs compared as unsigned bytes = lowercase hex compared lexicographically. */
export const compareIds = (a: string, b: string) => (a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0);
const sortedBy = <T>(xs: T[], cmp: (a: T, b: T) => number) => xs.every((x, i) => i === 0 || cmp(xs[i - 1] as T, x) <= 0);

/** F25/F26: documented orders hold in the examples. */
export function checkExampleOrders(spec: Spec): string[] {
  const v: string[] = [];
  const byName = (k: string) => (a: any, b: any) => compareCodePoints(a[k], b[k]) || compareIds(a.id, b.id);
  // SPEC-01-AC-452: every 200 example of the five list operations follows DM-27.
  const lists: Record<string, (body: any) => boolean> = {
    listDepartments: (b) => sortedBy(b, byName('name')),
    listDepartmentEmployees: (b) => sortedBy(b, byName('displayName')),
    listDepartmentShifts: (b) => sortedBy(b, (a: any, c: any) => (Date.parse(a.startsAt) - Date.parse(c.startsAt)) || compareIds(a.id, c.id))
      && b.every((s: any) => sortedBy(s.assignedEmployees, byName('displayName'))),
    getShiftCandidates: (b) => sortedBy(b.candidates.map((c: any) => c.employee), byName('displayName')),
    getDepartmentWorkload: (b) => sortedBy(b.employees, (a: any, c: any) => compareIds(a.employeeId, c.employeeId)),
  };
  for (const x of responses(spec)) {
    const rule = lists[x.o.op.operationId];
    if (!rule || x.status !== '200') continue;
    for (const [name, e] of Object.entries<any>(x.r.content?.['application/json']?.examples ?? {})) if (!rule(deref(spec, e, 'examples').value)) v.push(`${x.o.op.operationId} ${name} order`);
  }
  const shifts = new Map<string, any>(ex(spec, 'ShiftsIcuWeek').map((s: any) => [s.id, s]));
  for (const n of ['OptimizationResultFeasible', 'OptimizationResultInfeasible', 'OptimizationResultNoChange']) {
    const r = ex(spec, n);
    const start = (id: string) => shifts.get(id)?.startsAt ?? '';
    if (!sortedBy(r.changes, (a: any, b: any) => (Date.parse(start(a.shiftId)) - Date.parse(start(b.shiftId))) || compareIds(a.shiftId, b.shiftId) || compareIds(a.employeeId, b.employeeId))) v.push(`${n}.changes order`);
    if (!sortedBy(r.remainingGaps, (a: any, b: any) => (Date.parse(start(a.shiftId)) - Date.parse(start(b.shiftId))) || compareIds(a.shiftId, b.shiftId))) v.push(`${n}.remainingGaps order`);
    if (!sortedBy(r.workloadChanges, (a: any, b: any) => compareIds(a.employeeId, b.employeeId) || a.weekStart.localeCompare(b.weekStart))) v.push(`${n}.workloadChanges order`);
  }
  const feasible = ex(spec, 'OptimizationResultFeasible');
  if (JSON.stringify(ex(spec, 'ApplyReceiptTwo').assignmentIds) !== JSON.stringify(feasible.changes.map((c: any) => c.assignmentId))) v.push('ApplyReceipt.assignmentIds not in changes order');
  const names = ex(spec, 'EmployeesIcu').map((e: any) => e.displayName);
  if (names.length === 0 || new Set(names).size !== names.length) v.push('EmployeesIcu: empty or duplicate display names');
  // F26: at least one pair where name order and ID order differ, so an ID sort is detectable.
  const emps = ex(spec, 'EmployeesIcu');
  if (sortedBy(emps, (a: any, b: any) => compareIds(a.id, b.id))) v.push('EmployeesIcu: name order equals ID order; add a pair that differs');
  return v;
}

/** F43: the ICU night-shift candidates follow the approved fixture (business rules, concrete example). */
export const FIXTURE: Record<string, { eligible: boolean; reasonCodes: string[]; current: number; projected: number }> = {
  'Anna Becker': { eligible: true, reasonCodes: [], current: 1440, projected: 1920 },
  'Ben Hoffmann': { eligible: false, reasonCodes: ['QUALIFICATION_MISSING'], current: 0, projected: 480 },
  'Clara Schulz': { eligible: false, reasonCodes: ['ABSENCE'], current: 480, projected: 960 },
  'David Wagner': { eligible: false, reasonCodes: ['OVERLAP'], current: 960, projected: 960 },
  'Eva Fischer': { eligible: false, reasonCodes: ['REST_VIOLATION'], current: 960, projected: 1440 },
  'Felix Weber': { eligible: false, reasonCodes: ['WORKLOAD_LIMIT'], current: 2160, projected: 2640 },
};
/** The candidate examples of the default and over-limit states, each with the shift list and workload of its state. */
export const CANDIDATE_STATES: Record<string, { shifts: string; workload: string }> = {
  CandidatesIcuNight: { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekBeforeConfirmation' },
  CandidatesIcuFridayEarly: { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekBeforeConfirmation' },
  CandidatesWeekBoundary: { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekBeforeConfirmation' },
  CandidatesOverLimitNight: { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekOverLimit' },
  CandidatesOverLimitFridayEarly: { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekOverLimit' },
  CandidatesOverLimitWednesdayLate: { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekOverLimit' },
};
export function checkFixture(spec: Spec): string[] {
  const v: string[] = [];
  const cands = ex(spec, 'CandidatesIcuNight').candidates;
  for (const [name, want] of Object.entries(FIXTURE)) {
    const c = cands.find((x: any) => x.employee.displayName === name);
    if (!c) { v.push(`fixture candidate ${name} missing`); continue; }
    const w = c.workloadByWeek[0];
    if (c.eligible !== want.eligible || JSON.stringify(c.reasonCodes) !== JSON.stringify(want.reasonCodes) || w.currentPlannedMinutes !== want.current || w.projectedPlannedMinutes !== want.projected) v.push(`fixture candidate ${name} differs`);
  }
  const night = ex(spec, 'ShiftsIcuWeekBeforeConfirmation').find((s: any) => s.id === ex(spec, 'CandidatesIcuNight').shiftId);
  if (night?.requiredHeadcount !== 3 || JSON.stringify(night.assignedEmployees.map((e: any) => e.displayName)) !== '["David Wagner","Greta Neumann"]') v.push('fixture night: headcount 3 with David and Greta (SPEC-04-AC-311)');
  const confirmed = ex(spec, 'AssignmentCommandAnna').employeeId;
  if (!cands.some((c: any) => c.employee.id === confirmed && c.eligible)) v.push('the confirm example names an ineligible candidate');
  const employees: any[] = ex(spec, 'EmployeesIcu');
  if (employees.length !== 96) v.push(`EmployeesIcu has ${employees.length} entries, expected 96 (SPEC-04-AC-312)`);
  for (const s of ex(spec, 'ShiftsIcuWeekBeforeConfirmation')) if (s.id !== night?.id && (s.requiredHeadcount < 24 || s.requiredHeadcount > 36)) v.push(`${s.id}: required ${s.requiredHeadcount}, expected 24–36 (SPEC-04-AC-312)`);
  for (const n of [...Object.keys(CANDIDATE_STATES), 'CandidatesDstNight']) {
    const body = ex(spec, n);
    for (const c of body.candidates) if (c.eligible !== (c.reasonCodes.length === 0)) v.push(`${n} ${c.employee.displayName}: eligible and reasonCodes disagree`);
    if (JSON.stringify(body.candidates.map((c: any) => c.employee)) !== JSON.stringify(employees)) v.push(`${n}: not every employee of the department as in EmployeesIcu`);
  }
  for (const [n, state] of Object.entries(CANDIDATE_STATES)) {
    const body = ex(spec, n);
    const shift = ex(spec, state.shifts).find((s: any) => s.id === body.shiftId);
    if (!shift || shift.version !== body.shiftVersion) { v.push(`${n}: shiftVersion differs from ${state.shifts}`); continue; }
    const workload = new Map<string, any>(ex(spec, state.workload).employees.map((e: any) => [e.employeeId, e]));
    const holders = new Set(shift.assignedEmployees.map((e: any) => e.id));
    for (const c of body.candidates) {
      const w = c.workloadByWeek[0], total = workload.get(c.employee.id);
      if (w.currentPlannedMinutes !== total?.plannedMinutes || w.weeklyPlannedLimitMinutes !== total?.weeklyPlannedLimitMinutes) v.push(`${n} ${c.employee.displayName}: workload differs from ${state.workload}`);
      // SPEC-01-AC-477: staff already holding the target shift are OVERLAP and their projection adds nothing.
      if (holders.has(c.employee.id) && (!c.reasonCodes.includes('OVERLAP') || w.projectedPlannedMinutes !== w.currentPlannedMinutes)) v.push(`${n} ${c.employee.displayName}: holder must be OVERLAP with projected = current (AC-477)`);
    }
  }
  return v;
}

/** The states in which a shift list and a workload example describe the same week. */
export const WEEK_STATES = [
  { shifts: 'ShiftsIcuWeek', workload: 'WorkloadIcuWeek', weekStart: '2026-11-30' },
  { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekBeforeConfirmation', weekStart: '2026-11-30' },
  { shifts: 'ShiftsIcuWeekBeforeConfirmation', workload: 'WorkloadIcuWeekOverLimit', weekStart: '2026-11-30' },
  { shifts: 'ShiftsIcuNextWeek', workload: 'WorkloadIcuNextWeek', weekStart: '2026-12-07' },
];
/** Berlin week bounds of the two example weeks (winter time, UTC+1). */
const WEEK_BOUNDS: Record<string, [number, number]> = {
  '2026-11-30': [Date.parse('2026-11-29T23:00:00Z'), Date.parse('2026-12-06T23:00:00Z')],
  '2026-12-07': [Date.parse('2026-12-06T23:00:00Z'), Date.parse('2026-12-13T23:00:00Z')],
};
const wholeMinutes = (s: any) => (Date.parse(s.endsAt) - Date.parse(s.startsAt)) / 60000;

/** CR-003: a shift belongs to the week it starts in and counts its whole elapsed minutes there, per employee. */
export function checkWeekStates(spec: Spec): string[] {
  const v: string[] = [];
  for (const state of WEEK_STATES) {
    const shifts: any[] = ex(spec, state.shifts), workload = ex(spec, state.workload);
    const [from, to] = WEEK_BOUNDS[state.weekStart] as [number, number];
    if (workload.weekStart !== state.weekStart) v.push(`${state.workload}: weekStart ${workload.weekStart}`);
    const planned = new Map<string, number>();
    for (const s of shifts) {
      if (Date.parse(s.startsAt) < from || Date.parse(s.startsAt) >= to) v.push(`${state.shifts} ${s.id}: does not start in week ${state.weekStart}`);
      if (s.assignedEmployees.length !== s.assignedHeadcount || new Set(s.assignedEmployees.map((e: any) => e.id)).size !== s.assignedHeadcount) v.push(`${state.shifts} ${s.id}: assignedEmployees differ from assignedHeadcount`);
      for (const e of s.assignedEmployees) planned.set(e.id, (planned.get(e.id) ?? 0) + wholeMinutes(s));
    }
    const ids = new Set(workload.employees.map((e: any) => e.employeeId));
    if (ids.size !== ex(spec, 'EmployeesIcu').length) v.push(`${state.workload}: not one entry per employee`);
    for (const id of planned.keys()) if (!ids.has(id)) v.push(`${state.workload}: no entry for assigned ${id}`);
    for (const e of workload.employees) if (e.plannedMinutes !== (planned.get(e.employeeId) ?? 0)) v.push(`${state.workload} ${e.employeeId}: ${e.plannedMinutes} minutes, ${state.shifts} gives ${planned.get(e.employeeId) ?? 0}`);
  }
  return v;
}

/** F44/F45/F56: coverage arithmetic, result invariants and plausible versions. */
export function checkResultInvariants(spec: Spec): string[] {
  const v: string[] = [];
  const shifts: any[] = ex(spec, 'ShiftsIcuWeek');
  const sum = (k: string) => shifts.reduce((a, s) => a + s[k], 0);
  for (const s of shifts) {
    if (s.staffingGap !== Math.max(0, s.requiredHeadcount - s.assignedHeadcount)) v.push(`${s.id}: staffingGap`);
    if (Number(s.version) - 1 > s.assignedHeadcount) v.push(`${s.id}: version ${s.version} implausible for ${s.assignedHeadcount} assignments`);
  }
  for (const n of ['OptimizationResultFeasible', 'OptimizationResultInfeasible', 'OptimizationResultNoChange']) {
    const r = ex(spec, n), b = r.baselineCoverage, p = r.proposedCoverage;
    const check = (ok: boolean, m: string) => { if (!ok) v.push(`${n}: ${m}`); };
    for (const c of [b, p]) check(c.assignedSlots + c.uncoveredSlots === c.requiredSlots, 'assigned + uncovered = required');
    check(p.requiredSlots === b.requiredSlots && p.assignedSlots >= b.assignedSlots, 'proposed vs baseline');
    check(r.changes.length === p.assignedSlots - b.assignedSlots, '|changes| = proposed − baseline assigned');
    check(r.remainingGaps.reduce((a: number, g: any) => a + g.missingHeadcount, 0) === p.uncoveredSlots, 'Σ missingHeadcount = proposed uncovered');
    check((r.feasibility === 'FEASIBLE') === (r.score.hard === 0), 'FEASIBLE ⇔ hard = 0');
    check(!r.canApply || (r.feasibility === 'FEASIBLE' && r.score.hard === 0 && p.assignedSlots > b.assignedSlots), 'canApply rule');
    check(r.feasibility !== 'INFEASIBLE' || r.changes.length >= 1, 'INFEASIBLE needs at least one change');
    if (n === 'OptimizationResultFeasible') check(b.requiredSlots === sum('requiredHeadcount') && b.assignedSlots === sum('assignedHeadcount'), 'baseline equals ShiftsIcuWeek');
    for (const g of r.remainingGaps) check((shifts.find((s) => s.id === g.shiftId)?.staffingGap ?? 0) > 0, `gap on ${g.shiftId} without staffingGap`);
  }
  const scores = ['OptimizationResultFeasible', 'OptimizationResultNoChange'].map((n) => ex(spec, n));
  if (!(scores[0].score.soft > scores[1].score.soft)) v.push('soft score must fall as gaps grow');
  // CR-003, SPEC-01-AC-487: one workload change per employee, in the job week, adding the whole minutes of the additions.
  const before = new Map<string, number>(ex(spec, 'WorkloadIcuWeek').employees.map((e: any) => [e.employeeId, e.plannedMinutes]));
  for (const n of ['OptimizationResultFeasible', 'OptimizationResultInfeasible']) {
    const r = ex(spec, n);
    const added = new Map<string, number>();
    for (const c of r.changes) {
      const s = shifts.find((x) => x.id === c.shiftId);
      added.set(c.employeeId, (added.get(c.employeeId) ?? 0) + (s ? wholeMinutes(s) : 0));
    }
    if (r.workloadChanges.length !== added.size) v.push(`${n}: not exactly one workload change per selected employee`);
    for (const w of r.workloadChanges) if (w.weekStart !== '2026-11-30' || w.beforePlannedMinutes !== before.get(w.employeeId) || w.afterPlannedMinutes - w.beforePlannedMinutes !== added.get(w.employeeId)) v.push(`${n} ${w.employeeId}: workload change differs from the week's whole shifts`);
  }
  const q = ex(spec, 'OptimizationStatusFailedQueueTimeout');
  const waited = (Date.parse(q.finishedAt) - Date.parse(q.createdAt)) / 1000;
  if (!(waited > 120 && waited <= 150)) v.push(`QUEUE_TIMEOUT after ${waited}s; expected (120, 150]`);
  return v;
}
