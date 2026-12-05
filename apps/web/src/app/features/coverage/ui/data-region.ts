import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Directive, Injector, TemplateRef, computed, contentChild, inject, input, output } from '@angular/core';
import type { RegionCopy, RegionView } from '../region-view';
import { keepFocusAfter } from './focus';
import { RegionState } from './region-state';

/** The content of a ready region; it is created only while the region is ready and receives the region's data. */
@Directive({ selector: 'ng-template[appRegionContent]' })
export class RegionContent<T> {
  /** The region again, only to type the template variable. */
  readonly appRegionContent = input.required<RegionView<T>>();
  readonly template = inject<TemplateRef<{ $implicit: T }>>(TemplateRef);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the signature is what Angular type checks against
  static ngTemplateContextGuard<T>(_directive: RegionContent<T>, context: unknown): context is { $implicit: T } {
    return true;
  }
}

/**
 * One data region: loading, failure, data-changed and "possibly out of date" around the ready content, with the user's
 * retry and the focus that follows it (SPEC-04-AC-102–106, AC-229–231, AC-237). A region without content shows only
 * its states, beside content its parent keeps on screen.
 */
@Component({
  selector: 'app-data-region',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RegionState],
  template: `
    @switch (view().status) {
      @case ('loading') { <app-region-state kind="loading" [title]="copy().loading ?? ''" /> }
      @case ('error') { <app-region-state kind="alert" [title]="failure().title" [explanation]="failure().explanation" [reference]="view().reference" (action)="again()" /> }
      @case ('changed') { <app-region-state kind="alert" [title]="copy().changed?.title ?? ''" [explanation]="copy().changed?.explanation ?? ''" actionLabel="Reload" (action)="again()" /> }
      @default {
        @if (view().stale && copy().stale; as stale) { <app-region-state kind="stale" [title]="stale" (action)="again()" /> }
        @if (content(); as ready) { <ng-container *ngTemplateOutlet="ready.template; context: context()" /> }
      }
    }`,
  styles: ':host { display: contents; }',
})
export class DataRegion<T = undefined> {
  readonly view = input.required<RegionView<T>>();
  readonly copy = input.required<RegionCopy>();
  /** The region heading: where focus goes when the retry control disappears (AC-230). */
  readonly focusTo = input<HTMLElement | undefined>(undefined);
  readonly retry = output<void>();
  protected readonly content = contentChild<RegionContent<T>>(RegionContent);
  protected readonly context = computed(() => ({ $implicit: this.view().data as T }));
  protected readonly failure = computed(() => (this.view().notInMock && this.copy().notInMock) || this.copy().error);
  private readonly injector = inject(Injector);

  protected again(): void {
    this.retry.emit();
    keepFocusAfter(() => this.focusTo(), this.injector);
  }
}
