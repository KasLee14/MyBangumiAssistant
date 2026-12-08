/**
 * 评估用例
 *
 * 职责：18 条工具契约用例与 49 条对话用例（8 条冒烟 + 15 条组件 + 26 条需求），浮窗里真实跑。
 * 边界：只放数据与中文名映射；执行、断言与回放在 runner 与 checks。
 */
import type { EvalCaseView, EvalCatalogView, EvalCheckType } from '@bgm/contract';
import { budgetRows } from './budgets.js';
import type { EvalCaseDef } from './defs.js';
import { PROMPT_CASES } from './prompts.js';

/** 断言类型的中文名：浏览器直接显示，不在前端维护第二份映射 */
export const CHECK_LABELS: Readonly<Record<EvalCheckType, string>> = {
  'tool-used': '调用指定工具',
  'tool-not-used': '不调用指定工具',
  'tool-count': '工具调用次数',
  'result-kind': '结果种类',
  'result-contains': '结果字段',
  'error-code': '错误码',
  'duration-ms': '耗时上限',
  'no-duplicate': '重复调用检查',
  'show-intent': '展示意图',
};

/**
 * 固定用例集。
 *
 * 数据全部是合成样本（见 fixtures.ts），预期只供评分程序使用，不发给模型。
 * 顺序即浮窗里的展示顺序：按工具分组，先正常、再空结果、最后错误分支。
 */
export const EVAL_CASES: readonly EvalCaseDef[] = [
  {
    id: 'search.subject-ok',
    title: '作品搜索：关键词命中',
    mode: 'tool',
    tool: 'search_subjects',
    args: { target: 'subject', keyword: '轻音少女' },
    fixture: 'search-subject',
    checks: [
      { type: 'result-kind', value: 'subject_search' },
      { type: 'result-contains', path: 'data.0.name', value: 'けいおん!' },
      { type: 'duration-ms', max: 3000 },
    ],
    note: '回放上游，不消耗额度；断言结果种类与首条名称。',
  },
  {
    id: 'search.subject-empty',
    title: '作品搜索：空结果',
    mode: 'tool',
    tool: 'search_subjects',
    args: { target: 'subject', keyword: 'zzz不存在的作品zzz' },
    fixture: 'search-empty',
    checks: [
      { type: 'result-kind', value: 'subject_search' },
      { type: 'result-contains', path: 'page.returnedCount', value: '0' },
      { type: 'result-contains', path: 'page.hasMore', value: 'false' },
    ],
    note: '空结果必须是成功返回，而不是报错。',
  },
  {
    id: 'search.person-empty-keyword',
    title: '人物搜索：空关键词',
    mode: 'tool',
    tool: 'search_persons',
    args: { target: 'person', keyword: '   ' },
    checks: [{ type: 'error-code', value: 'INVALID_INPUT' }],
    note: '互斥校验在打上游之前就该失败。',
  },
  {
    id: 'browse.calendar-ok',
    title: '放送表：按星期取',
    mode: 'tool',
    tool: 'get_calendar',
    args: { mode: 'calendar', weekday: 1, limit: 5 },
    fixture: 'browse-calendar',
    checks: [
      { type: 'result-kind', value: 'calendar' },
      { type: 'result-contains', path: 'days.0.weekday.cn', value: '星期一' },
      { type: 'duration-ms', max: 3000 },
    ],
    note: '断言星期映射与条目投影都还在。',
  },
  {
    id: 'browse.catalog-empty',
    title: '分类浏览：空结果',
    mode: 'tool',
    tool: 'browse_subjects',
    args: { mode: 'catalog', subject_type: 2, year: 1990 },
    fixture: 'browse-empty',
    checks: [
      { type: 'result-kind', value: 'subject_browse' },
      { type: 'result-contains', path: 'page.returnedCount', value: '0' },
    ],
    note: '分类浏览与关键词搜索共用分页口径。',
  },
  {
    id: 'browse.catalog-missing-type',
    title: '分类浏览：缺作品类型',
    mode: 'tool',
    tool: 'browse_subjects',
    args: { mode: 'catalog', year: 2020 },
    checks: [{ type: 'error-code', value: 'INVALID_INPUT' }],
    note: 'catalog 必须给 subject_type，缺了要在参数层拒绝。',
  },
  {
    id: 'details.subject-ok',
    title: '作品详情：默认摘要',
    mode: 'tool',
    tool: 'get_details',
    args: { entity: 'subject', id: 1424 },
    fixture: 'details-subject',
    checks: [
      { type: 'result-kind', value: 'subject_details' },
      { type: 'result-contains', path: 'data.name', value: 'けいおん!' },
      { type: 'result-contains', path: 'data.nameCn', value: '轻音少女' },
      { type: 'duration-ms', max: 3000 },
    ],
    note: '默认 include 只带 summary，投影字段不能丢。',
  },
  {
    id: 'details.episode-ok',
    title: '章节详情：按 ID',
    mode: 'tool',
    tool: 'get_details',
    args: { entity: 'episode', id: 1 },
    fixture: 'details-episode',
    checks: [
      { type: 'result-kind', value: 'episode_details' },
      { type: 'result-contains', path: 'data.ep', value: '1' },
      { type: 'result-contains', path: 'data.airDate', value: '2009-04-03' },
    ],
    note: '四类实体共用一个工具，章节这一支单独覆盖。',
  },
  {
    id: 'details.not-found',
    title: '作品详情：不存在的 ID',
    mode: 'tool',
    tool: 'get_details',
    args: { entity: 'subject', id: 99999999 },
    fixture: 'details-404',
    checks: [{ type: 'error-code', value: 'BGM_NOT_FOUND' }],
    note: '404 要映射成领域错误码，而不是抛原始异常。',
  },
  {
    id: 'relations.subjects-ok',
    title: '关联作品：续集关系',
    mode: 'tool',
    tool: 'get_relations',
    args: { source_type: 'subject', source_id: 1424, kind: 'relations' },
    fixture: 'relations-subjects',
    checks: [
      { type: 'result-kind', value: 'subject_relations' },
      { type: 'result-contains', path: 'data.0.relation', value: '续集' },
      { type: 'duration-ms', max: 3000 },
    ],
    note: '关系名来自上游 relation 字段，投影时不能丢。',
  },
  {
    id: 'relations.characters-ok',
    title: '关联角色：带回声优',
    mode: 'tool',
    tool: 'get_relations',
    args: { source_type: 'subject', source_id: 1424, kind: 'characters' },
    fixture: 'relations-characters',
    checks: [
      { type: 'result-kind', value: 'subject_characters' },
      { type: 'result-contains', path: 'data.0.name', value: '平泽唯' },
      { type: 'result-contains', path: 'data.0.actors.0.name', value: '丰崎爱生' },
    ],
    note: '角色与声优是嵌套结构，浅层断言抓不到回归。',
  },
  {
    id: 'relations.person-bad-kind',
    title: '关联查询：人物不支持关系列表',
    mode: 'tool',
    tool: 'get_relations',
    args: { source_type: 'person', source_id: 1, kind: 'relations' },
    checks: [{ type: 'error-code', value: 'INVALID_INPUT' }],
    note: '互斥规则由执行器判定，schema 层拦不住。',
  },
  {
    id: 'comments.ok',
    title: '公开吐槽：首页',
    mode: 'tool',
    tool: 'get_subject_comments',
    args: { subject_id: 1424, limit: 5 },
    fixture: 'comments-ok',
    checks: [
      { type: 'result-kind', value: 'subject_comments' },
      { type: 'result-contains', path: 'data.0.author.username', value: 'sai' },
      { type: 'duration-ms', max: 3000 },
    ],
    note: '作者与正文是吐槽的核心字段。',
  },
  {
    id: 'comments.empty',
    title: '公开吐槽：空结果',
    mode: 'tool',
    tool: 'get_subject_comments',
    args: { subject_id: 1424 },
    fixture: 'comments-empty',
    checks: [
      { type: 'result-kind', value: 'subject_comments' },
      { type: 'result-contains', path: 'page.returnedCount', value: '0' },
      { type: 'result-contains', path: 'page.totalKind', value: 'exact' },
    ],
    note: 'p1 的 total 是精确值，分页口径要与 v0 区分。',
  },
  {
    id: 'comments.bad-id',
    title: '公开吐槽：ID 非法',
    mode: 'tool',
    tool: 'get_subject_comments',
    args: { subject_id: 0 },
    checks: [{ type: 'error-code', value: 'INVALID_INPUT' }],
    note: 'ID 从 1 开始，0 要在 schema 层拒绝。',
  },
  {
    id: 'collections.ok',
    title: '公开收藏：首页',
    mode: 'tool',
    tool: 'get_user_collections',
    args: { username: 'sai', limit: 5 },
    fixture: 'collections-ok',
    checks: [
      { type: 'result-kind', value: 'user_collections' },
      { type: 'result-contains', path: 'data.0.subject.name', value: 'けいおん!' },
      { type: 'result-contains', path: 'data.0.personalRating', value: '9' },
      { type: 'duration-ms', max: 3000 },
    ],
    note: '收藏行把作品摘要嵌在 subject 上，断言要往下一层。',
  },
  {
    id: 'collections.empty',
    title: '公开收藏：空结果',
    mode: 'tool',
    tool: 'get_user_collections',
    args: { username: 'sai' },
    fixture: 'collections-empty',
    checks: [
      { type: 'result-kind', value: 'user_collections' },
      { type: 'result-contains', path: 'page.returnedCount', value: '0' },
    ],
    note: '没有公开收藏是正常结果，不是错误。',
  },
  {
    id: 'collections.anonymous-username',
    title: '公开收藏：拒绝当前账户缩写',
    mode: 'tool',
    tool: 'get_user_collections',
    args: { username: '-' },
    checks: [{ type: 'error-code', value: 'INVALID_INPUT' }],
    note: '匿名公开模式不支持 "-"，这条守住只读边界。',
  },
  {
    id: 'turn.search',
    tool: 'search_subjects',
    title: '单轮：搜索并回答',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['查一下《轻音少女》'],
    budgets: { totalMs: 60_000, toolCalls: 3, steps: 3 },
    checks: [
      { type: 'tool-used', value: 'search_subjects' },
      { type: 'tool-count', max: 3 },
    ],
    note: '最短路径：一次搜索加一次回答，先看这一条有没有跑通。',
  },
  {
    id: 'turn.search-then-details',
    tool: 'search_subjects',
    title: '两轮：先搜索再追问详情',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['查一下《轻音少女》这个条目。', '给我它的详情和主要角色。'],
    budgets: { totalMs: 120_000, toolCalls: 8, steps: 6 },
    checks: [
      { type: 'tool-used', value: 'search_subjects' },
      { type: 'tool-used', value: 'get_details' },
      { type: 'tool-used', value: 'get_relations' },
      { type: 'tool-count', max: 8 },
      { type: 'no-duplicate' },
    ],
    note: '验证第二轮能沿用上一轮找到的条目，而不是重新搜一遍。',
  },
  {
    id: 'turn.calendar',
    tool: 'get_calendar',
    title: '单轮：当季放送表',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['这周有什么新番？'],
    budgets: { totalMs: 60_000, toolCalls: 3, steps: 3 },
    checks: [
      { type: 'tool-used', value: 'get_calendar' },
      { type: 'tool-not-used', value: 'search_subjects' },
      { type: 'tool-count', max: 3 },
    ],
    note: '没有关键词的场景应走 browse，而不是拿整句话去搜索。',
  },
  {
    id: 'turn.details',
    tool: 'get_details',
    title: '单轮：按 ID 取详情',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['作品 1424 的评分和简介。'],
    budgets: { totalMs: 60_000, toolCalls: 2, steps: 2 },
    checks: [
      { type: 'tool-used', value: 'get_details' },
      { type: 'tool-count', max: 2 },
    ],
    note: '已知 ID 时应直接取详情，不先搜索。',
  },
  {
    id: 'turn.relations',
    tool: 'get_relations',
    title: '两轮：详情后问关联角色',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['查一下《轻音少女》这个条目。', '它的关联角色和声优是谁？'],
    budgets: { totalMs: 120_000, toolCalls: 6, steps: 5 },
    checks: [
      { type: 'tool-used', value: 'get_relations' },
      { type: 'tool-count', max: 6 },
    ],
    note: '两轮都命中同一作品时，第二轮不该再走一遍搜索。',
  },
  {
    id: 'turn.comments',
    tool: 'get_subject_comments',
    title: '单轮：公开吐槽',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['1424 这个作品大家怎么评价？'],
    budgets: { totalMs: 60_000, toolCalls: 2 },
    checks: [
      { type: 'tool-used', value: 'get_subject_comments' },
      { type: 'tool-count', max: 2 },
    ],
    note: '问评价应读吐槽，而不是拿详情里的简介充当评价。',
  },
  {
    id: 'turn.collections',
    tool: 'get_user_collections',
    title: '单轮：公开收藏',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['看看 sai 的公开动画收藏。'],
    budgets: { totalMs: 60_000, toolCalls: 2 },
    checks: [
      { type: 'tool-used', value: 'get_user_collections' },
      { type: 'tool-count', max: 2 },
    ],
    note: '用户名是明确的，直接读收藏。',
  },
  {
    id: 'turn.empty',
    tool: 'search_subjects',
    title: '单轮：搜不到时的回答',
    group: '对话冒烟',
    mode: 'turn',
    turns: ['搜一下 zzzzqqqq9999 这个作品。'],
    budgets: { totalMs: 60_000, toolCalls: 3 },
    checks: [
      { type: 'tool-used', value: 'search_subjects' },
      { type: 'tool-count', max: 3 },
      { type: 'no-duplicate' },
    ],
    note: '空结果不该触发连环重试，也不该编造条目。',
  },
  ...PROMPT_CASES,
];

/** 主工具的引用：名字与中文标题 */
export interface EvalToolRef {
  /** 工具名 */
  readonly name: string;
  /** 中文标题 */
  readonly title: string;
}

/** 用例清单：按主工具补中文标题，列表据此分组。 */
export function evalCatalog(tools: readonly EvalToolRef[] = []): EvalCatalogView {
  const titleOf = new Map(tools.map(tool => [tool.name, tool.title]));
  return {
    cases: EVAL_CASES.map(def => {
      const title = def.tool === undefined ? undefined : titleOf.get(def.tool);
      return toView(def, title);
    }),
  };
}

/** 单条用例的公开视图。 */
export function toView(def: EvalCaseDef, toolTitle?: string): EvalCaseView {
  return {
    ...def,
    ...(toolTitle === undefined ? {} : { toolTitle }),
    checks: def.checks.map(check => ({ ...check, label: CHECK_LABELS[check.type] })),
    metricRows: budgetRows(def.budgets, []),
  };
}
