# Web application

Angular 22 standalone SPA. The live build calls the same-origin API; the mock build starts MSW and shows a short **Mock data** pill in the application header and on the sign-in screen (its tooltip and accessible name say the data is simulated); the live build shows no mode label. Mock responses do not prove persistence or authorization. The [root README](../../README.md#run-and-stop) lists the live demo users, password and full startup sequence.

From the repository root, with Node 24.15+:

```sh
npm --prefix contracts ci
npm --prefix contracts run check
npm --prefix apps/web ci
npm --prefix apps/web run typecheck
npm --prefix apps/web run lint
npm --prefix apps/web run build
npm --prefix apps/web run build:mock
npm --prefix apps/web test -- --watch=false
```

Run `npm --prefix apps/web run start:mock -- --host 127.0.0.1 --port 4200` for the labelled mock. With Playwright Chromium installed, run `npm --prefix apps/web run test:browser-mock` while the mock server is listening on `127.0.0.1:4200`; the smoke checks the service worker response header. With the live Angular build listening on port 4201, `test:browser-mock-errors` checks intercepted error states and `test:browser-live` checks the demo API on port 8080.

`/coverage` is the read-only shift coverage screen. With the live build on port 4201, `test:browser-coverage` runs its acceptance, volume and shell assertions on intercepted answers; with `start:mock`, `test:browser-coverage-mock`; with the Docker demo, `test:browser-coverage-live`. The mock answers only the department, week and shift that have contract examples (ICU, weeks of 30 November and 7 December 2026) and says so otherwise.

The foundation GitHub Actions job runs this smoke with build caching disabled, which also checks that the generated client uses the web app's Angular runtime.

For a live local API, start `services/core-api/` with the `demo` profile and run `npm --prefix apps/web run start -- --host 127.0.0.1 --port 4201`. The development proxy sends `/api/v1` to `http://127.0.0.1:8080`; production expects a same-origin reverse proxy. Each build and test copies the generated client and zod files from `contracts/generated/` into an ignored web build directory. This keeps Angular imports on the web app's single runtime copy; edit the contract source, never the copied files.
