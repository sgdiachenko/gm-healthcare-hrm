import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PersonView } from '../shift-details-model';
import { Icon } from './icon';

/** One person of the Assigned or Candidates list, as received: role, reasons, hours and balance. Presentation only. */
@Component({
  selector: 'app-person-entry',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { class: 'who' },
  template: `
    <span class="nm">@if (person().warn) { <app-icon name="warning" /> }{{ person().name }}</span>
    <span class="meta">{{ person().meta }}</span>
    @if (person().reasons; as reasons) {
      <span class="badge">{{ reasons.badge }}</span>
      @for (text of reasons.texts; track text) { <span class="reason">{{ text }}</span> }
    }
    @if (person().hours; as hours) {
      <span class="hours" [class.over]="hours.over"><span>{{ hours.text }}</span> <span>{{ hours.balance }}</span></span>
      <span class="bar" aria-hidden="true"><i [style.width.%]="hours.fill"></i></span>
    }`,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; min-width: 0; flex: 1; }
    .nm { display: flex; align-items: center; gap: 4px; font-weight: 700; }
    .meta { color: #526176; font-size: 12px; line-height: 16px; }
    .badge { padding: 0 8px; border-radius: 10px; background: #eceff3; font-size: 12px; line-height: 20px; font-weight: 600; }
    .reason { flex-basis: 100%; color: #6e1d17; }
    .hours { display: flex; flex-wrap: wrap; flex-basis: 100%; gap: 0 12px; font-size: 12px; line-height: 16px; color: #526176; }
    .hours.over { color: #8a2a00; font-weight: 600; }
    .bar { display: block; flex-basis: 100%; height: 4px; border-radius: 2px; background: #e3e9f0; overflow: hidden; }
    .bar i { display: block; height: 100%; background: #7b93b8; }
  `,
})
export class PersonEntry {
  readonly person = input.required<PersonView>();
}
