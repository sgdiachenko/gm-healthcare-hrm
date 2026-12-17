import { A11yModule } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { Icon } from '../../../shared/ui/icon';
import { InlineMessage } from '../../../shared/ui/inline-message';
import { ConfirmTable } from '../confirm/confirm-table';
import { BusyLayer } from '../ui/busy-layer';
import { keepModalFocus } from '../ui/modal-focus';
import { SupportReference } from '../ui/support-reference';
import { ReasonSelect } from './reason-select';
import { RemoveController } from './remove-controller';
import { WindowAction, windowView } from './remove-states';

/**
 * The removal window: the component of the confirmation window with the reason selector in its body (SPEC-06-AC-140–-153).
 * The controller decides what happens; this shows it, keeps the focus inside and gives it back.
 */
@Component({
  selector: 'app-remove-window',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, BusyLayer, ConfirmTable, Icon, InlineMessage, ReasonSelect, SupportReference],
  host: {
    '(click)': 'outside($event)',
    '(mousedown)': 'pressed($event)',
    '(document:keydown.escape)': 'remove.close()',
    '(window:beforeunload)': 'leaving($event)',
  },
  styleUrl: '../confirm/confirm-window.css',
  template: `
    @if (view(); as v) {
      <div class="window" role="dialog" aria-modal="true" aria-labelledby="remove-title" aria-describedby="remove-body" cdkTrapFocus>
        <header>
          <h2 #heading id="remove-title" tabindex="-1">{{ v.title }}</h2>
          <button type="button" class="x" aria-label="Close" [attr.aria-disabled]="v.busy ? 'true' : null" (click)="remove.close()"><app-icon name="close" [size]="20" /></button>
        </header>
        <div class="area">
          <div class="scroll">
            <div class="body" id="remove-body">
              @if (v.message; as message) {
                <app-inline-message [tone]="message.tone === 'info' ? 'information' : message.tone" [title]="message.title" [text]="message.text">
                  @if (message.traceId; as traceId) { <app-support-reference [traceId]="traceId" /> }
                </app-inline-message>
              }
              <dl class="facts">
                @for (fact of v.facts; track fact.label) { <div><dt>{{ fact.label }}</dt><dd>{{ fact.value }}</dd></div> }
              </dl>
              @if (v.table; as table) { <app-confirm-table [groups]="table" /> }
              @if (v.selector; as selector) {
                <app-reason-select [value]="selector.chosen" [required]="selector.required" [hint]="selector.hint" [disabled]="!!v.busy" (chosen)="remove.chooseReason($event)" />
              }
            </div>
            <footer>
              @for (action of v.actions; track action.id) {
                <button type="button" [class.primary]="action.id === 'confirm' || action.id === 'retry'" [disabled]="!action.enabled || !!v.busy" (click)="run(action)">{{ action.label }}</button>
              }
            </footer>
          </div>
          @if (v.busy; as busy) { <app-busy-layer [text]="busy.text" [noticesSlowness]="busy.noticesSlowness" /> }
        </div>
      </div>
    }`,
})
export class RemoveWindow {
  protected readonly remove = inject(RemoveController);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  protected readonly view = computed(() => { const state = this.remove.state(); return state.kind === 'closed' ? undefined : windowView(state); });
  constructor() {
    keepModalFocus({ heading: () => this.heading()?.nativeElement, state: () => this.remove.state(), committed: () => this.remove.committed() });
  }

  protected run(action: WindowAction): void {
    if (action.id === 'confirm') this.remove.confirm();
    else if (action.id === 'retry') this.remove.tryAgain();
    else this.remove.close();
  }

  /** Pressing on the scrim would move the focus out of the window, which a busy window keeps. */
  protected pressed(event: Event): void {
    if (event.target === this.host) event.preventDefault();
  }

  /** A click on the scrim, not inside the window. */
  protected outside(event: Event): void {
    if (event.target === this.host) this.remove.close();
  }

  /** The browser asks before the page is left while a write is in flight. */
  protected leaving(event: Event): void {
    if (this.remove.writing()) event.preventDefault();
  }
}
