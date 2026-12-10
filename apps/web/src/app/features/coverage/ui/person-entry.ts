import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PersonView } from '../shift-details-model';
import { Icon } from '../../../shared/ui/icon';
import { NameTip } from './name-tip';

/** One person of the Assigned or Candidates list, as received: role, reasons, hours and balance. Presentation only. */
@Component({
  selector: 'app-person-entry',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, NameTip],
  host: { class: 'who' },
  template: `
    <span class="top">
      <span class="nm">@if (person().warn) { <app-icon name="warning" /> }<span class="txt" [appNameTip]="person().name">{{ person().name }}</span></span>
      <span class="meta">{{ person().meta }}</span>
      @if (person().reasons; as reasons) { <span class="badge">{{ reasons.badge }}</span> }
    </span>
    @if (person().reasons; as reasons) {
      @for (text of reasons.texts; track text) { <span class="reason">{{ text }}</span> }
    }
    @if (person().hours; as hours) {
      <span class="hours" [class.over]="hours.over"><span><span class="sr">{{ hours.text }}</span><span aria-hidden="true">{{ hours.shown }}</span></span> <span>{{ hours.balance }}</span></span>
      <span class="bar" [class.full]="!hours.added" aria-hidden="true"><i [style.width.%]="hours.fill"></i><b [style.width.%]="hours.added"></b></span>
    }`,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: baseline; gap: 5px 8px; min-width: 0; flex: 1; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    /* Name, role and reason badge never wrap: the name is what gives way, with an ellipsis (SPEC-04-AC-377). */
    .top { display: flex; flex-basis: 100%; align-items: baseline; gap: 5px 8px; min-width: 0; }
    .nm { display: flex; flex: 0 1 auto; align-items: baseline; gap: 4px; min-width: 0; font-weight: 700; }
    .nm .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .meta { flex: none; color: #526176; font-size: 12px; line-height: 16px; white-space: nowrap; }
    .badge { flex: none; margin-left: auto; padding: 1px 7px; border-radius: 8px; background: #eaeef3; color: #334256; font-size: 12px; line-height: 16px; font-weight: 600; white-space: nowrap; }
    .reason { flex-basis: 100%; font-size: 12px; line-height: 16px; color: #526176; }
    .hours { position: relative; font-variant-numeric: tabular-nums; display: flex; flex-wrap: wrap; flex-basis: 100%; gap: 0 12px; font-size: 12px; line-height: 16px; color: #526176; }
    /* The balance ("8 h left after this shift") stands at the right edge of the hours line (SPEC-04-AC-378). */
    .hours > span:last-child { margin-left: auto; text-align: right; }
    .hours.over > span:last-child { color: #b42318; font-weight: 600; }
    .nm app-icon { align-self: center; color: #b42318; }
    .hours.over + .bar b, .hours.over + .bar.full i { background: #b42318; }
    .bar { display: flex; flex-basis: 100%; height: 4px; border-radius: 2px; background: #e1e6ee; overflow: hidden; }
    .bar i { background: #7c95b8; }
    .bar b { background: #9db7de; }
  `,
})
export class PersonEntry {
  readonly person = input.required<PersonView>();
}
