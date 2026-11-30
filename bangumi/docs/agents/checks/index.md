# checks：构建、类型与验证口径

> 覆盖 `bangumi/package.json` 的 `scripts` ｜ 核对 2026-11-30

## 功能介绍

宿主**没有自动化回归**：原有的 `test/` 目录与 `test:*` 脚本已删除，仓库里也没有 CI 工作流、git hook 与结构/导入门禁脚本。`typecheck` 与 `build` 是仅有的两道自动发现问题闸门，其余靠人跑。

三端是同一个 npm workspaces monorepo，命令入口在仓库根；下表以根命令为主，子包目录里的同名脚本仍可用（npm 会把根 `node_modules/.bin` 一并加入 PATH）。

## 命令表

| 命令（仓库根） | 它做什么 | 覆盖什么 / 不覆盖什么 |
|---|---|---|
| `npm run gen:content` | 从 `web/src/components/content/impl/**` 的 Props 与 meta 生成宿主 content 契约与实验室 JSON | 生成物两份；不校验运行时行为 |
| `npm run typecheck` | 宿主与前端依次 `tsc --noEmit` | 覆盖 `bangumi/src/` 全部 `.ts`（`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`）与 `web/src`；不覆盖 `.mjs` 脚本 |
| `npm run build:host` | `tsc -p tsconfig.json` | 只出宿主产物 `dist/src`；前端产物用 `npm run build:web` |
| `npm run web` | `node dist/src/main.js web` | **只读产物、自己不构建**，产物过期也不会报错 |
| `npm run dev` | 仓库根启动入口：起宿主 + Vite dev server | 前端 HMR 生效；宿主不热更、**不检查产物、也不构建** |
| `npm run build:web` | Vite 打包前端到 `web/dist` | 不碰宿主 `dist/src` |
| `npm run setup` | 根 `npm ci` + 生成 + 宿主/前端构建 + Electron 二进制 | 一次性初始化；失败即停 |

子包直接跑也等价：`bangumi/` 下的 `npm run build` = 根的 `build:host`，`web/` 下的 `npm run build` = 根的 `build:web`。

## 最低验证口径

| 你改了什么 | 最低验证 |
|---|---|
| `web/src/components/content/impl/**` 的 Props / meta | `npm run gen:content`；然后 `npm run build:host`，再 `npm run check:web`（`check:cards` 会比对两份生成物） |
| 任意 `bangumi/src/` 下的 `.ts` | `npm run typecheck` + `npm run build:host`，再重启（见 `bangumi/AGENTS.md` 首要规则） |
| 加/删工具、改工具参数或呈现 | 上面两条 + 真实启动一次 `npm run web`；「清单 = 注册结果」是**启动期断言**，只编译不启动不会暴露；再看 `/api/tools` 与过程区标题 |
| 数据域字段投影 / 上游调用 | 起 `npm run dev`，用真实查询走目标场景，逐项核对返回字段与分页 |
| 跨域类型或注入契约（`utils/contract/`） | 上面两条 + `npm run typecheck`（已含前端；前端经 `export type *` 转发协议） |
| Web 协议 / 帧下发 / 工具目录 | `npm run build`，在浏览器里过一遍（含 `/tools`） |
| 前端 `web/**` | `npm run check`，再在浏览器里过一遍 |
| `bootstrap-pi.mjs` / 根 `package.json` | 手工 `npm run setup`，确认退出码 0 且能装完依赖并构建宿主与前端；它会在宿主 typecheck/build 前先跑生成器 |

## 规则

**1. 仓库没有自动发现「文档过期」的机制。**

- **规则**：改完代码按 `bangumi/AGENTS.md` 的约定同步 `bangumi/docs/agents/` 下的对应篇目；引用路径前先确认它存在。
- **为什么**：宿主没有 `check:docs`（前端有）。
- **后果**：删文件忘改文档不会有任何红灯，断链只能靠下一个人撞上。

**2. 构建顺序：宿主先于前端。**

- **规则**：改宿主后先 `npm run gen:content`（若动了 content 组件），再 `npm run build:host`；改前端后 `npm run build:web`；`npm run dev` 只负责起进程。
- **为什么**：宿主产物的静态托管目录默认是 `web/dist`，前端产物缺失时宿主 404 会提示「请先构建前端」。
- **后果**：只构建一半，页面能开但资源 404，或反过来宿主仍是旧逻辑。

## 边界

不覆盖：运行时行为、渲染结果、交互与观感——全绿只等于「类型对、能编译」。前端检查链见 `web/docs/agents/checks/`。
