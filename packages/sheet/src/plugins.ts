import { LocaleType, type IUniverConfig } from '@univerjs/core';
import { UniverDocsPlugin } from '@univerjs/docs';
import { UniverDocsUIPlugin } from '@univerjs/docs-ui';
import { UniverSheetsPlugin } from '@univerjs/sheets';
import { UniverSheetsConditionalFormattingPlugin } from '@univerjs/sheets-conditional-formatting';
import { UniverSheetsConditionalFormattingUIPlugin } from '@univerjs/sheets-conditional-formatting-ui';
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
    /** 数字格式化核心（千分位、百分比、货币、日期等渲染），默认 true */
    numfmt?: boolean;
    /** 数字格式化 UI 插件（工具栏格式下拉框等），编辑器需要，只读查看器不需要。默认跟随 numfmt */
    numfmtUI?: boolean;
    /** 公式引擎 + 公式核心（计算公式结果），编辑器和查看器都需要，默认 true */
    formula?: boolean;
    /** 公式编辑 UI 插件（公式栏、单元格公式编辑器），编辑器需要，只读查看器不需要。默认跟随 formula */
    formulaUI?: boolean;
    /** 条件格式核心（规则模型/权限/公式联动），默认 false（显式开启，不改变既有消费者行为） */
    conditionalFormatting?: boolean;
    /**
     * 条件格式 UI 插件。注意：上游把画布渲染控制器（SheetsCfRenderController）打包在 UI 包里，
     * 只装核心插件规则不会上屏，因此只读查看器也必须装本插件；编辑命令由权限层拦截，
     * 工具栏隐藏时菜单不显示。默认跟随 conditionalFormatting。
     */
    conditionalFormattingUI?: boolean;
    /** 文档编辑能力（单元格内富文本编辑），默认 true */
    docs?: boolean;
    /** Ribbon 是否折叠模式，默认 false（完整工具栏） */
    ribbonCollapsed?: boolean;
    /** 是否显示底部 sheet 标签栏，默认 true */
    sheetBar?: boolean;
    /** 是否显示公式栏，默认 true */
    formulaBar?: boolean;
    /** 是否显示底部缩放控件（缩放滑块 + 放大缩小按钮），默认 true */
    zoomSlider?: boolean;
    /** 是否显示底部菜单按钮（高亮、网格线等），默认 true */
    menus?: boolean;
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
        numfmtUI,
        formula = true,
        formulaUI,
        conditionalFormatting = false,
        conditionalFormattingUI,
        docs = true,
        ribbonCollapsed = false,
        sheetBar = true,
        formulaBar = true,
        zoomSlider = true,
        menus = true,
        container,
        header = false,
        toolbar = false,
    } = options;

    // UI 插件默认跟随核心插件；只读查看器可显式关闭 UI 插件
    const enableNumfmtUI = numfmtUI ?? numfmt;
    const enableFormulaUI = formulaUI ?? formula;
    const enableConditionalFormattingUI = conditionalFormattingUI ?? conditionalFormatting;

    const plugins: unknown[] = [];

    // 1. 渲染引擎（必须最先）
    plugins.push([UniverRenderEnginePlugin]);

    // 2. 公式引擎
    if (formula) {
        plugins.push([UniverFormulaEnginePlugin]);
    }

    // 3. UI 框架
    plugins.push([
        UniverUIPlugin,
        {
            container,
            header,
            toolbar,
            ribbonType: ribbonCollapsed ? 'collapsed' : undefined,
        },
    ]);

    // 4. 文档编辑能力（单元格内富文本）
    if (docs) {
        plugins.push([UniverDocsPlugin]);
        plugins.push([UniverDocsUIPlugin]);
    }

    // 5. 电子表格核心
    plugins.push([UniverSheetsPlugin]);

    // 6. 电子表格 UI
    // 注意：UniverSheetsUIPlugin 的配置必须按需传入，默认不传（使用 Univer 内部默认值）。
    // 之前默认传 footer.menus=false 会导致 Univer 内部访问 undefined.tag 报错。
    const sheetsUIConfig: Record<string, unknown> = {};
    if (formulaBar !== undefined) {
        sheetsUIConfig.formulaBar = formulaBar;
    }
    // footer 配置：只有当 sheetBar / zoomSlider / menus 有非默认值时才构造 footer 对象
    const needFooterConfig = sheetBar === false || !zoomSlider || !menus;
    if (sheetBar === false) {
        sheetsUIConfig.footer = false;
    } else if (needFooterConfig) {
        const footer: Record<string, unknown> = { sheetBar: true, statisticBar: false };
        if (!zoomSlider) footer.zoomSlider = false;
        if (!menus) footer.menus = false;
        sheetsUIConfig.footer = footer;
    }
    plugins.push([
        UniverSheetsUIPlugin,
        Object.keys(sheetsUIConfig).length > 0 ? sheetsUIConfig : undefined,
    ]);

    // 7. 条件格式（核心 + UI 都要装：画布渲染控制器在 UI 包里，只读查看器也不例外）
    if (conditionalFormatting) {
        plugins.push([UniverSheetsConditionalFormattingPlugin]);
    }
    if (enableConditionalFormattingUI) {
        plugins.push([UniverSheetsConditionalFormattingUIPlugin]);
    }

    // 8. 数字格式化
    if (numfmt) {
        plugins.push([UniverSheetsNumfmtPlugin]);
    }
    if (enableNumfmtUI) {
        plugins.push([UniverSheetsNumfmtUIPlugin]);
    }

    // 9. 公式
    if (formula) {
        plugins.push([UniverSheetsFormulaPlugin]);
    }
    if (enableFormulaUI) {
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
 * 插件以 [PluginClass, config?] 元组形式传入；config 为 undefined 时不传。
 */
export function registerPlugins(univer: { registerPlugin: (plugin: unknown, config?: unknown) => void }, bundle: SheetPluginBundle): void {
    for (const entry of bundle.plugins) {
        const [Plugin, config] = entry as [unknown, unknown?];
        if (config !== undefined) {
            univer.registerPlugin(Plugin, config);
        } else {
            univer.registerPlugin(Plugin);
        }
    }
}
