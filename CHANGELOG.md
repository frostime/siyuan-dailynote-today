# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/2.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- 预约块可选只识别 `@YYYY-MM-DD` 格式的日期，避免将正文中的其他数字误作预约日期。

## [1.12.0] - 2026-12-28

### Added

- 日记视图可拖拽调宽、可隐藏的左侧导航栏，集成迷你月历、二维「矩阵」视图与仅列已有日记的「摘要」视图（支持向更早日期增量加载与摘要滚轮快翻）
- 日记视图多篇焦点分栏与一键半屏放大，卡片标题栏支持同日分节切换其他笔记本，矩阵日期、摘要与日历支持一键展开当日全部已有日记
- 大日历视图右侧可调宽编辑抽屉，点击日记标签可原地读写并送入写作台，点击空白日期可查看或创建当日全部笔记本的日记
- 「日记视图卡片最小高度」设置项，与最小宽度联动控制多篇日记横排、自动折行网格与纵向滚动
- 外部新建、删除或同步日记时自动刷新日记视图索引及已打开的未创建卡片，并支持手动刷新

### Changed

- 日记视图以「写作台 + 大日历」替代旧版单日/时间轴模式切换、笔记状态下拉与右下角悬浮参数控件，默认启用多格紧凑排版并对齐思源 UI 字体规范

### Fixed

- iOS App 与浏览器预约块解析单数月/日（如 3 月 15 日的“后天”）时误判为无效日期导致无法预约 ([#188](https://github.com/frostime/siyuan-dailynote-today/issues/188))
- 日记视图嵌入编辑器在多格模式下同时出现动态滑条与原生双滚动条

## [1.11.0] - 2026-12-09

### Changed

- 最低支持的思源版本提升至 3.8.7

### Fixed

- 创建非当天日记时，模板中的 `now` 改用目标日期（时刻为 00:00）；今天仍保留真实当前时刻
- 新建日记补齐模板定义的文档级属性，不再只渲染正文

## [1.10.0] - 2026-10-03

### Added

- 新增「自动识别预约日期」设置；关闭后强制打开预约确认窗口并手动选择日期，避免文本中的歧义日期导致预约失败。

### Fixed

- 预约日期为空或无效时禁用「确定」按钮，选择有效日期后启用，清空日期后再次禁用，避免未写入预约就关闭弹窗。

## [2026-08-07] v1.9.3

### Changed

- 最低支持的思源版本提升至 3.7.0

### Fixed

- 修复社区集市包清单和图标大小校验问题

## [2026-08-07] v1.9.2

### Changed

- 重构 Daily Note View，以真实 Daily Note 文档为中心，支持单日、多笔记本、时间轴和日历浏览
- 统一已有、未创建和重复 Daily Note 的栏位展示，浏览不会自动创建文档

### Fixed

- 修复日历异步查询结果滞后覆盖和结果不触发渲染的问题
- 创建 Daily Note 失败时显示错误提示并恢复重试能力

## [2026-06-05] v1.9.0

- ✨ feat: 新增 Daily Note View，用一个自定义页签按 `日期 × 笔记本` 浏览 Daily Note
- ✨ feat: 支持今日、三日、笔记本、周、月视图；周/月视图显示跨笔记本日记状态
- ✨ feat: 缺失日记只在点击「创建 Daily Note」时写入，浏览不会自动创建文档
- ✨ feat: 多栏笔记视图支持在设置中配置最小栏宽
- 🐛 fix: 优化 Daily Note View 的工具栏、日历刷新、Protyle 渲染和多栏布局稳定性

## [2024-10-09] v1.7.0

- 自动更新 notebook 状态

## [2024-09-13] v1.6.8

- 🔨 refactor: Dock 栏改为基于查询的方案获取预约信息
- 🔥 rm: 去掉一些基于 reservation 对象的代码，为后面弃用 reservation 对象做准备
- ✨ feat: 使用 Alt+5 打开日记之后，检查预约情况

## [2024-09-09] v1.6.7

- 🐛 fix: 修复打开日记却没有正确插入预约块的问题

## [2024-06-08] v1.6.6

- ✨ feat: 为 Reservation Tree Item 添加 popover icon
- 🐛 fix: 修复「查看预约块列表的弹窗」呈现位置异常的 bug


## [2024-05-15] v1.6.4

- 增加设置，允许插件覆盖 Alt+5 快捷键，启用后只打开默认笔记本的日记


## [2024-05-14] v1.6.3

- ⚡ 补充属性功能添加 plimit [#192](https://github.com/frostime/siyuan-dailynote-today/issues/192)


## [2024-05-08] v1.6.2: 快捷键

- 🎨 设置快捷键的 langText


## [2024-05-05] v1.6.1: 优化了为过去日记补充文档属性对话框的界面和交互

- ✨ feat: 允许用户手动设置最开始的日期 [#182](https://github.com/frostime/siyuan-dailynote-today/issues/182)
- 🎨 优化界面显示和交互体感

## [2024-04-26] v1.6.0: 优化「补充属性」功能

- 🐛 fix: [#191](https://github.com/frostime/siyuan-dailynote-today/issues/191)


## [2024-04-20] v1.5.2: 自动处理重复日记，优化交互

- 稍微优化了一下自动处理重复日记时候的交互
  - 消息提醒
  - 自动打开主日记


## [2024-04-16] v1.5.1: 自动处理重复日记

- 增加了自动处理重复日记的方案，开启之后将不会再弹出重复日记处理的对话框，而是自动按照预先选择的方案处理重复的日记
- 请在插件设置的「日记-自动处理重复日记方案」中进行配置


### [2024-04-06] v1.5.0: 优化重复日记文档处理方法

- 优化重复日记处理方案，提供多种处理重复日记的方法。

  1. 全部合并（默认行为）：将所有日记合并到最早的那个日记中
  2. 删除日记：将除了最早创建的日记以外的日记文档全部删除
  3. 智能合并：将非空、经过更改、存在引用的日记合并到最早的那个日记中，删除空白且无引用的日记文档
  4. 垃圾箱：将重复的日记移动到 `[daily note root]/trash-bin/` 目录下，并删除 `custom-dailynote-` 属性

- 重构 i18n，使用 yaml 格式来编写

### [2024-04-01] v1.4.1: Bug 修复

1. 修复 v1.4.0 重构导致的 Move 功能异常 Bug
2. 修复移动菜单中，自定义图标无法显示的 Bug
3. feat: 增加设置，决定是否在有预约的当天高亮预约侧边栏 icon

### [2024-03-29] v1.4.0: 优化预约功能

- 重构了预约插入功能，[#184](https://github.com/frostime/siyuan-dailynote-today/issues/184)
- 重构了获取今日日记的方法，依赖更新的 `custom-daily-note-` 属性
- 如果当天有预约，则图标加高亮 [#183](https://github.com/frostime/siyuan-dailynote-today/issues/183)


### [2023-12-09] v1.3.1: 允许用户在同步后创建日记

- 允许用户在同步后创建日记
- 优化对话框显示


### [2023-12-05] v1.3.0: 为日记增添自定义属性

1. 插件自己创建日记的时候, 同样也会添加对应的属性
2. 提供了为过去的 Daily Note 补充文档属性的功能按钮

### [2023-11-28] v1.2.13

- fix: 思源更新 2.10.16 后, 由于修改内部 API 的实现方案导致移动端插件无法打开日记文档

    - [#179](https://github.com/frostime/siyuan-dailynote-today/issues/179)
    - 参考: https://github.com/siyuan-note/siyuan/issues/9738?utm_source=ld246.com

- feat: 为预约块增加快捷键 [#95](https://github.com/frostime/siyuan-dailynote-today/issues/95)

    现在光标聚焦在块上，然后使用 `Shift+Alt+R` 可以快速对块执行预约功能


### [2023-11-21] v1.2.12

- fix: 思源更新 2.10.16 后, 由于修改内部 API 的实现方案导致插件无法打开日记文档


### [2023-11-12] v1.2.11

- 重构代码
- fix: 检查父文档树是否重复 [#175](https://github.com/frostime/siyuan-dailynote-today/issues/175)
- update: 使用新的 `loaded-protyle-static` API


### [2023-10-28] v1.2.10

- fix bug 多窗口模式下，使用顶栏菜单打开日记的行为，会错误的广播到所有窗口 [#171](https://github.com/frostime/siyuan-dailynote-today/issues/171)

### [2023-10-22] v1.2.9

- 优化合并重复日记的策略 [#167](https://github.com/frostime/siyuan-dailynote-today/issues/167)
- 优化启动时自动插入预约块的就方案 [#169](https://github.com/frostime/siyuan-dailynote-today/issues/169)


### [2023-10-06] v1.2.8

稳定性修复, fix [#166](https://github.com/frostime/siyuan-dailynote-today/issues/166)

### [2023-09-19] v1.2.7

稳定性修复, 解决思源 2.10.6 版本移动标题块失效的问题


### [2023-08-15] v1.2.5

fix: [#159](https://github.com/frostime/siyuan-dailynote-today/issues/159)


### [2023-08-06] v1.2.4

1. 优化合并功能 [#156](https://github.com/frostime/siyuan-dailynote-today/issues/156)
2. 增加日期【今日】、【今天】 [#157](https://github.com/frostime/siyuan-dailynote-today/issues/157)


### [2023-07-24] v1.2.3

- 自动折叠标题
- 为预约窗口添加滚动条


### [2023-07-05] v1.2.1

修复了思源 2.9.4 的更新导致设置面板显示异常的问题。


### [2023-07-01] v1.2.0

1. 设置界面样式改版
2. 优化了日记冲突检测功能，增加自动合并功能


### [2023-05-26] v1.0.6

1. 在笔记本中设置的模板现在对插件创建的日记同样生效
2. 注册了块菜单项目「仅在 2.8.9 版本后可用」, 左键点击块的 icon 然后在下方看到「今日笔记」的菜单栏目 (默认关闭，请在设置中打开)
    * 之前的 alt + 右键的触发方法依然保留，但是会在未来正式从插件中移除（预计在思源发布 2.9 版本后）
    * 测试发现, 插件创建的菜单可能会导致部分主题自定义的菜单消失不见, 这是思源 API 和主题实现的冲突问题, 本插件暂时无能为力
3. 移动块功能更新
    * 支持移动单独的列表项 (之前不允许)
    * 现在想要移动完整的标题块和下方内容, 请先折叠后移动
4. 跨日更新功能已经默认开启（原本默认关闭），相关设置会在 2.9 版本后移除
5. 去掉了「笔记本排序方案」的设置选项, 全部默认和文档树展示的方案一致
6. 插件更新日志对话框 (就是你现在看到的这个, 放心, 不会每次更新都打扰你)
7. 修复了之前插件无法在 docker 等其他端使用的问题


### [2023-05-22] v1.0.5

Bug fix

### [2023-05-21] v1.0.4

- 打开笔记可以自动读取设置的模板
- 修复了日记状态更新不及时的问题

### [2023-05-18] v1.0.3

修复一些 bug

### [2023-05-18] v1.0.2

- [x] 重构设置面板代码
- [x] 日记地址自动跨日更新
- [x] 增加对跨日更新功能的开关


### [2023-05-16] v1.0.1

修复右键 Move Menu 不能通过更新状态解决无法呼出的问题。


### [2023-05-15] v1.0.0

迁移到官方插件系统，并做了一些适配

### [2023-05-02] v0.7.0

- 添加工具栏菜单图标，作为对下拉框的替换
- 增加设置，允许用户自行选择使用下拉框还是菜单


### [2023-04-29] v0.6.3

修复了插件退出后没有销毁 MutationObserver 的问题


### [2023-04-29] v0.6.2

重构代码，把 notebooks 状态部分代码单独抽象出来


### [2023-04-28] v0.6.1

重构代码，把 component 部分代码单独抽离出来。


### [2023-04-28] v0.6.0

添加了对多种文档排序方案的配置

### [2023-04-19] v0.5.1

下拉框内部对齐


### [2023-04-19] v0.5.0

大更新：增加了 alt+ 右键选择块，移动到指定的今天的日记中


### [2023-04-19] v0.4.3

更新了select 的样式，和思源内部的 select 统一。


### [2023-04-13] v0.4.2

打开笔记和更新笔记本的时候，在页面中给出提醒。


### [2023-04-13] v0.4.1

Setting 面板中加入了「更新笔记本状态」，用于替代 Ctrl+Alt+U。


### [2023-04-13] v0.4.0

增加了 Setting 面板。


### [2023-04-12] v0.3.1

`open-diary-today` 改名 `daily-note-today`


### [2023-04-12] v0.3.0

- 之前硬性默认打开 `/daily note/{{now | date "2006/01"}}/{{now | date "2006-01-02"}}`
- 现在根据 notebook 实际配置的 sprig 字段来打开日记


### [2023-04-10] v0.2.3

- 优化了 README
- 过滤英文帮助文档 "SiYuan User Guide"

### [2023-04-10] v0.2.2

使用插件系统提供的 Logger 服务。

### [2023-04-07] v0.2.1

修复了下拉框焦点移出后背景颜色会变成纯白色的 bug。

### [2023-04-07] v0.2.0

使用 svelte 重构插件

### [2023-04-06] v0.1.0

1. 启动插件时，自动创建/打开今天的日记
2. 右上角提供下拉选项，快速创建/打开今天的日记
3. 下拉选项框为各个笔记本提供「是否已经创建了今天的日记」的标识
4. 当笔记本有更新（打开/关闭创建笔记本）的时候，请按快捷键「ctrl+alt+u」更新状态

[Unreleased]: https://github.com/frostime/siyuan-dailynote-today/compare/v1.12.0...HEAD
[1.12.0]: https://github.com/frostime/siyuan-dailynote-today/compare/v1.11.0...v1.12.0
[1.11.0]: https://github.com/frostime/siyuan-dailynote-today/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/frostime/siyuan-dailynote-today/compare/v1.9.3...v1.10.0
[1.9.2]: https://github.com/frostime/siyuan-dailynote-today/compare/v1.9.1...v1.9.2
[1.9.0]: https://github.com/frostime/siyuan-dailynote-today/releases/tag/v1.9.0
