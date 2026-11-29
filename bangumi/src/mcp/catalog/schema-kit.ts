
/**
 * 工具 schema 原语
 *
 * 职责：提供 int / text / enumeration / range 等构造器与全部工具共享的字段常量（分页、媒体类型、用户名、图片尺寸等）。
 * 边界：只描述字段形状与中文说明，不登记任何工具，也不参与目录派生。
 */

import type { McpToolDefinition } from './schema-kit-types.js';

export type Schema = Record<string, unknown>;
export const int = (minimum: number, maximum = Number.MAX_SAFE_INTEGER, extra: Schema = {}): Schema => ({ type: 'integer', minimum, maximum, ...extra });
export const text = (maxLength: number, minLength = 0, extra: Schema = {}): Schema => ({ type: 'string', minLength, maxLength, ...extra });
export const enumeration = (values: readonly unknown[], type = 'integer', extra: Schema = {}): Schema => ({ type, enum: values, ...extra });
export const id = int(1); export const counter = int(0); export const boolean: Schema = { type: 'boolean' };
export const subjectType = enumeration([1, 2, 3, 4, 6], 'integer', { description: '媒体类型：1书籍、2动画、3音乐、4游戏、6三次元。' }); export const collectionType = enumeration([1, 2, 3, 4, 5], 'integer', { description: '1想看、2看过/已完成、3在看、4搁置、5抛弃；明确看过必须用2，不以章节进度替代整部状态。' });
export const episodeType = enumeration([0, 1, 2, 3, 4, 5, 6]); export const episodeCollection = enumeration([0, 1, 2, 3], 'integer', { default: 2 });
export const page = { limit: int(1, 100, { default: 30 }), offset: int(0, 10000, { default: 0 }) };
export const relationPage = { ...page, limit: int(1, 100, { default: 20 }) };
export const username = text(100, 1, { description: '本人完整收藏用 -；显式用户名仅查询该用户公开范围，登录后按当前账户权限读取。', pattern: '^(?:-|[A-Za-z0-9_]+)$' });
export const image = enumeration(['large', 'medium', 'small', 'grid'], 'string', { default: 'large' });
export const own = { ...boolean, description: '需要本人私有目录或收藏现状时设 true，使用本应用账户会话。', default: false };
export const nsfwScope = enumeration(['account', 'exclude'], 'string', { description: '省略或exclude优先公共v0/SFW；account明确补充账户可见NSFW。缺少权限时可继续公共SFW并说明覆盖缺口，不能将有限结果称为全站完整。' });

export const range = (type: 'number' | 'integer', minimum: number, maximum: number): Schema => ({
  type: 'object',
  properties: { min: { type, minimum, maximum }, max: { type, minimum, maximum } }, minProperties: 1, additionalProperties: false,
  description: '包含上下界；min不能大于max。省略的一侧不限制。'
});
export const tags: Schema = {
  type: 'array', minItems: 1, maxItems: 10, uniqueItems: true, items: text(100, 1, { pattern: '^\\S(?:[\\s\\S]*\\S)?$' }),
  description: '显式标签筛选，多标签为且；不等于标题关键词命中或题材主线证明。'
};
export const dateRange: Schema = {
  type: 'object', properties: { min: text(10, 10, { pattern: '^\\d{4}-\\d{2}-\\d{2}$' }), max: text(10, 10, { pattern: '^\\d{4}-\\d{2}-\\d{2}$' }) },
  minProperties: 1, additionalProperties: false, description: '实际YYYY-MM-DD日期，含上下界；min不能晚于max。'
};

export const BROWSE_CATEGORIES: Readonly<Record<number, readonly number[]>> = {
  1: [0, 1001, 1002, 1003], 2: [0, 1, 2, 3, 5], 3: [0], 4: [0, 4001, 4002, 4003, 4005], 6: [0, 1, 2, 3, 6001, 6002, 6003, 6004],
};
export const categoryDescriptions: Record<number, string> = {
  1: '书籍：0其他、1001漫画、1002小说、1003画集。',
  2: '动画形式：0其他、1TV、2OVA、3Movie、5WEB；恋爱/百合等题材使用search_subjects的filter。',
  3: '音乐仅0其他。', 4: '游戏：0其他、4001游戏、4002软件、4003扩展包、4005桌游。',
  6: '三次元：0其他、1日剧、2欧美剧、3华语剧、6001电视剧、6002电影、6003演出、6004综艺。'
};
export const browseCommon = { sort: enumeration(['date', 'rank'], 'string'), year: int(1800, 2200), month: int(1, 12), nsfw: nsfwScope, ...page };

export const candidateMode: Schema = { type: 'string', enum: ['legacy', 'candidates'], description: 'candidates启用召回与筛选漏斗，返回精简字段及候选集合引用；省略保持旧契约。' };

/** 注册器：注入一个完整工具定义对象；默认值与形状由工具文件与 catalog 统一负责。 */
export type ToolRegistrar = (definition: McpToolDefinition) => void;

/** 闭合对象 schema：输入契约的唯一构造函数，required 默认空，与原 tool() 的默认一致。 */
export const closed = (properties: Record<string, Schema>, required: readonly string[] = []): Schema =>
  ({ type: 'object', properties, required, additionalProperties: false });
