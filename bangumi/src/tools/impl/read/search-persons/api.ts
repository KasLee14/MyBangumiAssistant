/**
 * search_persons 的上游 API 事实
 *
 * 职责：只声明人物搜索这一个端点。
 * 边界：变体定义在 `search/api.ts`，这里只取对应的一项。
 */
import type { ToolApiView } from '@bgm/contract';

import { searchApi } from '../search/api.js';

export const searchPersonsApi: ToolApiView = {
  origin: searchApi.origin,
  auth: searchApi.auth,
  variants: [searchApi.variants[1]!]
};
