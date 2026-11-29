# pi：Pi 运行时代入面

> 覆盖 `bangumi/src/pi/` ｜ 核对 2026-11-29

## 功能介绍

宿主借用 Pi 实现的**唯一入口**。判据是「宿主用到 Pi 的内部符号」——数据变换、请求期隐式状态读取、重试与流装配。宿主其余代码一律从 `bangumi/src/pi/index.ts` 导入，不再直接写 `@earendil-works/pi-*` 的运行时导入。

**不在这里的**：装配入口（`createAgentSession*` / `SessionManager` / `InteractiveMode` / `runPrintMode`）留在 `agent/runtime/` 与 `launcher/`——装配代码本就该直接面对 Pi，绕一层只会隐藏依赖。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/pi/index.ts` | 代入面：`lazyStream` / `retryDelayMs`（顶层 API），`transformMessages` / `makeStrictJsonSchema`（只能走 `pi-ai/api/*` 子路径） | 借一个新符号 |
| `bangumi/src/pi/request.ts` | 请求期隐式状态的三个宿主语义名 | 读「本次生效的系统提示词 / 已发出的工具声明 / 原始参数证据」 |
| `bangumi/src/pi/session.ts` | `installSessionOverrides`：会话行为替换点的唯一赋值处 | 改 Pi 会话行为 |

## 请求期的三个语义名

Pi 不通过参数把「本次生效的系统提示词」和「本次发出的工具声明」交给宿主，而是编码在 `context.messages` 的 system 消息里，再用 `getCurrentSystemMessage` / `getCurrentTools` 回放出来。`request.ts` 给这层「反推」三个名字：

| 名字 | 含义 |
|---|---|
| `activeSystemPrompt(context)` | 系统提示词全文；无 system 消息时为空串 |
| `declaredTools(messages)` | **已发出态**工具声明，区别于 `pi.getActiveTools()` 的登记态 |
| `toolArgumentSource(toolCall)` | WeakMap 里的原始参数证据（含 `raw` 与 `state`） |

## 规则

**1. 新增借用符号只加在 `index.ts`。**

- **规则**：需要 Pi 的某个内部实现时，在 `bangumi/src/pi/index.ts` 里登记再导出；业务模块一律从 `pi/index.js` 导入。
- **为什么**：`check-pi-imports.mjs` 只豁免 `src/pi/`；散落的直接导入会让「我们依赖了 Pi 的哪些内部」无法一眼回答，升级时也无从判断影响面。
- **后果**：门禁报红；即便绕过，升级 Pi 时也找不到受影响点。

**2. 赋值只在 `session.ts`，判定留在调用方。**

- **规则**：`sequentialTools` / `initialActiveTools` / `finishTurn` / `streamFunction` 的赋值统一走 `installSessionOverrides`；「这轮算不算完成」等业务判定在 `agent/runtime/turn.ts`。
- **为什么**：Pi 把 `Agent` 的这些字段暴露成可写属性；分散赋值会让覆盖顺序隐式依赖 import 顺序。
- **后果**：两个模块先后覆盖同一字段，最终生效者取决于加载顺序。

**3. 门禁只拦运行时导入，`import type` 不设限。**

- **规则**：`npm run check:pi-imports` 检查命名空间导入、`pi-ai/api/*` 与 `pi-ai/utils/*` 子路径、以及 `pi/index.ts` 之外的借用符号；`import type` 编译期擦除，刻意不拦。
- **为什么**：类型依赖不会进运行时，拦它只会逼出重复定义。
- **后果**：把运行时导入写成 `import type` 会绕过门禁，但运行时报错——门禁不是万能的。

**4. `benchmark/worker.ts` 是刻意的例外。**

- **规则**：它按 `runtimeRoot` 动态加载 Pi，不走本目录，也不受静态门禁检查。
- **为什么**：评测任意版本 Pi 是它的目的。
- **后果**：改它的导入没有门禁兜底，靠人读与实跑。

## 边界

不覆盖：Pi 源码本身（`pi/` 是 vendored 上游，只读，见 `pi/AGENTS.md`）、装配入口（`agent/runtime/host.ts`、`launcher/run/`）。
