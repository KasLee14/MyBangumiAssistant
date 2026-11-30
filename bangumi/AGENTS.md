# bangumi：宿主侧

`bangumi/` 是 Bangumi AI 助手的**宿主侧**：Node + TypeScript（`"type": "module"`，`engines.node` 为 `>=24.14.0 <25`）。它一个人戴三顶帽子：**Bangumi 只读数据域**（匿名公开查询，6 个聚合工具）、**Pi 会话宿主**（模型、工具循环、会话落盘归 Pi，宿主只做注册与投影）、**Web 终端服务端**（回环 HTTP + SSE）。只读匿名公开，不修改任何账户数据，也不对外提供 MCP。

**动手前先读知识库入口**：[bangumi/docs/agents/index.md](docs/agents/index.md)。它把「要改什么」分到该读的那一篇文档；本文档只写每次写代码都必须读的内容。

## 不要做的事

**1. 依赖方向不得反向。**

- **规则**：`src` 根只有两个文件：`main.ts`（进程引导、环境隔离）与 `launcherMain.ts`（唯一注入点）。工具只能从 `launcherMain` 注入，`utils/` 下任何文件不得 import `src/tools/`；`src/tools/` 只能依赖 `utils/bangumi` 与 `utils/contract`；`utils/bangumi` 是叶子，不依赖 agent、web、launcher；`utils/agent` 不依赖 `utils/launcher`；`utils/web` 只依赖 `utils/{bangumi,contract,error,text}` 与 `utils/agent/runtime`；`utils/{error,text}` 不依赖任何业务域。
- **为什么**：工具面是维护入口，被注入而不是被发现——底层一旦 import 工具，工具就重新埋回深链；其余方向是既有的叶子与装配次序，反向即成环。
- **后果**：环上模块的初始化顺序不确定，症状随机，`tsc` 未必报错；工具面被底层引用后，「改工具只需要看 `src/tools/`」不再成立。

**2. 不动产物与第三方依赖。**

- **规则**：`dist/` 与 `node_modules/` 是产物；Pi 以 npm 包形式安装在 `node_modules/@earendil-works`，不改其源码。
- **为什么**：手改产物会在下次构建被覆盖，与源码分叉；手改 npm 包会被下一次 `npm ci` 冲掉。
- **后果**：跑的是手改过的旧产物，代码看着对、行为不对，且没有任何红灯。

## 必须做的事

**1. 改完 `bangumi/src` 必须重建产物并重启。**

- **规则**：改任何 `bangumi/src/**` 后跑 `npm run typecheck && npm run build`（宿主 `tsc`），然后重跑仓库根的 `node dev.mjs`。`npm run web` 读的是 `dist/src/main.js`，自己**不构建**；宿主没有热更。
- **为什么**：改完不构建，跑的还是旧代码，而且**不报错**；前端有 HMR，宿主没有。
- **后果**：整条链路只有一半更新，症状看起来像前端 bug（实测踩过：界面没有过程控制行，因为宿主还是旧投影）。

**2. 只读 6 工具是产品边界。**

- **规则**：模型只看得到 `search`、`browse`、`get_details`、`get_relations`、`get_subject_comments`、`get_user_collections` 六个聚合工具；不增加任何修改类工具、账户凭据通道、NSFW 与私有收藏读取，也不恢复按需发现。工具声明与实现在 `bangumi/src/tools/impl/<工具>.ts`，清单在 `src/tools/lib/catalog.ts`，声明到 Pi 的投影在 `src/utils/agent/extension/blueprint.ts`。
- **为什么**：匿名公开只读是既定产品口径；多一个入口就多一条没有确认链路兜底的路径。
- **后果**：任何修改能力或账户访问一旦回归，产品承诺与文档会同时失真，而且模型侧没有任何边界可依。

**3. 改完代码就把知识库一起改，不再单独征询确认。**

- **规则**：新增/删除/重命名 `bangumi/src/**` 下的文件、改工具清单或 schema、改 `package.json` 的 `scripts`、改分层边界，都在**同一次改动里**更新 `bangumi/docs/agents/**` 对应篇目。只有「文档写 A、源码是 B」这种事实分歧，才停下来问人。
- **为什么**：宿主没有 `check:docs` 门禁；同步本身就是开发的一部分，等确认只会把偏差留到下一次对话。
- **后果**：漏一次，下一个人就得拿源码反推文档，知识库从此不可信。

> 本文档与 `bangumi/docs/agents/` 下的路径一律**仓库根相对**，以 `bangumi/` 或 `web/` 开头。改完代码要同步知识库，见 [入口的「铁律」](docs/agents/index.md)。
