/**
 * 工具契约与参数辅助
 *
 * 职责：一个工具对外只需要交出的形状：名字、说明、呈现规格、zod 输入与执行入口。
 * 边界：不碰 Pi 的工具定义，也不发 HTTP；投影与注册在 utils/agent/extension。
 */
import * as z from 'zod';

import type { ToolApiView, ToolResultKind } from '@bgm/contract';

import type { BangumiClient } from '../../utils/bangumi/client.js';
import { BangumiError } from '../../utils/bangumi/errors.js';
import type { JsonRecord } from '../../utils/bangumi/index.js';
import type { BangumiTool, ToolPresentation } from '../../utils/contract/tool.js';

/** 作品类型：跨工具共用的输入原语。 */
export const SUBJECT_TYPE = z
  .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(6)])
  .describe('作品类型：1=书籍, 2=动画, 3=音乐, 4=游戏, 6=三次元');

/** 定义工具的辅助函数：让 execute 的参数类型从 zod 契约推导，不用手写照抄。 */
export function defineTool<S extends z.ZodRawShape>(spec: {
  name: string;
  description: string;
  presentation: ToolPresentation;
  input: S;
  /** 上游 API 事实；查询工具才有 */
  api?: ToolApiView;
  /** 执行可能产出的结果种类；入口按它做结果对账 */
  results: readonly ToolResultKind[];
  /** 执行后跳过自动追随的模型请求 */
  terminate?: boolean;
  execute: (
    client: BangumiClient,
    args: z.infer<z.ZodObject<S>>,
    signal?: AbortSignal
  ) => Promise<JsonRecord>;
}): BangumiTool {
  return spec;
}

/** 模式互斥：给某个模式不支持的字段时必须显式报错，而不是静默忽略。 */
export function rejectUnexpectedFields(
  contextLabel: string,
  fields: Record<string, unknown>,
  hint: string
): void {
  const invalid = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key);
  if (invalid.length > 0) {
    throw new BangumiError('INVALID_INPUT', `${contextLabel} 不支持参数：${invalid.join(', ')}。`, {
      hint
    });
  }
}
