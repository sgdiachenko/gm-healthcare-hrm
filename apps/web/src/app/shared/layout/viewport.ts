import { Injectable, computed, signal } from '@angular/core';

export type Layout = 'phone' | 'tablet' | 'compact' | 'wide';

/**
 * The viewport in CSS pixels. The only widths the views switch on are 600, 1024 and 1280 and the only height 700
 * (SPEC-03-AC-66); tests set the size with `set`.
 */
@Injectable({ providedIn: 'root' })
export class Viewport {
  readonly width = signal(typeof window === 'undefined' ? 1280 : window.innerWidth);
  readonly height = signal(typeof window === 'undefined' ? 800 : window.innerHeight);
  /** Below 600: phone overview; 600–1023: tablet; 1024–1279: compact desktop; 1280 and wider. */
  readonly layout = computed<Layout>(() => {
    const width = this.width();
    return width < 600 ? 'phone' : width < 1024 ? 'tablet' : width < 1280 ? 'compact' : 'wide';
  });
  readonly phone = computed(() => this.layout() === 'phone');
  /** Day and Week views are offered at 600–1023 (SPEC-04-AC-90, AC-128). */
  readonly dayViewOffered = computed(() => this.layout() === 'tablet');
  /** The panel is a modal drawer at 600–1279 and persistent from 1280 (AC-87, AC-88). */
  readonly drawer = computed(() => this.layout() === 'tablet' || this.layout() === 'compact');
  readonly short = computed(() => this.height() < 700);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => this.set(window.innerWidth, window.innerHeight));
    }
  }

  set(width: number, height: number): void {
    this.width.set(width);
    this.height.set(height);
  }
}
