# 电子表格发布视图路线

> 本文档定义 sheet-kit 中电子表格「发布成网页」的两条实现路线，以及各路线下的视图模式。
> 两条路线**不冲突、可并存**：宿主可根据场景选择用哪条路线渲染同一个已发布快照。

---

## 背景

电子表格在宿主产品中有两种身份：

- **个人资产**：用户在个人空间创建、编辑、发布，仅供站内查看/分享。
- **数据资产**：管理员把已发布文件提升为数据 API，供业务看板查询。

「发布成网页」指的是**个人资产发布后，在站内/外链以只读方式呈现给访问者**的环节。
发布动作本身（生成 `published.json` / `published.xlsx`）由宿主后端完成；
sheet-kit 只负责**前端渲染已发布快照**。

---

## 路线 A：Univer 只读引擎（当前已实现，持续增强）

用同一个 Univer 引擎渲染已发布快照，只是关闭编辑能力。

### 特点

| 维度 | 说明 |
| --- | --- |
| 渲染引擎 | Univer（与编辑器同引擎） |
| 样式保真 | 高 — 样式/合并/公式/冻结/条件格式全保留 |
| 交互 | 只读：可滚动、可切换 sheet、可缩放（可关闭） |
| 体积 | 大（~5MB Univer 引擎，宿主需自行处理按需加载） |
| 适用场景 | 需要完整保真的只读查看、预览弹窗 |

### 只读保障（三重）

1. 不注册编辑类 UI 插件（`numfmtUI`、`formulaUI`）
2. facade `setEditable(false)` 落工作簿编辑权限点
3. 隐藏 header / toolbar / 公式栏

### 视图模式（`UniverViewerCore.displayMode`）

| 模式 | 说明 |
| --- | --- |
| `tabs` | Univer 原生底部 sheet 标签栏（最贴近 Excel） |
| `paging` | 左右翻页按钮 + 当前 sheet 名/页码 |
| `thumbnails` | 所有 sheet 以可点击卡片横向排列 |

### 页面化选项（让 Univer 看起来更像网页）

`UniverViewerCore` 支持以下选项逐步弱化"表格感"：

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| `showHeaders` | `true` | 是否显示行号列标；`false` 时更像纯页面展示 |
| `showGridLines` | `true` | 是否显示单元格网格线；`false` 时内容区干净 |
| `showZoomControls` | `true` | 是否显示底部缩放控件 |
| `showSheetBar` | 跟随 `displayMode` | 是否显示底部 sheet 标签栏 |

**推荐组合**（"发布成网页"的默认外观）：

```ts
{
  displayMode: 'paging',
  showHeaders: false,
  showGridLines: false,
  showZoomControls: false,
}
```

---

## 路线 B：静态 HTML 表格（规划中）

把 Univer 快照解析成原生 HTML `<table>` 渲染，完全脱离 Univer 引擎。

### 特点

| 维度 | 说明 |
| --- | --- |
| 渲染引擎 | 原生 HTML + CSS |
| 样式保真 | 中 — 常用字体/背景/边框/对齐/合并可还原；公式/条件格式/冻结需额外处理 |
| 交互 | 纯静态：无缩放、无 sheet 内编辑；sheet 切换由宿主提供 UI |
| 体积 | 小（只依赖快照解析逻辑，无 Univer 引擎） |
| 适用场景 | 轻量嵌入、邮件/IM 分享预览、对体积敏感的场景 |

### 实现要点（待实现）

1. **快照解析**：遍历 `IWorkbookData.sheets`，读取 `cellData` / `mergeData` / `rowData` / `columnData` / `styles`。
2. **HTML 生成**：
   - 每个 sheet → 一个 `<table>` 或一个 `<section>`
   - 合并单元格 → `rowspan` / `colspan`
   - 样式 → 内联 `style`（字体、背景、边框、对齐、数字格式）
   - 行列尺寸 → `width` / `height`
3. **多 sheet 导航**：由宿主提供（tabs / paging / thumbnails），复用路线 A 的导航 UI。
4. **公式处理**：快照中公式单元格的 `v`（缓存值）直接展示，不重算。

### 与路线 A 的关系

- 两条路线**共享快照解析层**（`IWorkbookData` → 结构化数据），路线 B 在此基础上输出 HTML。
- 路线 A 的导航 UI（paging / thumbnails）可直接复用于路线 B。
- 宿主可根据文件大小 / 场景自动选择：大文件或需保真用 A，轻量嵌入用 B。

---

## 路线选择建议

| 场景 | 推荐路线 |
| --- | --- |
| 编辑器内预览弹窗 | A（保真） |
| 已发布版本站内查看 | A（默认页面化选项）或 B（轻量） |
| 外链匿名访问 | A（页面化选项）或 B（轻量） |
| 嵌入到看板/文档 | B（轻量、无 Univer 依赖） |
| 邮件/IM 链接预览 | B（体积小） |

---

## 实施进度

- [x] 路线 A 基础：`UniverViewerCore`（tabs / paging / thumbnails + showHeaders）
- [x] 路线 A 页面化：`showGridLines` / `showZoomControls` 选项
- [ ] 路线 A 页面化：`showSheetBar` 独立控制
- [ ] 路线 B 快照解析层
- [ ] 路线 B HTML 渲染组件
- [ ] 路线 B 多 sheet 导航（复用路线 A UI）
