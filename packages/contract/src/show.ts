/**
 * 展示意图
 *
 * 职责：十种展示意图、参数白名单与一句能力的唯一来源。
 * 边界：只描述"想看什么"；形态、取数与渲染在前端 views/show。
 */

/** 意图名：正文标记 `[[show:意图|参数]]` 的第一个字段 */
export const SHOW_INTENTS = [
  'airing',
  'ranked',
  'cast',
  'staff',
  'works',
  'episodes',
  'archive',
  'comments',
  'collections',
  'entities',
  'releases'
] as const;

/** 意图名类型：前端形态表与提示词清单都由它对齐 */
export type ShowIntent = (typeof SHOW_INTENTS)[number];

/** 参数取值形态：id/id 列表/数字由解析侧校验，name 为用户名，enum 取白名单，releaseIds 为资源 ID 列表 */
export type ShowParamForm = 'id' | 'ids' | 'number' | 'name' | 'enum' | 'releaseIds';

/** 评论流一次最多展示的条数 */
export const COMMENT_SHOW_LIMIT = 3;

/** 一个意图接受的参数 */
export interface ShowParamSpec {
  /** 参数名，标记里的键 */
  readonly key: string;
  /** 取值形态 */
  readonly form: ShowParamForm;
  /** 枚举白名单；仅 enum 有 */
  readonly values?: readonly string[];
  /** 是否必填；互斥与"至少一个"由 `exactlyOne` / `atLeastOne` 声明 */
  readonly required: boolean;
}

/** 一种意图：中文名、一句能力、参数与一条标记示例 */
export interface ShowIntentSpec {
  /** 意图名 */
  readonly intent: ShowIntent;
  /** 中文名，提示词清单与实验室直接显示 */
  readonly label: string;
  /** 一句能力：说清"能看到什么" */
  readonly summary: string;
  /** 参数清单 */
  readonly params: readonly ShowParamSpec[];
  /** 这组参数必须恰好给一个 */
  readonly exactlyOne?: readonly string[];
  /** 这组参数至少给一个 */
  readonly atLeastOne?: readonly string[];
  /** 一条合法标记，提示词按意图给例子 */
  readonly example: string;
}

const WEEKDAY: ShowParamSpec = { key: 'weekday', form: 'number', required: false };

/** 十种意图；顺序即提示词顺序 */
export const SHOW_SPECS: Readonly<Record<ShowIntent, ShowIntentSpec>> = {
  airing: {
    intent: 'airing',
    label: '放送表',
    summary: '整周只用一次 airing，指定单日才传 weekday',
    params: [WEEKDAY],
    example: '[[show:airing|weekday=4]]'
  },
  ranked: {
    intent: 'ranked',
    label: '条目比较',
    summary: '默认按给出的 ID 顺序展示，榜单显式指定 basis',
    params: [
      { key: 'subjects', form: 'ids', required: true },
      { key: 'basis', form: 'enum', values: ['score', 'rank', 'date', 'count'], required: false }
    ],
    example: '[[show:ranked|subjects=1424,3774,12426]]'
  },
  cast: {
    intent: 'cast',
    label: '角色与声优',
    summary: '一部作品的主要角色、定位与配音',
    params: [{ key: 'subject', form: 'id', required: true }],
    example: '[[show:cast|subject=1424]]'
  },
  staff: {
    intent: 'staff',
    label: '制作人员',
    summary: '一部作品的 Staff 名单，按职位分组',
    params: [{ key: 'subject', form: 'id', required: true }],
    example: '[[show:staff|subject=1424]]'
  },
  works: {
    intent: 'works',
    label: '配音角色',
    summary: '一位声优配过的角色与所属作品',
    params: [{ key: 'person', form: 'id', required: true }],
    example: '[[show:works|person=13565]]'
  },
  episodes: {
    intent: 'episodes',
    label: '章节列表',
    summary: '一部作品的章节，按类型分组',
    params: [{ key: 'subject', form: 'id', required: true }],
    example: '[[show:episodes|subject=1424]]'
  },
  archive: {
    intent: 'archive',
    label: '单条档案',
    summary: '作品、人物、角色或单集的完整档案，含简介、标签与资料',
    params: [
      { key: 'subject', form: 'id', required: false },
      { key: 'person', form: 'id', required: false },
      { key: 'character', form: 'id', required: false },
      { key: 'episode', form: 'id', required: false }
    ],
    exactlyOne: ['subject', 'person', 'character', 'episode'],
    example: '[[show:archive|subject=1424]]'
  },
  comments: {
    intent: 'comments',
    label: '评论流',
    summary: '一部作品最多 3 条公开评论，含作者、评分与时间',
    params: [
      { key: 'subject', form: 'id', required: true },
      { key: 'ids', form: 'ids', required: false }
    ],
    example: '[[show:comments|subject=1424&ids=1001,1002,1003]]'
  },
  collections: {
    intent: 'collections',
    label: '公开收藏',
    summary: '一个公开用户收藏的作品，含个人评分与进度；可只挑指定的几部',
    params: [
      { key: 'user', form: 'name', required: true },
      { key: 'ids', form: 'ids', required: false }
    ],
    example: '[[show:collections|user=sai&ids=1424,3774]]'
  },
  entities: {
    intent: 'entities',
    label: '实体列表',
    summary: '搜索结果或关联查询里的一组作品、人物或角色',
    params: [
      { key: 'subjects', form: 'ids', required: false },
      { key: 'persons', form: 'ids', required: false },
      { key: 'characters', form: 'ids', required: false }
    ],
    atLeastOne: ['subjects', 'persons', 'characters'],
    example: '[[show:entities|subjects=1424,3774]]'
  },
  releases: {
    intent: 'releases',
    label: '资源版本',
    summary: '一部作品的资源版本，含字幕组、清晰度、语言、大小与任务状态',
    params: [
      { key: 'bgm', form: 'id', required: true },
      { key: 'ids', form: 'releaseIds', required: false }
    ],
    example: '[[show:releases|bgm=1424&ids=release-1,release-2]]'
  }
};

/** 判断字符串是不是意图名 */
export function isShowIntent(value: string): value is ShowIntent {
  return (SHOW_INTENTS as readonly string[]).includes(value);
}
