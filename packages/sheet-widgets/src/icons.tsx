import React from 'react';

/**
 * 文件类型图标真源：品牌化图形让格式一眼可辨（电子表格用 Excel 绿底白 X 标记），
 * 列表与卡片两种视图共用；后续新增文件格式在此登记一项即可。
 */

/** 电子表格：Excel 品牌绿 + 白色 X 笔划 */
const SpreadsheetMark: React.FC<{ size: number }> = ({ size }) => (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <rect width="48" height="48" rx="10" fill="#107C41" />
        <path d="M15 15l18 18M33 15L15 33" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
    </svg>
);

/** 未登记格式的兜底：中性折角文档图形 */
const GenericMark: React.FC<{ size: number }> = ({ size }) => (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path d="M10 4h20l10 10v28a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#E5E9F0" />
        <path d="M30 4l10 10H32a2 2 0 0 1-2-2V4z" fill="#B9C2D0" />
        <path d="M15 24h18M15 31h18M15 38h12" stroke="#8A94A6" strokeWidth="3" strokeLinecap="round" />
    </svg>
);

export const FileTypeIcon: React.FC<{ type: string; size?: number }> = ({ type, size = 20 }) =>
    type === 'spreadsheet' ? <SpreadsheetMark size={size} /> : <GenericMark size={size} />;

/** 类型列/卡片副标题的中文名 */
export function fileTypeLabel(type: string): string {
    return type === 'spreadsheet' ? '电子表格' : type;
}
