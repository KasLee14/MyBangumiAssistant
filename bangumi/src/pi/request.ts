import type { ToolCall, ToolCallArgumentSource, TranscriptContext, TranscriptMessages } from '@earendil-works/pi-ai';
import { getCurrentSystemMessage, getCurrentTools, getSystemMessageText, getToolCallArgumentSource } from '@earendil-works/pi-ai';

/**
 * 请求期隐式状态的宿主命名。
 *
 * Pi 不通过参数把「本次生效的系统提示词」和「本次发出的工具声明」交给宿主，
 * 而是把它们编码在 `context.messages` 的 system 消息里，再用
 * `getCurrentSystemMessage` / `getCurrentTools` 回放出来。这类「反推」有三个
 * 容易踩的点，各给一个名字钉住：
 *
 * 1. 系统提示词可能是 undefined（没有 system 消息）。空串与 undefined 在
 *    `includes()` 判定下等价，但显式统一成空串后，调用点不必再判空。
 * 2. 工具声明有「登记态」和「已发出态」两种。`pi.getActiveTools()` 是前者，
 *    这个函数是后者——恢复与组件发布只认已发出态。
 * 3. 原始参数证据存在 WeakMap 里，不进消息、不序列化，只能按 toolCall 取。
 */

/** 本次请求实际生效的系统提示词全文；没有 system 消息时为空串。 */
export function activeSystemPrompt(context: TranscriptContext): string {
  const system = getCurrentSystemMessage(context.messages);
  return system ? getSystemMessageText(system) : '';
}

/**
 * 本次请求真实发出的工具声明。
 * 与 `pi.getActiveTools()` 的区别见文件头第 2 条：这里是已发出态。
 */
export function declaredTools(messages: TranscriptMessages) {
  return getCurrentTools(messages);
}

/** 工具调用的原始参数证据（含 `raw` 与是否被中断），未记录时为 undefined。 */
export function toolArgumentSource(toolCall: ToolCall): Readonly<ToolCallArgumentSource> | undefined {
  return getToolCallArgumentSource(toolCall);
}
