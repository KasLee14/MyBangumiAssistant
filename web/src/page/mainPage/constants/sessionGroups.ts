/**
 * 会话分组顺序
 *
 * 职责：给出分组名称的固定顺序。
 * 边界：不做分档判定，判定在 relativeTime。
 */
/** 分组顺序表 */
export const SESSION_GROUP_ORDER = ['置顶', '今天', '昨天', '7 天内', '更早'] as const;
