/**
 * 展示相关事件
 *
 * 职责：观察助手消息的终态，并在会话静置时收尾本轮正文。
 * 边界：正文装配与终态判定在 presentation.ts 与 output/presentation/；
 * 这里只负责把事件接上去。
 */
import type { AgentScope } from '../scope.js';

export function registerPresentationEvents(scope: AgentScope): void {
  const { pi, presentation } = scope;
  pi.on('message_end', (event) => {
    if (event.message.role === 'assistant')
      presentation.observeAssistant(event.message, scope.input().requestId);
  });

  pi.on('agent_settled', () => {
    presentation.settle();
    scope.clearReadTurn();
  });
}
