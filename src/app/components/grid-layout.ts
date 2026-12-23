import type { GridLayout } from '../games/bonus/grid.js';

// How a CSS grid is laid out now, media queries applied; undefined when it isn't (no styles, hidden).
export function gridLayoutOf(grid: Element | null): GridLayout | undefined {
  if (!grid) return undefined;
  const { gridTemplateColumns, gridAutoFlow } = getComputedStyle(grid);
  if (!gridTemplateColumns || gridTemplateColumns === 'none') return undefined;
  return { columns: gridTemplateColumns.split(' ').length, byColumn: gridAutoFlow.startsWith('column') };
}
