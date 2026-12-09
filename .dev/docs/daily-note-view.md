---
name: Daily Note View interaction and ownership
description: Read before changing view modes, notebook selection, date navigation, or explicit creation.
updated: 2026-12-09
scope:
  - src/components/dailynote-view/**
  - src/func/dailynote-view/**
  - src/func/dailynote/create-dn.ts
  - src/types/index.d.ts
---

# Daily Note View

## 模式与上下文

视图分别服务于两种浏览任务：固定日期看多个笔记本，或固定笔记本看多个日期。不要用同一个笔记本字段承担两种选择，也不要在组件内建立第二套平行状态。

| 模式 | 笔记本范围 | 日期与导航 |
|---|---|---|
| 内容 · 单日 | 明确选择的一个或多个可见笔记本 | 固定一天，每次前后移动一个自然日；保持笔记本集合和顺序。 |
| 内容 · 时间轴 | 一个可见笔记本 | 同时显示 1 / 2 / 3 / 5 个日期位置，每次移动一个位置。 |
| 日历 | 全部可见笔记本，不继承单日选择 | 周、月用于查看日记分布；年用于选择月份。 |

可见笔记本由 `src/func/dailynote-view/state.ts` 的 `visibleNotebooks()` 决定，包含黑名单过滤。

时间轴的“逐日”保留连续自然日及未创建栏；“仅已有”按已有日记的不同日期取窗口，不按文档篇数计数。数据足够时应保持设置的日期数量，在最后一个完整窗口之后禁用下一步。

## 选择与控件

单日用 `dayNotebookIds` 保存集合，时间轴用 `timelineNotebookId` 保存单个笔记本；日期窗口起点、日期数量和过滤方式分别表达。状态定义与日期计算归 `src/func/dailynote-view/state.ts`，组件通过 `src/components/dailynote-view/daily-note-view.svelte` 协调状态更新。

“笔记状态”面板只在内容模式显示。单选立即应用，多选确认后应用；至少保留一个笔记本。从单选进入多选时，优先选中当前日期有日记的可见笔记本；没有日记时保留当前单选。应用后的集合不随日期变化自动扩张。

模式切换、日期导航和笔记状态是主操作。时间轴的日期数与过滤方式、日历的周/月/年是次级参数，由悬浮控件提供；单日没有次级参数入口。

## 浏览、创建与重复日记

**浏览不创建文档。** 每个栏位绑定一个“笔记本 + 日期”；没有文档时显示目标、预计路径、未创建状态和一个直接创建动作。创建继承该栏上下文，不重复询问日期或笔记本；成功后在原栏显示文档。同一个目标在同一上下文中不放置多个职责相同的创建入口。

日历点击分工如下：

- 点击笔记本标签：进入该笔记本当天的日记；有重复日记时进入冲突栏。
- 点击日期格空白：打开该日期的操作对话框，不直接创建或跳转。日期固定，每个可见笔记本提供已有文档的打开动作，或缺失文档的创建动作。

视图通过 `src/func/dailynote-view/resolver.ts` 按笔记本和日期属性解析文档。预计 hpath 用于展示，不代替日期属性查询。同一笔记本同日有多篇时只生成一个冲突栏，默认显示最早创建的文档，并提供打开其他重复文档的入口。

创建统一调用 `src/func/dailynote/create-dn.ts`，不在视图内另建模板渲染、查重或日期属性写入机制。原生创建与自动打开、默认笔记本重复处理的区别见 [日记生命周期](daily-note-lifecycle-and-duplicate-handling.md)。历史属性修复沿用该文档中的独立入口，不在浏览时猜测文档所属日期。

## 栏位与编辑器

单栏与多栏使用同一套栏位和创建逻辑。栏位复用 `DailyNoteViewLaneMinWidth` 设置：空间足够时平均铺满，空间不足时保持最小宽度并横向滚动，不另加第二个栏宽控件。

文档编辑统一使用 `src/components/dailynote-view/protyle-host.svelte`；编辑器参数和滚动边界见 [Protyle 集成](protyle-integration.md)。

## 修改入口

| 要修改的行为 | 先看 |
|---|---|
| 模式、日期和栏位上下文 | `src/components/dailynote-view/daily-note-view.svelte`、`src/func/dailynote-view/state.ts` |
| 笔记本选择和参数入口 | `src/components/dailynote-view/notebook-status-panel.svelte`、`view-toolbar.svelte`、`view-context-control.svelte`（均在同一目录） |
| 查询窗口、重复分组和创建结果 | `src/func/dailynote-view/resolver.ts` |
| 日历操作与缺失文档栏 | `src/components/dailynote-view/calendar-grid.svelte`、`daily-note-lane.svelte`（同目录） |
