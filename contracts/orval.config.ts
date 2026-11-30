import { defineConfig } from 'orval';

// Input is the Redocly bundle (`npm run bundle` first) so orval, the mock and the tests read one parsed document.
// Generated output is git-ignored (plan D6); the web slice decides how apps/web consumes it.
// No TanStack hooks are generated: feature query files own the query keys (API design §6, ADR-0004).
export default defineConfig({
  client: {
    input: { target: './dist/openapi.json' },
    output: {
      target: './generated/client/hrm-api.ts',
      schemas: './generated/client/model',
      client: 'angular',
      mode: 'single',
      baseUrl: { getBaseUrlFromSpecification: true },
      clean: true,
    },
  },
  zod: {
    input: { target: './dist/openapi.json' },
    output: {
      target: './generated/zod/hrm-api.zod.ts',
      client: 'zod',
      mode: 'single',
      clean: true,
      override: {
        // zod objects stay non-strict so a compatible new response property does not break the client (plan D10).
        zod: { version: 4, generateEachHttpStatus: true, generateReusableSchemas: true },
      },
    },
  },
});
