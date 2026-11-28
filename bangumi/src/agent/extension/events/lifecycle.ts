/**
 * 会话生命周期事件
 *
 * 职责：把 Pi 的输入与会话事件翻译成作用域动作——开始一轮、收尾一轮、下发提示词。
 * 边界：事件只表达顺序；清哪些状态由 scope / 展示状态各自负责。
 */
import { nextInput } from '../scope.js';
import type { AgentScope } from '../scope.js';
import { promptSections } from '../prompt.js';

/** 真实用户轮开始：清上一轮读取、重置工具装载、开新输入与新展示回答。 */
function beginUserTurn(scope: AgentScope, text: string): void {
  scope.clearReadTurn();
  scope.retireTurnTools();
  const next = nextInput(scope.input(), text);
  scope.beginInput(next);
  if (!next.requestId) return;
  scope.readTurn.begin(next.requestId);
  scope.presentation.beginTurn(next.requestId);
}

/** 扩展来源的输入不算用户轮：只递增代次并换一个新的请求 ID。 */
function beginExtensionInput(scope: AgentScope): void {
  scope.beginInput(nextInput(scope.input(), ''));
}

export function registerLifecycleEvents(scope: AgentScope): void {
  const { pi } = scope;
  pi.on('input', (event) => {
    if (event.source !== 'extension') {
      beginUserTurn(scope, event.text);
      return;
    }
    beginExtensionInput(scope);
  });

  pi.on('before_agent_start', (event, ctx) => {
    scope.observeModel(ctx.model);
    // 默认启用、可替换的命名 section：恢复会话后重复下发不会累积成多份契约。
    Object.assign(event.systemPromptOptions.sections, promptSections());
  });

  pi.on('session_start', (_event, ctx) => {
    scope.clearReadTurn();
    scope.retireTurnTools();
    scope.observeModel(ctx.model);
    scope.beginInput(nextInput(scope.input(), ''));
  });

  pi.on('session_shutdown', async () => {
    scope.clearReadTurn();
    scope.beginInput(nextInput(scope.input(), ''));
    await scope.dispose();
  });
}
