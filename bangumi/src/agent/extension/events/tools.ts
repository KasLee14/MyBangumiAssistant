/**
 * 工具执行事件
 *
 * 职责：把工具结果里的缓存事实登记给组件目录，并统计展示阶段的失败次数。
 * 边界：哪些工具算读取、哪些算展示能力来自目录与展示契约的常量；
 * 这里只维护「一次工具调用属于哪一轮展示」的簿记。
 */
import { TOOL_DEFINITIONS } from '../../../mcp/catalog/catalog.js';
import { COMPONENT_READ_TOOL_NAMES } from '../../../output/presentation/component-tools.js';
import { PRESENTATION_TOOL_NAMES } from '../../../output/presentation/presentation-contract.js';
import type { AgentScope } from '../scope.js';

export function registerToolEvents(scope: AgentScope): void {
  const { pi } = scope;
  const { presentation } = scope;
  /** 工具调用 ID → 所属展示轮次；只对展示阶段的组件/发布工具登记。 */
  const operationOwners = new Map<string, string>();
  const recoveryTools = new Set<string>([
    ...COMPONENT_READ_TOOL_NAMES,
    ...PRESENTATION_TOOL_NAMES,
  ]);

  pi.on('tool_result', (event) => {
    if (
      !event.isError &&
      scope.readTurn.id() &&
      TOOL_DEFINITIONS.some(
        (tool) => tool.name === event.toolName && tool.effect === 'read',
      )
    )
      presentation.catalog.observeResource(
        event.structuredContent ?? event.details,
        event.toolName,
      );
  });

  pi.on('tool_execution_start', (event) => {
    if (presentation.sourceSeen() && recoveryTools.has(event.toolName))
      operationOwners.set(
        event.toolCallId,
        presentation.assembler.snapshot()?.turnId ?? '',
      );
  });

  pi.on('tool_execution_end', (event, ctx) => {
    const owner = operationOwners.get(event.toolCallId);
    operationOwners.delete(event.toolCallId);
    // prepare 失败不会触发 tool_result；此事件统一覆盖准备和执行失败，且只计一次。
    if (
      event.isError &&
      owner &&
      owner === presentation.assembler.snapshot()?.turnId &&
      !ctx.signal?.aborted
    )
      presentation.assembler.fail(event.toolName);
  });
}
