/**
 * @go-tab/sheet-widgets — 基于 @go-tab/sheet 的通用 React 组件
 *
 * 依赖 antd，提供带预览的编辑器、带显示模式切换的查看器、文件图标等。
 * 核心引擎在 @go-tab/sheet 中，不依赖 antd。
 */

// 编辑器（带预览）
export { EditorWithPreview } from './editor';
export type { EditorWithPreviewProps } from './editor';

// 查看器（带显示模式切换 + 行号列标开关）
export { ViewerWithModeSwitch } from './viewer';
export type { ViewerWithModeSwitchProps } from './viewer';

// 图标
export { FileTypeIcon, fileTypeLabel } from './icons';

// 通用元信息工具
export { statusMeta, versionLabel, formatUpdatedAt } from './meta';
export type { FileStatusMeta, FileMeta } from './meta';

// 样式
import './style';
