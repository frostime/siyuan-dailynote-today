# Project Context

**Name**: siyuan-dailynote-today
**Description**: SiYuan plugin for Daily Note workflows: open today's note, browse notes by date and notebook, reserve blocks, handle duplicate notes, and move blocks/docs into today's note.
**Repo**: https://github.com/frostime/siyuan-dailynote-today

## Tech Stack
- TypeScript
- Svelte 4
- Vite 5 library build
- SiYuan Plugin API
- YAML-based i18n via custom Vite plugin
- pnpm / Node.js scripts

## Key Paths

| Path | Purpose |
|------|---------|
| `src/index.ts` | Plugin entrypoint and lifecycle wiring |
| `src/global-status.ts` | Settings manager and persisted setting defaults |
| `src/global-notebooks.ts` | Runtime notebook registry and default notebook selection |
| `src/serverApi.ts` | Thin wrappers around SiYuan kernel APIs |
| `src/func/dailynote/` | Daily-note path/status/open/create/duplicate handling |
| `src/func/reserve/` | Reservation date parsing, attributes, retrieval insertion |
| `src/func/move.ts` | Move block/document into today's daily note |
| `src/components/` | Svelte/DOM UI for settings, toolbar, gutter, dock |
| `src/i18n/*.yaml` | Source i18n dictionaries |
| `vite.config.ts` | Build, dev output, static copy, zip packaging |

## Conventions

- Use `@/` alias for imports from `src/`.
- Treat `src/i18n/*.yaml` as source; generated JSON belongs in build output.
- Persist plugin settings through `settings` in `src/global-status.ts`.
- Access SiYuan kernel APIs through `src/serverApi.ts`.
- Daily-note identity uses `custom-dailynote-YYYYMMDD`.
- Reservation identity uses `custom-reservation=YYYYMMDD`.
- Default notebook is configured by notebook ID; empty means first open non-guide notebook returned by SiYuan.
- Build outputs are `dev/`, `dist/`, and `package.zip`; do not treat them as source.

## Docs Index

Start with [the developer documentation index](docs/index.md). It routes changes to the lifecycle, view interaction, reservation, Protyle, release, and terminology references.

