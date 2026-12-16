import { LocaleType, LogLevel, Univer, UniverInstanceType } from '@univerjs/core';
import { FUniver } from '@univerjs/core/facade';
import { defaultTheme } from '@univerjs/themes';
import '@univerjs/sheets/facade';
// sheets-ui facade 副作用导入：FWorksheet.zoom 等渲染层 mixin 的运行时注册与类型增广在此
import '@univerjs/sheets-ui/facade';
import type { FWorkbook, FWorksheet } from '@univerjs/sheets/facade';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import React from 'react';
import { createSheetPluginBundle, registerPlugins } from './plugins';
import { mergeLocales } from './locales';
import { fitWidthZoom, sheetContentSize } from './snapshotMetrics';
import type { ViewerDisplayMode, WorkbookSnapshot } from './types';

// 中文语言包
import DesignZhCN from '@univerjs/design/locale/zh-CN';
import UIZhCN from '@univerjs/ui/locale/zh-CN';
import DocsUIZhCN from '@univerjs/docs-ui/locale/zh-CN';
import SheetsZhCN from '@univerjs/sheets/locale/zh-CN';
import SheetsUIZhCN from '@univerjs/sheets-ui/locale/zh-CN';
import SheetsNumfmtZhCN from '@univerjs/sheets-numfmt/locale/zh-CN';
import SheetsFormulaZhCN from '@univerjs/sheets-formula/locale/zh-CN';
import SheetsConditionalFormattingUIZhCN from '@univerjs/sheets-conditional-formatting-ui/locale/zh-CN';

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
    /** 是否显示行号列标；false 时更像纯页面展示，默认 true */
    showHeaders?: boolean;
    /** 是否显示单元格网格线；false 时内容区更干净，默认 true */
    showGridLines?: boolean;
    /** 是否显示底部缩放控件（缩放滑块 + 放大缩小按钮），默认 true */
    showZoomControls?: boolean;
    /** 适配宽度：按内容宽与容器宽算初始缩放（引擎 zoomRatio，非 CSS 变换），默认 true；缩放控件可手动覆盖 */
    fitWidth?: boolean;
    /** 覆盖底部 sheet 标签栏显隐（缺省仅 tabs 模式显示）；长页分节内部单 sheet 实例用它关栏 */
    showSheetBar?: boolean;
}

interface UniverRuntime {
    univer: Univer;
    workbook: FWorkbook;
    disposeTimer: number | null;
}

/** 深拷贝快照并按显示选项调整行号列标与网格线可见性（不改动单元格数据） */
const processSnapshot = (
    snapshot: WorkbookSnapshot,
    showHeaders: boolean,
    showGridLines: boolean,
): WorkbookSnapshot => {
    if (!snapshot || typeof snapshot !== 'object') return snapshot;
    const clone = structuredClone(snapshot) as Record<string, unknown>;
    const sheets = clone.sheets as Record<string, Record<string, unknown>> | undefined;
    if (sheets) {
        for (const key of Object.keys(sheets)) {
            const sheet = sheets[key];
            if (sheet && typeof sheet === 'object') {
                // 隐藏行号列标
                if (!showHeaders) {
                    const rowHeader = (sheet.rowHeader as Record<string, unknown> | undefined) ?? { width: 46 };
                    rowHeader.hidden = 1;
                    sheet.rowHeader = rowHeader;
                    const columnHeader = (sheet.columnHeader as Record<string, unknown> | undefined) ?? { height: 20 };
                    columnHeader.hidden = 1;
                    sheet.columnHeader = columnHeader;
                }
                // 隐藏网格线
                if (!showGridLines) {
                    sheet.showGridlines = 0;
                }
            }
        }
    }
    return clone as WorkbookSnapshot;
};

/** 长页分节：sheet 名标题 + 内容定高画布；滚入视口附近才懒挂载引擎实例，控制多实例内存 */
const StackedSection: React.FC<{
    snapshot: WorkbookSnapshot;
    sheet: { id: string; name: string; height: number };
    showHeaders: boolean;
    showGridLines: boolean;
    fitWidth: boolean;
}> = ({ snapshot, sheet, showHeaders, showGridLines, fitWidth }) => {
    const holderRef = React.useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = React.useState(false);

    React.useEffect(() => {
        const el = holderRef.current;
        if (!el || mounted) return;
        const io = new IntersectionObserver((entries) => {
            if (entries.some((e) => e.isIntersecting)) {
                setMounted(true);
                io.disconnect();
            }
        }, { rootMargin: '240px 0px' });
        io.observe(el);
        return () => io.disconnect();
    }, [mounted]);

    // 单 sheet 实例：其余 sheet 打隐藏标记保留在表内（跨 sheet 公式仍可解析），激活页落在本节
    const single = React.useMemo(() => {
        const clone = structuredClone(snapshot) as {
            activeSheetId?: string;
            sheets?: Record<string, { hidden?: number }>;
        };
        if (clone.sheets) {
            for (const [id, s] of Object.entries(clone.sheets)) {
                if (s && typeof s === 'object') s.hidden = id === sheet.id ? 0 : 1;
            }
        }
        clone.activeSheetId = sheet.id;
        return clone;
    }, [snapshot, sheet.id]);

    // 画布定高取内容实际高度，懒挂载占位同高避免滚动跳动
    const canvasHeight = sheet.height + 16;
    return (
        <section data-stacked-section style={{ margin: '0 auto 16px', maxWidth: 1200, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
            <div style={{ padding: '10px 16px', fontSize: 15, fontWeight: 600, borderBottom: '1px solid #f0f0f0' }}>
                {sheet.name}
            </div>
            <div ref={holderRef} style={{ height: canvasHeight }}>
                {mounted && (
                    <UniverViewerCore
                        snapshot={single}
                        displayMode="tabs"
                        showSheetBar={false}
                        showZoomControls={false}
                        showHeaders={showHeaders}
                        showGridLines={showGridLines}
                        fitWidth={fitWidth}
                    />
                )}
            </div>
        </section>
    );
};

/**
 * Univer 电子表格只读查看器。
 *
 * 纯引擎封装：不依赖 antd，翻页/缩略图导航使用原生 button + lucide 图标。
 * 与编辑器同引擎同快照：样式/合并/公式/冻结全保留。
 * 只读保障：facade setEditable(false) 权限层拦截编辑命令、隐藏 header/toolbar、
 * 不挂公式/数字格式的编辑 UI 插件（条件格式 UI 插件例外：画布渲染控制器在上游 UI 包里）。
 */
const UniverViewerCore: React.FC<UniverViewerCoreProps> = ({
    snapshot,
    displayMode = 'tabs',
    showHeaders = true,
    showGridLines = true,
    showZoomControls = true,
    fitWidth = true,
    showSheetBar,
}) => {
    const containerRef = React.useRef<HTMLDivElement>(null);
    const runtimeRef = React.useRef<UniverRuntime | null>(null);
    const [initError, setInitError] = React.useState<string | null>(null);

    const [activeSheetIndex, setActiveSheetIndex] = React.useState(0);
    const [sheetCount, setSheetCount] = React.useState(0);
    const [sheetNames, setSheetNames] = React.useState<string[]>([]);

    const processedSnapshot = React.useMemo(
        () => processSnapshot(snapshot, showHeaders, showGridLines),
        [snapshot, showHeaders, showGridLines],
    );

    // 长页模式的分节清单：按 sheetOrder 取未隐藏 sheet，高度取内容实际高度
    const stackedSheets = React.useMemo(() => {
        if (displayMode !== 'stacked') return [] as Array<{ id: string; name: string; height: number }>;
        const wb = processedSnapshot as {
            sheetOrder?: unknown;
            sheets?: Record<string, { name?: string; hidden?: number }>;
        };
        if (!Array.isArray(wb.sheetOrder) || !wb.sheets) return [];
        const out: Array<{ id: string; name: string; height: number }> = [];
        for (const id of wb.sheetOrder) {
            if (typeof id !== 'string') continue;
            const sheet = wb.sheets[id];
            if (!sheet || sheet.hidden === 1) continue;
            out.push({ id, name: sheet.name ?? id, height: sheetContentSize(sheet).height });
        }
        return out;
    }, [processedSnapshot, displayMode]);

    const syncSheets = React.useCallback(() => {
        const wb = runtimeRef.current?.workbook;
        if (!wb) return;
        // 隐藏 sheet（如发布展示配置过滤掉的页）不进翻页/缩略图导航，与 tab 栏行为一致
        const sheets = (wb.getSheets() as FWorksheet[]).filter((s) => !s.isSheetHidden());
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

        // 长页模式不在本层建引擎：由各分节懒挂载单 sheet 实例
        if (displayMode === 'stacked') return cleanup;

        if (!containerRef.current) return;
        const container = containerRef.current;

        let univer: Univer | null = null;
        try {
            univer = new Univer({
                theme: defaultTheme,
                locale: LocaleType.ZH_CN,
                locales: {
                    [LocaleType.ZH_CN]: mergeLocales(
                        DesignZhCN,
                        UIZhCN,
                        DocsUIZhCN,
                        SheetsZhCN,
                        SheetsUIZhCN,
                        SheetsNumfmtZhCN,
                        SheetsFormulaZhCN,
                        SheetsConditionalFormattingUIZhCN,
                    ),
                },
                logLevel: LogLevel.ERROR,
            });

            // 查看器插件链：保留公式引擎（计算结果）和数字格式化核心（渲染格式），
            // 但关闭公式/数字格式的 UI 编辑插件（只读态不需要编辑工具栏）。
            const bundle = createSheetPluginBundle({
                container,
                ribbonCollapsed: false,
                numfmt: true,
                numfmtUI: false,
                formula: true,
                formulaUI: false,
                // 条件格式核心 + UI 都必装：上游把画布渲染控制器打包在 UI 包里，
                // 只装核心规则不上屏；编辑命令由 setEditable(false) 权限层拦截
                conditionalFormatting: true,
                conditionalFormattingUI: true,
                docs: true,
                header: false,
                toolbar: false,
                sheetBar: showSheetBar ?? (displayMode === 'tabs'),
                formulaBar: false,
                zoomSlider: showZoomControls,
                menus: false,
            });
            registerPlugins(univer, bundle);

            // 适配宽度：建引擎前按快照内容宽与容器宽写 zoomRatio（数据驱动，不测量渲染结果）
            if (fitWidth) {
                const sheets = (processedSnapshot as { sheets?: Record<string, { zoomRatio?: number }> }).sheets;
                const containerWidth = container.clientWidth;
                if (sheets && containerWidth > 0) {
                    for (const sheet of Object.values(sheets)) {
                        if (sheet && typeof sheet === 'object') {
                            sheet.zoomRatio = fitWidthZoom(sheet, containerWidth, showHeaders ? 46 : 0);
                        }
                    }
                }
            }

            univer.createUnit(UniverInstanceType.UNIVER_SHEET, processedSnapshot);
            const fWorkbook = FUniver.newAPI(univer).getActiveWorkbook();
            // 工作簿编辑权限点置否：双击/键入/粘贴等编辑命令被权限层拦截
            fWorkbook?.setEditable(false);
            runtimeRef.current = { univer, workbook: fWorkbook as FWorkbook, disposeTimer: null };
            syncSheets();

            // 容器尺寸变化时经 facade 重算适配宽度（防抖），手动缩放后仍以最新容器宽为准
            let resizeTimer: number | null = null;
            const observer = new ResizeObserver(() => {
                if (resizeTimer !== null) window.clearTimeout(resizeTimer);
                resizeTimer = window.setTimeout(() => {
                    resizeTimer = null;
                    const rt = runtimeRef.current;
                    const width = container.clientWidth;
                    if (!rt || !fitWidth || width <= 0) return;
                    const sheets = (processedSnapshot as { sheets?: Record<string, unknown> }).sheets ?? {};
                    for (const ws of rt.workbook.getSheets() as FWorksheet[]) {
                        ws.zoom(fitWidthZoom(sheets[ws.getSheetId()], width, showHeaders ? 46 : 0));
                    }
                }, 150);
            });
            observer.observe(container);
            return () => {
                observer.disconnect();
                if (resizeTimer !== null) window.clearTimeout(resizeTimer);
                cleanup();
            };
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
        // displayMode / showHeaders / showGridLines / showZoomControls / fitWidth / showSheetBar 变化时重挂载
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [processedSnapshot, displayMode, showZoomControls, fitWidth, showSheetBar]);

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

    // 长页模式：分节竖排整份滚读（Google Sheets 发布到网页的同款形态），不建本层引擎与导航
    if (displayMode === 'stacked') {
        return (
            <div style={{ height: '100%', overflowY: 'auto', background: '#f5f6f7', paddingTop: 16 }}>
                {stackedSheets.map((sheet) => (
                    <StackedSection
                        key={sheet.id}
                        snapshot={processedSnapshot}
                        sheet={sheet}
                        showHeaders={showHeaders}
                        showGridLines={showGridLines}
                        fitWidth={fitWidth}
                    />
                ))}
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
            {/* Univer 容器：画布左上角对齐是电子表格的基本语义，内容排版由作者从 A1 开始编排 */}
            <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }} />
            </div>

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
