import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, output } from '@angular/core';
import { Icon } from '../../../shared/ui/icon';
import { Notifications } from '../ui/notifications';
import { COPY } from './confirm-copy';
import type { PreviewFigure } from './confirm-model';

/** The least height above the block that still shows a notification. */
const NOTIFICATION_ROOM_PX = 120;

/**
 * The panel's "If confirmed" block with the review action (SPEC-05-AC-84–87). It shows what it is given, and tells the
 * notifications how much room it takes at the bottom, so that none of them covers the action (AC-129, AC-144).
 */
@Component({
  selector: 'app-confirm-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="summary">
    <div class="head">
      <h3>{{ copy.heading }}</h3>
      <button type="button" class="clear" (click)="cleared.emit()"><app-icon name="close" [size]="14" />{{ copy.clear }}</button>
    </div>
    <dl>
      @for (figure of figures(); track $index) {
        <div><dt>{{ figure.label }}</dt><dd>@if (figure.before !== undefined) {{{ figure.before }} → }{{ figure.after }}</dd></div>
      }
    </dl>
    </div>
    <button type="button" class="review" (click)="reviewed.emit()">{{ copy.review(name()) }}</button>`,
  styles: `
    :host { display: flex; flex: none; flex-direction: column; gap: 12px; padding: 14px 16px 16px; border-top: 1px solid #e1e6ee; background: #f8fafc; }
    .summary { display: flex; flex-direction: column; gap: 8px; }
    .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: -6px -10px -6px 0; }
    h3 { margin: 0; font-size: 12px; line-height: 16px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #526176; }
    .clear { display: inline-flex; flex: none; align-items: center; gap: 6px; min-height: 32px; padding: 0 10px; border: 0; border-radius: 6px; background: none; color: #124a96; font-size: 14px; line-height: 20px; font-weight: 500; }
    dl { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px 12px; margin: 0; }
    dl div { min-width: 0; }
    dt { font-size: 12px; line-height: 16px; color: #526176; overflow-wrap: anywhere; }
    dd { margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .review { width: 100%; min-height: 44px; padding: 10px 16px; border: 0; border-radius: 6px; background: #175bb8; color: #fff; font-size: 14px; line-height: 20px; font-weight: 600; text-align: center; box-shadow: 0 1px 2px rgba(23, 35, 52, .16); overflow-wrap: anywhere; }
  `,
})
export class ConfirmPreview {
  readonly figures = input.required<readonly PreviewFigure[]>();
  readonly name = input.required<string>();
  readonly cleared = output<void>();
  readonly reviewed = output<void>();
  protected readonly copy = COPY.panel;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const floor = inject(Notifications).floor;
    // Above the block only while there is room for a notification there; else at the bottom of the screen.
    const measure = () => {
      const top = host.getBoundingClientRect().top;
      floor.set(top >= NOTIFICATION_ROOM_PX && top < window.innerHeight ? Math.round(window.innerHeight - top) : 0);
    };
    // A long name changes the height; the viewport and, on a short one, the page's scroll change the position.
    const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    afterNextRender(() => { resized?.observe(host); measure(); });
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });
    inject(DestroyRef).onDestroy(() => {
      resized?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
      floor.set(0);
    });
  }
}
