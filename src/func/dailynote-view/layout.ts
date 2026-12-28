export type AdaptiveGridMode = 'single' | 'columns' | 'grid';

export type AdaptiveGridLayout = {
    cols: number;
    rows: number;
    mode: AdaptiveGridMode;
    scrollable: boolean;
    gridTemplateColumns: string;
    gridTemplateRows: string;
    cellW: number;
    cellH: number;
}

export const GRID_GAP_PX = 10;

/**
 * Unified adaptive layout rule:
 * 1. Width-first: place up to floor((availW + gap) / (minW + gap)) columns.
 *    If all N cards fit in 1 row at >= minW each, render horizontal columns at 100% height.
 *    Otherwise wrap into a grid of `cols` columns.
 * 2. Height protection: if equal row height >= minH, fill 100% viewport height with no outer scroll.
 *    Otherwise lock each row to `minH` and let the grid container scroll vertically.
 */
export function computeAdaptiveGrid(
    count: number,
    availW: number,
    availH: number,
    minW: number,
    minH: number,
    gap = GRID_GAP_PX,
): AdaptiveGridLayout {
    const safeW = Math.max(200, availW);
    const safeH = Math.max(180, availH);
    const safeMinW = Math.max(180, minW);
    const safeMinH = Math.max(140, minH);

    if (count <= 1) {
        return {
            cols: 1,
            rows: 1,
            mode: 'single',
            scrollable: false,
            gridTemplateColumns: 'minmax(0, 1fr)',
            gridTemplateRows: 'minmax(0, 1fr)',
            cellW: Math.round(safeW),
            cellH: Math.round(safeH),
        };
    }

    const maxFitCols = Math.max(1, Math.floor((safeW + gap) / (safeMinW + gap)));
    const cols = Math.min(count, maxFitCols);
    const rows = Math.ceil(count / cols);
    const isColumns = rows === 1;

    const naturalRowH = (safeH - (rows - 1) * gap) / rows;
    const scrollable = naturalRowH < safeMinH;

    const cellW = Math.round((safeW - (cols - 1) * gap) / cols);
    const cellH = Math.round(scrollable ? safeMinH : naturalRowH);

    return {
        cols,
        rows,
        mode: isColumns ? 'columns' : 'grid',
        scrollable,
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: scrollable
            ? `repeat(${rows}, ${Math.round(safeMinH)}px)`
            : `repeat(${rows}, minmax(0, 1fr))`,
        cellW,
        cellH,
    };
}
