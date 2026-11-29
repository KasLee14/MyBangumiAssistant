# agent：Pi 会话装配总览

> 覆盖 `bangumi/src/utils/agent/` ｜ 核对 2026-11-30

## 功能介绍

宿主与 Pi 的交界面，分三个子域，每个子域都有自己的 `index.ts` 作为该层唯一导出面：

- `extension/`：一次 Pi 扩展（作用域、注入的工具注册与提示词模板）。
- `runtime/`：一次会话运行时（提供方、服务、会话、传输）。
- `session/`：会话标题这类附加能力。

域的边界是「装配」：Pi 负责对话循环、工具协议、历史与落盘，宿主只做注册与投影。读代码时先判断问题落在哪个子域，再进子域篇。

**这一层不认识任何具体工具**：扩展工厂接收入口注入的 `installTools`，只负责在正确时机调用它。

## 索引

| 条目 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/index.ts` | 域入口，只再导出 `createBangumiExtension` 与 `createBangumiRuntime` / `createPiTransport` | 域外引用 |
| [extension/](extension/index.md) | Pi 扩展：作用域、配置、提示词模板、注入的工具注册 | 改注册顺序、改提示词 |
| [runtime/](runtime/index.md) | 运行时装配：模型请求、服务、会话、初始可见工具 | 改请求、改可见工具集 |
| `bangumi/src/utils/agent/session/title.ts` | 会话标题：首条消息占位、20 字上限、10s 超时、不阻塞主对话；注册 `/session-name` | 改标题生成、改会话名显示 |
| `bangumi/src/utils/agent/session/index.ts` | 子域入口：`registerSessionTitles` 与标题函数的再导出 | 注册标题能力 |

会话展示名（`sessionTitleText` / `sessionDisplayName`）的实现在 `bangumi/src/utils/text/session-name.ts`：它只做脱敏与截断，Pi 侧标题与 Web 侧会话列表共用，放在 `utils/text/` 让两侧都只依赖叶子域。

## 规则

**1. 域外引用优先走域入口；跨域只认公开面。**

- **规则**：需要整个扩展装配或运行时构造时从 `agent/index.ts` 取；`utils/web` 只允许依赖 `agent/runtime`（不得进入 `agent/extension/` 内部实现），子域内部文件之间直接相互引用。
- **为什么**：这条边界由 `bangumi/scripts/check-structure.mjs` 的断言钉住；`utils/web` 只需要运行时与数据域，不应把扩展装配拖进只读路径。
- **后果**：`utils/web` 反向依赖扩展内部后，会话视图与工具注册耦合，改注册时机要连带改 Web 后端。

**2. 工具注册由入口注入，扩展只决定时机。**

- **规则**：`createBangumiExtension(config)` 的 `config.installTools` 是唯一注册入口，来自 `src/launcherMain.ts`；扩展内不 import `src/tools`，也不持有工具清单。
- **为什么**：工具面是维护入口，被注入才能保持「改工具只看 `src/tools/`」；扩展自己发现工具时，工具又回到深链里。
- **后果**：底层 import 工具面会直接触发 `check-structure.mjs` 的反向依赖断言。

**3. 会话标题不能阻塞主对话。**

- **规则**：`title.ts` 用 10s 超时与独立请求，超时就放弃标题；标题请求不加入主对话，也不提供任何工具。
- **为什么**：标题是附赠能力；让主对话等一次模型调用，用户会看到首字延迟。
- **后果**：超时缺失时，模型服务慢会直接卡住第一个回答。

## 边界

不覆盖：Pi 的对话循环、工具协议、历史压缩与落盘。工具实现与呈现见 [tools](../../tools/index.md)；数据域见 [bangumi](../bangumi/index.md)；Pi 的运行时导入约束见 [checks](../../checks/index.md)。
