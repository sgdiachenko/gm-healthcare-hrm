import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The semi-transparent layer with a spinner over a region that shows the kept week while the next one loads
 * (SPEC-04-AC-371). It is decorative: the announcement is the page's own status text, outside the inert regions.
 */
@Component({
  selector: 'app-refresh-layer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: '<span class="spin"></span>',
  styles: `
    :host { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; border-radius: 8px; background: rgba(245, 247, 250, .62); }
    .spin { width: 40px; height: 40px; border: 4px solid #c9d5e6; border-top-color: #175bb8; border-radius: 50%; }
    @media (prefers-reduced-motion: no-preference) { .spin { animation: turn .9s linear infinite; } }
    @keyframes turn { to { transform: rotate(360deg); } }
  `,
})
export class RefreshLayer {}
