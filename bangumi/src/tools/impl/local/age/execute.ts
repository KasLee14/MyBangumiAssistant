/**
 * resolve_age 执行
 *
 * 职责：把三种 AGE 查询意图交给共享服务，返回候选或校验过的播放目标。
 * 边界：不自行打开外链，不写本机数据，不接受任意 URL。
 */
import type * as z from 'zod';

import type { AgeResolveRequest } from '@bgm/contract';

import { BangumiError } from '../../../../utils/bangumi/errors.js';
import type { JsonRecord } from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { requireServices } from '../../../lib/services.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 构造校验过的请求 */
function requestOf(args: Args): AgeResolveRequest {
  if (args.mode === 'auto') {
    return {
      mode: 'auto',
      bgmId: args.bgmId,
      nameCn: args.nameCn ?? '',
      name: args.name ?? '',
      year: args.year ?? null
    };
  }
  if (args.mode === 'search') {
    const keyword = (args.keyword ?? '').trim();
    if (keyword === '') {
      throw new BangumiError('INVALID_INPUT', 'search 模式需要非空的 keyword。');
    }
    return { mode: 'search', bgmId: args.bgmId, keyword };
  }
  const ageId = (args.ageId ?? '').trim();
  if (!/^\d{1,12}$/.test(ageId)) {
    throw new BangumiError('INVALID_INPUT', 'select 模式的 ageId 必须是数字。');
  }
  return { mode: 'select', bgmId: args.bgmId, ageId };
}

export async function execute(
  _client: unknown,
  args: Args,
  signal?: AbortSignal,
  deps?: ToolDeps
): Promise<JsonRecord> {
  const services = requireServices(deps);
  return { kind: 'age', ...(await services.resolveAge(requestOf(args), signal)) };
}
