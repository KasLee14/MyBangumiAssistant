/**
 * get_calendar 执行
 *
 * 职责：把每日条数换成实现侧参数后交给放送表实现。
 * 边界：参数已由 schema 解析；上游分派在 browse/execute。
 */
import type * as z from 'zod';

import type { ToolResultOf } from '@bgm/contract';

import type { BangumiClient } from '../../../../utils/bangumi/index.js';
import { handleGetCalendar } from '../browse/execute.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 执行一次每日放送取数。 */
export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal
): Promise<ToolResultOf<'calendar'>> {
  return handleGetCalendar(client, { weekday: args.weekday, limit_per_day: args.limit }, signal);
}
