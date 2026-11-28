/**
 * 宿主与 Pi 内核之间的运行时代入面。
 *
 * 这里只收「宿主借用 Pi 实现」的符号——数据变换、请求期隐式状态读取、
 * 重试与流装配。宿主其余代码一律从这里导入，不再直接写
 * `@earendil-works/pi-*` 的运行时导入。判据与治理见 `scripts/check-pi-imports.mjs`。
 *
 * 不在这里的：
 * - 装配入口（`createAgentSession*` / `SessionManager` / `InteractiveMode` / `runPrintMode`）
 *   留在 `agent/runtime/` 与 `launcher/`：装配代码本就该直接面对 Pi，绕一层只会隐藏依赖。
 * - `pi-tui` 组件（终端确认卡、登录输入）是宿主主动使用的 UI 原语，不是被封装的内核能力。
 * - 纯类型导入不设限：`import type` 编译期擦除，收束它没有运行时收益。
 */
export { lazyStream, retryDelayMs } from '@earendil-works/pi-ai';

/**
 * 请求期隐式状态一律走语义包装，不重新导出 Pi 的原始函数名：
 * `activeSystemPrompt` / `declaredTools` / `toolArgumentSource` 在 `request.ts`，
 * 那里把「登记态与已发出态」「undefined 与空串」这些易错点钉在名字和注释上。
 */
export * from './request.js';

/**
 * 会话行为替换只从 `session.ts` 的 `installSessionOverrides` 走：
 * 业务判定留在 `agent/runtime/turn.ts`，这里只负责把四个字段/方法的赋值收在一处。
 */
export * from './session.js';

/**
 * 两个子路径导入是必须的，不是疏漏：Pi 顶层没有导出它们
 * （见 `pi/packages/ai/src/index.ts` 的 `export *` 清单）。
 * `pi-ai` 的 `package.json` 用 `./api/*` 通配声明了这些路径，所以是合法导出；
 * 但通配也意味着任何 `dist/api/*.js` 都对外可达、没有稳定性承诺，
 * 因此必须收在这一个文件里，升级时只改这里。
 */
export { transformMessages } from '@earendil-works/pi-ai/api/transform-messages';
export { makeStrictJsonSchema } from '@earendil-works/pi-ai/api/constrained-sampling';
