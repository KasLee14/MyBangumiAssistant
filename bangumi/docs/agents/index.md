# index：知识库入口

## 功能介绍

这是 `bangumi/`（宿主侧）知识库的**入口文件**。知识库只做两件事：**把 AI 送到该读的文件**、**统一开发风格**；它不是代码的事实源。

宿主是 Node + TypeScript 的 Pi 会话宿主：对外暴露 11 个只读查询工具与 9 个本机订阅、规则和下载工具（0 个展示工具），内置一个回环 HTTP + SSE 的本地 Web 终端服务端。对话循环、工具协议与会话落盘归 Pi，宿主只做注册与投影。

读法三步：在这里判断问题属于哪一层 → 进该篇文档的索引定位到具体文件 → 打开源码交叉验证。

`bangumi/src/` 只有三个一级目录加两个根文件：`tools/`（工具面，日常迭代的主入口）、`prompt/`（系统提示词与工具契约）、`utils/`（宿主底层），以及 `launcherMain.ts`（唯一注入点）与 `main.ts`（进程引导）。各层文档按「父级只描述当前层级、子级靠对子级的索引引导」组织；文档中的路径一律**仓库根相对**，以 `bangumi/` 开头。改完代码要同步知识库，见本文档的「铁律」。

## 质量门禁

宿主与 web、contract、desktop 共用 `packages/eslint-config`：`npm run lint --workspace bangumi` 跑 TS 类型感知 + Node 全局规则，`npm run typecheck --workspace bangumi` 跑 `tsc`，`npm run test:host` 跑下载域 34 条假 qB 用例；格式化由根 `npm run format:check` 统一检查。改 `bangumi/src/**` 后至少跑这三条，提交前由 CI 跑全量 lint、format 与两端检查链。文档断链与过期说法不会被脚本拦住。

## 索引

### 顶层文件夹

| 文件夹 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [prompt](prompt/index.md) | 系统提示词七段与二十个工具契约（调用后才披露），含十一种展示意图清单 | `bangumi/docs/agents/prompt/index.md` | 改人设、改回答方式、改路由说法、改工具契约 |
| [tools](tools/index.md) | 工具面：11 个查询工具与 9 个本机工具的声明、参数与执行 | `bangumi/docs/agents/tools/index.md` | 加/改工具、改参数、改中文标题 |
| [utils](utils/index.md) | 宿主底层：12 个功能域的入口与约定 | `bangumi/docs/agents/utils/index.md` | 不知道某段底层在哪、判断某段该放哪一层 |

### utils 的 12 个域

**每域一个目录、一篇 `index.md`**，由 [utils 入口](utils/index.md) 索引；这里是速查，细节以各篇为准。

| 域 | 含义 | 场景 |
|---|---|---|
| [agent](utils/agent/index.md) | Pi 会话装配：扩展、运行时与会话标题 | 改注册顺序、改模型请求、改可见工具 |
| [bangumi](utils/bangumi/index.md) | 只读数据域：客户端、错误、归一与实体投影 | 改上游请求、加错误码、改字段投影 |
| [proxy](utils/proxy/index.md) | 代理策略：环境变量、系统代理与直连的判定 | 改代理发现顺序、排查走没走代理 |
| [anibt](utils/anibt/index.md) | AniBT 只读资源：按 bgmId 查字幕组与最近 30 条资源 | 改订阅资源查询、换供源、加筛选 |
| [age](utils/age/index.md) | AGE 在线播放：搜索页与详情页解析、标题匹配、第一集与详情降级 | 改 AGE 匹配、站点解析或外跳地址限制 |
| [qbittorrent](utils/qbittorrent/index.md) | 本机 qBittorrent：登录、任务、设置与密码存储 | 改连接、添加下载、任务状态或密码 |
| [downloads](utils/downloads/index.md) | 下载编排：匹配、三层去重、记录与调度 | 改手动下载、自动追番、去重或范围 |
| [contract](utils/contract/index.md) | 跨域纯类型：工具声明、目录与注入契约 | 工具面、装配与 Web 三方共用一种形状时 |
| [error](utils/error/index.md) | 错误形状与结构化诊断 | 加错误码、改诊断字段 |
| [launcher](utils/launcher/index.md) | 宿主编排：参数、数据目录、入口分派与释放 | 改启动参数、子命令、装配顺序 |
| [text](utils/text/index.md) | 文本出口：凭据脱敏与会话展示名 | 加脱敏规则、改会话名显示 |
| [web](utils/web/index.md) | 浏览器服务端：命令、投影、SSE 与会话视图 | 改 HTTP 命令、帧下发、工具视图 |

**新增一个文件夹时**：建 `bangumi/docs/agents/<文件夹>/index.md` 并在本表补一行；`utils/` 下新增域还要在 [utils 入口](utils/index.md) 的域表补一行。

## 铁律

**1. 知识库不是事实源。**

- **规则**：知识库只用于定位；把知识库作为依据时，必须到真实源码中交叉验证。发现文档与源码不符，向人暴露，不要自行裁决。
- **为什么**：文档会滞后、会写错；它给的是路径与线索，不是结论。宿主的分层靠「谁持有状态、谁只做接线」区分，这类判断只能靠读代码确认。
- **后果**：拿过期描述当依据，会直接改错地方，而且错误会被「文档就是这么写的」掩盖，事后极难发现。

**2. 修改代码后一定同步更新知识库，不再先问。**

- **规则**：任何改动都在**同一次改动内**更新对应篇目——新增/删除/重命名 `bangumi/src/**` 下的文件、改工具清单或 schema、改 `package.json` 的 `scripts`、改分层边界与依赖方向都算。只有「文档写 A、源码是 B」这种事实分歧，才停下来问用户。
- **为什么**：知识库一旦与源码脱节就不可信，比没有知识库更糟；同步本身就是开发的一部分，等确认只会把偏差留到下一次对话。
- **后果**：下一次对话按过期文档改错地方，断链与过期说法不会被任何脚本拦住。

**3. 文档里的路径必须真实存在。**

- **规则**：写路径时先确认它在磁盘上；引用不存在的文件比不写更糟。删文件时把引用它的篇目一起改。
- **为什么**：宿主侧没有自动校验文档的脚本，错误只能靠读者撞上。
- **后果**：读者按图索骥找不到文件，会反过来怀疑整份知识库。
