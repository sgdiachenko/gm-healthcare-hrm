import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icon } from './icon';

export type Tone = 'success' | 'information' | 'warning' | 'error';

/**
 * A message that is part of a window or region: it has no close control and no timer, and stays while its cause stays.
 * Warnings and errors interrupt, the others wait their turn (SPEC-05-AC-107–109). Content below the text is projected.
 */
@Component({
  selector: 'app-inline-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  // No `title` attribute on the host: a caller's `title="…"` sets the input, and the browser would also show it as a tooltip.
  host: { '[class]': 'tone()', '[attr.role]': 'role()', '[attr.title]': 'null' },
  template: `
    <app-icon [name]="icon()" [size]="18" />
    <div class="body"><b>{{ title() }}</b>@if (text()) { <span class="text">{{ text() }}</span> }<ng-content /></div>`,
  styles: `
    :host { display: flex; gap: 10px; padding: 12px 14px; border: 1px solid; border-radius: 8px; }
    :host(.success) { background: #eef8f3; border-color: #9fd0be; }
    :host(.information) { background: #f3f7fd; border-color: #c9d9f0; }
    :host(.warning) { background: #fdf6ec; border-color: #e3c49b; }
    :host(.error) { background: #fef3f2; border-color: #f5c2bd; }
    :host(.success) > app-icon { color: #166b52; }
    :host(.information) > app-icon { color: #175bb8; }
    :host(.warning) > app-icon { color: #7a4106; }
    :host(.error) > app-icon { color: #b42318; }
    .body { display: flex; flex-direction: column; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
    b { font-size: 14px; line-height: 20px; color: #172334; }
    .text { font-size: 13px; line-height: 18px; color: #334256; }
  `,
})
export class InlineMessage {
  readonly tone = input.required<Tone>();
  readonly title = input.required<string>();
  readonly text = input('');
  protected readonly role = computed(() => (this.tone() === 'warning' || this.tone() === 'error' ? 'alert' : 'status'));
  protected readonly icon = computed(() => (this.tone() === 'success' ? 'check' as const : this.tone() === 'information' ? 'info' as const : this.tone() === 'error' ? 'error' as const : 'warning' as const));
}
