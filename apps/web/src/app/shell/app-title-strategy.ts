import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const APP_NAME = 'GM HWM';

/** One title rule for every page: `{title} - GM HWM`, or `GM HWM` when the route has no title. */
@Injectable({ providedIn: 'root' })
export class AppTitleStrategy extends TitleStrategy {
  private readonly document = inject(Title);
  /** The current route title for the shell header; empty when the route has none. */
  readonly pageTitle = signal('');

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot)?.trim() ?? '';
    this.pageTitle.set(title);
    this.document.setTitle(title ? `${title} - ${APP_NAME}` : APP_NAME);
  }
}
