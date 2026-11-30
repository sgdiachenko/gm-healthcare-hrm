/** Validate captured Spring HTTP responses against the bundled OpenAPI document (ADR-0004 D8). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../../../../contracts/package.json', import.meta.url));
const Ajv2020 = require('ajv/dist/2020.js').default;
const addFormats = require('ajv-formats').default;
const spec = JSON.parse(readFileSync(new URL('../../../../../contracts/dist/openapi.json', import.meta.url)));
const captures = JSON.parse(readFileSync(process.argv[2] ?? new URL('../../../target/contract-spike-responses.json', import.meta.url)));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema({ $id: 'hrm', components: spec.components });

function deref(value, section) {
  return value?.$ref ? spec.components[section][value.$ref.split('/').at(-1)] : value;
}

function check(response) {
  const op = Object.values(spec.paths).flatMap(path => Object.values(path))
    .find(candidate => candidate?.operationId === response.operationId);
  if (!op) return [`unknown operation ${response.operationId}`];
  const declared = deref(op.responses[String(response.status)], 'responses');
  if (!declared) return [`${response.operationId}: undeclared ${response.status}`];
  const errors = [];
  if (!/(^|,)\s*no-store\s*(,|$)/.test(response.cacheControl)) errors.push('Cache-Control must include no-store');
  if (response.dataSource) errors.push('live response must not carry the mock data-source header');
  if (response.status >= 400 && response.location) errors.push('problem response has Location');
  const location = deref(declared.headers?.Location, 'headers');
  if (location?.required && !response.location) errors.push('required Location absent');
  if (response.location && !location) errors.push('undeclared Location');
  if (response.location && location) {
    const schema = ajv.compile(location.schema);
    if (!schema(response.location)) errors.push(`Location: ${ajv.errorsText(schema.errors)}`);
  }
  const mediaType = response.contentType.split(';')[0];
  const media = declared.content?.[mediaType];
  if (!media) {
    if (Object.keys(declared.content ?? {}).length || mediaType || response.body)
      errors.push(`undeclared content type ${mediaType}`);
  } else {
    let body;
    try { body = JSON.parse(response.body); }
    catch { return [...errors, 'body is not JSON']; }
    const schema = JSON.parse(JSON.stringify(media.schema).replaceAll('"#/components/', '"hrm#/components/'));
    const validate = ajv.compile(schema);
    if (!validate(body)) errors.push(`body: ${ajv.errorsText(validate.errors)}`);
    if (response.status >= 400 && !declared['x-hrm-problem-codes']?.includes(body.code))
      errors.push(`undeclared problem code ${body.code}`);
  }
  return errors;
}

for (const [index, response] of captures.entries()) {
  const errors = check(response);
  if (errors.length) throw new Error(`response ${index}: ${errors.join('; ')}`);
}
const broken = structuredClone(captures.at(-1));
broken.body = JSON.stringify({ ...JSON.parse(broken.body), reasonCodes: null });
if (check(broken).length === 0) throw new Error('negative control was not rejected');
console.log(`PASS: ${captures.length} Spring responses conform; optional-null negative control rejected`);
