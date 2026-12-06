import { GridItem, moveFocus } from './grid-nav';

const items: GridItem[] = [
  { id: 'e0', row: 0, col: 0 }, { id: 'e2', row: 0, col: 2 }, { id: 'e2b', row: 0, col: 2 },
  { id: 'l1', row: 1, col: 1 },
  { id: 'n0', row: 2, col: 0 }, { id: 'n6', row: 2, col: 6 },
];

describe('week grid keyboard model', () => {
  it('moves left and right inside the row and stops at its ends (AC-175)', () => {
    expect(moveFocus(items, 'e0', 'ArrowRight')).toBe('e2');
    expect(moveFocus(items, 'e2', 'ArrowRight')).toBe('e2b');
    expect(moveFocus(items, 'e2b', 'ArrowRight')).toBe('e2b');
    expect(moveFocus(items, 'e0', 'ArrowLeft')).toBe('e0');
    expect(moveFocus(items, 'n6', 'ArrowLeft')).toBe('n0');
  });

  it('moves up and down to the nearest column of the next row with an element, skipping nothing it can reach (AC-175)', () => {
    expect(moveFocus(items, 'e2', 'ArrowDown')).toBe('l1');
    expect(moveFocus(items, 'l1', 'ArrowDown')).toBe('n0');
    expect(moveFocus(items, 'n6', 'ArrowUp')).toBe('l1');
    expect(moveFocus(items, 'e0', 'ArrowUp')).toBe('e0');
    expect(moveFocus(items, 'n0', 'ArrowDown')).toBe('n0');
  });

  it('jumps to the first or last element of the row with Home and End (AC-176)', () => {
    expect(moveFocus(items, 'e2', 'Home')).toBe('e0');
    expect(moveFocus(items, 'e0', 'End')).toBe('e2b');
  });

  it('falls back to the first element when the focused one is gone', () => {
    expect(moveFocus(items, 'missing', 'ArrowRight')).toBe('e0');
  });
});
