import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthSession } from './auth-session';

export const authBoundaryInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/v1/') || request.url.startsWith('/api/v1/auth/')) return next(request);
  const auth = inject(AuthSession);
  return next(request).pipe(catchError((error: unknown) => {
    if (error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403)) {
      auth.handleProtectedError(error);
    }
    return throwError(() => error);
  }));
};
