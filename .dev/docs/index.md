---
name: Developer documentation index
description: Choose the developer reference for the behavior being changed.
updated: 2026-12-09
---

# 开发文档入口

按修改对象选择文档，不需要每次通读全部文档。源码和类型是实现细节的依据；这里保留跨模块约束、操作流程和容易误判的宿主行为。

| 要做什么 | 先读 |
|---|---|
| 修改自动打开、日记创建、今日状态或同步重复处理 | [日记生命周期与重复处理](daily-note-lifecycle-and-duplicate-handling.md)：创建归属、默认笔记本范围、状态刷新和同步时序。 |
| 修改视图模式、笔记本选择、日期导航或显式创建交互 | [Daily Note View](daily-note-view.md)：单日与时间轴的不同上下文、只读浏览、创建和重复栏位约束。 |
| 修改预约日期识别、手动选日期、日记内汇总或预约 Dock | [预约子系统](reservation-subsystem.md)：属性协议、日期选择、汇总写入和日记 ID 依赖。 |
| 修改嵌入编辑器、滚动或打字机模式 | [Protyle 集成](protyle-integration.md)：宿主参数、容器边界和升级时的复核点。 |
| 准备发布，或处理集市包校验失败 | [发布与集市包校验](bazaar-package-migration.md)：标签发布流程、归档要求和远端 asset 验证。 |
| 对齐中英文命名，区分源预约块与生成的汇总块 | [术语表](glossary.md)：产品名、文档、预约及重复处理术语。 |
