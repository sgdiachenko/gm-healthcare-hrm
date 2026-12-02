import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy } from '@angular/router';
import { provideHttpClient, withInterceptors, withXsrfConfiguration } from '@angular/common/http';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { authBoundaryInterceptor } from './shared/api/auth-boundary-interceptor';

import { routes } from './app.routes';
import { AppTitleStrategy } from './shell/app-title-strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useExisting: AppTitleStrategy },
    provideTanStackQuery(() => new QueryClient()),
    provideHttpClient(withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }), withInterceptors([authBoundaryInterceptor]))
  ]
};
