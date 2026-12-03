/**
 * 视觉回归用例
 *
 * 职责：声明「哪个组件、哪种结果、哪份载荷、截哪块、断什么」。
 * 边界：只放数据；执行、截图与判定都在 runner 与 diff。
 */
import type { VisualExpectation, VisualShotTarget, VisualThresholdView } from '@bgm/contract';

/** 实验室的边界状态；与前端 `LabCase` 一一对应。 */
export type VisualLabCase = 'default' | 'empty' | 'error' | 'unknownKind' | 'unknownTool';

/** 一条行为断言：选择器 + 数量 / 文本 / 属性。 */
export interface VisualAssert {
  /** 选择器 */
  readonly selector: string;
  /** 期望数量 */
  readonly count?: number;
  /** 期望文本 */
  readonly text?: string;
  /** 期望属性 */
  readonly attribute?: { readonly name: string; readonly value: string };
}

/** 一条视觉用例的定义。 */
export interface VisualCaseDef {
  /** 稳定标识，同时是基线与产物文件名 */
  readonly id: string;
  /** 中文标题 */
  readonly title: string;
  /** 场景名，列表叶子文案 */
  readonly label: string;
  /** 场景类别，列表分组键 */
  readonly group: string;
  /** 所属前端组件，浮窗分组键 */
  readonly component: string;
  /** 结果种类 */
  readonly kind: string;
  /** 边界状态 */
  readonly case: VisualLabCase;
  /** 截图目标；`none` 表示纯行为用例，不截图 */
  readonly shot: VisualShotTarget;
  /** 判定阈值 */
  readonly threshold: VisualThresholdView;
  /** 期望：正常用例要求一致，自检用例要求有差异 */
  readonly expect?: VisualExpectation;
  /** 整段载荷 JSON；test 阶段用，省略表示用示例快照 */
  readonly payload?: string;
  /** 整段载荷 JSON；reference 阶段用，仅自检用例需要 */
  readonly baselinePayload?: string;
  /** 行为断言；在截图之前执行 */
  readonly assert?: readonly VisualAssert[];
  /** 用例说明 */
  readonly note: string;
}

/** 默认阈值：单像素感知差按 Playwright 的 0.2，差异占比千分之一。 */
export const DEFAULT_THRESHOLD: VisualThresholdView = { pixel: 0.2, ratio: 0.001, sameSize: true };

/** 分页对象；视图不读，但保持载荷形状完整 */
const PAGE = { total: 3, limit: 8, offset: 0, returnedCount: 3, nextOffset: null, hasMore: false, complete: true };

/** 三条作品摘要，带真实封面地址 */
const SEARCH_DATA = [
  {
    id: 1424, type: 2, typeLabel: '动画', name: 'けいおん！', nameCn: '轻音少女',
    date: '2009-04-02', platform: 'TV', score: 8.3, rank: 101, ratingCount: 31570,
    totalEpisodes: 14, totalVolumes: 0,
    image: 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg',
    url: 'https://bgm.tv/subject/1424',
  },
  {
    id: 1472, type: 1, typeLabel: '书籍', name: 'けいおん! (1)', nameCn: '轻音 1',
    date: '2008-04-26', platform: '漫画', score: 7.8, rank: 1442, ratingCount: 86,
    totalEpisodes: 13, totalVolumes: 0,
    image: 'https://lain.bgm.tv/pic/cover/l/da/a9/1472_l8Btm.jpg',
    url: 'https://bgm.tv/subject/1472',
  },
  {
    id: 1473, type: 1, typeLabel: '书籍', name: 'けいおん! (2)', nameCn: '轻音 2',
    date: '2009-02-26', platform: '漫画', score: 8.1, rank: 865, ratingCount: 75,
    totalEpisodes: 13, totalVolumes: 0,
    image: 'https://lain.bgm.tv/pic/cover/l/ac/79/1473_yPAHP.jpg',
    url: 'https://bgm.tv/subject/1473',
  },
];

/** 拼一份 subject_search 载荷 */
function searchPayload(data: unknown): string {
  return JSON.stringify({ kind: 'subject_search', visibility: 'public_sfw', data, page: PAGE }, null, 2);
}

/** 可选字段全置 null */
const NULL_FIELDS = searchPayload(SEARCH_DATA.map(item => ({
  ...item, typeLabel: null, nameCn: null, date: null, platform: null,
  score: null, rank: null, ratingCount: null, totalEpisodes: null, totalVolumes: null,
  image: null, url: null,
})));

/** 字符串字段置空串，数值字段保留 */
const EMPTY_STRINGS = searchPayload(SEARCH_DATA.map(item => ({
  ...item, typeLabel: '', nameCn: '', date: '', platform: '', image: '', url: '',
})));

/** 数值与日期边界 */
const EXTREME_NUMBERS = searchPayload(SEARCH_DATA.map(item => ({
  ...item, score: 0, rank: 0, ratingCount: 0, date: '2024-13-45',
})));

/** 未知枚举 */
const UNKNOWN_ENUM = searchPayload(SEARCH_DATA.map(item => ({ ...item, type: 99, typeLabel: null })));

/** 数据不是数组：视图渲染抛错，走 ContentRaw */
const WRONG_TYPE = JSON.stringify({
  kind: 'subject_search', visibility: 'public_sfw', data: 'oops', page: PAGE,
}, null, 2);

/** 长标题与长中文名 */
const LONG_TEXT = searchPayload(SEARCH_DATA.map((item, index) => (index === 0
  ? {
    ...item,
    name: '这是一个非常长的作品标题用来验证标题区的省略与换行是否正常不应该撑破表格列宽'.repeat(2),
    nameCn: '这是一个非常长的中文标题用来验证标题区的省略与换行是否正常'.repeat(2),
  }
  : item)));

/** 榜单表：三条无封面数据，避免图床抖动影响基线 */
const BROWSE_PAYLOAD = JSON.stringify({
  kind: 'subject_browse',
  data: SEARCH_DATA.map(item => ({ ...item, image: null })),
  page: { ...PAGE, total: 3, returnedCount: 3 },
}, null, 2);

/** 关系数据：三条不同关系 */
const RELATION_DATA = [
  { id: 1, type: 2, typeLabel: '动画', name: '续作动画', nameCn: '续作动画', date: null, platform: null, score: null, rank: null, ratingCount: null, totalEpisodes: null, totalVolumes: null, image: 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg', url: 'https://bgm.tv/subject/1', relation: '续集' },
  { id: 2, type: 1, typeLabel: '书籍', name: '漫画版', nameCn: '漫画版', date: null, platform: null, score: null, rank: null, ratingCount: null, totalEpisodes: null, totalVolumes: null, image: 'https://lain.bgm.tv/pic/cover/l/da/a9/1472_l8Btm.jpg', url: 'https://bgm.tv/subject/2', relation: '漫画' },
  { id: 3, type: 4, typeLabel: '游戏', name: '游戏版', nameCn: '游戏版', date: null, platform: null, score: null, rank: null, ratingCount: null, totalEpisodes: null, totalVolumes: null, image: 'https://lain.bgm.tv/pic/cover/l/ac/79/1473_yPAHP.jpg', url: 'https://bgm.tv/subject/3', relation: '游戏' },
];

/** 关系卡片不加载封面：分组布局是重点，避免网络抖动影响基线 */
const RELATION_ITEMS = RELATION_DATA.map(item => ({ ...item, image: null }));

/** 关系分组：三条数据的正常基线 */
const RELATION_PAYLOAD = JSON.stringify({
  kind: 'subject_relations', subjectId: 1424, data: RELATION_ITEMS, page: PAGE,
}, null, 2);

/** 关系分组：全部归「其他」 */
const NULL_RELATION = JSON.stringify({
  kind: 'subject_relations', subjectId: 1424,
  data: RELATION_ITEMS.map(item => ({ ...item, relation: null })), page: PAGE,
}, null, 2);

/** 关系分组：超长分组名 */
const LONG_RELATION = JSON.stringify({
  kind: 'subject_relations', subjectId: 1424,
  data: RELATION_ITEMS.map(item => ({
    ...item,
    relation: '这是一个非常长的关系名称用来验证分组标题不会撑破横滑卡',
  })), page: PAGE,
}, null, 2);

/** 职位数据：三条不同职位 */
const STAFF_DATA = [
  { id: 11, type: 1, typeLabel: '个人', name: '山田尚子', nameCn: '山田尚子', date: null, platform: null, score: null, rank: null, ratingCount: null, totalEpisodes: null, totalVolumes: null, image: 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg', url: 'https://bgm.tv/person/11', staff: '导演' },
  { id: 12, type: 1, typeLabel: '个人', name: '吉田玲子', nameCn: '吉田玲子', date: null, platform: null, score: null, rank: null, ratingCount: null, totalEpisodes: null, totalVolumes: null, image: 'https://lain.bgm.tv/pic/cover/l/da/a9/1472_l8Btm.jpg', url: 'https://bgm.tv/person/12', staff: '脚本' },
  { id: 13, type: 1, typeLabel: '个人', name: '堀内修', nameCn: '堀内修', date: null, platform: null, score: null, rank: null, ratingCount: null, totalEpisodes: null, totalVolumes: null, image: 'https://lain.bgm.tv/pic/cover/l/ac/79/1473_yPAHP.jpg', url: 'https://bgm.tv/person/13', staff: '作画监督' },
];

/** 职位分组：全部归「其他」 */
const NULL_STAFF = JSON.stringify({
  kind: 'person_subjects', personId: 13565,
  data: STAFF_DATA.map(item => ({ ...item, staff: null, image: null })), page: PAGE,
}, null, 2);

/** 自检：少一条数据，用来制造尺寸差 */
const SELF_CHECK_SIZE_BASELINE = searchPayload(SEARCH_DATA.slice(0, 2));

/** 自检：改首条标题，用来制造同尺寸像素差 */
const SELF_CHECK_PIXEL_BASELINE = searchPayload(SEARCH_DATA.map((item, index) => (
  index === 0 ? { ...item, name: '错误基线标题' } : item
)));

/**
 * 一期用例集：SubjectList 的 18 条视觉、1 条行为与 2 条自检。
 *
 * 载荷字段与阈值的依据见各条 `note`；自检用例的基线由 `reference` 阶段用
 * `baselinePayload` 生成，`test` 阶段用 `payload` 比对，必须判 `changed`。
 */
export const VISUAL_CASES: readonly VisualCaseDef[] = [
  {
    id: 'subject-search@baseline',
    label: '正常结果',
    group: '正常',
    title: '作品搜索：正常结果',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    note: '五列表格、封面、中文名、类型、日期、评分条、Rank 与人数都在。',
  },
  {
    id: 'subject-browse@baseline',
    label: '榜单表',
    group: '正常',
    title: '分类浏览：榜单表',
    component: 'SubjectList',
    kind: 'subject_browse',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: BROWSE_PAYLOAD,
    note: '三列表格，Rank 并进标题，没有类型与日期列；无封面避免图床抖动。',
  },
  {
    id: 'subject-relations@baseline',
    label: '关系分组',
    group: '正常',
    title: '关联作品：关系分组',
    component: 'SubjectList',
    kind: 'subject_relations',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: RELATION_PAYLOAD,
    note: '按 relation 分组横滑，每组标题带数量。',
  },
  {
    id: 'person-subjects@baseline',
    label: '职位分组',
    group: '正常',
    title: '参与作品：职位分组',
    component: 'SubjectList',
    kind: 'person_subjects',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    note: '按 staff 分组，六列封面墙。',
  },
  {
    id: 'subject-search@empty',
    label: '空结果',
    group: '边界与字段',
    title: '作品搜索：空结果',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'empty',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    note: '容器空态，提示按 search 工具给，不出现表格表头。',
  },
  {
    id: 'subject-search@null-fields',
    label: '字段全缺失',
    group: '边界与字段',
    title: '作品搜索：字段全缺失',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: NULL_FIELDS,
    note: '除 name 与 type 外全部 null：列宽不塌、无 null 文本、评分与排名整格省略。',
  },
  {
    id: 'subject-search@empty-strings',
    label: '空串字段',
    group: '边界与字段',
    title: '作品搜索：空串字段',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: EMPTY_STRINGS,
    note: '字符串置空串、数值保留：类型按 type 回落，中文名/日期/外链/封面不占位。',
  },
  {
    id: 'subject-search@extreme-numbers',
    label: '极端数值与非法日期',
    group: '边界与字段',
    title: '作品搜索：极端数值与非法日期',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: EXTREME_NUMBERS,
    note: 'score/rank/ratingCount 为 0，日期非法：0 分显示 —、0 计数显示 0、日期按前 10 位显示。',
  },
  {
    id: 'subject-search@unknown-enum',
    label: '未知类型',
    group: '边界与字段',
    title: '作品搜索：未知类型',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: UNKNOWN_ENUM,
    note: 'type 99 且 typeLabel null：类型胶囊整体消失，列宽不变。',
  },
  {
    id: 'subject-search@wrong-type',
    label: '非法数据类型',
    group: '边界与字段',
    title: '作品搜索：非法数据类型',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: WRONG_TYPE,
    note: 'data 是字符串：视图渲染抛错，ContentRaw 显示原始数据而不是白屏。',
  },
  {
    id: 'subject-search@error',
    label: '调用失败',
    group: '容器状态',
    title: '作品搜索：调用失败',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'error',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    note: '只显示宿主给的 errorText，不渲染表格。',
  },
  {
    id: 'subject-search@unknown-kind',
    label: '未登记种类',
    group: '容器状态',
    title: '作品搜索：未登记种类',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'unknownKind',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    note: 'kind 未登记：回落原始 JSON。',
  },
  {
    id: 'subject-search@empty-unknown-tool',
    label: '空结果 + 未登记工具',
    group: '容器状态',
    title: '作品搜索：空结果 + 未登记工具',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'unknownTool',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: searchPayload([]),
    note: '空态提示按工具名回落为通用文案，不出现按 search 的建议。',
  },
  {
    id: 'person-subjects@empty',
    label: '空结果',
    group: '边界与字段',
    title: '参与作品：空结果',
    component: 'SubjectList',
    kind: 'person_subjects',
    case: 'empty',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    note: '空态提示按 get_relations 工具给，与 search 的提示不同。',
  },
  {
    id: 'subject-relations@null-relation',
    label: '关系键全空',
    group: '分组结构',
    title: '关联作品：关系键全空',
    component: 'SubjectList',
    kind: 'subject_relations',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: NULL_RELATION,
    note: 'relation 全为 null：全部归「其他」，不出现空分组标题。',
  },
  {
    id: 'subject-relations@long-relation',
    label: '超长关系名',
    group: '分组结构',
    title: '关联作品：超长关系名',
    component: 'SubjectList',
    kind: 'subject_relations',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: LONG_RELATION,
    note: 'relation 40 字：分组标题换行或省略，不撑破横滑轨道。',
  },
  {
    id: 'person-subjects@null-staff',
    label: '职位键全空',
    group: '分组结构',
    title: '参与作品：职位键全空',
    component: 'SubjectList',
    kind: 'person_subjects',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: NULL_STAFF,
    note: 'staff 全为 null：全部归「其他」，六列封面墙正常。',
  },
  {
    id: 'subject-search@long-text',
    label: '超长标题',
    group: '边界与字段',
    title: '作品搜索：超长标题',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: LONG_TEXT,
    note: 'name 与 nameCn 各 80 字以上：标题省略或换行，不撑破列宽。',
  },
  {
    id: 'subject-search@link',
    label: '链接地址',
    group: '行为',
    title: '作品搜索：链接地址',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'none',
    threshold: DEFAULT_THRESHOLD,
    payload: searchPayload(SEARCH_DATA),
    assert: [
      { selector: '.vCardLink', attribute: { name: 'href', value: 'https://bgm.tv/subject/1424' } },
      { selector: '.vCardLink', attribute: { name: 'target', value: '_blank' } },
      { selector: '.vSrc', attribute: { name: 'href', value: 'https://bgm.tv/subject/1424' } },
    ],
    note: '只断言首张卡片链接与底部外链的地址，不点击、不出网。',
  },
  {
    id: 'self-check@size',
    label: '尺寸变化必须被捕获',
    group: '自检',
    title: '自检：尺寸变化必须被捕获',
    component: 'SelfCheck',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    expect: 'mismatch',
    payload: searchPayload(SEARCH_DATA),
    baselinePayload: SELF_CHECK_SIZE_BASELINE,
    note: '基线由两条数据生成，本次用三条数据比对：高度不同，必须判 changed。',
  },
  {
    id: 'self-check@pixel',
    label: '同尺寸像素变化必须被捕获',
    group: '自检',
    title: '自检：同尺寸像素变化必须被捕获',
    component: 'SelfCheck',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    expect: 'mismatch',
    payload: searchPayload(SEARCH_DATA),
    baselinePayload: SELF_CHECK_PIXEL_BASELINE,
    note: '基线首条标题不同、尺寸相同：像素比对必须判 changed。',
  },
];

/** 按 ID 找用例。 */
export function caseOf(id: string): VisualCaseDef | undefined {
  return VISUAL_CASES.find(item => item.id === id);
}

