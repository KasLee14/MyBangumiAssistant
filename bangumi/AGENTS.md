# 宿主侧协作约束

Node + TypeScript 宿主负责 Bangumi 公开查询、Pi 会话接入及本地回环 HTTP + SSE 服务。修改前读[知识库入口](docs/agents/index.md)，按任务核对源码。

## 依赖方向

`src` 根只留两个文件：`main.ts`（进程引导、环境隔离）与 `launcherMain.ts`（唯一注入点）。工具只能从 `launcherMain` 注入，`utils/` 下任何文件不得 import `src/tools/`；`utils/contract` 只依赖 `@bgm/contract`；`utils/text` 是叶子；`utils/web` 不进入 `utils/agent/extension/` 内部。

不手改 dist/、node_modules/ 或 Pi 依赖。

## 产品与工具边界

- 已批准范围为 11 个只读查询工具、9 个本机工具、0 个展示工具。改变范围需要明确的产品需求。具体名称与顺序见[工具清单](src/tools/lib/catalog.ts)，Pi 声明见[投影](src/utils/agent/extension/blueprint.ts)。
- Bangumi 仅匿名公开只读，禁止账户凭据通道、修改类工具、NSFW 和私有收藏读取。本机订阅、规则和下载工具只写本机文件与 qBittorrent，模型不得直接添加下载任务。
- 前端按 toolName + data.kind 渲染结果，不恢复 render_* 展示工具或按需发现。

## 构建与验证

- 宿主无热更新。改 bangumi/src/** 或 packages/contract/src/** 后，实际运行验证前确保重建并重新加载最新产物。npm run dev 启动时检查过期产物，npm run web 只读取产物，必要时先 npm run build:host。
- 离线测试或静态检查无需额外启动开发服务器。不要擅自终止用户独立启动且用途不明的进程。
- 逻辑变化运行相关测试、类型检查和相应 lint。工具契约、公共处理链、注册与投影变化运行 npm run check:host、npm run test:host、npm run lint --workspace bangumi，并验证消费者。跨端变化运行 npm run check 并联测。

## 知识库维护

在同一次改动中更新受影响的索引、路径、命令、行为、契约和边界说明，描述未失效时无需改文档。引用路径须核实存在，删除或移动文件时检查引用。

范围内可核实的事实偏差直接修正。涉及产品预期、安全边界或已确认设计时先核对需求、测试和决定，勿按现状覆盖约束。仍有关键歧义时只暂停依赖该决定的部分。
