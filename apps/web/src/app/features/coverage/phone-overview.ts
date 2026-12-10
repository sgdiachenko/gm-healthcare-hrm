import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CoverageController } from './coverage-controller';
import { timeStatement } from './format';
import { PHONE_CLOSING, PHONE_COPY, PhoneCard, phoneCards } from './phone-model';
import { DataRegion, RegionContent } from './ui/data-region';
import { Icon } from '../../shared/ui/icon';
import { RefreshLayer } from './ui/refresh-layer';
import { coverageOf } from './week-view';

/**
 * The phone overview (below 600 px): free slots, the week's shifts as expandable cards, over-limit marks, and one line
 * pointing to a tablet or computer. It reads shifts and workload only: no candidates, directory, hours or assignment
 * (SPEC-04-AC-97–101, AC-132, AC-133, AC-228, AC-243–246, AC-294–296, AC-300, AC-303, AC-362).
 */
@Component({
  selector: 'app-phone-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataRegion, Icon, RefreshLayer, RegionContent],
  template: `
    <section aria-labelledby="ph-title">
      <h2 id="ph-title" #heading tabindex="-1" class="sr">Shifts of the week</h2>
      <app-data-region [view]="plan()" [copy]="copy" [focusTo]="heading" (retry)="retry()">
        <ng-template [appRegionContent]="plan()">
          @if (cards().length === 0) {
            <div class="warn" role="status"><app-icon name="warning" [size]="20" /><div><p>Shifts for this week are not planned yet, so coverage is unknown.</p>
              <button class="cv-btn cv-outline" type="button" (click)="previousWeek()">Previous week</button></div></div>
          } @else {
            <p class="free"><strong>{{ free() }} free {{ free() === 1 ? 'slot' : 'slots' }}</strong><span class="time">{{ statement() }}</span></p>
            @if (overUnknown()) {
              <p class="info"><app-icon name="warning" /> Over-limit information is not loaded. <button class="cv-btn" type="button" (click)="reloadWorkload()">Retry</button></p>
            }
            <ul class="cards">
              @for (card of cards(); track card.id) {
                <li class="card" [class.gap]="card.gap > 0">
                  <button type="button" class="head" [attr.aria-expanded]="card.open" (click)="toggle(card)">
                    <span class="what"><strong>{{ card.day }}</strong>&ngsp;<span class="when">{{ card.time }}@if (card.end) { · {{ card.end }}}</span></span>&ngsp;<span class="count">{{ card.headcount }}</span>&ngsp;<span class="state">@if (card.gap > 0) { <app-icon name="warning" [size]="14" /> Gap {{ card.gap }} } @else { <app-icon name="check" [size]="14" /> Covered }
                      @if (card.overCount > 0) { <span class="over"><app-icon name="warning" [size]="14" /><span class="sr">{{ card.overCount }} over limit</span></span> }</span>
                    <app-icon class="go" [name]="card.open ? 'down' : 'right'" />
                  </button>
                  @if (card.open) {
                    <div class="detail">
                      @if (card.gap > 0) { <p>{{ card.gap }} free {{ card.gap === 1 ? 'slot' : 'slots' }}</p> }
                      <ul class="names">@for (name of card.names; track name.id) {
                        <li [class.over]="name.over">@if (name.over) { <app-icon name="warning" [size]="14" /> }<span>{{ name.displayName }}</span>@if (name.over) {&ngsp;<span class="flag">over limit</span>}</li>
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
    </section>
    @if (refreshingVisible()) { <app-refresh-layer /> }`,
  styles: `
    :host { position: relative; display: block; font-size: 14px; line-height: 20px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .free { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; margin: 12px 0; padding: 10px 12px; border: 1px solid #e1e6ee; border-radius: 8px; background: #fff; font-size: 16px; line-height: 24px; }
    .time { font-size: 12px; line-height: 16px; color: #526176; }
    .info { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 8px; color: #5c3d00; }
    .warn { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 12px 0; padding: 18px 16px; border: 1px solid #b8762a; border-radius: 8px; background: #fdf6ec; text-align: center; }
    .warn > app-icon { color: #7a4106; }
    .warn p { margin: 0 0 8px; font-size: 16px; line-height: 24px; font-weight: 700; }
    .cards { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .card { border: 1px solid #e1e6ee; border-radius: 8px; background: #fff; }
    .card.gap { border-style: dashed; border-color: #b8762a; background: #fdf6ec; }
    .head { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 60px; padding: 8px 10px; border: 0; background: transparent; color: inherit; text-align: left; }
    .what { display: flex; flex: 1; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
    .when { font-size: 12px; line-height: 16px; color: #526176; }
    .count { font-size: 16px; line-height: 24px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .state { display: flex; flex-wrap: wrap; align-items: center; gap: 3px; min-width: 70px; font-size: 12px; line-height: 16px; font-weight: 600; color: #166b52; }
    .card.gap .state { color: #7a4106; }
    .go { flex: none; }
    .over { display: inline-flex; align-items: center; gap: 2px; margin-left: 6px; color: #b42318; font-weight: 600; }
    .detail { padding: 0 12px 12px; }
    .detail p { margin: 0 0 6px; padding: 8px 12px; border: 1px dashed #b8762a; border-radius: 8px; color: #7a4106; font-weight: 600; }
    .names { display: grid; margin: 0; padding: 0; list-style: none; }
    .names li { display: flex; align-items: center; gap: 4px; padding: 6px 0; border-bottom: 1px solid #edf0f4; font-weight: 600; overflow-wrap: anywhere; }
    .names li.over { color: #b42318; font-weight: 600; }
    .flag { margin-left: auto; padding-left: 8px; font-size: 12px; line-height: 16px; white-space: nowrap; }
    .note { margin: 16px 0 0; font-size: 12px; line-height: 16px; color: #526176; text-align: center; }
  `,
})
export class PhoneOverview {
  private readonly coverage = inject(CoverageController);
  protected readonly copy = PHONE_COPY;
  protected readonly closing = PHONE_CLOSING;

  protected readonly plan = this.coverage.plan;
  protected readonly cards = computed(() => phoneCards(this.plan().data ?? [], this.coverage.over(), this.coverage.shift()?.id));
  protected readonly free = computed(() => coverageOf(this.plan().data ?? []).openPlaces);
  protected readonly statement = computed(() => timeStatement(this.coverage.shownWeek()));
  protected readonly refreshingVisible = this.coverage.refreshingVisible;
  protected readonly overUnknown = computed(() => this.coverage.over() === undefined);

  /** Tapping the expanded shift collapses it and removes `shift` from the URL (AC-133). */
  protected toggle(card: PhoneCard): void {
    if (this.coverage.refreshing()) return;
    this.coverage.selectShift(card.open ? null : card.id);
  }
  protected previousWeek(): void { this.coverage.previousWeek(); }
  protected retry(): void { void this.coverage.shifts.refetch(); }
  protected reloadWorkload(): void { void this.coverage.workload.refetch(); }
}
