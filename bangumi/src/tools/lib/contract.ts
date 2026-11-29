/**
 * 工具契约与参数校验
 *
 * 职责：一个工具对外只需要交出的形状：名字、说明、呈现规格、zod 输入与执行入口。
 * 边界：不碰 Pi 的工具定义，也不发 HTTP；投影与注册在 blueprint / register。
 */
import * as z from 'zod';
import type { JsonRecord } from '../../utils/bangumi/index.js';
import type { ToolPresentation } from '../../utils/contract/tool.js';
import type { BangumiClient } from '../../utils/bangumi/client.js';
import { BangumiError } from '../../utils/bangumi/errors.js';

/** 作品类型：跨工具共用的输入原语。 */
export const SUBJECT_TYPE = z
  .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(6)])
  .describe('作品类型：1=书籍, 2=动画, 3=音乐, 4=游戏, 6=三次元');

/** 一个工具：输入契约、呈现规格与执行入口。execute 收到的是已校验参数。 */
export interface BangumiTool {
  readonly name: string;
  readonly description: string;
  readonly presentation: ToolPresentation;
  readonly input: z.ZodRawShape;
  execute(client: BangumiClient, args: unknown, signal?: AbortSignal): Promise<JsonRecord>;
}

/** 定义工具的辅助函数：让 execute 的参数类型从 zod 契约推导，不用手写照抄。 */
export function defineTool<S extends z.ZodRawShape>(spec: {
  name: string;
  description: string;
  presentation: ToolPresentation;
  input: S;
  execute: (client: BangumiClient, args: z.infer<z.ZodObject<S>>, signal?: AbortSignal) => Promise<JsonRecord>;
}): BangumiTool {
  return spec as unknown as BangumiTool;
}

/** 按契约校验参数；失败转成统一的输入错误，不回显原始值。 */
export function parseArgs(schema: z.ZodRawShape, raw: unknown): unknown {
  const parsed = z.object(schema).safeParse(raw ?? {});
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const path = issue === undefined ? '' : issue.path.join('.');
  throw new BangumiError('INVALID_INPUT', `参数${path ? ` ${path} ` : ''}无效：${issue?.message ?? '不符合契约'}。`);
}

/** 模式互斥：给某个模式不支持的字段时必须显式报错，而不是静默忽略。 */
export function rejectUnexpectedFields(contextLabel: string, fields: Record<string, unknown>, hint: string): void {
  const invalid = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key);
  if (invalid.length > 0) {
    throw new BangumiError('INVALID_INPUT', `${contextLabel} 不支持参数：${invalid.join(', ')}。`, { hint });
  }
}
