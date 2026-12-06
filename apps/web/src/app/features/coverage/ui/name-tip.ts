import { Directive, ElementRef, inject } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';

/**
 * Shows the full text of a one-line, ellipsis-truncated name in a Material tooltip at once, and only when the text is
 * truncated. The full name stays in the DOM text for assistive technology (SPEC-04-AC-377).
 */
@Directive({
  selector: '[appNameTip]',
  hostDirectives: [{ directive: MatTooltip, inputs: ['matTooltip: appNameTip'] }],
  host: { '(pointerenter)': 'check()' },
})
export class NameTip {
  private readonly tip = inject(MatTooltip);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    this.tip.showDelay = 0;
    this.tip.hideDelay = 0;
    this.tip.position = 'above';
  }

  /** Runs on `pointerenter`, which comes before the `mouseenter` the tooltip itself waits for. */
  protected check(): void {
    const element = this.host.nativeElement;
    this.tip.disabled = element.scrollWidth <= element.clientWidth;
  }
}
