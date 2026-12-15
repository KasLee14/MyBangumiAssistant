/**
 * 工具投影：把工具声明投影成 Pi 的工具定义
 *
 * 职责：zod 输入转 JSON Schema、固定曝光与执行模式、把执行结果包成 Pi 信封。
 * 边界：只做形状转换，不知道有哪些工具；清单由入口注入，注册顺序在 factory。
 */
import type { AgentToolResult } from '@earendil-works/pi-agent-core';
import type { JsonValue } from '@earendil-works/pi-ai';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import * as z from 'zod';

import { BangumiError, toErrorPayload, type BangumiClient } from '../../bangumi/index.js';
import type { BangumiTool, ToolDeps } from '../../contract/tool.js';

/** 一个工具在模型侧的注册定义（不含执行）。 */
export type ToolBlueprint = Omit<ToolDefinition, 'execute'>;

/** 轮内查询缓存：key 为工具名与稳定序列化参数。 */
export type ToolCache = Map<string, string>;

/** 递归排序对象键后再序列化。 */
function stableStringify(value: unknown): string {
  return JSON.stringify(sortedValue(value));
}

/** 递归排序对象键。 */
function sortedValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedValue);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map(key => [key, sortedValue(record[key])])
    );
  }
  return value;
}

/** 只有查询工具参与轮内去重；写工具每次都要真的执行。 */
function cacheableOf(tool: BangumiTool): boolean {
  return (
    tool.terminate !== true &&
    tool.presentation.group !== 'display' &&
    tool.presentation.effect !== 'write'
  );
}

/**
 * 用 input 语义生成 JSON Schema：`.default()` 的参数在模型侧可省略，
 * 默认值由 execute 内的 safeParse 补齐；output 语义会把它们算进 required。
 */
function parametersFor(shape: z.ZodRawShape): ToolDefinition['parameters'] {
  const schema = z.toJSONSchema(z.object(shape), { io: 'input' });
  delete schema.$schema;
  for (const field of Object.values(schema.properties ?? {})) {
    if (typeof field !== 'object') continue;
    const options = field.anyOf;
    if (
      options?.length &&
      options.every(o => typeof o === 'object' && typeof o.const === 'number')
    ) {
      field.type = 'integer';
      field.enum = options.flatMap(o =>
        typeof o === 'object' && typeof o.const === 'number' ? [o.const] : []
      );
      delete field.anyOf;
    }
  }
  return schema;
}

function toolResult(
  payload: unknown,
  isError = false,
  terminate = false
): AgentToolResult<unknown> {
  const text = JSON.stringify(payload);
  return {
    content: [{ type: 'text', text }],
    details: payload,
    structuredContent: payload as JsonValue,
    ...(isError ? { isError: true } : {}),
    ...(terminate ? { terminate: true } : {})
  };
}

/** 按声明校验参数；失败转成统一的输入错误，不回显原始值。 */
function parseArgs(shape: z.ZodRawShape, raw: unknown): unknown {
  const parsed = z.object(shape).safeParse(raw ?? {});
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const path = issue === undefined ? '' : issue.path.join('.');
  throw new BangumiError(
    'INVALID_INPUT',
    `参数${path ? ` ${path} ` : ''}无效：${issue?.message ?? '不符合契约'}。`
  );
}

/** 工具声明 → 模型可见定义；目录页与真实注册共用它。 */
export function toolBlueprint(tool: BangumiTool): ToolBlueprint {
  return {
    name: tool.name,
    label: tool.name,
    description: tool.description,
    parameters: parametersFor(tool.input),
    // 工具按产品清单直接曝光。
    exposure: 'direct',
    defaultActive: true,
    executionMode: 'sequential'
  };
}

/** 工具声明 → 可注册给 Pi 的定义：补上执行、校验、轮内缓存与错误信封。 */
export function toolDefinition(
  tool: BangumiTool,
  client: BangumiClient,
  cache?: ToolCache,
  deps?: ToolDeps
): ToolDefinition {
  return {
    ...toolBlueprint(tool),
    async execute(_toolCallId: string, rawArgs: unknown, signal?: AbortSignal) {
      try {
        const args = parseArgs(tool.input, rawArgs);
        const indexed =
          tool.name === 'get_user_collections' &&
          typeof args === 'object' &&
          args !== null &&
          ('ids' in args || 'query' in args || 'preferences' in args || 'refresh' in args);
        const key =
          cache !== undefined && cacheableOf(tool) && !indexed
            ? `${tool.name}\n${stableStringify(args)}`
            : '';
        const cached = key === '' ? undefined : cache?.get(key);
        if (cached !== undefined) {
          return toolResult(
            { value: JSON.parse(cached) as unknown, cached: true },
            false,
            tool.terminate === true
          );
        }
        const value = await tool.execute(client, args, signal, deps);
        if (key !== '') cache?.set(key, JSON.stringify(value));
        return toolResult({ value }, false, tool.terminate === true);
      } catch (error) {
        return toolResult(toErrorPayload(error), true);
      }
    }
  };
}
