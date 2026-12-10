import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, input, output } from '@angular/core';
import type { CandidateGroups, PersonView } from '../shift-details-model';
import { Icon } from '../../../shared/ui/icon';
import { PersonEntry } from './person-entry';

/**
 * The "Eligible" and "Excluded" groups. Eligible entries are radio choices only where choosing is possible; nothing is
 * preselected (SPEC-04-AC-261–268). What opens under an eligible entry is given by the caller (SPEC-05-AC-84).
 * Presentation only.
 */
@Component({
  selector: 'app-candidate-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, NgTemplateOutlet, PersonEntry],
  template: `
    @if (!searching() && groups().eligible.length === 0) {
      <div class="empty card"><p>No eligible candidates</p>
        @if (groups().excluded.length > 0) { <p class="why">Every employee of the department was checked. The reasons are below.</p> }</div>
    }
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
              <!-- Outside the label: what is in it is no part of the radio's name and does not act on it. -->
              @if (opened(); as part) { <ng-container [ngTemplateOutlet]="part" [ngTemplateOutletContext]="{ $implicit: person }" /> }
            </div>
          }
        </div>
      </section>
    }
    @if (searching() || groups().excluded.length > 0) {
      <section aria-labelledby="g-excluded"><h3 id="g-excluded">Excluded ({{ groups().excluded.length }})</h3>
        @if (searching() && groups().excluded.length === 0) { <p class="empty">No matches among excluded staff</p> }
        <div class="list flat">
          @for (person of groups().excluded; track person.id) {
            <div class="entry"><app-person-entry [person]="person" /></div>
          }
        </div>
      </section>
    }`,
  styles: `
    :host { display: block; }
    h3 { margin: 10px 0 8px; font-size: 12px; line-height: 16px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #526176; }
    .list { display: grid; gap: 8px; }
    .entry { min-width: 0; padding: 10px 12px; border: 1px solid #c5cdd8; border-radius: 8px; background: #fff; overflow-wrap: anywhere; }
    .entry.chosen { border: 2px solid #175bb8; padding: 9px 11px; }
    .pick { display: flex; gap: 10px; align-items: flex-start; cursor: pointer; }
    .pick input { display: grid; flex: none; place-content: center; width: 20px; height: 20px; margin: 1px 0 0; border: 2px solid #526176; border-radius: 50%; appearance: none; background: #fff; }
    .pick input:checked { border-color: #175bb8; }
    .pick input:checked::before { content: ''; width: 10px; height: 10px; border-radius: 50%; background: #175bb8; }
    .flat { gap: 0; }
    .flat .entry { padding: 12px 2px; border: 0; border-bottom: 1px solid #edf0f4; border-radius: 0; }
    .empty { margin: 8px 0; font-size: 12px; line-height: 16px; color: #526176; }
    .empty.card { padding: 18px 16px; border: 1px solid #e1e6ee; border-radius: 8px; background: #fff; color: #172334; text-align: center; font-size: 16px; line-height: 24px; font-weight: 700; }
    .card p { margin: 0; }
    .card .why { margin-top: 8px; font-size: 12px; line-height: 16px; font-weight: 400; color: #526176; }
  `,
})
export class CandidateList {
  readonly groups = input.required<CandidateGroups>();
  readonly searching = input(false);
  readonly selectable = input(false);
  readonly readOnly = input(false);
  readonly chosen = input<string | null>(null);
  readonly opened = input<TemplateRef<{ $implicit: PersonView }>>();
  readonly picked = output<PersonView>();
}
