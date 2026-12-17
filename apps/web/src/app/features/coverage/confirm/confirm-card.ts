import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject, input, linkedSignal, output, untracked } from '@angular/core';
import { Icon } from '../../../shared/ui/icon';
import { COPY } from './confirm-copy';

/** How long a card takes to close and to open (SPEC-05-NFR-7). */
export const CARD_COLLAPSE_MS = 150;
export const CARD_EXPAND_MS = 200;
/** A closing card keeps its content a little longer than the animation, so that nothing vanishes under way. */
const REMOVE_AFTER_MS = CARD_COLLAPSE_MS + 50;

let nextId = 0;

/** What a card shows: the one figure and the name its actions are described by. */
export interface CardView { readonly before: string; readonly after: string; readonly name: string }
export interface CardCopy { readonly line: string; readonly clear: string; readonly review: string }

/**
 * The part of a candidate card that opens for the chosen candidate: what the shift would become, "Clear choice" and
 * "Review assignment" (SPEC-05-AC-84–87). It is open while it has an intent. A card opens after the one that is closing
 * has closed (AC-156, AC-157); a closing card keeps what it showed and takes no focus or click (AC-160, AC-162).
 */
@Component({
  selector: 'app-confirm-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: {
    '[style.--card-collapse]': `'${CARD_COLLAPSE_MS}ms'`,
    '[style.--card-expand]': `'${CARD_EXPAND_MS}ms'`,
    '[attr.inert]': "view() ? null : ''",
    '(transitionend)': 'transitioned($event)',
  },
  template: `
    @if (shown(); as s) {
      <div class="clip">
        <div class="part">
          <p class="line"><span class="label">{{ copy().line }}</span>&ngsp;<span class="value">{{ s.before }} → {{ s.after }}</span></p>
          <span [id]="nameId" hidden>{{ s.name }}</span>
          <div class="actions">
            <button type="button" class="clear" [attr.aria-describedby]="nameId" (click)="cleared.emit()"><app-icon name="close" [size]="14" />{{ copy().clear }}</button>
            <button type="button" class="review" [attr.aria-describedby]="nameId" (click)="review($event)">{{ copy().review }}</button>
          </div>
        </div>
      </div>
    }`,
  styles: `
    :host { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--card-collapse) ease; }
    :host(.open) { grid-template-rows: 1fr; transition-duration: var(--card-expand); }
    @media (prefers-reduced-motion: reduce) { :host { transition: none !important; } }
    /* "clip", not "hidden": focusing an action of a card that is still opening must not scroll it. The margin keeps the focus ring whole. */
    .clip { min-height: 0; overflow: clip; overflow-clip-margin: 4px; }
    .part { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #e1e6ee; }
    /* Aligned with the name: the radio mark (20 px) and its gap (10 px) stand before it. */
    .line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; margin: 0; padding-left: 30px; }
    .label { font-size: 12px; line-height: 16px; color: #526176; white-space: nowrap; }
    .value { font-size: 14px; line-height: 20px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .actions { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
    button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: var(--ctl, 32px); border: 0; border-radius: 6px; font-size: 14px; line-height: 20px; white-space: nowrap; cursor: pointer; }
    /* The ring of the card's actions: 2 px, 2 px away (SPEC-06-AC-137). */
    button:focus-visible { outline: 2px solid #175bb8; outline-offset: 2px; }
    .clear { padding: 0 8px; background: none; color: #124a96; font-weight: 500; }
    .review { padding: 6px 8px; background: #175bb8; color: #fff; font-weight: 600; box-shadow: 0 1px 2px rgba(23, 35, 52, .16); }
  `,
})
export class ConfirmCard {
  /** What can be reviewed, when this card's entry is the chosen one; the card is open while it is set. */
  readonly view = input<CardView>();
  readonly copy = input<CardCopy>(COPY.panel);
  readonly cleared = output<void>();
  readonly reviewed = output<void>();
  protected readonly nameId = `confirm-card-name-${++nextId}`;
  private readonly open = computed(() => !!this.view());
  protected readonly shown = linkedSignal<CardView | undefined, CardView | undefined>({
    source: this.view,
    computation: (view, previous) => view ?? previous?.value,
  });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private removal: ReturnType<typeof setTimeout> | undefined;
  private rendered = false;

  constructor() {
    // Imperative, because the delay depends on what the other cards look like at this moment, and both must change at once.
    afterRenderEffect({
      write: () => {
        const open = this.open();
        untracked(() => {
          // Open from its first render: the user is coming back to a choice made earlier, not making one.
          if (open && !this.rendered) this.appear();
          else if (open) this.expand();
          else this.collapse();
          this.rendered = true;
        });
      },
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.removal));
  }

  /** Opens as it was: no animation, and the list is not moved. */
  private appear(): void {
    this.host.style.transition = 'none';
    this.host.classList.add('open');
    void this.host.offsetHeight;
    this.host.style.transition = '';
  }

  private expand(): void {
    clearTimeout(this.removal);
    if (this.host.classList.contains('open')) return;
    const waits = [...this.host.ownerDocument.querySelectorAll('app-confirm-card')].some((other) => other !== this.host && other.getBoundingClientRect().height > 0.5);
    this.host.style.transitionDelay = waits ? 'var(--card-collapse)' : '';
    // The closed state has to be computed before the open one, else there is nothing to animate from.
    void this.host.offsetHeight;
    this.host.classList.add('open');
    // Without motion there is no end of a transition to wait for (AC-158).
    if (reducedMotion()) this.reveal();
  }

  private collapse(): void {
    if (!this.host.classList.contains('open')) return;
    this.host.style.transitionDelay = '';
    this.host.classList.remove('open');
    this.removal = setTimeout(() => this.shown.set(undefined), REMOVE_AFTER_MS);
  }

  /** Safari does not focus a clicked button; the window gives focus back to whatever had it when it opened (AC-75). */
  protected review(event: Event): void {
    (event.currentTarget as HTMLElement).focus();
    this.reviewed.emit();
  }

  protected transitioned(event: TransitionEvent): void {
    if (event.target === this.host && event.propertyName === 'grid-template-rows' && this.open()) this.reveal();
  }

  /** Scrolls the panel by the least distance that shows the whole card; its top, where the card is higher (AC-161). */
  private reveal(): void {
    // The candidate list's card and the panel's scroll region: neither is this component's own.
    const card = this.host.closest('.entry');
    const region = this.host.closest('[role=tabpanel]');
    if (!card || !region) return;
    const outer = region.getBoundingClientRect(), inner = card.getBoundingClientRect();
    const below = inner.bottom - outer.bottom;
    const distance = below > 0 ? Math.min(below, inner.top - outer.top) : Math.min(0, inner.top - outer.top);
    if (distance) region.scrollBy?.({ top: distance, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
}

const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
