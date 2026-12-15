# utils：宿主底层入口

## 功能介绍

工具面以外的全部宿主实现都在这一层，按功能域分成 **12 个目录**：**每个域一个 `index.ts` 作为唯一的对外导出面**，跨域只认域入口。工具面在 `bangumi/src/tools/`，由 `src/launcherMain.ts` 注入；`utils/` 下任何文件都不得反向 import 它。

这一层只认识两样外部事实：**Pi 的装配接口**（agent 域）与 **`@bgm/contract` 跨端契约**（contract / error 的纯类型来源）。对话循环、工具协议、会话落盘与前端渲染都不在这里。

## 读法

1. 先按「这是哪一类事」选域：启动参数 → launcher；模型与会话 → agent；HTTP 与 SSE → web；上游数据 → bangumi；代理策略 → proxy；AniBT 资源 → anibt；AGE 在线播放 → age；qBittorrent 通信 → qbittorrent；订阅下载编排 → downloads；跨域形状 → contract；错误 → error；字符串脱敏 → text。
2. 进该域的 `index.md` 定位到文件；域内文件之间直接互相引用是允许的，跨域必须走 `index.ts`。
3. 判断「这段代码该放哪」用两条硬判据：**它被谁消费**、**它持有什么状态**。不知道时先读 [agent](agent/index.md) 与 [launcher](launcher/index.md) 两篇的装配顺序。

## 12 个域

| 域 | 它是什么 | 什么时候进去 |
|---|---|---|
| [agent](agent/index.md) | Pi 会话装配：扩展、运行时、会话标题 | 改模型请求、注册时机、可见工具、会话名 |
| [bangumi](bangumi/index.md) | 只读数据域：客户端、错误、归一与实体投影 | 改上游请求、错误码、字段投影 |
| [proxy](proxy/index.md) | 代理策略：环境变量、系统代理与直连的判定 | 改代理发现顺序、排查走没走代理 |
| [anibt](anibt/index.md) | AniBT 只读资源：按 bgmId 查字幕组与最近 30 条资源 | 改订阅资源查询、换供源、加筛选 |
| [age](age/index.md) | AGE 在线播放：搜索、匹配置信与第一集详情解析 | 改 AGE 匹配、解析或外跳地址限制 |
| [qbittorrent](qbittorrent/index.md) | qBittorrent Web API：登录、任务、设置与密码存储 | 改连接、添加下载、任务状态或密码 |
| [downloads](downloads/index.md) | 下载编排：匹配、三层去重、记录与调度 | 改手动下载、自动追番、去重或范围 |
| [contract](contract/index.md) | 跨域纯类型：工具声明、目录、呈现规格与注入契约 | 工具面与 Web 需要同一种形状时 |
| [error](error/index.md) | 错误形状与结构化诊断 | 加错误码、改诊断字段、改对外错误文案 |
| [launcher](launcher/index.md) | 宿主编排：参数、数据目录、入口分派与释放 | 改启动参数、子命令、装配顺序 |
| [text](text/index.md) | 文本出口：凭据脱敏与会话展示名 | 加脱敏规则、改会话名显示 |
| [web](web/index.md) | 浏览器服务端：命令表、帧下发、会话视图与静态托管 | 改 HTTP 命令、SSE、工具视图、历史重建 |

## 规范

**1. 跨域只认 `index.ts`，域内文件互相直接引用。**

- **规则**：域外要用 agent 的能力就 import `bangumi/src/utils/agent/index.ts`，不写 `../../agent/runtime/session.js` 这类直达内部文件的路径。
- **为什么**：域入口是这个域「对外承诺什么」的唯一表达；直达内部文件会让内部重构变成跨域改动，改名时报错会散落在别的域里。

**2. 依赖单向，叶子不反向。**

- **规则**：`launcher` 可以依赖 `{agent, web, contract, error, text, proxy}`；`agent` 不依赖 `launcher`；`web` 允许依赖 `agent/runtime`、`downloads` 与 `{bangumi, anibt, contract, error, text, proxy}`，但不得进入 `agent/extension/` 内部；`downloads` 依赖 `{anibt, qbittorrent, contract, error}`，**不依赖 web**，订阅存储由 `web` 注入；`qbittorrent` 只依赖 `contract` 与 `error`；`bangumi` 只被工具面与 web 消费，自身不依赖 agent/web/launcher，可依赖 `proxy`；`anibt` 只被 web、downloads 与工具面消费，不依赖 agent/web/launcher，可依赖 `proxy`；`age` 只被 web 与工具面消费，不依赖 agent/web/launcher，可依赖 `contract` 与 `proxy`；`proxy` 不依赖任何业务域，只被 agent、web、anibt、bangumi 与 launcher 消费；`contract` 只放类型（`@bgm/contract` 与宿主内部纯类型），不含运行时值；`error` 可依赖 `text`；`text` 不依赖任何业务域。Web 与工具面通过 `ToolServices` 共用同一个 `WebServices` 实例。
- **为什么**：这条链是装配顺序的镜像；反向即成环，而环上模块的初始化顺序不确定。
- **后果**：症状随机、`tsc` 未必报错，排障要读初始化顺序。

**3. 不在 `utils/` 根平铺文件；新域必须带 `index.ts`。**

- **规则**：新功能要么进已有域，要么新开一个有明确一句话职责、带 `index.ts` 的域。
- **为什么**：这些域已经覆盖了宿主的全部职责，根目录再散文件就退化成杂物袋，「底层不认识工具」这条边界也就没人守了。

**4. 工具面不得出现在这一层。**

- **规则**：`utils/` 下不 import `bangumi/src/tools/`，需要工具事实时写成注入契约（[contract](contract/index.md) 的 `HostCapability` / `BangumiTool`），由 `launcherMain` 传进来。
- **为什么**：工具面是维护入口，底层持有工具就等于把工具重新埋回深链，改工具又得在底层找。

**5. `src/` 根只留两个文件。**

- **规则**：`bangumi/src/main.ts`（进程引导、环境隔离）与 `bangumi/src/launcherMain.ts`（唯一注入点）是仅有的根文件；其余实现按域放 `src/utils/`。
- **为什么**：根目录是「这个进程的入口长什么样」的答案，混入实现后入口就失去判读价值。

## 边界

不覆盖：工具契约、实现与呈现（[tools](../tools/index.md)）；系统提示词（[prompt](../prompt/index.md)）；Pi 的对话循环与工具协议（归 Pi）；前端（`web/src/**`，前端知识库在 `web/docs/agents/`）。
