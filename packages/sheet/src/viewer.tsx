import { LogLevel, Univer, UniverInstanceType } from '@univerjs/core';
import { FUniver } from '@univerjs/core/facade';
import { defaultTheme } from '@univerjs/themes';
import type { FWorkbook, FWorksheet } from '@univerjs/sheets/facade';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import React from 'react';
import { createSheetPluginBundle, registerPlugins } from './plugins';
import { mergeLocales } from './locales';
import type { ViewerDisplayMode, WorkbookSnapshot } from './types';

// 中文语言包
import DesignZhCN from '@univerjs/design/locale/zh-CN';
import UIZhCN from '@univerjs/ui/locale/zh-CN';
import DocsUIZhCN from '@univerjs/docs-ui/locale/zh-CN';
import SheetsZhCN from '@univerjs/sheets/locale/zh-CN';
import SheetsUIZhCN from '@univerjs/sheets-ui/locale/zh-CN';
import SheetsNumfmtZhCN from '@univerjs/sheets-numfmt/locale/zh-CN';
import SheetsFormulaZhCN from '@univerjs/sheets-formula/locale/zh-CN';

import './style';

export interface UniverViewerCoreProps {
    /** 已发布版本的 Univer IWorkbookData 快照 */
    snapshot: WorkbookSnapshot;
    /**
     * 显示模式：
     * - tabs：Univer 原生底部 sheet 标签栏（默认，最贴近 Excel）
     * - paging：左右翻页按钮 + 当前 sheet 名/页码
     * - thumbnails：所有 sheet 以可点击卡片横向排列
     */
    displayMode?: ViewerDisplayMode;
    /** 是否显示行号列标；false 时更像纯页面展示 */
    showHeaders?: boolean;
}

interface UniverRuntime {
    univer: Univer;
    workbook: FWorkbook;
    disposeTimer: number | null;
}

/** 深拷贝快照并按 showHeaders 调整行号列标可见性 */
const processSnapshot = (snapshot: WorkbookSnapshot, showHeaders: boolean): WorkbookSnapshot => {
    if (!snapshot || typeof snapshot !== 'object') return snapshot;
    if (showHeaders) return snapshot;
    const clone = structuredClone(snapshot) as Record<string, unknown>;
    const sheets = clone.sheets as Record<string, Record<string, unknown>> | undefined;
    if (sheets) {
        for (const key of Object.keys(sheets)) {
            const sheet = sheets[key];
            if (sheet && typeof sheet === 'object') {
                if (sheet.rowHeader && typeof sheet.rowHeader === 'object') {
                    (sheet.rowHeader as Record<string, unknown>).hidden = true;
                }
                if (sheet.columnHeader && typeof sheet.columnHeader === 'object') {
                    (sheet.columnHeader as Record<string, unknown>).hidden = true;
                }
            }
        }
    }
    return clone;
};

/**
 * Univer 电子表格只读查看器。
 *
 * 纯引擎封装：不依赖 antd，翻页/缩略图导航使用原生 button + lucide 图标。
 * 与编辑器同引擎同快照：样式/合并/公式/冻结全保留。
 * 只读三重保障：不挂编辑类 UI 插件、facade setEditable(false)、隐藏 header/toolbar。
 */
const UniverViewerCore: React.FC<UniverViewerCoreProps> = ({
    snapshot,
    displayMode = 'tabs',
    showHeaders = true,
}) => {
    const containerRef = React.useRef<HTMLDivElement>(null);
    const runtimeRef = React.useRef<UniverRuntime | null>(null);
    const [initError, setInitError] = React.useState<string | null>(null);

    const [activeSheetIndex, setActiveSheetIndex] = React.useState(0);
    const [sheetCount, setSheetCount] = React.useState(0);
    const [sheetNames, setSheetNames] = React.useState<string[]>([]);

    const processedSnapshot = React.useMemo(
        () => processSnapshot(snapshot, showHeaders),
        [snapshot, showHeaders],
    );

    const syncSheets = React.useCallback(() => {
        const wb = runtimeRef.current?.workbook;
        if (!wb) return;
        const sheets = wb.getSheets() as FWorksheet[];
        setSheetCount(sheets.length);
        setSheetNames(sheets.map((s) => s.getSheetName()));
        const active = wb.getActiveSheet() as FWorksheet;
        const idx = sheets.findIndex((s) => s.getSheetId() === active.getSheetId());
        if (idx >= 0) setActiveSheetIndex(idx);
    }, []);

    React.useEffect(() => {
        const cleanup = () => {
            const rt = runtimeRef.current;
            if (!rt) return;
            rt.disposeTimer = window.setTimeout(() => {
                runtimeRef.current = null;
                try {
                    rt.univer.dispose();
                } catch {
                    // 忽略销毁错误
                }
            }, 0);
        };

        const existing = runtimeRef.current;
        if (existing) {
            if (existing.disposeTimer !== null) {
                window.clearTimeout(existing.disposeTimer);
                existing.disposeTimer = null;
            }
            syncSheets();
            return cleanup;
        }

        if (!containerRef.current) return;
        const container = containerRef.current;

        let univer: Univer | null = null;
        try {
            univer = new Univer({
                theme: defaultTheme,
                locale: 'zh-CN' as never,
                locales: {
                    'zh-CN': mergeLocales(
                        DesignZhCN,
                        UIZhCN,
                        DocsUIZhCN,
                        SheetsZhCN,
                        SheetsUIZhCN,
                        SheetsNumfmtZhCN,
                        SheetsFormulaZhCN,
                    ),
                } as never,
                logLevel: LogLevel.ERROR,
            });

            // 查看器插件链：去掉公式 UI（不需要编辑公式），隐藏 formulaBar
            const bundle = createSheetPluginBundle({
                container,
                ribbonCollapsed: false,
                numfmt: true,
                formula: true,       // 保留公式引擎（需要计算公式结果）
                docs: true,
                header: false,
                toolbar: false,
                sheetBar: displayMode === 'tabs',
                formulaBar: false,
            });
            registerPlugins(univer, bundle);

            univer.createUnit(UniverInstanceType.UNIVER_SHEET, processedSnapshot);
            const fWorkbook = FUniver.newAPI(univer).getActiveWorkbook();
            // 工作簿编辑权限点置否：双击/键入/粘贴等编辑命令被权限层拦截
            fWorkbook?.setEditable(false);
            runtimeRef.current = { univer, workbook: fWorkbook as FWorkbook, disposeTimer: null };
            syncSheets();
        } catch (err) {
            try {
                univer?.dispose();
            } catch {
                // 忽略销毁错误
            }
            runtimeRef.current = null;
            setInitError(err instanceof Error ? err.message : String(err));
            return;
        }

        return cleanup;
        // displayMode / showHeaders 变化时重挂载
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [processedSnapshot, displayMode]);

    const switchToSheet = React.useCallback((index: number) => {
        const wb = runtimeRef.current?.workbook;
        if (!wb) return;
        const sheets = wb.getSheets() as FWorksheet[];
        if (index >= 0 && index < sheets.length) {
            wb.setActiveSheet(sheets[index]);
            setActiveSheetIndex(index);
        }
    }, []);

    if (initError) {
        return (
            <div style={{ padding: 40, textAlign: 'center', color: '#666' }}>
                电子表格查看器初始化失败：{initError}
            </div>
        );
    }

    // 原生按钮样式（无 antd 依赖）
    const btnStyle: React.CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: 28,
        padding: '0 10px',
        border: '1px solid #d9d9d9',
        borderRadius: 6,
        background: '#fff',
        cursor: 'pointer',
        fontSize: 14,
        color: 'rgba(0,0,0,0.88)',
        transition: 'all 0.15s',
    };
    const btnDisabledStyle: React.CSSProperties = {
        ...btnStyle,
        cursor: 'not-allowed',
        opacity: 0.5,
        background: '#f5f5f5',
    };

    return (
        <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', flexDirection: 'column' }}>
            <div ref={containerRef} style={{ flex: 1, minHeight: 0, position: 'relative' }} />

            {/* 翻页模式：左右箭头 + 当前页指示（原生 button，无 antd） */}
            {displayMode === 'paging' && sheetCount > 1 && (
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 12,
                    padding: '8px 16px',
                    borderTop: '1px solid #f0f0f0',
                    background: '#fafafa',
                }}>
                    <button
                        style={activeSheetIndex === 0 ? btnDisabledStyle : btnStyle}
                        disabled={activeSheetIndex === 0}
                        onClick={() => switchToSheet(activeSheetIndex - 1)}
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.88)' }}>
                        {sheetNames[activeSheetIndex] ?? ''}
                        <span style={{ color: 'rgba(0,0,0,0.45)', marginLeft: 8 }}>
                            {activeSheetIndex + 1} / {sheetCount}
                        </span>
                    </span>
                    <button
                        style={activeSheetIndex === sheetCount - 1 ? btnDisabledStyle : btnStyle}
                        disabled={activeSheetIndex === sheetCount - 1}
                        onClick={() => switchToSheet(activeSheetIndex + 1)}
                    >
                        <ChevronRight size={16} />
                    </button>
                </div>
            )}

            {/* 缩略图模式：所有 sheet 以可点击卡片横向排列 */}
            {displayMode === 'thumbnails' && sheetCount > 1 && (
                <div style={{
                    display: 'flex',
                    gap: 8,
                    padding: '8px 12px',
                    borderTop: '1px solid #f0f0f0',
                    background: '#fafafa',
                    overflowX: 'auto',
                }}>
                    {sheetNames.map((name, idx) => (
                        <button
                            key={idx}
                            title={name}
                            onClick={() => switchToSheet(idx)}
                            style={{
                                flex: '0 0 auto',
                                padding: '6px 14px',
                                border: idx === activeSheetIndex
                                    ? '1px solid #1677ff'
                                    : '1px solid #d9d9d9',
                                borderRadius: 6,
                                background: idx === activeSheetIndex
                                    ? '#e6f4ff'
                                    : '#fff',
                                cursor: 'pointer',
                                fontSize: 13,
                                color: idx === activeSheetIndex
                                    ? '#1677ff'
                                    : 'rgba(0,0,0,0.88)',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default UniverViewerCore;
