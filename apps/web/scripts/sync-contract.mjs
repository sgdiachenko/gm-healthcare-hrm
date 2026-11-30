import { cp, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../../../contracts/generated/', import.meta.url));
const target = fileURLToPath(new URL('../src/app/shared/api/generated/', import.meta.url));

try {
  await stat(new URL('../../../contracts/generated/client/hrm-api.ts', import.meta.url));
  await stat(new URL('../../../contracts/generated/zod/hrm-api.zod.ts', import.meta.url));
} catch {
  throw new Error('Generate the contract first: npm --prefix contracts run check');
}

await rm(target, { recursive: true, force: true });
await cp(source, target, { recursive: true });
console.log('Copied generated contract client into the web build tree.');
