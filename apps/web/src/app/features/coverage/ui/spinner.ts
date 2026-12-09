import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The 32 px spinner of the busy layer; it stands still when the system asks for reduced motion (SPEC-05-AC-128). */
@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: '',
  styles: `
    :host { display: block; width: 32px; height: 32px; border: 3px solid #c9d5e6; border-top-color: #175bb8; border-radius: 50%; }
    @media (prefers-reduced-motion: no-preference) { :host { animation: turn .9s linear infinite; } }
    @keyframes turn { to { transform: rotate(360deg); } }
  `,
})
export class Spinner {}
