/**
 * get_calendar 的上游 API 事实
 *
 * 职责：只声明每日放送这一个端点。
 * 边界：变体定义在 `browse/api.ts`，这里只取对应的一项。
 */
import type { ToolApiView } from '@bgm/contract';
import { browseApi } from '../browse/api.js';

export const getCalendarApi: ToolApiView = {
  origin: browseApi.origin,
  auth: browseApi.auth,
  variants: [browseApi.variants[0]!],
};
