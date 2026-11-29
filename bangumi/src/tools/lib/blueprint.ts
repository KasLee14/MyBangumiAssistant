/**
 * 工具投影：把工具面投影成 Pi 的工具定义与目录项
 *
 * 职责：zod 输入转 JSON Schema、固定曝光与执行模式、把执行结果包成 Pi 信封。
 * 边界：只做形状转换，不知道有哪些工具；工具清单在 catalog，注册顺序在 register。
 */
import type { AgentToolResult } from '@earendil-works/pi-agent-core';
import type { JsonValue } from '@earendil-works/pi-ai';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import * as z from 'zod';
import type { ToolCatalogEntry } from '../../utils/contract/tool.js';
import type { BangumiClient } from '../../utils/bangumi/client.js';
import { toErrorPayload } from '../../utils/bangumi/index.js';
import { parseArgs, type BangumiTool } from './contract.js';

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

/** 一个工具在模型侧的注册定义（不含执行）。 */
export type BangumiToolBlueprint = Omit<ToolDefinition, 'execute'>;

/** 工具声明 → 模型可见定义；目录页与真实注册共用它。 */
export function bangumiToolBlueprint(tool: BangumiTool): BangumiToolBlueprint {
  return {
    name: tool.name,
    label: tool.name,
    description: tool.description,
    parameters: parametersFor(tool.input),
    // 取消按需发现后 6 个工具必须全量对模型可见。
    exposure: 'direct',
    defaultActive: true,
    executionMode: 'sequential',
  };
}

/** 工具声明 → 可注册给 Pi 的定义：补上执行、校验与错误信封。 */
export function toolDefinition(tool: BangumiTool, client: BangumiClient): ToolDefinition {
  return {
    ...bangumiToolBlueprint(tool),
    async execute(_toolCallId: string, rawArgs: unknown, signal?: AbortSignal) {
      try {
        return toolResult({ value: await tool.execute(client, parseArgs(tool.input, rawArgs), signal) });
      } catch (error) {
        return toolResult(toErrorPayload(error), true);
      }
    },
  };
}

/** 工具声明 → 目录页条目；注册事实与呈现规格同源。 */
export function catalogEntry(tool: BangumiTool): ToolCatalogEntry {
  const blueprint = bangumiToolBlueprint(tool);
  return {
    name: blueprint.name,
    description: blueprint.description,
    parameters: blueprint.parameters,
    exposure: blueprint.exposure ?? 'direct',
    defaultActive: blueprint.defaultActive ?? true,
    executionMode: blueprint.executionMode ?? 'default',
    presentation: tool.presentation,
  };
}
