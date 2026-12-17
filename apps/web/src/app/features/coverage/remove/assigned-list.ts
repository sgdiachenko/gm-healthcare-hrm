import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, input, output } from '@angular/core';
import type { PersonView } from '../shift-details-model';
import { PersonEntry } from '../ui/person-entry';
import { COPY } from './remove-copy';

/**
 * The entries of the Assigned tab: one radio group of cards for a manager who can remove (SPEC-06-AC-117, AC-118,
 * AC-134, AC-135), otherwise the same entries view-only. What opens under the chosen card is given by the caller
 * (AC-129). Presentation only.
 */
@Component({
  selector: 'app-assigned-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, PersonEntry],
  template: `
    @if (choosable()) {
      <div class="group list" role="radiogroup" [attr.aria-label]="label">
        @for (person of people(); track person.id) {
          <div class="entry card" [class.chosen]="chosen() === person.id">
            <label class="pick"><input type="radio" name="assigned" [value]="person.id" [checked]="chosen() === person.id" (change)="picked.emit(person)" />
              <app-person-entry [person]="person" /></label>
            <!-- Outside the label: what is in it is no part of the radio's name and does not act on it. -->
            @if (opened(); as part) { <ng-container [ngTemplateOutlet]="part" [ngTemplateOutletContext]="{ $implicit: person }" /> }
          </div>
        }
      </div>
    } @else {
      <ul class="group list flat">
        @for (person of people(); track person.id) { <li class="entry"><app-person-entry [person]="person" /></li> }
      </ul>
    }`,
  styles: `
    :host { display: block; }
    .group { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .entry { min-width: 0; overflow-wrap: anywhere; }
    .card { padding: 10px 12px; border: 1px solid #c5cdd8; border-radius: 8px; background: #fff; }
    .card.chosen { border: 2px solid #175bb8; padding: 9px 11px; }
    .pick { display: flex; gap: 10px; align-items: flex-start; cursor: pointer; }
    .pick input { display: grid; flex: none; place-content: center; width: 20px; height: 20px; margin: 1px 0 0; border: 2px solid #526176; border-radius: 50%; appearance: none; background: #fff; }
    .pick input:checked { border-color: #175bb8; }
    .pick input:checked::before { content: ''; width: 10px; height: 10px; border-radius: 50%; background: #175bb8; }
    .pick input:focus-visible, .card:has(input:focus-visible) { outline: 2px solid #175bb8; outline-offset: 2px; }
    .pick input:focus-visible { outline: none; }
    .flat { gap: 0; }
    .flat .entry { padding: 12px 2px; border-bottom: 1px solid #edf0f4; }
  `,
})
export class AssignedList {
  readonly people = input.required<readonly PersonView[]>();
  readonly choosable = input(false);
  readonly chosen = input<string | null>(null);
  readonly opened = input<TemplateRef<{ $implicit: PersonView }>>();
  readonly picked = output<PersonView>();
  protected readonly label = COPY.list.group;
}
