# bangumi：宿主侧

`bangumi/` 是 Bangumi AI 助手的**宿主侧**：Node + TypeScript（`"type": "module"`，`engines.node` 为 `>=24.14.0 <25`）。它一个人戴三顶帽子：**Bangumi 只读数据域**（匿名公开查询，10 个查询工具 + 2 个本地订阅工具、0 个展示工具）、**Pi 会话宿主**（模型、工具循环、会话落盘归 Pi，宿主只做注册与投影）、**Web 终端服务端**（回环 HTTP + SSE）。对 Bangumi 只读匿名公开，不修改任何账户数据；本地订阅只写本机，也不对外提供 MCP。

**动手前先读知识库入口**：[bangumi/docs/agents/index.md](docs/agents/index.md)。它把「要改什么」分到该读的那一篇文档；本文档只写每次写代码都必须读的内容。

## 不要做的事

**1. 依赖方向不得反向。**

- **规则**：`src` 根只留两个文件：`main.ts`（进程引导、环境隔离）与 `launcherMain.ts`（唯一注入点）。工具只能从 `launcherMain` 注入，`utils/` 下任何文件不得 import `src/tools/`；`utils/contract` 与 `utils/generated` 只依赖 `@bgm/contract`；`utils/text` 是叶子；`utils/web` 不进入 `utils/agent/extension/` 内部。
- **为什么**：工具面是维护入口，被注入而不是被发现——底层一旦 import 工具，工具就重新埋回深链；其余方向是既有的叶子与装配次序，反向即成环。
- **后果**：环上模块的初始化顺序不确定，症状随机，`tsc` 未必报错；工具面被底层引用后，「改工具只需要看 `src/tools/`」不再成立。

**2. 不动产物与第三方依赖。**

- **规则**：`dist/` 与 `node_modules/` 是产物；Pi 以 npm 包形式安装在 `node_modules/@earendil-works`，不改其源码。
- **为什么**：手改产物会在下次构建被覆盖，与源码分叉；手改 npm 包会被下一次 `npm ci` 冲掉。
- **后果**：跑的是手改过的旧产物，代码看着对、行为不对，且没有任何红灯。

## 必须做的事

**1. 改完 `bangumi/src` 必须重启宿主。**

- **规则**：改任何 `bangumi/src/**` 或 `packages/contract/src/**` 后重跑 `npm run dev`——它按源码时间戳自动重建过期产物（契约变了连带重编宿主），构建失败即退出。直接 `npm run web` 读的是 `dist/src/main.js`，**不构建也不检查**，那条路要先 `npm run build:host`。宿主没有热更。
- **为什么**：前端有 HMR、宿主没有，跑着的进程只加载启动时的产物；`npm run web` 这条路还会直接跑旧产物，而且**不报错**。
- **后果**：整条链路只有一半更新，症状看起来像前端 bug。

**2. 10 个查询工具 + 2 个本地订阅工具 + 0 个展示工具是产品边界。**

- **规则**：模型能看到 `search_subjects`、`search_persons`、`search_characters`、`search_releases`、`get_calendar`、`browse_subjects`、`get_details`、`get_relations`、`get_subject_comments`、`get_user_collections` 十个查询工具，以及 `get_subscriptions`、`manage_subscription` 两个本地订阅工具；11 个 `render_*` 展示工具已全部退场，结果由前端按 `toolName + data.kind` 渲染成视图。不增加任何 Bangumi 修改类工具、账户凭据通道、NSFW 与私有收藏读取，也不恢复按需发现；本地订阅只写 `<agentDir>/bgm-subscriptions.json`，不改 Bangumi 账户。清单在 `bangumi/src/tools/lib/catalog.ts`，声明到 Pi 的投影在 `bangumi/src/utils/agent/extension/blueprint.ts`。
- **为什么**：匿名公开只读是既定产品口径；展示不进模型侧后，模型每次回答少一次工具调用，也不再需要把 JSON 抄成卡片的字段。
- **后果**：任何修改能力或账户访问一旦回归，产品承诺与文档会同时失真，模型侧也没有边界可依。

**3. content 契约是生成物，不手写；当前是空契约。**

- **规则**：`packages/contract/src/content/index.ts` 只由仓库根 `npm run gen:content` 产出，当前没有任何卡片源，生成结果为空契约（`CONTENT_SPECS = {}`）。恢复展示卡片时，才需要重建 `web/src/components/content/impl/**` 与 `<Kind>.meta.ts`（写 `exposed: true`），再跑生成器与 `npm run typecheck && npm run build:host`。
- **为什么**：那份契约是展示工具与前端卡片 Props 的唯一交汇点；手写第二份必然漂移，而空契约正好把「模型侧没有展示工具」变成类型事实。
- **后果**：手改生成物会在下一次生成被覆盖；直接往 `CONTENT_SPECS` 里塞卡片而不重建前端，模型会拿到没有视图可渲染的工具。

**4. 改完代码就把知识库一起改，不再单独征询确认。**

- **规则**：新增/删除/重命名 `bangumi/src/**` 下的文件、改工具清单或 schema、改 `package.json` 的 `scripts`、改分层边界，都在**同一次改动里**更新对应的 `bangumi/docs/agents/**` 篇目。只有「文档写 A、源码是 B」这种事实分歧，才停下来问人。
- **为什么**：宿主没有 `check:docs` 门禁；同步本身就是开发的一部分，等确认只会把偏差留到下一次对话。
- **后果**：漏一次，下一个人就得拿源码反推文档，知识库从此不可信。

> 本文档与 `bangumi/docs/agents/` 下的路径一律**仓库根相对**，以 `bangumi/` 或 `web/` 开头。改完代码要同步知识库，见 [入口的「铁律」](docs/agents/index.md)。
