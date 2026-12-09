---
name: Release and Bazaar package validation
description: Release this plugin and verify the package consumed by SiYuan Bazaar.
updated: 2026-12-09
scope:
  - plugin.json
  - package.json
  - vite.config.ts
  - .github/workflows/deploy.yml
  - CHANGELOG.md
---

# 发布与集市包校验

## 发布入口

本插件通过 `.github/workflows/deploy.yml` 发布。将变更合入 `main`，推送 `v<版本号>` 标签后，GitHub Actions 构建并向 Release 上传 `package.zip`。本地构建成功不代表远端发布成功；普通版本更新不需要再向集市提交 Pull Request。

发布前，在仓库根目录完成：

1. 同步 `plugin.json` 和 `package.json` 的版本，并将本次用户可见变更写入 `CHANGELOG.md` 的对应版本。
2. 执行 `pnpm build` 并检查生成的 `package.zip`。`vite.config.ts` 的 `emptyOutDir` 为 `false`，本地验证前应移走旧的 `dist/` 和 `package.zip`，避免旧产物混入。
3. 确认发布代码已合入 `main`，再推送分支和标签：

```bash
VERSION=$(node -p 'require("./plugin.json").version')
git push origin main
git tag -a "v$VERSION" -m "Release v$VERSION"
git push origin "v$VERSION"
```

## 发布包检查

集市读取 GitHub **Latest Release** 中名为 `package.zip` 的 asset，而不是仓库源码或本地 `dist/`。确认工作流成功、Release 不是 draft/prerelease，并验证它已成为 Latest。

| 检查项 | 本项目要求 |
|---|---|
| 包根目录 | 包含 `plugin.json`、`index.js`、`README.md`、`icon.png`、`preview.png`。 |
| 版本 | 归档内清单与发布标签一致；清单版本不含 `v`，高于已上架版本。 |
| 插件身份 | 保持既有 `name` 和仓库 URL，不通过改名处理校验失败。 |
| README | `readme.default` 非空，所有 README 路径均在归档内存在。 |
| 图片 | `icon.png` 解压后不超过 20,480 字节；`preview.png` 不超过 204,800 字节。 |
| ZIP 路径 | 使用 `/`，文件名大小写与清单引用一致。 |
| 清单字段 | 按上游白名单校验；不添加顶层 `i18n` 等自定义字段。运行时翻译仍保留在 `src/i18n/` 与包内 `i18n/`。 |

下载远端实际产物检查，不能只验本地构建包：

```bash
REPO=frostime/siyuan-dailynote-today
TAG="v$(node -p 'require("./plugin.json").version')"
WORK="tmp/release-check/$TAG"
mkdir -p "$WORK"
gh api "repos/$REPO/releases/latest" --jq '{tag: .tag_name, assets: [.assets[].name]}'
gh release download "$TAG" --repo "$REPO" --pattern package.zip --dir "$WORK"
unzip -t "$WORK/package.zip"
unzip -l "$WORK/package.zip"
unzip -p "$WORK/package.zip" plugin.json
```

若已发布但集市尚未更新，先等待 Stage 索引；若出现 `stage-fail` Issue，按其中的 Release、包 hash 和失败规则定位。

## 兼容性与上游依据

`minAppVersion` 声明运行时前提，不用于绕过包校验。当前最低版本为 3.8.7，因为指定日期创建日记依赖该版本的原生接口；清单或图片修正本身不要求提高最低版本。

集市规则可独立于思源应用升级。详细字段白名单和路径规则以 [Bazaar rules](https://github.com/siyuan-note/bazaar/tree/main/rules) 为准，索引流程见 [Stage 工作流](https://github.com/siyuan-note/bazaar/blob/main/.github/workflows/stage.yml) 与 [asset 处理代码](https://github.com/siyuan-note/bazaar/blob/main/actions/stage/index.go)。不要在本仓库复制维护完整的上游规则。
