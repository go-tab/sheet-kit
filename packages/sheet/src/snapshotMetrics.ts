/**
 * 快照 sheet 尺寸度量：按已用区域（cellData + mergeData）与行列宽高一档计算内容宽高。
 *
 * 只读快照数据，不测量 DOM：供适配宽度缩放与长页模式分节高度使用。
 * 隐藏行列（hd: 1）不计入内容尺寸，与引擎渲染口径一致。
 */

interface RowColSize {
    w?: number;
    h?: number;
    hd?: number;
}

interface SheetLike {
    cellData?: Record<string, Record<string, unknown>>;
    mergeData?: Array<{ startRow: number; endRow: number; startColumn: number; endColumn: number }>;
    columnData?: Record<string, RowColSize>;
    rowData?: Record<string, RowColSize>;
    defaultColumnWidth?: number;
    defaultRowHeight?: number;
}

export interface ContentSize {
    width: number;
    height: number;
}

const asSheet = (sheet: unknown): SheetLike | null =>
    sheet && typeof sheet === 'object' ? (sheet as SheetLike) : null;

/** 已用区域的最大行/列下标（含合并范围末端） */
const usedBounds = (sheet: SheetLike): { maxRow: number; maxCol: number } => {
    let maxRow = -1;
    let maxCol = -1;
    for (const [rowKey, cols] of Object.entries(sheet.cellData ?? {})) {
        const row = Number(rowKey);
        if (!Number.isFinite(row)) continue;
        for (const colKey of Object.keys(cols ?? {})) {
            const col = Number(colKey);
            if (!Number.isFinite(col)) continue;
            if (row > maxRow) maxRow = row;
            if (col > maxCol) maxCol = col;
        }
    }
    for (const m of sheet.mergeData ?? []) {
        if (m.endRow > maxRow) maxRow = m.endRow;
        if (m.endColumn > maxCol) maxCol = m.endColumn;
    }
    return { maxRow, maxCol };
};

/** 内容宽高（像素）：逐列/逐行累加显式宽高，缺省用 sheet 默认档；空表返回 0 */
export function sheetContentSize(sheet: unknown): ContentSize {
    const s = asSheet(sheet);
    if (!s) return { width: 0, height: 0 };
    const { maxRow, maxCol } = usedBounds(s);
    if (maxRow < 0 || maxCol < 0) return { width: 0, height: 0 };
    const defaultWidth = s.defaultColumnWidth ?? 88;
    const defaultHeight = s.defaultRowHeight ?? 24;
    let width = 0;
    for (let c = 0; c <= maxCol; c++) {
        const col = s.columnData?.[String(c)];
        if (col?.hd === 1) continue;
        width += col?.w ?? defaultWidth;
    }
    let height = 0;
    for (let r = 0; r <= maxRow; r++) {
        const row = s.rowData?.[String(r)];
        if (row?.hd === 1) continue;
        height += row?.h ?? defaultHeight;
    }
    return { width, height };
}

/** 适配宽度缩放比：容器宽 / 内容宽，夹在 [0.25, 2]；内容或容器无效时返回 1 */
export function fitWidthZoom(sheet: unknown, containerWidth: number, headersWidth = 0): number {
    const { width } = sheetContentSize(sheet);
    const available = containerWidth - headersWidth;
    if (width <= 0 || available <= 0) return 1;
    const ratio = available / width;
    return Math.min(Math.max(ratio, 0.25), 2);
}