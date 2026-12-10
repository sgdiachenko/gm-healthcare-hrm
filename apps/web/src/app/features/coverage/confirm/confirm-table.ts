import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { COPY } from './confirm-copy';
import type { TableGroup } from './confirm-model';

/** The Before and After table of the window (SPEC-05-AC-100, AC-101, AC-103). Presentation only. */
@Component({
  selector: 'app-confirm-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'table', 'aria-label': 'Before and after' },
  template: `
    <div role="rowgroup"><div class="row head" role="row">
      <span role="columnheader"><span class="sr">Figure</span></span><span role="columnheader">{{ copy.before }}</span><span aria-hidden="true"></span><span role="columnheader">{{ copy.after }}</span>
    </div></div>
    @for (group of groups(); track $index) {
      <div role="rowgroup">
        <div role="row"><span class="group" role="columnheader" aria-colspan="3">{{ group.heading }}</span></div>
        @for (row of group.rows; track row.label) {
          <div class="row" role="row">
            <span class="label" role="rowheader">{{ row.label }}@if (row.updated) {<span class="tag">{{ copy.updated }}</span>}</span>
            <span class="before" role="cell">{{ row.before }}</span>
            <span class="arrow" aria-hidden="true">→</span>
            <span class="after" role="cell">{{ row.after }}</span>
          </div>
        }
      </div>
    }`,
  styles: `
    :host { display: block; padding: 0 14px 6px; border: 1px solid #e1e6ee; border-radius: 8px; background: #fcfdfe; font-variant-numeric: tabular-nums; }
    .row { display: grid; grid-template-columns: minmax(0, 1fr) 92px 16px 92px; column-gap: 8px; align-items: baseline; padding: 6px 0; font-size: 13px; line-height: 18px; }
    .head { padding: 8px 0 6px; font-size: 12px; line-height: 16px; font-weight: 600; color: #526176; }
    .group { display: block; padding: 10px 0 2px; border-top: 1px solid #edf0f4; font-size: 12px; line-height: 16px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #526176; overflow-wrap: anywhere; }
    .label { min-width: 0; overflow-wrap: anywhere; }
    .before { color: #334256; white-space: nowrap; }
    .arrow { color: #526176; }
    .after { font-weight: 600; color: #172334; white-space: nowrap; }
    .tag { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 8px; background: #fbebd5; color: #7a4106; font-size: 12px; line-height: 16px; font-weight: 600; white-space: nowrap; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  `,
})
export class ConfirmTable {
  readonly groups = input.required<readonly TableGroup[]>();
  protected readonly copy = COPY.table;
}
