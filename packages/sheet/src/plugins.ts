import { LocaleType, type IUniverConfig } from '@univerjs/core';
import { UniverDocsPlugin } from '@univerjs/docs';
import { UniverDocsUIPlugin } from '@univerjs/docs-ui';
import { UniverSheetsPlugin } from '@univerjs/sheets';
import { UniverSheetsFormulaPlugin } from '@univerjs/sheets-formula';
import { UniverSheetsFormulaUIPlugin } from '@univerjs/sheets-formula-ui';
import { UniverSheetsNumfmtPlugin } from '@univerjs/sheets-numfmt';
import { UniverSheetsNumfmtUIPlugin } from '@univerjs/sheets-numfmt-ui';
import { UniverSheetsUIPlugin } from '@univerjs/sheets-ui';
import { UniverUIPlugin } from '@univerjs/ui';
import { UniverFormulaEnginePlugin } from '@univerjs/engine-formula';
import { UniverRenderEnginePlugin } from '@univerjs/engine-render';

/** 电子表格插件预设配置 */
export interface SheetPluginOptions {
    /** 数字格式化（千分位、百分比、货币、日期等），默认 true */
    numfmt?: boolean;
    /** 公式引擎 + 公式编辑 UI，默认 true */
    formula?: boolean;
    /** 文档编辑能力（单元格内富文本编辑），默认 true */
    docs?: boolean;
    /** Ribbon 是否折叠模式，默认 false（完整工具栏） */
    ribbonCollapsed?: boolean;
    /** 是否显示底部 sheet 标签栏，默认 true */
    sheetBar?: boolean;
    /** 是否显示公式栏，默认 true */
    formulaBar?: boolean;
    /** UI 容器 DOM 元素（编辑器需要，只读查看器也需要） */
    container: HTMLElement;
    /** 顶部 header 区域，默认 false（隐藏自带的顶部栏） */
    header?: boolean;
    /** 工具栏，默认 false（隐藏自带工具栏，由宿主提供） */
    toolbar?: boolean;
}

export interface SheetPluginBundle {
    /** 注册到 Univer 实例的插件列表（按顺序） */
    plugins: unknown[];
    /** Univer 基础配置（主题、语言、日志） */
    univerConfig: IUniverConfig;
}

/**
 * 构建电子表格插件链。
 *
 * 按依赖顺序注册：引擎 → UI → Docs/Sheets → 各 UI 插件 → 公式。
 * 消费者无需关心 12 个 Univer 插件的注册顺序和配置细节。
 */
export function createSheetPluginBundle(options: SheetPluginOptions): SheetPluginBundle {
    const {
        numfmt = true,
        formula = true,
        docs = true,
        ribbonCollapsed = false,
        sheetBar = true,
        formulaBar = true,
        container,
        header = false,
        toolbar = false,
    } = options;

    const plugins: unknown[] = [];

    // 1. 渲染引擎（必须最先）
    plugins.push([UniverRenderEnginePlugin]);

    // 2. 公式引擎
    if (formula) {
        plugins.push([UniverFormulaEnginePlugin]);
    }

    // 3. UI 框架
    plugins.push([UniverUIPlugin, { container, header, toolbar, ribbonCollapsed }]);

    // 4. 文档编辑能力（单元格内富文本）
    if (docs) {
        plugins.push([UniverDocsPlugin]);
        plugins.push([UniverDocsUIPlugin]);
    }

    // 5. 电子表格核心
    plugins.push([UniverSheetsPlugin]);

    // 6. 电子表格 UI
    plugins.push([
        UniverSheetsUIPlugin,
        {
            formulaBar,
            footer: sheetBar
                ? { sheetBar: true, statisticBar: false, menus: false, zoomSlider: false }
                : false,
        },
    ]);

    // 7. 数字格式化
    if (numfmt) {
        plugins.push([UniverSheetsNumfmtPlugin]);
        plugins.push([UniverSheetsNumfmtUIPlugin]);
    }

    // 8. 公式
    if (formula) {
        plugins.push([UniverSheetsFormulaPlugin]);
        plugins.push([UniverSheetsFormulaUIPlugin]);
    }

    return {
        plugins,
        univerConfig: {
            theme: undefined as never, // 由调用方在 new Univer({ theme }) 时传入
            locale: LocaleType.ZH_CN,
            logLevel: 0, // LogLevel.ERROR
        } as IUniverConfig,
    };
}

/**
 * 将插件批量注册到 Univer 实例。
 * 插件以 [PluginClass, config?] 元组形式传入。
 */
export function registerPlugins(univer: { registerPlugin: (plugin: unknown, config?: unknown) => void }, bundle: SheetPluginBundle): void {
    for (const entry of bundle.plugins) {
        const [Plugin, config] = entry as [unknown, unknown?];
        univer.registerPlugin(Plugin, config);
    }
}
