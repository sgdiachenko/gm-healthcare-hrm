# Web scaffold

Angular 22 standalone SPA. The live build calls the same-origin API; the mock build starts MSW and labels the screen **Mock data**. Mock responses do not prove persistence or authorization.

From the repository root, with Node 24.15+:

```sh
npm --prefix contracts ci
npm --prefix contracts run check
npm --prefix apps/web ci
npm --prefix apps/web run build
npm --prefix apps/web run build:mock
npm --prefix apps/web test -- --watch=false
```

Run `npm --prefix apps/web run start:mock` for the labelled mock. With Playwright Chromium installed, run `npm --prefix apps/web run test:browser-mock` while the mock server is listening on `127.0.0.1:4200`; the smoke checks the service worker response header.

The foundation GitHub Actions job runs this smoke with build caching disabled, which also checks that the generated client uses the web app's Angular runtime.

For a live local API, start `services/core-api/` and run `npm --prefix apps/web start`. The development proxy sends `/api/v1` to `http://127.0.0.1:8080`; production expects a same-origin reverse proxy. Each build and test copies the generated client and zod files from `contracts/generated/` into an ignored web build directory. This keeps Angular imports on the web app's single runtime copy; edit the contract source, never the copied files.
