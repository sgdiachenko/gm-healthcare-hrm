import { A11yModule } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { BusyLayer } from '../ui/busy-layer';
import { keepModalFocus } from '../ui/modal-focus';
import { Icon } from '../../../shared/ui/icon';
import { InlineMessage } from '../../../shared/ui/inline-message';
import { SupportReference } from '../ui/support-reference';
import { ConfirmController } from './confirm-controller';
import { COPY } from './confirm-copy';
import { WindowAction, windowView } from './confirm-states';
import { ConfirmTable } from './confirm-table';

/**
 * The review window: a modal dialog over the whole page with one layout for every state (SPEC-05-AC-38, AC-43, AC-75,
 * AC-83, AC-92–98, AC-104, AC-105, AC-115, AC-127, AC-138). The controller decides what happens; this shows it, keeps
 * the focus inside and gives it back.
 */
@Component({
  selector: 'app-confirm-window',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, BusyLayer, ConfirmTable, Icon, InlineMessage, SupportReference],
  host: {
    '(click)': 'outside($event)',
    '(mousedown)': 'pressed($event)',
    '(document:keydown.escape)': 'confirm.close()',
    '(window:beforeunload)': 'leaving($event)',
  },
  styleUrl: './confirm-window.css',
  template: `
    @if (view(); as v) {
      <div class="window" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body" cdkTrapFocus>
        <header>
          <h2 #heading id="confirm-title" tabindex="-1">{{ v.title }}</h2>
          <button type="button" class="x" aria-label="Close" [attr.aria-disabled]="v.busy ? 'true' : null" (click)="confirm.close()"><app-icon name="close" [size]="20" /></button>
        </header>
        <div class="area">
          <div class="scroll">
            <div class="body" id="confirm-body">
              @if (v.message; as message) {
                <app-inline-message [tone]="message.tone" [title]="message.title" [text]="message.text">
                  @if (message.traceId; as traceId) { <app-support-reference [traceId]="traceId" /> }
                </app-inline-message>
              }
              @if (v.reasons; as reasons) {
                <ul class="reasons">@for (reason of reasons; track reason.text) { <li><span class="tag">{{ reason.badge }}</span><span>{{ reason.text }}</span></li> }</ul>
              }
              <dl class="facts">
                @for (fact of v.facts; track fact.label) { <div><dt>{{ fact.label }}</dt><dd>{{ fact.value }}</dd></div> }
                @if (v.now; as now) { <div><dt>{{ nowLabel }}</dt><dd class="covered"><app-icon name="check" [size]="14" />{{ now }}</dd></div> }
              </dl>
              @if (v.table; as table) { <app-confirm-table [groups]="table" /> }
            </div>
            <footer>
              @for (action of v.actions; track action.id) {
                <button type="button" [class.primary]="action.id === 'confirm' || action.id === 'retry'" [disabled]="!!v.busy" (click)="run(action)">{{ action.label }}</button>
              }
            </footer>
          </div>
          @if (v.busy; as busy) { <app-busy-layer [text]="busy.text" [noticesSlowness]="busy.noticesSlowness" /> }
        </div>
      </div>
    }`,
})
export class ConfirmWindow {
  protected readonly confirm = inject(ConfirmController);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  protected readonly view = computed(() => { const state = this.confirm.state(); return state.kind === 'closed' ? undefined : windowView(state); });
  protected readonly nowLabel = COPY.facts.now;
  constructor() {
    keepModalFocus({ heading: () => this.heading()?.nativeElement, state: () => this.confirm.state(), committed: () => this.confirm.committed() });
  }

  protected run(action: WindowAction): void {
    if (action.id === 'confirm') this.confirm.confirm();
    else if (action.id === 'retry') this.confirm.tryAgain();
    else this.confirm.close();
  }

  /** Pressing on the scrim would move the focus out of the window, which a busy window keeps (AC-43). */
  protected pressed(event: Event): void {
    if (event.target === this.host) event.preventDefault();
  }

  /** A click on the scrim, not inside the window. */
  protected outside(event: Event): void {
    if (event.target === this.host) this.confirm.close();
  }

  /** The browser asks before the page is left while a write is in flight (AC-43). */
  protected leaving(event: Event): void {
    if (this.confirm.writing()) event.preventDefault();
  }
}
