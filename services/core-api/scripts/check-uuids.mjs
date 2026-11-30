import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const roots = ['src/main/resources/db/seed', 'src/test'];
const anyUuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const validUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function files(path) {
  const result = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const file = join(path, entry.name);
    if (entry.isDirectory()) result.push(...await files(file));
    else result.push(file);
  }
  return result;
}

const invalid = [];
let count = 0;
for (const root of roots) {
  for (const file of await files(root)) {
    const content = await readFile(file, 'utf8');
    for (const literal of content.match(anyUuid) ?? []) {
      count++;
      if (!validUuid.test(literal)) invalid.push(`${file}: ${literal}`);
    }
  }
}

// AC-453 negative control: the legacy all-zero-version literal must be rejected.
if (validUuid.test('00000000-0000-0000-0000-000000000101')) {
  throw new Error('UUID negative control failed');
}
if (invalid.length) {
  throw new Error(`Non-RFC-9562 UUID literals:\n${invalid.join('\n')}`);
}
console.log(`Checked ${count} UUID literals; RFC 9562 negative control passed.`);
