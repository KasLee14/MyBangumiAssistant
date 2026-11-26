# 启动方式

这份文档只回答一件事：**这个项目怎么启动**。功能说明、模型配置与登录流程见 [README.md](README.md)。

## 最短路径

```powershell
# 首次（安装依赖 + 构建四层产物，只需跑一次；换 Node 版本或拉了大改动后重跑）
node bootstrap-pi.mjs

# 日常开发：宿主 + 前端，改前端即时生效
node dev.mjs
```

`node dev.mjs` 会自动打开 `http://127.0.0.1:5173/`；只想拿地址不开浏览器就加 `--no-open`。

## 环境要求

- Node.js `>=24.14.0 <25`（`bootstrap-pi.mjs` 会校验）
- npm
- 仅为 Windows 使用场景验证过（登录凭据走 DPAPI），其它平台未验证

## 命令总表

### 仓库根

| 命令 | 起什么 | 需要已有产物 | 前端热更 |
|---|---|---|---|
| `node bootstrap-pi.mjs` | 安装依赖 + 构建全部产物，**不启动** | 否 | — |
| `node dev.mjs` | 宿主 + Vite dev server | 宿主 `bangumi/dist/src`（前端不需要产物） | 是 |

### `bangumi/`

| 命令 | 起什么 | 需要已有产物 | 前端热更 |
|---|---|---|---|
| `npm run web` | 起宿主 Web 终端（产物形态） | `bangumi/dist/src` + `web/dist` | 否 |
| `npm run tui` | 终端交互模式（不开 Web） | `bangumi/dist/src` | 否 |
| `npm run build` | 只构建宿主 -> `bangumi/dist/src` | 否 | — |

### `web/`

| 命令 | 起什么 | 需要已有产物 | 前端热更 |
|---|---|---|---|
| `npm run dev` | 只起 Vite（需另起宿主） | 宿主可选 | 是 |
| `npm run build` | 只构建前端 -> `web/dist` | 否 | — |
| `npm run preview` | 静态托管 `web/dist`，无 `/api` 代理 | `web/dist` | 否 |

另有两个 `bin` 别名（`my-bangumi-assistant` / `bangumi-agent`），`npm link` 或全局安装后等价于 `node dist/src/main.js`。

## 1. 首次初始化

```powershell
node bootstrap-pi.mjs
```

按顺序做四件事：`npm ci` 装 `pi/` 依赖 → hydrate 并校验内置模型目录 → 构建 Pi 产物 → 装并构建 `bangumi/` 与 `web/`。

参数：

| 参数 | 作用 |
|---|---|
| `--proxy <http(s)://...>` | 安装阶段走代理（不写进配置） |
| `--catalog-only` | 只校验并填充模型目录，不装依赖、不构建 |

产物落点：

| 层 | 路径 | 由谁生成 |
|---|---|---|
| Pi 上游 | `pi/packages/<包>/dist` | `bootstrap-pi.mjs`（`build:offline`） |
| Pi 模型数据 | `pi/packages/ai/src/providers/data` | `bootstrap-pi.mjs`（hydrate） |
| 宿主 | `bangumi/dist/src` | `cd bangumi && npm run build` |
| 前端 | `web/dist` | `cd web && npm run build` |

## 2. 日常开发（推荐）

```powershell
node dev.mjs
```

它做三件事：起宿主（`bangumi/dist/src/main.js web`）、从宿主输出里取一次性令牌、用该令牌起 Vite 并让 `/api` 反代回宿主。所以浏览器走 `5173`，请求走宿主，两者同一个会话状态。

| 参数 | 默认 | 作用 |
|---|---|---|
| `--host-port <端口>` | 8787 | 宿主端口，被占用时向后顺延 |
| `--web-port <端口>` | 5173 | 前端端口，被占用时向后顺延 |
| `--proxy <地址>` | 不启用 | 宿主走该 HTTP/HTTPS 代理 |
| `--auto-proxy` | 关闭 | 宿主按系统设置自动发现代理（Windows 要读注册表） |
| `--no-open` | 关闭 | 只打印地址，不打开浏览器 |
| `-- <参数...>` | — | 原样传给宿主，例如 `node dev.mjs -- --model deepseek-chat` |

**它不做的事**：不比较产物新旧、不构建、不热更宿主。缺宿主产物会直接报错并给出 `cd bangumi && npm run build`，不会替你构建。

**退出时会发生什么**：`node dev.mjs` 自己只是个编排进程，底下的两个子进程是宿主与 Vite dev server。任一个先退出（宿主崩了、或你关掉了 Vite），它立刻把另一个也停掉，避免留下占着端口的孤儿进程，并打两行：

```
宿主已退出，正在停止前端开发服务器（避免留下占着端口的孤儿进程）…
已全部停止：宿主与前端开发服务器。
```

按 Ctrl+C 走同一套收尾，第一行换成 `收到 Ctrl+C，正在停止宿主与前端开发服务器…`。收尾退出码：Ctrl+C 与信号退出算 0，子进程异常退出的码会透传（Windows 强制结束报的 `4294967295` 之类归一成 1）。5 秒内还有进程没停，会如实写「已放弃等待」而不是假装成功。

**热更新边界**：

- 改 `web/src/**`：立即生效，不用重启。
- 改 `bangumi/src/**` 或 `pi/**`：**不生效也不报错**，跑的是旧产物。先 `cd bangumi && npm run build`，再重跑 `node dev.mjs`。
- 改 `web/` 的构建配置（`vite.config.ts`）：Vite 会自己重启 dev server，看终端提示。
