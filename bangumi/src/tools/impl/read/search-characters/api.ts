/**
 * search_characters 的上游 API 事实
 *
 * 职责：只声明角色搜索这一个端点。
 * 边界：变体定义在 `search/api.ts`，这里只取对应的一项。
 */
import type { ToolApiView } from '@bgm/contract';

import { searchApi } from '../search/api.js';

export const searchCharactersApi: ToolApiView = {
  origin: searchApi.origin,
  auth: searchApi.auth,
  variants: [searchApi.variants[2]!]
};
