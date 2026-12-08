# build：可打包性门禁

> 覆盖 `web/vite.config.ts` ｜ 核对 2026-11-26

## 功能介绍

检查链第 7 步，也是唯一会写盘的一步：用 Vite 把 `web/src` 打成一个静态产物 `web/dist`，由宿主的 Web 终端按相对路径读取。它既是「能不能发布」的门禁，也是全链唯一一处真跑打包器的地方——前六步都只读源码。

## 命令

```bash
npm run build     # 在 web/ 下；实际执行 vite build
```

产物固定在 `web/dist`，`emptyOutDir: true` 会先清空再写，所以这一步不产生增量残留。

## 配置口径

| 项 | 值 | 为什么 |
|---|---|---|
| `base` | `/` | 必须是绝对路径：相对资源在 History 路由的非根地址下会解析成 `/lab/assets` 而 404 |
| `outDir` | `web/dist` | 宿主按这个固定位置读产物 |
| `emptyOutDir` | `true` | 避免旧 chunk 残留 |
| `target` | `es2022` | 与 `tsconfig.json` 的编译目标一致 |
| `sourcemap` | `false` | 产物只给宿主用，不带源码映射 |
| `chunkSizeWarningLimit` | 1200 | 单 chunk 报警阈值，调高是为了不把已知的大依赖当噪声 |
| `server` | 见下 | 只在 `vite dev` 时生效，不影响 build |

`vite.config.ts` 里的 `server` 段（端口、`/api` 反代到宿主、注入一次性令牌）只在 `npm run dev` / 仓库根 `dev.mjs` 起开发服务器时起作用，与这一步无关。

## 失败与修复

- 构建失败通常是两类：类型之外的模块解析问题（import 路径大小写、扩展名）、以及打包器自己的报错（chunk 循环、内存不足）。
- 类型问题不会在这里才暴露：第 2 步的 `tsc --noEmit` 已经拦过一遍；两边口径一致的话，构建期不该再报类型错。
- 打包报错信息里常带 chunk 名与插件名，先从最近改动的那条 import 链查起。

## 边界

- 只证明「能打包」：不证明产物能跑、路由能跳、请求能通——运行时行为没有任何测试覆盖。
- 构建不是自动化的一环：没有 CI、没有 git hook，这一步只在人跑 `npm run check` 或 `npm run build` 时发生。
- `web/dist` 是构建产物目录，允许不存在，`check:docs` 会跳过指向它的路径引用。
