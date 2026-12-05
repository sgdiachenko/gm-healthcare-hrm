import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** A search without a match: the query stays, with the way back to the full list (SPEC-04-AC-272, AC-364). */
@Component({
  selector: 'app-no-match',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'nomatch' },
  template: `<p>No one matches “{{ query() }}”</p><p class="why">Check the spelling or clear the search.</p><button class="cv-btn" type="button" (click)="cleared.emit()">Clear search</button>`,
  styles: `
    :host { display: grid; justify-items: start; gap: 4px; padding: 12px 0; }
    p { margin: 0; }
    .why { color: #526176; }
  `,
})
export class NoMatch {
  readonly query = input.required<string>();
  readonly cleared = output<void>();
}
