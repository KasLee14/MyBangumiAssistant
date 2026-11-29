# checks：构建、类型、结构门禁与验证口径

> 覆盖 `bangumi/package.json` 的 `scripts` 与 `bangumi/scripts/` ｜ 核对 2026-11-30

## 功能介绍

宿主**没有自动化回归**：原有的 `test/` 目录与 `test:*` 脚本已删除，仓库里也没有 CI 工作流与 git hook。`typecheck`、`build`、`check:structure`、`check:pi-imports` 是会自动发现问题的四道闸门，其余靠人跑。

## 命令表

| 命令 | 它做什么 | 覆盖什么 / 不覆盖什么 |
|---|---|---|
| `npm run typecheck` | `tsc -p tsconfig.json --noEmit` | 覆盖 `bangumi/src/` 下的全部 `.ts`（`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`）；不覆盖 `bangumi/scripts/` 下的 `.mjs`，也不覆盖前端 |
| `npm run check:structure` | `node scripts/check-structure.mjs` | 分层断言：根只允许 `main.ts` 与 `launcherMain.ts`；工具面只能依赖 `utils/{bangumi,contract}`；`utils/` 不得反向依赖工具面；跨域只认域入口；`utils/web`、`utils/agent`、`utils/bangumi` 的允许依赖集 |
| `npm run check:pi-imports` | `node scripts/check-pi-imports.mjs` | 覆盖 `bangumi/src/` 下的 `.ts` 对 `@earendil-works/pi-*` 的**运行时**导入，只拦 `pi-ai/api/*` 与 `pi-ai/utils/*` 子路径；不覆盖 `import type` 与动态导入 |
| `npm run build` | `tsc -p tsconfig.json` | 只出宿主产物 `dist/src`；前端产物在 `web/` |
| `npm run web` | `node dist/src/main.js web` | **只读产物、自己不构建**，产物过期也不会报错 |
| `node ../dev.mjs` | 仓库根启动入口：起宿主 + Vite dev server | 前端 HMR 生效；宿主不热更、**不检查产物、也不构建** |
| `cd ../web && npm run build` | Vite 打包前端到 `web/dist` | 不碰宿主 `dist/src` |

## 一次性比对脚本（不入库）

下面这些只在重构期使用，`bangumi/scripts/` 里存在但被 `.gitignore` 排除；换机器后需要重新拿：

| 脚本 | 它产出什么 |
|---|---|
| `node scripts/snapshot-baseline.mjs <目录>` | 启动面快照：43 组参数解析结果、`--help` 全文、全部模块导出名 |
| `node scripts/compare-snapshots.mjs <before> <after>` | 逐字比对两份启动面快照，报出参数/帮助/导出名的差异 |
| `node scripts/tool-surface-snapshot.mjs <文件>` | 工具面快照：6 个工具的 name / description / parameters / exposure / presentation、路由文案与 `/api/tools` 目录视图 |
| `node scripts/handler-fingerprint.mjs` | 数据域 handler 位移指纹：比对 HEAD 与 `src/tools/impl/` 里的同名函数，要求原文一致 |
| `node scripts/tool-smoke.mjs [--online]` | 6 个工具的调用链冒烟；默认用桩客户端，`--online` 走真实上游 |

## 最低验证口径

| 你改了什么 | 最低验证 |
|---|---|
| 任意 `bangumi/src/` 下的 `.ts` | `npm run typecheck` + `npm run build` + `npm run check:structure` + `npm run check:pi-imports`，再重启（见 `bangumi/AGENTS.md` 首要规则） |
| 加/删工具、改工具参数或呈现 | 上面四条 + 真实启动一次 `node dist/src/main.js web`；「清单 = 注册结果」是**启动期断言**，只编译不启动不会暴露；再看 `/api/tools` 与过程区标题 |
| 数据域字段投影 / 上游调用 | 起 `node ../dev.mjs`，用真实查询走目标场景，逐项核对返回字段与分页 |
| 跨域类型或注入契约（`utils/contract/`） | 上面四条 + `cd ../web && npm run typecheck`（前端经 `export type *` 转发协议） |
| Web 协议 / 帧下发 / 工具目录 | `npm run typecheck` + `npm run build`，再 `cd ../web && npm run build`，在浏览器里过一遍（含 `/tools`） |
| 前端 `web/**` | `cd web && npm run typecheck && npm run build`，再在浏览器里过一遍 |
| `bootstrap-pi.mjs` | 手工 `node bootstrap-pi.mjs --catalog-only`，确认退出码 0 且 stdout 含 `Generated model data is valid` |

## 规则

**1. 仓库没有自动发现「文档过期」的机制。**

- **规则**：改完代码按 `bangumi/AGENTS.md` 的约定同步 `bangumi/docs/agents/` 下的对应篇目；引用路径前先确认它存在。
- **为什么**：宿主没有 `check:docs`（前端有）。
- **后果**：删文件忘改文档不会有任何红灯，断链只能靠下一个人撞上。

**2. 两道门禁已入库，比对脚本按需重建。**

- **规则**：`check-structure.mjs` 与 `check-pi-imports.mjs` 在 `.gitignore` 白名单里，随仓库分发；`snapshot-baseline.mjs` / `compare-snapshots.mjs` / `tool-surface-snapshot.mjs` / `handler-fingerprint.mjs` / `tool-smoke.mjs` 是一次性工具，不入库。
- **为什么**：门禁要在任何克隆上都能跑；比对脚本依赖 `dist/` 产物与一次性的目录布局，留在库里会误导后来的人以为可以复现历史基线。
- **后果**：把比对脚本当门禁写进流程后，换机器会直接找不到文件。

**3. 构建顺序：宿主先于前端。**

- **规则**：改宿主后 `npm run build`，改前端后 `cd ../web && npm run build`；`dev.mjs` 只负责起进程。
- **为什么**：宿主产物的静态托管目录默认是 `web/dist`，前端产物缺失时宿主 404 会提示「请先在 web/ 下运行 npm run build」。
- **后果**：只构建一半，页面能开但资源 404，或反过来宿主仍是旧逻辑。

## 边界

不覆盖：运行时行为、渲染结果、交互与观感——全绿只等于「类型对、结构对、能编译」。前端检查链见 `web/docs/agents/checks/`。
