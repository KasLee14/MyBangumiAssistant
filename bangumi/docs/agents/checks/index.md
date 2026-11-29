# checks：构建、类型与验证口径

> 覆盖 `bangumi/package.json` 的 `scripts` 与 `bangumi/scripts/` ｜ 核对 2026-11-29

## 功能介绍

宿主**没有自动化回归**：原有的 `test/` 目录与 `test:*` 脚本已删除，仓库里也没有 CI 工作流与 git hook。`npm run typecheck` 与 `npm run build` 是唯一会自动发现问题的两道闸门，其余靠人跑。

## 命令表

| 命令 | 它做什么 | 覆盖什么 / 不覆盖什么 |
|---|---|---|
| `npm run typecheck` | `tsc -p tsconfig.json --noEmit` | 覆盖 `bangumi/src/` 下的全部 `.ts`（`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`）；不覆盖 `bangumi/scripts/` 下的 `.mjs`，也不覆盖前端 |
| `npm run check:pi-imports` | `node scripts/check-pi-imports.mjs` | 覆盖 `bangumi/src/` 下的 `.ts` 对 `@earendil-works/pi-*` 的**运行时**导入，只拦 `pi-ai/api/*` 与 `pi-ai/utils/*` 子路径；不覆盖 `import type` 与动态导入 |
| `npm run build` | `tsc -p tsconfig.json` | 只出宿主产物 `dist/src`；前端产物在 `web/` |
| `npm run web` | `node dist/src/main.js web` | **只读产物、自己不构建**，产物过期也不会报错 |
| `node ../dev.mjs` | 仓库根启动入口：起宿主 + Vite dev server | 前端 HMR 生效；宿主不热更、**不检查产物、也不构建** |
| `cd ../web && npm run build` | Vite 打包前端到 `web/dist` | 不碰宿主 `dist/src` |
| `node scripts/check-structure.mjs` | 结构边界断言 | 见下方「未入库的脚本」 |

## 最低验证口径

| 你改了什么 | 最低验证 |
|---|---|
| 任意 `bangumi/src/` 下的 `.ts` | `npm run typecheck` + `npm run build`，再重启（见 `bangumi/AGENTS.md` 首要规则） |
| 工具声明（`bangumi/tools.ts`）或工具注册表 | 上面两条 + 真实启动一次 `node dist/src/main.js web`；「表 = 装配结果」是**启动期断言**，只编译不启动不会暴露 |
| 数据域字段投影 / handler | 起 `node ../dev.mjs`，用真实查询走目标场景，逐项核对返回字段与分页 |
| Web 协议 / 帧下发 / 工具目录 | `npm run typecheck` + `npm run build`，再 `cd ../web && npm run build`，在浏览器里过一遍（含 `/tools`） |
| 前端 `web/**` | `cd web && npm run typecheck && npm run build`，再在浏览器里过一遍 |
| `bootstrap-pi.mjs` | 手工 `node bootstrap-pi.mjs --catalog-only`，确认退出码 0 且 stdout 含 `Generated model data is valid` |

## 规则

**1. 仓库没有自动发现「文档过期」的机制。**

- **规则**：改完代码按 `bangumi/AGENTS.md` 的约定同步 `bangumi/docs/agents/` 下的对应篇目；引用路径前先确认它存在。
- **为什么**：宿主没有 `check:docs`（前端有）。
- **后果**：删文件忘改文档不会有任何红灯，断链只能靠下一个人撞上。

**2. `scripts/` 大部分未入库，`check:pi-imports` 在新克隆里会失败。**

- **规则**：`.gitignore` 只放行 `bangumi/scripts/` 下的少量脚本，其中 `verify-weekly-broadcast.mjs` 仍存在、另两个白名单条目指向已删脚本；`check-pi-imports.mjs` 与 `check-structure.mjs` **不在 git 里**。
- **为什么**：这是当前仓库的台账事实，不是设计——新克隆执行 `npm run check:pi-imports` 会报「找不到脚本」。
- **后果**：换机器或重新克隆后，两道门禁之一直接不可用；接手的人会以为自己环境坏了。

**3. 构建顺序：宿主先于前端。**

- **规则**：改宿主后 `npm run build`，改前端后 `cd ../web && npm run build`；`dev.mjs` 只负责起进程。
- **为什么**：宿主产物的静态托管目录默认是 `web/dist`，前端产物缺失时宿主 404 会提示「请先在 web/ 下运行 npm run build」。
- **后果**：只构建一半，页面能开但资源 404，或反过来宿主仍是旧逻辑。

## 边界

不覆盖：运行时行为、渲染结果、交互与观感——全绿只等于「类型对、能编译」。前端检查链见 `web/docs/agents/checks/`。
