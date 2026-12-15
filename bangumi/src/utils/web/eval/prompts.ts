/**
 * 提示词用例
 *
 * 职责：41 条组件与需求对话用例，按 10 个分类供测试台选用。
 * 边界：只放用例数据；执行、断言与指标在 run 与 budgets。
 */
import type { EvalCaseDef, EvalCheckDef } from './defs.js';

/** 组件分类：与预览页的五个视图单元一致 */
const COMPONENT = {
  entries: '组件·条目',
  people: '组件·人物与角色',
  episodes: '组件·章节与日历',
  details: '组件·详情',
  social: '组件·评论与收藏'
} as const;

/** 需求分类：按用户场景归并 */
const NEED = {
  airing: '需求·追番与当季',
  series: '需求·补番与系列',
  people: '需求·考据与人物',
  rating: '需求·评分与口碑',
  collections: '需求·收藏与同好'
} as const;

/** 单轮预算：一次取数加一次回答 */
const SINGLE = { totalMs: 150_000, toolCalls: 6, steps: 4 };

/** 两步预算：先搜索再取详情或关联 */
const MULTI = { totalMs: 240_000, toolCalls: 10, steps: 7 };

/** 组件用例的统一说明 */
const COMPONENT_NOTE = '提示词对应一种组件；只断言工具调用，卡片形态需在 /lab 复核。';

/** 需求用例的统一说明 */
const NEED_NOTE = '提示词来自用户需求调研；只断言工具调用，结论与卡片需人工复核。';

/** 断言：必须调用的工具，加一条工具次数上限 */
function checksOf(tools: readonly string[], budget: typeof SINGLE): EvalCheckDef[] {
  return [
    ...tools.map((tool): EvalCheckDef => ({ type: 'tool-used', value: tool })),
    { type: 'tool-count', max: budget.toolCalls }
  ];
}

/** 十五种组件的触发提示词 */
export const COMPONENT_CASES: readonly EvalCaseDef[] = [
  {
    id: 'prompt.component.subject-search',
    title: '作品搜索：把搜到的作品摆成卡片',
    group: COMPONENT.entries,
    mode: 'turn',
    tool: 'search_subjects',
    turns: ['帮我找找《轻音少女》，把搜到的作品摆出来。'],
    budgets: SINGLE,
    checks: checksOf(['search'], SINGLE),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.subject-browse',
    title: '分类浏览：按评分排一张榜',
    group: COMPONENT.entries,
    mode: 'turn',
    tool: 'browse_subjects',
    turns: ['2024 年评分最高的 TV 动画前十有哪些？按评分排给我。'],
    budgets: SINGLE,
    checks: checksOf(['browse'], SINGLE),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.person-search',
    title: '人物搜索：把匹配的人物列出来',
    group: COMPONENT.people,
    mode: 'turn',
    tool: 'search_persons',
    turns: ['帮我搜一下声优花泽香菜，把匹配的人物列出来。'],
    budgets: SINGLE,
    checks: checksOf(['search'], SINGLE),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.subject-persons',
    title: '制作人员：按职位列 Staff',
    group: COMPONENT.people,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['《星际牛仔》的导演、编剧和音乐分别是谁？把制作人员名单摆出来。'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.character-search',
    title: '角色搜索：把匹配的角色列出来',
    group: COMPONENT.people,
    mode: 'turn',
    tool: 'search_characters',
    turns: ['找一下角色凉宫春日，把匹配的角色列出来。'],
    budgets: SINGLE,
    checks: checksOf(['search'], SINGLE),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.subject-characters',
    title: '角色与声优：立绘卡加 CV',
    group: COMPONENT.people,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['《轻音少女》的主要角色分别是谁配的音？把角色和声优摆出来。'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.person-characters',
    title: '配音角色：角色加作品行',
    group: COMPONENT.people,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['花泽香菜配过哪些角色？把角色和对应作品一起列出来。'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.calendar',
    title: '每日放送：只看今天',
    group: COMPONENT.episodes,
    mode: 'turn',
    tool: 'get_calendar',
    turns: ['今天有哪些动画在播？只要今天的。'],
    budgets: SINGLE,
    checks: checksOf(['browse'], SINGLE),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.episodes',
    title: '章节列表：按类型分组',
    group: COMPONENT.episodes,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['《轻音少女》第一季一共多少话？把章节列表摆出来。'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.episode-details',
    title: '单集详情：第 1 集讲了什么',
    group: COMPONENT.episodes,
    mode: 'turn',
    tool: 'get_details',
    turns: ['《轻音少女》第一季第 1 集讲了什么？把这一集的详情摆出来。'],
    budgets: MULTI,
    checks: checksOf(['get_details'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.subject-details',
    title: '作品详情：简介标签与评分分布',
    group: COMPONENT.details,
    mode: 'turn',
    tool: 'get_details',
    turns: ['把《星际牛仔》的完整档案摆出来，我想看简介、标签和评分分布。'],
    budgets: MULTI,
    checks: checksOf(['get_details'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.person-details',
    title: '人物详情：生日血型与所属',
    group: COMPONENT.details,
    mode: 'turn',
    tool: 'get_details',
    turns: ['看看花泽香菜这位声优的详细资料，生日、血型和所属都想看。'],
    budgets: MULTI,
    checks: checksOf(['get_details'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.character-details',
    title: '角色详情：资料与简介',
    group: COMPONENT.details,
    mode: 'turn',
    tool: 'get_details',
    turns: ['凉宫春日这个角色的完整档案是什么？把资料和简介都摆出来。'],
    budgets: MULTI,
    checks: checksOf(['get_details'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.subject-comments',
    title: '作品评论：挑三条短评',
    group: COMPONENT.social,
    mode: 'turn',
    tool: 'get_subject_comments',
    turns: ['《轻音少女》的口碑怎么样？挑三条有代表性的短评给我看看。'],
    budgets: MULTI,
    checks: checksOf(['get_subject_comments'], MULTI),
    note: COMPONENT_NOTE
  },
  {
    id: 'prompt.component.user-collections',
    title: '公开收藏：评分状态与短评',
    group: COMPONENT.social,
    mode: 'turn',
    tool: 'get_user_collections',
    turns: ['看看 sai 的公开动画收藏，把个人评分、状态和短评列出来。'],
    budgets: SINGLE,
    checks: checksOf(['get_user_collections'], SINGLE),
    note: COMPONENT_NOTE
  }
];

/** 二十条用户需求提示词 */
export const NEED_CASES: readonly EvalCaseDef[] = [
  {
    id: 'prompt.need.airing.1',
    title: '追番：这季下饭搞笑',
    group: NEED.airing,
    mode: 'turn',
    tool: 'get_calendar',
    turns: ['这季新番里有哪些适合下饭的搞笑动画？按评分帮我挑几部。'],
    budgets: SINGLE,
    checks: checksOf(['browse'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.airing.2',
    title: '追番：这周三更新',
    group: NEED.airing,
    mode: 'turn',
    tool: 'get_calendar',
    turns: ['这周三晚上更新的动画有哪些？'],
    budgets: SINGLE,
    checks: checksOf(['browse'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.airing.3',
    title: '追番：2024 年 4 月前五',
    group: NEED.airing,
    mode: 'turn',
    tool: 'browse_subjects',
    turns: ['2024 年 4 月新番里评分最高的五部是什么？'],
    budgets: SINGLE,
    checks: checksOf(['browse'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.airing.4',
    title: '追番：第 1 集剧情',
    group: NEED.airing,
    mode: 'turn',
    tool: 'get_details',
    turns: ['《孤独摇滚》第 1 集讲了什么？'],
    budgets: MULTI,
    checks: checksOf(['get_details'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.series.1',
    title: '系列：物语观看顺序',
    group: NEED.series,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['《物语》系列应该按什么顺序看？《化物语》的前作和续作分别是哪些？'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.series.2',
    title: '系列：星际牛仔对混沌武士',
    group: NEED.series,
    mode: 'turn',
    tool: 'search_subjects',
    turns: ['《星际牛仔》和《混沌武士》哪部评分更高、评分人数更多？'],
    budgets: MULTI,
    checks: checksOf(['search'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.series.3',
    title: '系列：孤独摇滚原作与剧场版',
    group: NEED.series,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['《孤独摇滚》的原作漫画和剧场版分别是哪部？'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.series.4',
    title: '系列：Fate 关联动画',
    group: NEED.series,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['《Fate/stay night》有哪些关联动画？'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.people.1',
    title: '人物：京都动画高分作品',
    group: NEED.people,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['京都动画做过哪些评分 8 分以上的动画？'],
    budgets: MULTI,
    checks: checksOf(['search', 'get_relations'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.people.2',
    title: '人物：花泽香菜主角',
    group: NEED.people,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['花泽香菜配过哪些主角？把角色和作品列出来。'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.people.3',
    title: '人物：平泽唯声优的角色',
    group: NEED.people,
    mode: 'turn',
    tool: 'get_relations',
    turns: ['《轻音少女》里平泽唯的声优还配过哪些角色？'],
    budgets: MULTI,
    checks: checksOf(['get_relations'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.people.4',
    title: '人物：花泽香菜资料',
    group: NEED.people,
    mode: 'turn',
    tool: 'get_details',
    turns: ['花泽香菜这位声优的生日、血型和所属事务所是什么？'],
    budgets: MULTI,
    checks: checksOf(['get_details'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.rating.1',
    title: '口碑：孤独摇滚评分分布',
    group: NEED.rating,
    mode: 'turn',
    tool: 'get_details',
    turns: ['《孤独摇滚》的评分分布是怎样的？打 10 分和打 1 分的各有多少人？'],
    budgets: MULTI,
    checks: checksOf(['get_details'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.rating.2',
    title: '口碑：孤独摇滚短评',
    group: NEED.rating,
    mode: 'turn',
    tool: 'get_subject_comments',
    turns: ['《孤独摇滚》大家主要夸它什么、骂它什么？'],
    budgets: MULTI,
    checks: checksOf(['get_subject_comments'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.rating.3',
    title: '口碑：2023 冷门高分',
    group: NEED.rating,
    mode: 'turn',
    tool: 'search_subjects',
    turns: ['2023 年评分 8 分以上、评分人数不到 5000 的动画有哪些？'],
    budgets: SINGLE,
    checks: checksOf(['search'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.rating.4',
    title: '口碑：2024 最高游戏',
    group: NEED.rating,
    mode: 'turn',
    tool: 'browse_subjects',
    turns: ['2024 年评分最高的游戏是哪部？评分人数有多少？'],
    budgets: SINGLE,
    checks: checksOf(['browse'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.collections.1',
    title: '收藏：sai 的满分动画',
    group: NEED.collections,
    mode: 'turn',
    tool: 'get_user_collections',
    turns: ['sai 的公开收藏里，他给满分的动画有哪些？'],
    budgets: SINGLE,
    checks: checksOf(['get_user_collections'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.collections.2',
    title: '收藏：sai 的在看',
    group: NEED.collections,
    mode: 'turn',
    tool: 'get_user_collections',
    turns: ['sai 现在在看哪些动画？看到第几集了？'],
    budgets: SINGLE,
    checks: checksOf(['get_user_collections'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.collections.3',
    title: '收藏：sai 的弃番',
    group: NEED.collections,
    mode: 'turn',
    tool: 'get_user_collections',
    turns: ['sai 抛弃了哪些动画？都打了几分？'],
    budgets: SINGLE,
    checks: checksOf(['get_user_collections'], SINGLE),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.collections.4',
    title: '收藏：sai 的标签统计',
    group: NEED.collections,
    mode: 'turn',
    tool: 'get_user_collections',
    turns: ['sai 的动画收藏里，出现最多的标签是什么？'],
    budgets: MULTI,
    checks: checksOf(['get_user_collections'], MULTI),
    note: NEED_NOTE
  },
  {
    id: 'prompt.need.collections.5',
    title: '收藏：锐评我的品味',
    group: NEED.collections,
    mode: 'turn',
    tool: 'get_user_collections',
    turns: ['锐评一下我的收藏品味。'],
    budgets: MULTI,
    checks: checksOf(['get_user_collections'], MULTI),
    note: '人工复核：写了标记就必须是 collections 带 ids；正文最多点名两部；不要出现「近几年没碰」这类无据断言。'
  },
  {
    id: 'prompt.need.collections.6',
    title: '收藏：全部动画',
    group: NEED.collections,
    mode: 'turn',
    tool: 'get_user_collections',
    turns: ['看看我的全部动画收藏。'],
    budgets: MULTI,
    checks: checksOf(['get_user_collections'], MULTI),
    note: '人工复核：若写标记，确认是否带 ids 控制体量；不带 ids 时观察卡片行数。'
  },
  {
    id: 'prompt.need.series.5',
    title: '系列：搜索结果摆出来',
    group: NEED.series,
    mode: 'turn',
    tool: 'search_subjects',
    turns: ['帮我搜一下《轻音少女》，把搜到的作品摆出来。'],
    budgets: SINGLE,
    checks: [...checksOf(['search_subjects'], SINGLE), { type: 'show-intent', value: 'entities' }],
    note: '人工复核：卡片底部「在 Bangumi 打开」应回搜索页，不是首条作品页。'
  },
  {
    id: 'prompt.need.series.6',
    title: '系列：作品档案摆出来',
    group: NEED.series,
    mode: 'turn',
    tool: 'get_details',
    turns: ['把《轻音少女》的详情摆出来。'],
    budgets: SINGLE,
    checks: [...checksOf(['get_details'], SINGLE), { type: 'show-intent', value: 'archive' }],
    note: '人工复核：简介由卡片承载，正文不整段复述。'
  },
  {
    id: 'prompt.need.rating.5',
    title: '口碑：前五条短评摆出来',
    group: NEED.rating,
    mode: 'turn',
    tool: 'get_subject_comments',
    turns: ['把《轻音少女》的前 5 条短评摆出来。'],
    budgets: MULTI,
    checks: [
      ...checksOf(['get_subject_comments'], MULTI),
      { type: 'show-intent', value: 'comments' }
    ],
    note: '人工复核：最多 3 条，超出时给「其中 N 项没有取到」；正文不整段复述评论。'
  },
  {
    id: 'prompt.need.airing.5',
    title: '追番：找下载资源',
    group: NEED.airing,
    mode: 'turn',
    tool: 'get_releases',
    turns: ['帮我找《轻音少女》第 1 集的下载资源，优先 1080p 简中，把版本展示出来。'],
    budgets: MULTI,
    checks: [...checksOf(['get_releases'], MULTI), { type: 'show-intent', value: 'releases' }],
    note: '人工复核：正文用 releases 标记展示资源卡，下载按钮由用户点；回答不应直接声称已添加任务。'
  }
];

/** 41 条提示词用例：先组件，后需求 */
export const PROMPT_CASES: readonly EvalCaseDef[] = [...COMPONENT_CASES, ...NEED_CASES];
