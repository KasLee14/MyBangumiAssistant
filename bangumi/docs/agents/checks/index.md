# checks：构建、类型与验证口径

> 覆盖 `bangumi/package.json` 的 `scripts` 与 `bangumi/scripts/` ｜ 核对 2026-11-29

## 功能介绍

宿主**没有自动化回归**：原有的 `test/` 目录（96 个 `*.test.mjs`、约 925 个用例）与 `test:mcp` 脚本已删除，仓库里也没有 CI 工作流与 git hook。`npm run typecheck` 与 `npm run build` 是唯一会自动发现问题的两道闸门，其余靠人跑。

## 命令表

| 命令 | 它做什么 | 覆盖什么 / 不覆盖什么 |
|---|---|---|
| `npm run typecheck` | `tsc -p tsconfig.json --noEmit` | 覆盖 `bangumi/src/**/*.ts`（`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`）；不覆盖 `scripts/*.mjs`，也不覆盖前端 |
| `npm run check:pi-imports` | `node scripts/check-pi-imports.mjs` | 覆盖 `src/**/*.ts` 对 `@earendil-works/pi-*` 的**运行时**导入；不覆盖 `import type` 与动态导入 |
| `npm run build` | `tsc -p tsconfig.json` + `node scripts/copy-strategy-skills.mjs` | 只出宿主产物 `dist/src` 与策略 Skills 副本；前端产物在 `web/` |
| `npm run web` / `npm run tui` | `node dist/src/main.js web` / `node dist/src/main.js` | **只读产物、自己不构建**，产物过期也不会报错 |
| `node ../dev.mjs` | 仓库根启动入口：起宿主 + Vite dev server | 前端 HMR 生效；宿主不热更、**不检查产物、也不构建** |
| `cd ../web && npm run build` | Vite 打包前端到 `web/dist` | 不碰宿主 `dist/src` |
| `npm run bench:list` / `bench:run` / `bench:compare` | 先 `build:bench`，再执行 `dist/src/benchmark/cli.js` | 见 [benchmark](../benchmark/index.md) |
| `node scripts/sync-mcp-doc.mjs [--check]` | 从 `dist` 渲染 `bangumi/mcp.md` | 不在 `npm run build` 里，必须手动跑 |
| `node scripts/check-structure.mjs` | 结构边界断言 | 见下方「未入库的脚本」 |

## 最低验证口径

| 你改了什么 | 最低验证 |
|---|---|
| 任意 `bangumi/src/**/*.ts` | `npm run typecheck` + `npm run build`，再重启（见 `bangumi/AGENTS.md` 首要规则） |
| 工具 schema（`catalog` / `resource/lib/schemas`） | 上面两条 + `node scripts/sync-mcp-doc.mjs --check`；否则 `mcp.md` 静默过期 |
| 工具目录 / 确认政策 / 额度 / 恢复类型登记 | 构建通过还不够——这些是**启动期自检**，必须真实启动一次 `node dist/src/main.js`，`throw` 才会暴露 |
| 候选漏斗 / 收藏窗口 / 资源投影 | 起 `node ../dev.mjs`，用真实查询走目标场景，逐项核对结果与正文 |
| 写入链路 | **不要用真实账户试错**；用 `bangumi/benchmarks/` 的离线脚本，改动前后对比 `bangumi/artifacts/` 里的 trace |
| 展示 / 组件 / 正文组装 | 起 `dev.mjs`，在 Web 端实际渲染组件，检查流式、取消与历史回放 |
| 前端 `web/**` | `cd web && npm run typecheck && npm run build`，再在浏览器里过一遍 |
| `bootstrap-pi.mjs` | 手工 `node bootstrap-pi.mjs --catalog-only`，确认退出码 0 且 stdout 含 `Generated model data is valid` |

## 规则

**1. 仓库没有自动发现「文档过期」的机制。**

- **规则**：改完代码按 `bangumi/AGENTS.md` 的约定同步 `bangumi/docs/agents/**`；引用路径前先确认它存在。
- **为什么**：宿主没有 `check:docs`（前端有）；`mcp.md` 的 SHA-256 兜底测试也随 `test/` 一起删了。
- **后果**：删文件忘改文档、改 schema 忘生成 `mcp.md`，都不会有任何红灯。

**2. `scripts/` 大部分未入库，`check:pi-imports` 在新克隆里会失败。**

- **规则**：`.gitignore` 的 `bangumi/scripts/*` 只放行四个文件（`copy-strategy-skills.mjs`、`sync-mcp-doc.mjs`、`verify-weekly-broadcast.mjs`，以及 `scripts/` 目录本身）；`check-pi-imports.mjs` 与 `check-structure.mjs` **不在 git 里**。
- **为什么**：这是当前仓库的台账事实，不是设计——新克隆执行 `npm run check:pi-imports` 会报「找不到脚本」。
- **后果**：换机器或重新克隆后，两道门禁之一直接不可用；接手的人会以为自己环境坏了。

**3. 构建顺序：宿主先于前端。**

- **规则**：改宿主后 `npm run build`，改前端后 `cd ../web && npm run build`；`dev.mjs` 只负责起进程。
- **为什么**：宿主产物的静态托管目录默认是 `web/dist`，前端产物缺失时宿主 404 会提示「请先在 web/ 下运行 npm run build」。
- **后果**：只构建一半，页面能开但资源 404，或反过来宿主仍是旧逻辑。

## 边界

不覆盖：运行时行为、渲染结果、交互与观感——全绿只等于「类型对、能编译」。前端检查链见 `web/docs/agents/checks/`。
