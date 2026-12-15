# agent：Pi 会话装配

## 功能介绍

宿主与 Pi 的交界面，分三个子域，每个子域都有自己的 `index.ts` 作为唯一导出面：

- **`extension/`**：一次 Pi 扩展。建作用域，注册会话标题、本人账号段注入与工具契约披露钩子，再把入口注入的工具清单逐个投影成 Pi 定义装进 Pi。
- **`runtime/`**：一次会话运行时。模型提供方、Pi 服务、会话创建与初始可见工具、undici 传输。
- **`session/`**：会话标题这类与 Pi 会话生命周期相关、但不属于扩展装配的附加能力。

域的边界是「装配」：Pi 负责对话循环、工具协议、历史与落盘，宿主只做注册与投影。**这一层不认识任何具体工具**——`config.tools` 由 `src/launcherMain.ts` 注入；系统提示词是入口渲染好的一整段字符串，工具契约是入口注入的工具名映射，运行时与扩展都只透传、不写文案。

## 读法

1. 先判断问题落在哪个子域：注册时机与模型可见形状 → `extension/`；模型请求、服务、可见工具集 → `runtime/`；会话标题 → `session/`。
2. 装配顺序只看两个入口函数：`createBangumiExtension`（`bangumi/src/utils/agent/extension/factory.ts`）与 `createBangumiRuntime`（`bangumi/src/utils/agent/runtime/host.ts`）。
3. 要回答「模型这轮能看到哪些工具」，读 `bangumi/src/utils/agent/runtime/session.ts` 的 `registeredTools` / `initialToolNames` 与 `installSessionOverrides`。
4. 域外引用走 `agent/index.ts`；`utils/web` 只允许依赖 `runtime/`，不得进入 `extension/` 内部实现。

## 索引

### 域入口

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/index.ts` | 域入口：再导出扩展工厂、工具投影与运行时构造（含类型），不写实现 | 域外引用 |

### extension/

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/extension/index.ts` | 子域唯一导出面 | 域外取扩展工厂与工具投影 |
| `bangumi/src/utils/agent/extension/factory.ts` | 唯一装配入口，只表达顺序：建作用域 → 注册会话标题 → 装本人账号段 → 装工具契约披露 → 按 `config.tools` 逐个 `registerTool` | 改注册顺序 |
| `bangumi/src/utils/agent/extension/context.ts` | Pi context 钩子在每次模型请求前压缩查询列表，将上轮工具结果改为定位摘要，保留原始会话与展示载荷 | 调整模型输入 |
| `bangumi/src/utils/agent/extension/disclosure.ts` | `installToolPromptDisclosure`：`tool_result` 钩子把该工具的契约段与命中的动态段追加到结果文本末尾；保留 `details` 与 `structuredContent`，失败与未知工具原样返回 | 改披露时机、改结果包装 |
| `bangumi/src/utils/agent/extension/profile.ts` | `installUserProfile`：`before_agent_start` 钩子把本人 username 写进 `systemPromptOptions.sections.user_profile`（未配置时给引导句），设置保存后下一轮即生效 | 改「我」是谁的注入口径 |
| `bangumi/src/utils/agent/extension/blueprint.ts` | 工具声明 → Pi `ToolDefinition`：zod 转 JSON Schema、`exposure: 'direct'`、`defaultActive: true`、参数校验与错误信封；`toolBlueprint` 另供目录页取注册形状 | 改模型可见形状 |
| `bangumi/src/utils/agent/extension/scope.ts` | 作用域：配置、复用注入的客户端/代理、观察当前模型 | 找一个能力的持有者 |
| `bangumi/src/utils/agent/extension/config.ts` | `BangumiExtensionConfig`：`timeoutMs`、必填的 `tools` / `toolPrompts` / `promptNotes`、可注入的 `generateSessionTitle` / `profile` / `client` / `proxyManager` | 加入口注入项 |

### runtime/

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/runtime/index.ts` | 子域唯一导出面 | 域外取运行时与传输 |
| `bangumi/src/utils/agent/runtime/host.ts` | `createBangumiRuntime`：每次建会话按「模型 → 设置 → 服务 → 会话」重新装配，模型运行时除外 | 改装配顺序 |
| `bangumi/src/utils/agent/runtime/provider.ts` | `withProviderFetch` / `openModelRuntime`：把宿主 HTTP 传输与终止错误脱敏包在 Pi 原生 Provider 外，重试交给 Pi 会话层 | 改一次模型请求怎么发出 |
| `bangumi/src/utils/agent/runtime/services.ts` | `openSettings` / `openServices`：隔离设置、内联扩展工厂、不加载其它扩展与项目上下文、把入口渲染好的 `systemPrompt` 原样注入 Pi | 改服务装配 |
| `bangumi/src/utils/agent/runtime/session.ts` | `resolveModel` / `registeredTools` / `initialToolNames` / `createSession` / `installSessionOverrides`：解析模型与思考级别、建会话、收敛可见工具、开串行执行 | 改初始可见工具、串行开关 |
| `bangumi/src/utils/agent/runtime/transport.ts` | `createPiTransport`：按目标 URL 从共用 `AutoProxyManager` 取 dispatcher 的 fetch | 改传输 |
| `bangumi/src/utils/agent/runtime/provider.ts` | 提供方包装：只注入 HTTP 传输；模型协议、流解析和工具循环由 Pi 实现 | 改请求绑定 |
| `bangumi/src/utils/agent/runtime/types.ts` | 运行时装配类型：从 Pi 推导的类型别名与 `BangumiRuntimeOptions`（含入口注入的 `systemPrompt`） | 加装配入参 |

### session/

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/session/index.ts` | 子域入口：`registerSessionTitles` 与标题函数的再导出 | 注册标题能力 |
| `bangumi/src/utils/agent/session/title.ts` | 会话开头用首条用户消息占位命名，首个回答完成后用当前模型生成 20 字内标题；注册 `/session-name` | 改标题生成、改会话名显示 |

## 规范

**1. 工具清单由入口注入，扩展只决定时机。**

- **规则**：`createBangumiExtension(config)` 的 `config.tools` 是唯一工具来源，来自 `src/launcherMain.ts`；扩展内不 import `src/tools`，不写工具名表。
- **为什么**：工具面是维护入口，被注入才能保持「改工具只看 `src/tools/`」；扩展自己发现工具时，工具又回到深链里。

**2. 能力白名单与初始可见集必须同源。**

- **规则**：`createAgentSessionFromServices` 的 `tools` 是**允许能力集合**（全部已注册工具），`installSessionOverrides` 的 `initialActiveTools` 也用同一份清单；不要用初始可见集去填白名单，也不要缩窄可见集。
- **为什么**：白名单写窄了，模型调用已注册工具会被 Pi 永久排除——现象是「工具存在但调不到」，很难从报错看出原因。

**3. 会话行为的赋值只在 `session.ts` 的 `installSessionOverrides`。**

- **规则**：`sequentialTools`、`initialActiveTools`、`streamFunction`、`finishTurn` 的赋值统一在这一个函数完成；「这轮算不算完成」这类判定写在调用方。
- **为什么**：赋值集中在一处，「我们到底改了 Pi 的哪些行为」才能一眼回答；分散赋值会让最终生效者取决于 import 顺序。

**4. 模型运行时共享，只注入一次传输。**

- **规则**：首个运行时建 `ModelRuntime`，Web 新会话通过 `runtimeFor(..., modelRuntime)` 复用；`provider.ts` 内部的 `installProviderFetch` 用 `WeakMap` 记录已注入的 fetch，只有换 fetch 才重新注册 provider。
- **为什么**：重建会重读 `models.json` 与密钥，并丢掉已注入的传输；重复注册会让同一请求走两套 Provider 包装。

**5. 代理只有一个实例。**

- **规则**：`launcher/setup/network.ts` 的 `proxyManager()` 是进程级唯一 `AutoProxyManager`，Pi 传输与 `BangumiClient` 共用它。
- **为什么**：各建一份会让代理判定（环境变量 → Windows 系统代理 → 直连）分裂成两套行为，同一会话里数据域与模型请求走不同线路。

**6. 会话标题不能阻塞主对话。**

- **规则**：`title.ts` 用 10s 超时与独立请求，超时就放弃标题；标题请求不加入主对话，也不提供任何工具。追问推荐是同类后台调用，但它归 Web 投影层（`bangumi/src/utils/web/suggest.ts`），不在 `utils/agent/` 注册。
- **为什么**：标题是附赠能力；让主对话等一次模型调用，用户会看到首字延迟。

**7. 扩展不持有提示词文案。**

- **规则**：系统提示词由 `src/prompt/` 的 `PROMPT_CONFIG` 渲染、经 `launcherMain` 注入，运行时在 `services.ts` 原样交给 Pi；工具契约与动态段同样由入口注入，`disclosure.ts` 只负责在调用成功后把对应段追加到结果文本，不写人设、不拼路由、不改契约文案。唯一例外是 `profile.ts` 的本人账号段：它的值每轮都可能变（用户在设置里改），只能在 `before_agent_start` 现场渲染。
- **为什么**：提示词一处写、一处渲染；扩展再写一份就成了第三个来源。账号段是运行时值，静态渲染拿不到，所以留在注入点。

**8. 工具契约与动态段只在调用后披露。**

- **规则**：披露只有一个注册点（`disclosure.ts` 的 `tool_result` 钩子）；成功结果追加契约与 `when` 命中的 `PromptNoteRule`，失败结果与表外工具原样返回；初始系统提示词里不预置任何工具契约。
- **为什么**：失败结果已经带 `message` 与 `hint`，再附加口径会把「参数错了」和「数据口径」混在一起；表外工具（Pi 内置工具）不该被本项目改写结果。

## 边界

不覆盖：Pi 的对话循环、工具协议、历史压缩与落盘（归 Pi）；工具实现与呈现（[tools](../../tools/index.md)）；数据域（[bangumi](../bangumi/index.md)）；Web 帧下发（[web](../web/index.md)）；系统提示词文案（[prompt](../../prompt/index.md)）。
