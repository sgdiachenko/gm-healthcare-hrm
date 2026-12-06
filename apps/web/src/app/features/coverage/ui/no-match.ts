import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** A search without a match: the query stays, with the way back to the full list (SPEC-04-AC-272, AC-364). */
@Component({
  selector: 'app-no-match',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'nomatch' },
  template: `<p class="title">No one matches “{{ query() }}”</p><p class="why">Check the spelling or clear the search.</p><button class="cv-btn cv-outline" type="button" (click)="cleared.emit()">Clear search</button>`,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 4px 0; padding: 18px 16px; border: 1px solid #e1e6ee; border-radius: 8px; background: #fff; text-align: center; }
    p { margin: 0; overflow-wrap: anywhere; }
    .title { font-size: 16px; line-height: 24px; font-weight: 700; }
    .why { font-size: 12px; line-height: 16px; color: #526176; }
  `,
})
export class NoMatch {
  readonly query = input.required<string>();
  readonly cleared = output<void>();
}
