/**
 * 只读工具装配
 *
 * 职责：把 BANGUMI_TOOLS 的 zod 契约与执行入口接到 Pi 工具目录。
 * 边界：参数由 zod 在 execute 内校验；错误统一转成 { error } 信封。
 */
import type { AgentToolResult } from '@earendil-works/pi-agent-core';
import type { JsonValue } from '@earendil-works/pi-ai';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import * as z from 'zod';
import { BANGUMI_TOOLS, toErrorPayload, type BangumiTool } from '../../../bangumi/index.js';
import type { AgentScope } from '../scope.js';

/**
 * 用 input 语义生成 JSON Schema：`.default()` 的参数在模型侧可省略，
 * 默认值由 execute 内的 safeParse 补齐；output 语义会把它们算进 required。
 */
function parametersFor(shape: z.ZodRawShape): ToolDefinition['parameters'] {
  return z.toJSONSchema(z.object(shape), { io: 'input' }) as unknown as ToolDefinition['parameters'];
}

function toolResult(payload: unknown, isError = false): AgentToolResult<unknown> {
  const text = JSON.stringify(payload);
  return {
    content: [{ type: 'text', text }],
    details: payload,
    structuredContent: payload as JsonValue,
    ...(isError ? { isError: true } : {}),
  };
}

/** 一个工具在模型侧的注册定义（不含执行） */
export type BangumiToolBlueprint = Omit<ToolDefinition, 'execute'>;

/** 把工具声明投影成模型可见定义；目录页与真实注册共用它 */
export function bangumiToolBlueprint(tool: BangumiTool): BangumiToolBlueprint {
  return {
    name: tool.name,
    label: tool.name,
    description: tool.description,
    parameters: parametersFor(tool.inputSchema),
    // 取消按需发现后 6 个工具必须全量对模型可见。
    exposure: 'direct',
    defaultActive: true,
    executionMode: 'sequential',
  };
}

export function buildBangumiTools(scope: AgentScope): ToolDefinition[] {
  return BANGUMI_TOOLS.map((tool) => ({
    ...bangumiToolBlueprint(tool),
    async execute(_toolCallId: string, rawArgs: unknown, signal?: AbortSignal) {
      try {
        return toolResult({ value: await tool.execute(scope.client, rawArgs, signal) });
      } catch (error) {
        return toolResult(toErrorPayload(error), true);
      }
    },
  }));
}
