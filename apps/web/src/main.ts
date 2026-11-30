import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { environment } from './environments/environment';

if (environment.mock) {
  await import('./mock/bootstrap').then(({ bootstrapMock }) => bootstrapMock());
}

bootstrapApplication(App, appConfig).catch((err: unknown) => console.error(err));
