import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, input, output } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { Viewport } from '../../../shared/layout/viewport';

/**
 * The modal overlay drawer (600–1279 px): 420 px wide at 1024–1279, 560 px (or the viewport) below, at the right edge over
 * a scrim; focus moves to the projected `[data-panel-title]`, Tab stays inside, Escape and the scrim close it (SPEC-04-AC-88,
 * AC-188–192). The page keeps the content behind it inert.
 */
@Component({
  selector: 'app-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule],
  host: { '(keydown.escape)': 'closed.emit()' },
  template: `
    <div class="scrim" aria-hidden="true" (click)="closed.emit()"></div>
    <aside class="sheet" role="dialog" aria-modal="true" [attr.aria-labelledby]="labelledBy()" cdkTrapFocus [style.width.px]="width()"><ng-content /></aside>`,
  styles: `
    :host { position: fixed; inset: 0; z-index: 40; display: flex; justify-content: flex-end; }
    .scrim { position: absolute; inset: 0; background: rgba(23, 35, 52, .45); }
    .sheet { position: relative; display: flex; flex-direction: column; max-width: 100%; height: 100%; background: #fff; box-shadow: -8px 0 24px rgba(23, 35, 52, .25); }
  `,
})
export class Drawer {
  readonly labelledBy = input('panel-title');
  readonly closed = output<void>();
  private readonly vp = inject(Viewport);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly width = computed(() => Math.min(this.vp.width(), this.vp.layout() === 'compact' ? 420 : 560));

  constructor() {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[data-panel-title]')?.focus());
  }
}
