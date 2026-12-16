import { LocaleType, LogLevel, Univer, UniverInstanceType } from '@univerjs/core';
import { defaultTheme } from '@univerjs/themes';
import React from 'react';
import { createSheetPluginBundle, registerPlugins } from './plugins';
import { mergeLocales } from './locales';
import { PublishGuideOverlay, type ViewportGuide } from './publishGuide';
import type { WorkbookSnapshot } from './types';

// 中文语言包（各插件独立入口，需聚合后传给 Univer 实例）
import DesignZhCN from '@univerjs/design/locale/zh-CN';
import UIZhCN from '@univerjs/ui/locale/zh-CN';
import DocsUIZhCN from '@univerjs/docs-ui/locale/zh-CN';
import SheetsZhCN from '@univerjs/sheets/locale/zh-CN';
import SheetsUIZhCN from '@univerjs/sheets-ui/locale/zh-CN';
import SheetsNumfmtZhCN from '@univerjs/sheets-numfmt/locale/zh-CN';
import SheetsNumfmtUIZhCN from '@univerjs/sheets-numfmt-ui/locale/zh-CN';
import SheetsFormulaZhCN from '@univerjs/sheets-formula/locale/zh-CN';
import SheetsFormulaUIZhCN from '@univerjs/sheets-formula-ui/locale/zh-CN';
import SheetsConditionalFormattingUIZhCN from '@univerjs/sheets-conditional-formatting-ui/locale/zh-CN';

import './style';

export interface UniverEditorCoreProps {
    /** Univer IWorkbookData 快照；为空时创建空工作簿 */
    snapshot?: WorkbookSnapshot;
    /** 编辑器就绪后回填快照获取函数，父组件用它取当前快照保存 */
    onSnapshotReady: (getSnapshot: () => WorkbookSnapshot) => void;
    /** Ribbon 折叠模式，默认 true（只显示标签行，点击展开工具栏） */
    ribbonCollapsed?: boolean;
    /** 发布边界参考线：标出发布到网页后一屏可视区域，null/缺省不显示 */
    viewportGuide?: ViewportGuide | null;
}

// Univer 实例 + 延迟销毁定时器。StrictMode 开发模式会双调用 effect
// （挂载→卸载→再挂载），同步 dispose 会与 Univer 异步渲染管线竞态，
// 因此销毁延迟到宏任务，重挂时撤销销毁并复用同一实例。
interface UniverRuntime {
    univer: Univer;
    workbook: { save?: () => unknown; getSnapshot?: () => unknown } | null;
    disposeTimer: number | null;
}

/**
 * Univer 电子表格核心编辑器。
 *
 * 纯引擎封装：不依赖 antd / 任何 UI 库，只接收 snapshot 和 onSnapshotReady。
 * 插件链通过 createSheetPluginBundle 统一管理，消费者无需逐个注册。
 */
const UniverEditorCore: React.FC<UniverEditorCoreProps> = ({
    snapshot,
    onSnapshotReady,
    ribbonCollapsed = true,
    viewportGuide = null,
}) => {
    const containerRef = React.useRef<HTMLDivElement>(null);
    const runtimeRef = React.useRef<UniverRuntime | null>(null);
    const [initError, setInitError] = React.useState<string | null>(null);

    React.useEffect(() => {
        // 快照获取函数：始终读当前运行时的工作簿
        const getSnapshot = (): WorkbookSnapshot => {
            const wb = runtimeRef.current?.workbook;
            if (wb && typeof wb.save === 'function') {
                return wb.save();
            }
            if (wb && typeof wb.getSnapshot === 'function') {
                return wb.getSnapshot();
            }
            return null;
        };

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
            // StrictMode 重挂：撤销待执行的销毁，复用实例
            if (existing.disposeTimer !== null) {
                window.clearTimeout(existing.disposeTimer);
                existing.disposeTimer = null;
            }
            onSnapshotReady(getSnapshot);
            return cleanup;
        }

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
                        SheetsNumfmtUIZhCN,
                        SheetsFormulaZhCN,
                        SheetsFormulaUIZhCN,
                        SheetsConditionalFormattingUIZhCN,
                    ),
                },
                logLevel: LogLevel.ERROR,
            });

            // 使用插件预设统一注册
            const bundle = createSheetPluginBundle({
                container,
                ribbonCollapsed,
                numfmt: true,
                formula: true,
                conditionalFormatting: true,
                conditionalFormattingUI: true,
                docs: true,
                // 编辑器显示 Univer 自带 header/toolbar（含 ribbon）
                header: true,
                toolbar: true,
            });
            registerPlugins(univer, bundle);

            // 创建工作簿：有快照则恢复，否则建空表
            let workbook;
            if (snapshot && typeof snapshot === 'object') {
                workbook = univer.createUnit(UniverInstanceType.UNIVER_SHEET, snapshot);
            } else {
                workbook = univer.createUnit(UniverInstanceType.UNIVER_SHEET, {
                    id: `sheet-${Date.now()}`,
                    name: 'Sheet1',
                    appVersion: '0.1.0',
                    locale: LocaleType.ZH_CN,
                    sheetOrder: ['sheet-001'],
                    sheets: {
                        'sheet-001': {
                            id: 'sheet-001',
                            name: 'Sheet1',
                            tabColor: '',
                            order: 0,
                            cellData: {},
                            rowData: {},
                            columnData: {},
                            rowCount: 100,
                            columnCount: 26,
                            zoomRatio: 1,
                            scrollTop: 0,
                            scrollLeft: 0,
                            showGridlines: true,
                            rowHeader: { width: 46, hidden: false },
                            columnHeader: { height: 20, hidden: false },
                            selections: ['A1'],
                            rightToLeft: false,
                            defaultColumnWidth: 93,
                            defaultRowHeight: 27,
                            mergeData: [],
                            hidden: 0,
                        },
                    },
                    styles: {},
                    resources: [],
                });
            }
            runtimeRef.current = { univer, workbook: workbook as never, disposeTimer: null };
        } catch (err) {
            // 初始化失败时就地降级，避免异常冲出 effect 导致整棵 React 树卸载白屏
            try {
                univer?.dispose();
            } catch {
                // 忽略销毁错误
            }
            runtimeRef.current = null;
            setInitError(err instanceof Error ? err.message : String(err));
            return;
        }

        onSnapshotReady(getSnapshot);
        return cleanup;
        // 只在挂载时初始化一次；snapshot 变化不重建实例（避免编辑器频繁重挂）
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (initError) {
        return (
            <div style={{ padding: 40, textAlign: 'center', color: '#666' }}>
                电子表格编辑器初始化失败：{initError}
            </div>
        );
    }

    return (
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
            {viewportGuide && (
                <PublishGuideOverlay runtimeRef={runtimeRef} containerRef={containerRef} guide={viewportGuide} />
            )}
        </div>
    );
};

export default UniverEditorCore;
