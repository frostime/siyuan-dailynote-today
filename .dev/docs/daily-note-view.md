---
name: Daily Note View interaction and ownership
description: Read before changing Daily Note View workspace navigation, adaptive grid, spotlight, calendar drawer, or explicit creation.
updated: 2026-12-22
scope:
  - src/components/dailynote-view/**
  - src/func/dailynote-view/**
  - src/func/dailynote/create-dn.ts
  - src/types/index.d.ts
---

# Daily Note View

## 形态与布局模型

视图分为两种互补形态：**写作台（`workspace`）** 与 **大日历（`calendar`）**，不再使用旧版的“单日 / 时间轴”模式切换或右下角悬浮参数控件。

### 写作台（`workspace`）

写作台由**左侧可调宽/可隐藏导航栏（`nav-rail.svelte`）**与**右侧自适应多格编辑区（`adaptive-grid.svelte`）**组成：

- **左侧导航栏**（默认宽 `218px`，可拖拽调整 `176px ~ 360px`，支持一键隐藏）：
  - 顶部：`📅 大日历` 入口、`↻` 手动刷新与收起按钮。
  - 上半区（可折叠）：紧凑迷你月历，按可见笔记本显示有日记日期的彩点，点击日期切换焦点栏。
  - 下半区：二选一切换 **矩阵（`matrix`）** 与 **摘要（`feed`）**。
    - **矩阵**：行是连续日期（默认近 30 天，底部可继续加载更早 30 天），列是可见笔记本（左列日期固定、多本时横向滚动）；保持常规滚轮滚动，不启用滚轮快翻。左键点击单元格在焦点栏打开，`Shift/Ctrl+点击` 或右键菜单可新开分栏；点击左侧日期标签可直接一口气打开当日全部已有日记。
    - **摘要**：支持按“全部 / 单个笔记本”筛选的已有日记时间流，悬停项可通过 `+` 追加新分栏，同一天有多篇时日期组头提供“全部打开”按钮；仅在摘要模式提供 `⚡ 滚轮` 快翻开关（关闭时也支持 `Alt + 滚轮`，游标 0ms 移动并自动滚入可视区，停稳 220ms 挂载 `Protyle`）。
  - 左侧栏隐藏后，编辑区顶栏会自动露出极简的展开导航、大日历、日期步进与今日按钮；左侧栏展开时不重复展示第二套导航控件。

- **右侧焦点分栏与自适应网格**：
  - 遵循类 IDE 的**焦点栏模型**：点击任意卡片将其设为焦点栏，点击左侧导航条目会替换当前焦点栏；点击右上角 `+ 分栏` 新增一栏并自动设为焦点。
  - 每张卡片标题栏左侧的笔记本胶囊支持直接点击，按该卡片日期分两节列出「当日已有」与「当日未创建」的可见笔记本，不展开左侧栏也能原地切本（已有日记直接透传缓存 `cell`，未创建日记保持只读预览与显式创建）。
  - 排布统一由 `src/func/dailynote-view/layout.ts` 的 `computeAdaptiveGrid()` 按两项设置计算：
    - `DailyNoteViewLaneMinWidth`（默认 `360px`）：可用宽度足够将全部 `N` 篇按 `≥ 最小宽` 排成一行时，渲染为满高横排 `columns`；宽度不够时按 `floor((availW + gap) / (minW + gap))` 自动折成 `grid`。
    - `DailyNoteViewTileMinHeight`（默认 `260px`）：均分行高 `≥ 最小高` 时铺满容器高度、无外层滚动；低于最小高时锁定行高并开启外层纵向滚动。
  - **半屏放大（Spotlight）**：多于 1 篇时，点击卡片标题栏 `⤢ 放大`（或双击标题栏）可将该篇放大至左半屏（默认 `54%`，可拖拽调整，窄容器自动转上下）并保持 100% 满高与常规排版；另一半对其余文档复用同一套 `computeAdaptiveGrid()` 规则。按 `Esc` 或再次点击 `⤡ 还原` 恢复均分。
  - **网格紧凑排版**：多格/窄格卡片默认套用 `.dnt-view__lane--compact` 纯 CSS 紧凑样式（收窄 Protyle 左右 padding、隐藏与卡片标题重复的 `.protyle-breadcrumb`、略微收紧字号与行高），严禁使用 CSS `zoom` 或 `transform: scale` 以避免思源块标和菜单坐标偏移。

### 大日历（`calendar`）

- 顶栏提供 `← 返回写作台`、`周 / 月 / 年` 切换、周期导航、今日按钮，以及可见笔记本筛选胶囊（`全部` 或单本）。
- **右侧不跳屏编辑抽屉（Peek Drawer）**：
  - 点击日历中的笔记本标签：不离开日历，在右侧滑出可拖拽调宽的编辑抽屉直接渲染该日记（复用 `DailyNoteLane` / `ProtyleHost`），并支持 `↗ 写作台打开` 或 `+ 加入分栏`。
  - 点击日期格空白：在右侧抽屉展示该日期全部可见笔记本的状态卡片，已有文档提供“在此编辑”，缺失文档提供直接“创建”，创建后原地切入编辑并刷新日历；当日有 ≥ 2 篇已有日记时，抽屉头部提供“↗ 全部打开”一键在写作台并排展开。

## 浏览、创建与重复日记

- **浏览不创建文档。** 每个卡片或抽屉绑定 `(date, notebook)`；缺失时显示目标路径、未创建说明与单个直接创建按钮。
- 共享索引查询统一通过 `src/func/dailynote-view/resolver.ts` 的 `listDailyNoteIndex()` 按日期范围拉取，并按 `visibleNotebooks()`（含黑名单过滤）分组：
  - 迷你月历与矩阵/摘要分窗口独立查询：迷你月历仅查所在月 42 天并按月缓存；矩阵/摘要默认查近 30 天，滚动触底或滚轮快翻临近尾部时仅**增量查询更早 30 天**并合并到缓存（不重查已拉取区间）。
  - 在迷你月历点击当前窗口外的远期日期时，矩阵/摘要直接重定位到该日期附近的 30 天窗口，并提供“回到最近”快捷入口，避免把跨月/跨年空白撑成超长列表。
  - 点击或滚轮切换**已有日记**时，通过 `buildCellFromIndexDocs()` 复用索引中已查出的文档数据直接透传 `DailyNoteCell`，跳过重复的 `getDailynoteHpath + searchDailynote` 查询并立即挂载 `Protyle`；滚轮快翻采用“左侧游标 0ms 瞬移 + 右侧 `Protyle` 220ms 防抖挂载”，避免连滚时为中间路过文档反复创建/销毁编辑器。
  - **外部新建/变更自动刷新**：`daily-note-view.svelte` 监听思源 `ws-main`（仅过滤文档树结构命令 `create/created/removeDoc/rename/moveDoc/reloadFiletree/mount/unmount`）、`sync-end`、`opened-notebook`、`closed-notebook` 以及本插件 `EventDailyNoteChanged`，防抖后递增 `statusRevision` 刷新索引；各卡片仅对当前处于 `missing` / `failed` 状态的格静默重查，不打断已挂载的 `Protyle` 编辑器。
- 单篇解析与创建沿用 `resolveDailyNoteCell()` 与 `createDailyNoteCell()`（底层调用 `src/func/dailynote/create-dn.ts`），同一笔记本同日多篇日记仍保留冲突提示与最早文档主编辑器。
- 文档编辑统一使用 `src/components/dailynote-view/protyle-host.svelte`；编辑器参数和滚动边界见 [Protyle 集成](protyle-integration.md)。

## 修改入口

| 要修改的行为 | 先看 |
|---|---|
| 根状态、焦点栏与视图切换 | `src/components/dailynote-view/daily-note-view.svelte`、`src/func/dailynote-view/state.ts` |
| 左侧迷你月历、矩阵、摘要与滚轮快翻 | `src/components/dailynote-view/nav-rail.svelte` |
| 自适应网格、最小宽高计算与半屏放大 | `src/components/dailynote-view/adaptive-grid.svelte`、`src/func/dailynote-view/layout.ts`、`src/func/dailynote-view/settings.ts` |
| 单篇卡片、紧凑排版与缺失/重复状态 | `src/components/dailynote-view/daily-note-lane.svelte`、`src/index.scss` |
| 大日历与右侧编辑抽屉 | `src/components/dailynote-view/calendar-grid.svelte` |
| 范围索引、单篇解析与创建结果 | `src/func/dailynote-view/resolver.ts` |
