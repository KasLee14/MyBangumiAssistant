/**
 * 展示意图
 *
 * 职责：十一种展示意图、参数白名单与一句能力的唯一来源。
 * 边界：只描述"想看什么"；形态、取数与渲染在前端 views/show。
 */

/** 意图名：正文标记 `[[show:意图|参数]]` 的第一个字段 */
export const SHOW_INTENTS = [
  'airing',
  'ranked',
  'cast',
  'staff',
  'works',
  'relations',
  'episodes',
  'archive',
  'comments',
  'collections',
  'entities',
] as const;

/** 意图名类型：前端形态表与提示词清单都由它对齐 */
export type ShowIntent = (typeof SHOW_INTENTS)[number];

/** 参数取值形态：id/id 列表/数字由解析侧校验为正整数，name 为用户名，enum 取白名单 */
export type ShowParamForm = 'id' | 'ids' | 'number' | 'name' | 'enum';

/** 一个意图接受的参数 */
export interface ShowParamSpec {
  /** 参数名，标记里的键 */
  readonly key: string;
  /** 取值形态 */
  readonly form: ShowParamForm;
  /** 枚举白名单；仅 enum 有 */
  readonly values?: readonly string[];
  /** 是否必填；`archive` 的四个实体参数是"四选一"，由解析侧判定 */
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
  /** 一条合法标记，提示词按意图给例子 */
  readonly example: string;
}

const WEEKDAY: ShowParamSpec = { key: 'weekday', form: 'number', required: false };

/** 十一种意图；顺序即提示词顺序 */
export const SHOW_SPECS: Readonly<Record<ShowIntent, ShowIntentSpec>> = {
  airing: {
    intent: 'airing',
    label: '放送表',
    summary: '某天或整周在播的作品，含封面、评分与当日条目',
    params: [WEEKDAY],
    example: '[[show:airing|weekday=4]]',
  },
  ranked: {
    intent: 'ranked',
    label: '条目比较',
    summary: '一组作品并排看评分、排名、日期与人数',
    params: [
      { key: 'subjects', form: 'ids', required: true },
      { key: 'basis', form: 'enum', values: ['score', 'rank', 'date', 'count'], required: false },
    ],
    example: '[[show:ranked|subjects=1424,3774,12426]]',
  },
  cast: {
    intent: 'cast',
    label: '角色与声优',
    summary: '一部作品的主要角色、定位与配音',
    params: [{ key: 'subject', form: 'id', required: true }],
    example: '[[show:cast|subject=1424]]',
  },
  staff: {
    intent: 'staff',
    label: '制作人员',
    summary: '一部作品的 Staff 名单，按职位分组',
    params: [{ key: 'subject', form: 'id', required: true }],
    example: '[[show:staff|subject=1424]]',
  },
  works: {
    intent: 'works',
    label: '参与作品',
    summary: '一个制作人员或声优参与的作品',
    params: [
      { key: 'person', form: 'id', required: true },
      { key: 'voice', form: 'enum', values: ['1', '0'], required: false },
    ],
    example: '[[show:works|person=13565&voice=1]]',
  },
  relations: {
    intent: 'relations',
    label: '关联作品',
    summary: '续作、前作、同系列与改编，带关系名',
    params: [{ key: 'subject', form: 'id', required: true }],
    example: '[[show:relations|subject=1424]]',
  },
  episodes: {
    intent: 'episodes',
    label: '章节列表',
    summary: '一部作品的章节，按类型分组',
    params: [{ key: 'subject', form: 'id', required: true }],
    example: '[[show:episodes|subject=1424]]',
  },
  archive: {
    intent: 'archive',
    label: '单条档案',
    summary: '作品、人物、角色或单集的完整档案，含简介、标签与资料',
    params: [
      { key: 'subject', form: 'id', required: false },
      { key: 'person', form: 'id', required: false },
      { key: 'character', form: 'id', required: false },
      { key: 'episode', form: 'id', required: false },
    ],
    example: '[[show:archive|subject=1424]]',
  },
  comments: {
    intent: 'comments',
    label: '评论流',
    summary: '一部作品的公开评论，含作者、评分与时间',
    params: [
      { key: 'subject', form: 'id', required: true },
      { key: 'limit', form: 'number', required: false },
    ],
    example: '[[show:comments|subject=1424&limit=5]]',
  },
  collections: {
    intent: 'collections',
    label: '公开收藏',
    summary: '一个公开用户收藏的作品，含个人评分与进度',
    params: [{ key: 'user', form: 'name', required: true }],
    example: '[[show:collections|user=sai]]',
  },
  entities: {
    intent: 'entities',
    label: '实体列表',
    summary: '搜索结果里的一组作品、人物或角色',
    params: [
      { key: 'subjects', form: 'ids', required: false },
      { key: 'persons', form: 'ids', required: false },
      { key: 'characters', form: 'ids', required: false },
    ],
    example: '[[show:entities|subjects=1424,3774]]',
  },
};

/** 判断字符串是不是意图名 */
export function isShowIntent(value: string): value is ShowIntent {
  return (SHOW_INTENTS as readonly string[]).includes(value);
}

/** 取一个意图允许的参数键 */
export function showParamsOf(intent: ShowIntent): readonly ShowParamSpec[] {
  return SHOW_SPECS[intent].params;
}
