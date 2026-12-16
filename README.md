# sheet-kit

基于 Univer 的电子表格 React 组件包家族，供宿主项目按需接入编辑器和只读查看器。

本仓库仅含开源内容，不含宿主业务数据、API 调用或私有系统依赖。

## 包

| 包 | 说明 |
| --- | --- |
| `@go-tab/sheet` | 核心引擎层：编辑器、只读查看器、插件预设、中文语言包。仅依赖 `@univerjs/*`、`react` 与 `lucide-react`，不依赖 antd。 |
| `@go-tab/sheet-widgets` | 通用 UI 组件层：带预览浮层的编辑器、带显示模式切换的查看器、文件类型图标等，依赖 antd。 |

核心包把 Univer 插件的注册顺序封装为 `createSheetPluginBundle`，消费者无需逐个注册。

## 安装

```bash
npm install @go-tab/sheet @go-tab/sheet-widgets
```

当前版本 `0.1.1`，可直接从 npm 安装；源码开发时包间依赖由 workspace 开关在本地链接。

## 使用

```tsx
import { UniverEditorCore, UniverViewerCore } from '@go-tab/sheet';

<UniverEditorCore
  snapshot={data}
  onSnapshotReady={(getSnapshot) => {
    // 保存时调用 getSnapshot() 取当前工作簿快照
  }}
/>

<UniverViewerCore snapshot={data} displayMode="paging" showHeaders={false} />
```

带 antd 控件的高阶组件：

```tsx
import { ViewerWithModeSwitch } from '@go-tab/sheet-widgets';

<ViewerWithModeSwitch snapshot={data} />
```

样式随核心包入口自动引入，无需单独引 CSS 文件。

## 契约

- `snapshot` 是宿主透传的 Univer 工作簿快照，组件不解析其中的业务含义。
- 编辑器通过 `onSnapshotReady(getSnapshot)` 回填取快照函数，持久化策略由宿主决定。
- 查看器不提供保存入口，也不暴露业务 API。

## 开发

本仓库由 pnpm 管理（workspace + lockfile）：

```bash
pnpm install
pnpm build      # 构建两个包
pnpm check      # 构建即检查（vite + tsc）
```

包间依赖用真实 semver 声明，本地开发通过 `linkWorkspacePackages: true` 链接到 workspace 内的包（不使用 `workspace:` 协议，避免 published 产物不可安装）。

## 许可证

GPL-3.0-only
