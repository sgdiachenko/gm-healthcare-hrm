import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CoverageController } from './coverage-controller';
import { timeStatement } from './format';
import { PHONE_CLOSING, PHONE_COPY, PhoneCard, phoneCards } from './phone-model';
import { queryRegion } from './region-view';
import { DataRegion, RegionContent } from './ui/data-region';
import { Icon } from './ui/icon';
import { coverageOf } from './week-view';

/**
 * The phone overview (below 600 px): free slots, the week's shifts as expandable cards, over-limit marks, and one line
 * pointing to a tablet or computer. It reads shifts and workload only: no candidates, directory, hours or assignment
 * (SPEC-04-AC-97–101, AC-132, AC-133, AC-228, AC-243–246, AC-294–296, AC-300, AC-303, AC-362).
 */
@Component({
  selector: 'app-phone-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataRegion, Icon, RegionContent],
  template: `
    <section aria-labelledby="ph-title">
      <h2 id="ph-title" #heading tabindex="-1" class="sr">Shifts of the week</h2>
      <app-data-region [view]="plan()" [copy]="copy" [focusTo]="heading" (retry)="retry()">
        <ng-template [appRegionContent]="plan()">
          @if (cards().length === 0) {
            <div class="warn" role="status"><app-icon name="warning" [size]="20" /><div><p>Shifts for this week are not planned yet, so coverage is unknown.</p>
              <button class="cv-btn" type="button" (click)="previousWeek()">Previous week</button></div></div>
          } @else {
            <p class="free"><strong>{{ free() }} free {{ free() === 1 ? 'slot' : 'slots' }}</strong><span class="time">{{ statement() }}</span></p>
            @if (overUnknown()) {
              <p class="info"><app-icon name="warning" /> Over-limit information is not loaded. <button class="cv-btn" type="button" (click)="reloadWorkload()">Retry</button></p>
            }
            <ul class="cards">
              @for (card of cards(); track card.id) {
                <li class="card" [class.gap]="card.gap > 0">
                  <button type="button" class="head" [attr.aria-expanded]="card.open" (click)="toggle(card)">
                    <span class="line"><strong>{{ card.day }}</strong> {{ card.time }}@if (card.end) { <span class="end"> · {{ card.end }}</span> }</span>
                    <span class="line">{{ card.headcount }} ·
                      @if (card.gap > 0) { <app-icon name="warning" [size]="14" /> Gap {{ card.gap }} } @else { <app-icon name="check" [size]="14" /> Covered }
                      @if (card.overCount > 0) { <span class="over"><app-icon name="warning" [size]="14" /><span class="sr">{{ card.overCount }} over limit</span></span> }</span>
                    <app-icon [name]="card.open ? 'up' : 'down'" />
                  </button>
                  @if (card.open) {
                    <div class="detail">
                      @if (card.gap > 0) { <p>{{ card.gap }} free {{ card.gap === 1 ? 'slot' : 'slots' }}</p> }
                      <ul class="names">@for (name of card.names; track name.id) {
                        <li [class.over]="name.over">@if (name.over) { <app-icon name="warning" [size]="14" /> }{{ name.displayName }}@if (name.over) { · over limit }</li>
                      }</ul>
                    </div>
                  }
                </li>
              }
            </ul>
          }
        </ng-template>
      </app-data-region>
      <p class="note">{{ closing }}</p>
    </section>`,
  styles: `
    :host { display: block; font-size: 14px; line-height: 20px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .free { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; margin: 12px 0; padding: 10px 12px; border: 1px solid #d5dce5; border-radius: 8px; background: #fff; font-size: 16px; line-height: 24px; }
    .time { font-size: 12px; line-height: 16px; color: #526176; }
    .info { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 8px; color: #5c3d00; }
    .warn { display: flex; gap: 10px; margin: 12px 0; padding: 12px; border: 1px solid #e0c58a; border-radius: 8px; background: #fff7e6; color: #5c3d00; }
    .warn p { margin: 0 0 8px; }
    .cards { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .card { border: 1px solid #d3dce7; border-radius: 8px; background: #fff; }
    .card.gap { border-style: dashed; border-color: #a35f00; background: #fdf6ec; }
    .head { display: grid; grid-template-columns: minmax(0, 1fr) auto 16px; align-items: center; gap: 2px 12px; width: 100%; min-height: 60px; padding: 10px 12px; border: 0; background: transparent; color: inherit; text-align: left; }
    .line { display: block; overflow-wrap: anywhere; }
    .line strong { display: block; }
    .head .line:nth-child(2) { text-align: right; font-weight: 700; color: #1d7050; }
    .card.gap .head .line:nth-child(2) { color: #7a4600; }
    .end { color: #526176; }
    .over { display: inline-flex; align-items: center; gap: 2px; margin-left: 6px; color: #8a2a00; font-weight: 600; }
    .detail { padding: 0 12px 12px; }
    .detail p { margin: 0 0 6px; font-weight: 600; }
    .names { display: grid; margin: 0; padding: 0; list-style: none; }
    .names li { display: flex; align-items: center; gap: 4px; padding: 6px 0; border-bottom: 1px solid #efe6d8; font-weight: 600; overflow-wrap: anywhere; }
    .names li.over { color: #8a2a00; font-weight: 600; }
    .note { margin: 16px 0 0; color: #526176; }
  `,
})
export class PhoneOverview {
  private readonly coverage = inject(CoverageController);
  protected readonly copy = PHONE_COPY;
  protected readonly closing = PHONE_CLOSING;

  protected readonly plan = computed(() => queryRegion(this.coverage.shifts));
  protected readonly cards = computed(() => phoneCards(this.plan().data ?? [], this.coverage.over(), this.coverage.shift()?.id));
  protected readonly free = computed(() => coverageOf(this.plan().data ?? []).openPlaces);
  protected readonly statement = computed(() => timeStatement(this.coverage.week()));
  protected readonly overUnknown = computed(() => this.coverage.over() === undefined);

  /** Tapping the expanded shift collapses it and removes `shift` from the URL (AC-133). */
  protected toggle(card: PhoneCard): void { this.coverage.selectShift(card.open ? null : card.id); }
  protected previousWeek(): void { this.coverage.previousWeek(); }
  protected retry(): void { void this.coverage.shifts.refetch(); }
  protected reloadWorkload(): void { void this.coverage.workload.refetch(); }
}
