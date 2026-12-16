/**
 * @go-tab/sheet — Univer 电子表格核心封装
 *
 * 纯引擎层：不依赖 antd / 任何 UI 库，只依赖 @univerjs/* + react + lucide-react。
 * 消费者按需引入编辑器或查看器。
 */

// 核心类型
export type { ViewerDisplayMode, WorkbookSnapshot } from './types';

// 编辑器
export { default as UniverEditorCore } from './core';
export type { UniverEditorCoreProps } from './core';

// 发布边界参考线（编辑器覆盖层）
export { PublishGuideOverlay, computeGuideArea } from './publishGuide';
export type { ViewportGuide } from './publishGuide';

// 查看器
export { default as UniverViewerCore } from './viewer';
export type { UniverViewerCoreProps } from './viewer';

// 插件预设
export { createSheetPluginBundle, registerPlugins } from './plugins';
export type { SheetPluginOptions, SheetPluginBundle } from './plugins';

// 语言包工具
export { mergeLocales } from './locales';

// 样式（消费者按需引入，或直接 import '@go-tab/sheet/style.css'）
import './style';
