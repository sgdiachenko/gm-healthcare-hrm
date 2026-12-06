export interface GridItem { readonly id: string; readonly row: number; readonly col: number }
export type NavKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';

/**
 * Where arrow keys, Home and End move focus among the shift elements of the Week view grid (SPEC-04-AC-175, AC-176).
 * Items are in reading order; left and right stay in the row, up and down go to the nearest element of the next row
 * that has one, in the closest column; Home and End go to the first or last element of the row.
 */
export function moveFocus(items: readonly GridItem[], currentId: string, key: NavKey): string {
  const current = items.find((item) => item.id === currentId);
  if (!current) return items[0]?.id ?? currentId;
  const sameRow = items.filter((item) => item.row === current.row);
  const index = sameRow.indexOf(current);
  switch (key) {
    case 'Home': return sameRow[0]?.id ?? currentId;
    case 'End': return sameRow[sameRow.length - 1]?.id ?? currentId;
    case 'ArrowLeft': return sameRow[Math.max(0, index - 1)]?.id ?? currentId;
    case 'ArrowRight': return sameRow[Math.min(sameRow.length - 1, index + 1)]?.id ?? currentId;
    case 'ArrowUp':
    case 'ArrowDown': {
      const step = key === 'ArrowUp' ? -1 : 1;
      const rows = [...new Set(items.map((item) => item.row))].sort((a, b) => a - b);
      for (let r = rows.indexOf(current.row) + step; r >= 0 && r < rows.length; r += step) {
        const candidates = items.filter((item) => item.row === rows[r]);
        const nearest = candidates.reduce((best, item) => (Math.abs(item.col - current.col) < Math.abs(best.col - current.col) ? item : best));
        if (nearest) return nearest.id;
      }
      return currentId;
    }
  }
}
