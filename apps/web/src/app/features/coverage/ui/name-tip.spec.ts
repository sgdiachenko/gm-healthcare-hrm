import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatTooltip } from '@angular/material/tooltip';
import { NameTip } from './name-tip';

@Component({ imports: [NameTip], template: `<span class="txt" appNameTip="Maximiliane Schulte-Bergmannshoff">Maximiliane Schulte-Bergmannshoff</span>` })
class Host {}

describe('NameTip (SPEC-04-AC-377)', () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const element = fixture.nativeElement.querySelector('.txt') as HTMLElement;
    const tip = fixture.debugElement.query((node) => node.nativeElement === element).injector.get(MatTooltip);
    return { element, tip };
  }
  const size = (element: HTMLElement, scroll: number, client: number) => {
    Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
  };

  it('shows the full name at once, with no delay, and only for a truncated name', () => {
    const { element, tip } = setup();
    expect(tip.showDelay).toBe(0);
    expect(tip.message).toBe('Maximiliane Schulte-Bergmannshoff');
    size(element, 300, 120);
    element.dispatchEvent(new Event('pointerenter'));
    expect(tip.disabled).toBe(false);
    size(element, 100, 120);
    element.dispatchEvent(new Event('pointerenter'));
    expect(tip.disabled).toBe(true);
  });
});
