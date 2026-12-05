import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { CandidateGroups, PersonView } from '../shift-details-model';
import { Icon } from './icon';
import { PersonEntry } from './person-entry';

/**
 * The "Eligible" and "Excluded" groups. Eligible entries are radio choices only where choosing is possible; nothing is
 * preselected and there is no assignment control (SPEC-04-AC-261–268). Presentation only.
 */
@Component({
  selector: 'app-candidate-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, PersonEntry],
  template: `
    @if (!searching() && groups().eligible.length === 0) { <p class="empty">No eligible candidates</p> }
    @if (searching() || groups().eligible.length > 0) {
      <section aria-labelledby="g-eligible"><h3 id="g-eligible">Eligible ({{ groups().eligible.length }})</h3>
        @if (searching() && groups().eligible.length === 0) { <p class="empty">No matches among eligible staff</p> }
        <div [attr.role]="selectable() ? 'radiogroup' : null" [attr.aria-labelledby]="selectable() ? 'g-eligible' : null" class="list">
          @for (person of groups().eligible; track person.id) {
            <div class="entry" [class.chosen]="chosen() === person.id">
              @if (selectable()) {
                <label class="pick"><input type="radio" name="candidate" [value]="person.id" [checked]="chosen() === person.id" (change)="picked.emit(person)" />
                  <app-person-entry [person]="person" /></label>
              } @else {
                <div class="pick">@if (readOnly()) { <app-icon name="lock" /> }<app-person-entry [person]="person" /></div>
              }
            </div>
          }
        </div>
      </section>
    }
    @if (searching() || groups().excluded.length > 0) {
      <section aria-labelledby="g-excluded"><h3 id="g-excluded">Excluded ({{ groups().excluded.length }})</h3>
        @if (searching() && groups().excluded.length === 0) { <p class="empty">No matches among excluded staff</p> }
        <div class="list">
          @for (person of groups().excluded; track person.id) {
            <div class="entry"><app-person-entry [person]="person" /></div>
          }
        </div>
      </section>
    }`,
  styles: `
    :host { display: block; }
    h3 { margin: 12px 0 4px; font-size: 14px; line-height: 20px; }
    .list { display: grid; gap: 6px; }
    .entry { padding: 8px 10px; border: 1px solid #d5dce5; border-radius: 6px; background: #fff; overflow-wrap: anywhere; }
    .entry.chosen { border: 2px solid #164f7b; padding: 7px 9px; }
    .pick { display: flex; gap: 8px; align-items: flex-start; cursor: pointer; }
    .pick input { margin-top: 3px; }
    .empty { margin: 8px 0; color: #526176; }
  `,
})
export class CandidateList {
  readonly groups = input.required<CandidateGroups>();
  readonly searching = input(false);
  readonly selectable = input(false);
  readonly readOnly = input(false);
  readonly chosen = input<string | null>(null);
  readonly picked = output<PersonView>();
}
