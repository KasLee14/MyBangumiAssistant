/**
 * 视觉回归用例
 *
 * 职责：声明「哪个组件、哪种结果、哪份载荷、截哪块、断什么」。
 * 边界：只放数据；执行、截图与判定都在 runner 与 diff。
 */
import type { VisualExpectation, VisualShotTarget, VisualThresholdView } from '@bgm/contract';

/** 一条行为断言：一句说明 + 选择器 + 数量 / 文本 / 属性。 */
export interface VisualAssert {
  /** 一句话说明这条断言查什么 */
  readonly label: string;
  /** 选择器 */
  readonly selector: string;
  /** 期望数量 */
  readonly count?: number;
  /** 期望文本 */
  readonly text?: string;
  /** 期望属性 */
  readonly attribute?: { readonly name: string; readonly value: string };
}

/** 把断言拼成一句期望值，清单与结果共用 */
export function describeAssert(item: VisualAssert): string {
  if (item.count !== undefined) return `${item.count} 个`;
  if (item.text !== undefined) return `文本「${item.text}」`;
  if (item.attribute !== undefined) return `${item.attribute.name} = ${item.attribute.value}`;
  return '至少 1 个';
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
  /** 模板 id；有它就走模板工作台，用例参数在前端模板用例表 */
  readonly template?: string;
  /** 边界状态；模板用例这里放模板用例键 */
  readonly case: string;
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
  /** 行为断言；截图之后执行 */
  readonly assert?: readonly VisualAssert[];
  /** 用例说明 */
  readonly note: string;
}

/** 默认阈值：单像素感知差按 Playwright 的 0.2，差异占比千分之一。 */
export const DEFAULT_THRESHOLD: VisualThresholdView = { pixel: 0.2, ratio: 0.001, sameSize: true };

/** 分页对象；视图不读，但保持载荷形状完整 */
const PAGE = {
  total: 3,
  limit: 8,
  offset: 0,
  returnedCount: 3,
  nextOffset: null,
  hasMore: false,
  complete: true
};

/** 三条作品摘要，带真实封面地址 */
const SEARCH_DATA = [
  {
    id: 1424,
    type: 2,
    typeLabel: '动画',
    name: 'けいおん！',
    nameCn: '轻音少女',
    date: '2009-04-02',
    platform: 'TV',
    score: 8.3,
    rank: 101,
    ratingCount: 31570,
    totalEpisodes: 14,
    totalVolumes: 0,
    image: 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg',
    url: 'https://bgm.tv/subject/1424'
  },
  {
    id: 1472,
    type: 1,
    typeLabel: '书籍',
    name: 'けいおん! (1)',
    nameCn: '轻音 1',
    date: '2008-04-26',
    platform: '漫画',
    score: 7.8,
    rank: 1442,
    ratingCount: 86,
    totalEpisodes: 13,
    totalVolumes: 0,
    image: 'https://lain.bgm.tv/pic/cover/l/da/a9/1472_l8Btm.jpg',
    url: 'https://bgm.tv/subject/1472'
  },
  {
    id: 1473,
    type: 1,
    typeLabel: '书籍',
    name: 'けいおん! (2)',
    nameCn: '轻音 2',
    date: '2009-02-26',
    platform: '漫画',
    score: 8.1,
    rank: 865,
    ratingCount: 75,
    totalEpisodes: 13,
    totalVolumes: 0,
    image: 'https://lain.bgm.tv/pic/cover/l/ac/79/1473_yPAHP.jpg',
    url: 'https://bgm.tv/subject/1473'
  }
];

/** 拼一份 subject_search 载荷 */
function searchPayload(data: unknown): string {
  return JSON.stringify(
    { kind: 'subject_search', visibility: 'public_sfw', data, page: PAGE },
    null,
    2
  );
}

/** 数据不是数组：视图渲染抛错，走 ContentRaw */
const WRONG_TYPE = JSON.stringify(
  {
    kind: 'subject_search',
    visibility: 'public_sfw',
    data: 'oops',
    page: PAGE
  },
  null,
  2
);

/** 榜单表：三条无封面数据，避免图床抖动影响基线 */
const BROWSE_PAYLOAD = JSON.stringify(
  {
    kind: 'subject_browse',
    data: SEARCH_DATA.map(item => ({ ...item, image: null })),
    page: { ...PAGE, total: 3, returnedCount: 3 }
  },
  null,
  2
);

/** 三条搜索结果：不超过四条，业务层应走卡片墙 */
const CARDS_PAYLOAD = searchPayload(SEARCH_DATA);

/** 自检：少一条数据，用来制造尺寸差 */
const SELF_CHECK_SIZE_BASELINE = searchPayload(SEARCH_DATA.slice(0, 2));

/** 自检：改首条标题，用来制造同尺寸像素差 */
const SELF_CHECK_PIXEL_BASELINE = searchPayload(
  SEARCH_DATA.map((item, index) => (index === 0 ? { ...item, name: '错误基线标题' } : item))
);

/** 一条模板用例：参数与说明在前端的模板用例表，这里只登记身份与判定 */
function templateCase(
  template: string,
  name: string,
  component: string,
  key: string,
  label: string,
  options: { assert?: readonly VisualAssert[]; shot?: VisualShotTarget } = {}
): VisualCaseDef {
  return {
    id: `template-${template}@${key}`,
    label,
    group: '模板形态',
    title: `${name}：${label}`,
    component,
    kind: 'template',
    template,
    case: key,
    shot: options.shot ?? 'preview',
    threshold: DEFAULT_THRESHOLD,
    ...(options.assert === undefined ? {} : { assert: options.assert }),
    note: '参数与说明见前端模板用例表。'
  };
}

/** 作品卡片模板的用例：喂的是模板参数，不由载荷推导 */
const TEMPLATE_VISUAL_CASES: readonly VisualCaseDef[] = [
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'cards-1', '卡片墙：单条'),
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'cards-4', '卡片墙：满四列'),
  templateCase(
    'subject-cards',
    '作品卡片',
    'SubjectCards',
    'cards-empty-fields',
    '卡片墙：可选字段全缺'
  ),
  templateCase(
    'subject-cards',
    '作品卡片',
    'SubjectCards',
    'cards-zero-values',
    '卡片墙：0 分与 0 名次',
    {
      assert: [
        { label: '0 分不出评分胶囊', selector: '.vCardBadge', count: 0 },
        { label: '0 名次不出 Rank 角标', selector: '.vCardRank', count: 0 },
        { label: '空串中文名不出副行', selector: '.vCardCn', count: 0 }
      ]
    }
  ),
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'cards-5', '卡片墙：五条照排'),
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'rows-1', '清单行：单条'),
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'rows-5', '清单行：五条'),
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'rows-long-text', '清单行：超长标题'),
  templateCase(
    'subject-cards',
    '作品卡片',
    'SubjectCards',
    'rows-same-name',
    '清单行：中文名与原名相同'
  ),
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'empty', '空数组', {
    shot: 'none',
    assert: [
      { label: '空数组时不出现卡片', selector: '.vCard', count: 0 },
      { label: '空数组时不出现清单行', selector: '.vRowCards', count: 0 }
    ]
  }),
  templateCase('subject-cards', '作品卡片', 'SubjectCards', 'footer', '底部外链', {
    assert: [{ label: '页面上有且只有一条底部外链', selector: '.vSrc', count: 1 }]
  })
];

/** 头像砖模板的用例：参数在前端表，单字段变体 */
const TILES_VISUAL_CASES: readonly VisualCaseDef[] = [
  templateCase('tiles', '头像砖', 'Tiles', 'default', '六块：示例形态', {
    assert: [
      { label: '六条数据出六块', selector: '.vTile', count: 6 },
      { label: '首块名称与示例一致', selector: '.vTileName', text: '示例人物 101' },
      {
        label: '首块链接指向人物页',
        selector: '.vTileLink',
        attribute: { name: 'href', value: 'https://bgm.tv/person/101' }
      },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('tiles', '头像砖', 'Tiles', 'empty', '空数组', {
    shot: 'none',
    assert: [
      { label: '空数组时不出现砖', selector: '.vTile', count: 0 },
      { label: '空数组时不出现网格', selector: '.vTileGrid', count: 0 }
    ]
  }),
  templateCase('tiles', '头像砖', 'Tiles', 'single', '单块', {
    assert: [{ label: '一条数据只出一块', selector: '.vTile', count: 1 }]
  }),
  templateCase('tiles', '头像砖', 'Tiles', 'many', '十二块：换行', {
    assert: [{ label: '十二条数据不切片', selector: '.vTile', count: 12 }]
  }),
  templateCase('tiles', '头像砖', 'Tiles', 'meta-blank', '副行全空', {
    assert: [
      { label: '副行空时不渲染', selector: '.vTileMeta', count: 0 },
      { label: '砖本身仍在', selector: '.vTile', count: 6 }
    ]
  }),
  templateCase('tiles', '头像砖', 'Tiles', 'image-blank', '封面全缺', {
    assert: [
      { label: '六块封面都在占位态', selector: '.vPoster', count: 6 },
      {
        label: '首块封面标记为无图',
        selector: '.vPoster',
        attribute: { name: 'data-empty', value: '1' }
      }
    ]
  }),
  templateCase('tiles', '头像砖', 'Tiles', 'url-null', '链接全缺', {
    assert: [
      { label: '没有链接时砖仍渲染', selector: '.vTile', count: 6 },
      { label: '链接外壳仍在', selector: '.vTileLink', count: 6 }
    ]
  }),
  templateCase('tiles', '头像砖', 'Tiles', 'name-long', '超长名称'),
  templateCase('tiles', '头像砖', 'Tiles', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '砖仍为六块', selector: '.vTile', count: 6 }
    ]
  })
];

/** 角色分组模板的用例：参数在前端表，单字段变体 */
const CHARACTER_GROUPS_VISUAL_CASES: readonly VisualCaseDef[] = [
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'default', '四组：示例形态', {
    assert: [
      { label: '四组都在', selector: '.vCharGroup', count: 4 },
      { label: '主角两张立绘卡', selector: '.vCharLead', count: 2 },
      { label: '配角两条名单行', selector: '.vCharLine', count: 2 },
      { label: '闲角与其他三枚胶囊', selector: '.vCharChip', count: 3 },
      { label: '首张立绘名称与示例一致', selector: '.vCharLeadName', text: '角色 201' },
      {
        label: '首张立绘链接指向角色页',
        selector: '.vCharLeadLink',
        attribute: { name: 'href', value: 'https://bgm.tv/character/201' }
      },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'empty', '空数组', {
    shot: 'none',
    assert: [
      { label: '空数组时不出现分组', selector: '.vCharGroup', count: 0 },
      { label: '空数组时不出现立绘卡', selector: '.vCharLead', count: 0 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'single', '单条：一个主角', {
    assert: [
      { label: '一条数据只出一张立绘卡', selector: '.vCharLead', count: 1 },
      { label: '只出现一个分组', selector: '.vCharGroup', count: 1 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'many', '十二角色：三组', {
    assert: [
      { label: '十二角色分三组', selector: '.vCharGroup', count: 3 },
      { label: '四张立绘卡', selector: '.vCharLead', count: 4 },
      { label: '四条名单行', selector: '.vCharLine', count: 4 },
      { label: '四枚胶囊', selector: '.vCharChip', count: 4 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'group-null', '定位全缺', {
    assert: [
      { label: '全部落到一个兜底组', selector: '.vCharGroup', count: 1 },
      { label: '七条都按胶囊排', selector: '.vCharChip', count: 7 },
      { label: '没有立绘卡', selector: '.vCharLead', count: 0 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'note-work', '说明全为作品', {
    assert: [
      { label: '立绘卡的说明出作品链接', selector: '.vCharLeadWork', count: 2 },
      { label: '名单行的说明出作品链接', selector: '.vCharLineWork', count: 2 },
      { label: '胶囊不显示作品说明', selector: '.vCharChipNote', count: 0 },
      { label: '立绘卡不出现声优文本', selector: '.vCharLeadCv', count: 0 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'note-null', '说明全缺', {
    assert: [
      { label: '立绘卡没有说明行', selector: '.vCharLeadNote', count: 0 },
      { label: '名单行没有说明行', selector: '.vCharLineNote', count: 0 },
      { label: '胶囊没有说明', selector: '.vCharChipNote', count: 0 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'url-null', '链接全缺', {
    assert: [
      { label: '没有链接时立绘卡仍在', selector: '.vCharLead', count: 2 },
      { label: '立绘卡外壳仍在', selector: '.vCharLeadLink', count: 2 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'name-long', '超长角色名'),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'lead-switch', '主角组换配角', {
    assert: [
      { label: '配角改出两张立绘卡', selector: '.vCharLead', count: 2 },
      { label: '首张立绘是配角', selector: '.vCharLeadName', text: '角色 203' },
      { label: '主角退成两条名单行', selector: '.vCharLine', count: 2 },
      { label: '闲角与其他仍是三枚胶囊', selector: '.vCharChip', count: 3 }
    ]
  }),
  templateCase('character-groups', '角色分组', 'CharacterGroups', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '四组仍在', selector: '.vCharGroup', count: 4 }
    ]
  })
];

/** 其余模板：默认形态与页脚，先铺满模板面 */
const REST_VISUAL_CASES: readonly VisualCaseDef[] = [
  templateCase('staff-groups', '演职员分组', 'StaffGroups', 'default', '示例形态', {
    assert: [
      { label: '四个职位分组', selector: '.vStaffLine', count: 4 },
      { label: '五个人名', selector: '.vStaffName', count: 5 },
      { label: '首行是人数最多的脚本组', selector: '.vStaffName', text: '示例脚本 A' },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('staff-groups', '演职员分组', 'StaffGroups', 'empty', '空数组', {
    shot: 'none',
    assert: [
      { label: '空数组时不出现分组行', selector: '.vStaffLine', count: 0 },
      { label: '空数组时不出现人名', selector: '.vStaffName', count: 0 }
    ]
  }),
  templateCase('staff-groups', '演职员分组', 'StaffGroups', 'group-null', '职位全缺', {
    assert: [
      { label: '全部落到一个兜底组', selector: '.vStaffLine', count: 1 },
      { label: '五个人名都还在', selector: '.vStaffName', count: 5 }
    ]
  }),
  templateCase('staff-groups', '演职员分组', 'StaffGroups', 'eps-missing', '集数全缺', {
    assert: [
      { label: '五个名字都在', selector: '.vStaffName', count: 5 },
      { label: '不出现集数补充', selector: '.vMuted', count: 0 }
    ]
  }),
  templateCase('staff-groups', '演职员分组', 'StaffGroups', 'url-null', '链接全缺', {
    assert: [
      { label: '分组行仍在', selector: '.vStaffLine', count: 4 },
      { label: '人名外壳仍在', selector: '.vStaffName', count: 5 }
    ]
  }),
  templateCase('staff-groups', '演职员分组', 'StaffGroups', 'name-long', '超长人名'),
  templateCase('staff-groups', '演职员分组', 'StaffGroups', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '四个分组仍在', selector: '.vStaffLine', count: 4 }
    ]
  }),
  templateCase('episode-grid', '章节网格', 'EpisodeGrid', 'default', '示例形态', {
    assert: [
      { label: '八格章节', selector: '.vEpBlock', count: 8 },
      { label: '首格编号是 01', selector: '.vEpBlockNo', text: '01' },
      { label: '首格标题与示例一致', selector: '.vEpBlockName', text: '示例章节 1' },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('episode-grid', '章节网格', 'EpisodeGrid', 'empty', '空数组', {
    shot: 'none',
    assert: [{ label: '空数组时不出现章节格', selector: '.vEpBlock', count: 0 }]
  }),
  templateCase('episode-grid', '章节网格', 'EpisodeGrid', 'group-null', '类型全缺', {
    assert: [
      { label: '八格仍在', selector: '.vEpBlock', count: 8 },
      { label: '首格编号仍是 01', selector: '.vEpBlockNo', text: '01' }
    ]
  }),
  templateCase('episode-grid', '章节网格', 'EpisodeGrid', 'name-cn-missing', '中文名全缺', {
    assert: [
      { label: '八格仍在', selector: '.vEpBlock', count: 8 },
      { label: '标题回退到原名', selector: '.vEpBlockName', text: '示例章节 1' }
    ]
  }),
  templateCase('episode-grid', '章节网格', 'EpisodeGrid', 'url-null', '链接全缺', {
    assert: [
      { label: '章节格仍在', selector: '.vEpBlock', count: 8 },
      { label: '链接外壳仍在', selector: '.vEpBlockLink', count: 8 }
    ]
  }),
  templateCase('episode-grid', '章节网格', 'EpisodeGrid', 'name-long', '超长标题'),
  templateCase('episode-grid', '章节网格', 'EpisodeGrid', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '八格仍在', selector: '.vEpBlock', count: 8 }
    ]
  }),
  templateCase('collection-rows', '收藏行', 'CollectionRows', 'default', '示例形态', {
    assert: [
      { label: '三行收藏', selector: '.vCollRow', count: 3 },
      { label: '只有首行有短评', selector: '.vCollCommentIn', count: 1 },
      { label: '首行标题与示例一致', selector: '.vCollTitleMain', text: '示例收藏 1' },
      { label: '首行中文名与原名不同才显示', selector: '.vCollTitleCn', text: '示例收藏 1 中文' },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('collection-rows', '收藏行', 'CollectionRows', 'empty', '空数组', {
    shot: 'none',
    assert: [{ label: '空数组时不出现收藏行', selector: '.vCollRow', count: 0 }]
  }),
  templateCase('collection-rows', '收藏行', 'CollectionRows', 'comment-missing', '短评全缺', {
    assert: [
      { label: '三行仍在', selector: '.vCollRow', count: 3 },
      { label: '不再出现短评', selector: '.vCollCommentIn', count: 0 }
    ]
  }),
  templateCase('collection-rows', '收藏行', 'CollectionRows', 'status-null', '状态全缺', {
    assert: [
      { label: '三行仍在', selector: '.vCollRow', count: 3 },
      { label: '不出现状态标签', selector: '.vRel', count: 0 },
      { label: '时间仍在', selector: '.vLineMeta', count: 3 }
    ]
  }),
  templateCase('collection-rows', '收藏行', 'CollectionRows', 'rating-null', '评分全缺', {
    assert: [
      { label: '三行仍在', selector: '.vCollRow', count: 3 },
      { label: '评分为空时不出现星级', selector: '.vStars', count: 0 }
    ]
  }),
  templateCase('collection-rows', '收藏行', 'CollectionRows', 'name-long', '超长标题'),
  templateCase('collection-rows', '收藏行', 'CollectionRows', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '三行仍在', selector: '.vCollRow', count: 3 }
    ]
  }),
  templateCase('release-rows', '资源行', 'ReleaseRows', 'default', '示例形态', {
    assert: [
      { label: '三行资源', selector: '.vResRow', count: 3 },
      { label: '九个标签', selector: '.vResTag', count: 9 },
      {
        label: '首行标题与示例一致',
        selector: '.vResTitleLink',
        text: '【示例字幕组】示例作品 第 01 话 [1080p][简繁日内嵌]'
      },
      { label: '三行都有下载', selector: '.vResDl', count: 3 },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('release-rows', '资源行', 'ReleaseRows', 'empty', '空数组', {
    shot: 'none',
    assert: [{ label: '空数组时不出现资源行', selector: '.vResRow', count: 0 }]
  }),
  templateCase('release-rows', '资源行', 'ReleaseRows', 'language-null', '语言全缺', {
    assert: [
      { label: '三行仍在', selector: '.vResRow', count: 3 },
      { label: '少三个语言标签', selector: '.vResTag', count: 6 }
    ]
  }),
  templateCase('release-rows', '资源行', 'ReleaseRows', 'resolution-null', '分辨率全缺', {
    assert: [
      { label: '三行仍在', selector: '.vResRow', count: 3 },
      { label: '少三个分辨率标签', selector: '.vResTag', count: 6 }
    ]
  }),
  templateCase('release-rows', '资源行', 'ReleaseRows', 'time-null', '时间全缺', {
    assert: [
      { label: '三行仍在', selector: '.vResRow', count: 3 },
      { label: '不出现时间', selector: '.vResTime', count: 0 },
      { label: '体积仍在', selector: '.vResSize', count: 3 }
    ]
  }),
  templateCase('release-rows', '资源行', 'ReleaseRows', 'title-long', '超长标题'),
  templateCase('release-rows', '资源行', 'ReleaseRows', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '三行仍在', selector: '.vResRow', count: 3 }
    ]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'overflow', '两条长评与短评', {
    shot: 'none',
    assert: [
      { label: '三条正文', selector: '.vCmtCardText', count: 3 },
      { label: '两条长评可以展开', selector: '.vCmtMore', count: 2 }
    ]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'default', '示例形态', {
    assert: [
      { label: '三张评论卡', selector: '.vCmtCard', count: 3 },
      { label: '只有第三张带截断提示', selector: '.vCmtCut', count: 1 },
      { label: '首张作者名与示例一致', selector: '.vCmtCardName', text: '示例用户 1' },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'empty', '空数组', {
    shot: 'none',
    assert: [{ label: '空数组时不出现评论卡', selector: '.vCmtCard', count: 0 }]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'home-null', '主页全缺', {
    assert: [
      { label: '三张卡仍在', selector: '.vCmtCard', count: 3 },
      { label: '头像不再包链接', selector: '.vCmtAvatarLink', count: 0 },
      { label: '三个作者名都在', selector: '.vCmtCardName', count: 3 }
    ]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'status-null', '状态全缺', {
    assert: [
      { label: '三张卡仍在', selector: '.vCmtCard', count: 3 },
      { label: '不出现状态标签', selector: '.vCmtState', count: 0 }
    ]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'rating-null', '评分全缺', {
    assert: [
      { label: '三张卡仍在', selector: '.vCmtCard', count: 3 },
      { label: '评分为空时不出现星级', selector: '.vStars', count: 0 }
    ]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'cutnote-null', '截断提示全缺', {
    assert: [
      { label: '三张卡仍在', selector: '.vCmtCard', count: 3 },
      { label: '不出现截断提示', selector: '.vCmtCut', count: 0 }
    ]
  }),
  templateCase('comment-cards', '评论卡', 'CommentCards', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '三张卡仍在', selector: '.vCmtCard', count: 3 }
    ]
  }),
  templateCase('subject-detail', '作品详情', 'SubjectDetail', 'default', '示例形态', {
    assert: [
      { label: '详情面板在', selector: '.vDetailPanel', count: 1 },
      { label: '标题与示例一致', selector: '.vDetailName', text: '示例作品 1' },
      { label: '评分大字在', selector: '.vDetailScoreBig', count: 1 },
      { label: '评分分布在', selector: '.vDetailBars', count: 1 },
      { label: '收藏构成在', selector: '.vStatGrid', count: 1 },
      { label: '侧栏三行资料', selector: '.vKvRow', count: 3 },
      { label: '简介正文在', selector: '.vDetailSummary', count: 1 },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('subject-detail', '作品详情', 'SubjectDetail', 'empty-sections', '主栏区块全空', {
    assert: [
      { label: '没有简介', selector: '.vDetailSummary', count: 0 },
      { label: '没有评分分布', selector: '.vDetailBars', count: 0 },
      { label: '详情面板仍在', selector: '.vDetailPanel', count: 1 }
    ]
  }),
  templateCase('subject-detail', '作品详情', 'SubjectDetail', 'summary-empty', '简介为空串', {
    assert: [
      { label: '显示缺省文案', selector: '.vProse', count: 1 },
      { label: '没有正文', selector: '.vDetailSummary', count: 0 }
    ]
  }),
  templateCase('subject-detail', '作品详情', 'SubjectDetail', 'score-null', '评分全缺', {
    assert: [
      { label: '不出现评分大字', selector: '.vDetailScoreBig', count: 0 },
      { label: '详情面板仍在', selector: '.vDetailPanel', count: 1 }
    ]
  }),
  templateCase('subject-detail', '作品详情', 'SubjectDetail', 'tag-null', '类型标签全缺', {
    assert: [
      { label: '不出现类型标签', selector: '.vTypeTag', count: 0 },
      { label: '元信息仍在', selector: '.vMeta', count: 1 }
    ]
  }),
  templateCase('subject-detail', '作品详情', 'SubjectDetail', 'aside-missing', '侧栏全缺', {
    assert: [
      { label: '没有侧栏', selector: '.vDetailColSide', count: 0 },
      { label: '主栏仍在', selector: '.vDetailPanel', count: 1 }
    ]
  }),
  templateCase('subject-detail', '作品详情', 'SubjectDetail', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '详情面板仍在', selector: '.vDetailPanel', count: 1 }
    ]
  }),
  templateCase('dossier', '人物档案', 'Dossier', 'default', '示例形态', {
    assert: [
      { label: '四行资料', selector: '.vKvRow', count: 4 },
      { label: '名字与示例一致', selector: '.vDetailName', text: '示例人物 1' },
      { label: '一个收藏计数', selector: '.vDossierCount', count: 1 },
      { label: '一行事实现', selector: '.vDetailFacts', count: 1 },
      { label: '一段简介', selector: '.vProse', count: 1 },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('dossier', '人物档案', 'Dossier', 'empty-rows', '资料行全空', {
    assert: [
      { label: '没有资料行', selector: '.vKvRow', count: 0 },
      { label: '简介仍在', selector: '.vProse', count: 1 }
    ]
  }),
  templateCase('dossier', '人物档案', 'Dossier', 'summary-null', '简介全缺', {
    assert: [
      { label: '没有简介正文', selector: '.vProse', count: 0 },
      { label: '四行资料仍在', selector: '.vKvRow', count: 4 }
    ]
  }),
  templateCase('dossier', '人物档案', 'Dossier', 'collects-null', '收藏数全缺', {
    assert: [
      { label: '不出现收藏计数', selector: '.vDossierCount', count: 0 },
      { label: '四行资料仍在', selector: '.vKvRow', count: 4 }
    ]
  }),
  templateCase('dossier', '人物档案', 'Dossier', 'facts-null', '定位全缺', {
    assert: [
      { label: '不出现事实行', selector: '.vDetailFacts', count: 0 },
      { label: '四行资料仍在', selector: '.vKvRow', count: 4 }
    ]
  }),
  templateCase('dossier', '人物档案', 'Dossier', 'url-null', '链接全缺', {
    assert: [
      { label: '名字仍是链接外壳', selector: '.vDetailNameLink', count: 1 },
      { label: '相框外壳仍在', selector: '.vFrameLink', count: 1 }
    ]
  }),
  templateCase('dossier', '人物档案', 'Dossier', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '档案主体仍在', selector: '.vDossierCols', count: 1 }
    ]
  }),
  templateCase('episode-summary', '章节摘要', 'EpisodeSummary', 'default', '示例形态', {
    assert: [
      { label: '一行标题', selector: '.vEpSumLine', count: 1 },
      { label: '集号与示例一致', selector: '.vEpSumNo', text: '第 3 话' },
      { label: '标题与示例一致', selector: '.vEpSumNameLink', text: '示例单集 3' },
      { label: '中文名与示例一致', selector: '.vEpSumCn', text: '示例单集 3 中文' },
      { label: '元信息行在', selector: '.vLineMeta', count: 1 },
      { label: '简介正文在', selector: '.vProse', count: 1 },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('episode-summary', '章节摘要', 'EpisodeSummary', 'number-null', '集号全缺', {
    assert: [
      { label: '不出现集号', selector: '.vEpSumNo', count: 0 },
      { label: '标题行仍在', selector: '.vEpSumLine', count: 1 }
    ]
  }),
  templateCase('episode-summary', '章节摘要', 'EpisodeSummary', 'name-cn-missing', '中文名全缺', {
    assert: [
      { label: '不出现中文名', selector: '.vEpSumCn', count: 0 },
      { label: '标题行仍在', selector: '.vEpSumLine', count: 1 }
    ]
  }),
  templateCase('episode-summary', '章节摘要', 'EpisodeSummary', 'meta-empty', '元信息全空', {
    assert: [
      { label: '标题行仍在', selector: '.vEpSumLine', count: 1 },
      { label: '简介仍在', selector: '.vProse', count: 1 }
    ]
  }),
  templateCase('episode-summary', '章节摘要', 'EpisodeSummary', 'summary-null', '简介全缺', {
    assert: [
      { label: '没有简介', selector: '.vProse', count: 0 },
      { label: '标题行仍在', selector: '.vEpSumLine', count: 1 }
    ]
  }),
  templateCase('episode-summary', '章节摘要', 'EpisodeSummary', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '标题行仍在', selector: '.vEpSumLine', count: 1 }
    ]
  }),
  templateCase('airing', '放送表', 'Airing', 'default', '示例形态', {
    assert: [
      { label: '十四张放送卡', selector: '.vCalCard', count: 14 },
      { label: '七列', selector: '.vCalCol', count: 7 },
      { label: '标题与示例一致', selector: '.vCalHeadTitle', text: '示例季度' },
      { label: '十四张卡都有评分角标', selector: '.vCalScore', count: 14 },
      { label: '没有页脚参数时不出现外链', selector: '.vSrc', count: 0 }
    ]
  }),
  templateCase('airing', '放送表', 'Airing', 'single-mode', '单日模式', {
    assert: [
      { label: '单日栅格在', selector: '.vCalGrid[data-single="1"]', count: 1 },
      { label: '两张卡', selector: '.vCalCard', count: 2 },
      { label: '不出现周历列', selector: '.vCalCol', count: 0 }
    ]
  }),
  templateCase('airing', '放送表', 'Airing', 'cap-1', '每列只留一条', {
    assert: [
      { label: '七列', selector: '.vCalCol', count: 7 },
      { label: '七张卡', selector: '.vCalCard', count: 7 }
    ]
  }),
  templateCase('airing', '放送表', 'Airing', 'score-null', '评分全缺', {
    assert: [
      { label: '十四张卡仍在', selector: '.vCalCard', count: 14 },
      { label: '不出现评分角标', selector: '.vCalScore', count: 0 }
    ]
  }),
  templateCase('airing', '放送表', 'Airing', 'empty-days', '空数组', {
    assert: [
      { label: '没有放送卡', selector: '.vCalCard', count: 0 },
      { label: '没有周历列', selector: '.vCalCol', count: 0 },
      { label: '标题仍在', selector: '.vCalHead', count: 1 }
    ]
  }),
  templateCase('airing', '放送表', 'Airing', 'footer', '底部外链', {
    assert: [
      { label: '带页脚参数时出现一条外链', selector: '.vSrc', count: 1 },
      { label: '十四张卡仍在', selector: '.vCalCard', count: 14 }
    ]
  })
];

/**
 * 一期用例集：9 条容器与行为、11 条作品卡片形态、9 条头像砖形态、11 条角色分组形态、61 条其余模板形态、2 条自检。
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
    assert: [
      { label: '八条结果出清单行', selector: '.vRowCards', count: 1 },
      { label: '清单行八条', selector: '.vRowCard', count: 8 },
      { label: '首行是搜索命中的作品', selector: '.vRowCardName', text: 'けいおん！' },
      {
        label: '首行链接指向作品页',
        selector: '.vRowCardLink',
        attribute: { name: 'href', value: 'https://bgm.tv/subject/1424' }
      },
      { label: '底部有且只有一条外链', selector: '.vSrc', count: 1 }
    ],
    note: '八条结果出清单行：封面、名称与中文名、评分条、Rank 与页脚外链都在。'
  },
  {
    id: 'subject-search@cards-3',
    label: '三条结果走卡片墙',
    group: '正常',
    title: '作品搜索：三条结果走卡片墙',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'default',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    payload: CARDS_PAYLOAD,
    assert: [
      { label: '三条结果出卡片墙', selector: '.vCard', count: 3 },
      { label: '三条结果不出清单行', selector: '.vRowCards', count: 0 },
      { label: '首卡名称取作品原名', selector: '.vCardName', text: 'けいおん！' },
      { label: '首卡评分胶囊', selector: '.vCardBadge', text: '8.3' },
      { label: '首卡 Rank 角标', selector: '.vCardRank', text: 'Rank 101' }
    ],
    note: '四条以内改卡片墙：排布由业务层按条数选，模板只照 layout 画。'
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
    note: '三列表格，Rank 并进标题，没有类型与日期列；无封面避免图床抖动。'
  },
  {
    id: 'subject-search@empty',
    label: '空结果',
    group: '容器状态',
    title: '作品搜索：空结果',
    component: 'SubjectList',
    kind: 'subject_search',
    case: 'empty',
    shot: 'preview',
    threshold: DEFAULT_THRESHOLD,
    assert: [
      {
        label: '空态按搜索工具给建议',
        selector: '.vEmpty',
        text: '没有结果。换个关键词，或者改成按分类浏览。'
      },
      { label: '空结果不出卡片', selector: '.vCard', count: 0 }
    ],
    note: '容器空态，提示按 search 工具给，不出现卡片与清单行。'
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
    assert: [
      { label: '非法数据类型回落为原始文本', selector: '.toolText', count: 1 },
      { label: '非法数据类型不出卡片', selector: '.vCard', count: 0 }
    ],
    note: 'data 是字符串：视图渲染抛错，回落显示原始数据而不是白屏。'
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
    assert: [
      {
        label: '只显示宿主给的失败原因',
        selector: '.toolError',
        text: '作品搜索调用失败：BGM_UPSTREAM：上游接口返回 502，请稍后重试。'
      }
    ],
    note: '只显示宿主给的 errorText，不渲染卡片。'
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
    assert: [
      { label: '未登记种类回落为原始文本', selector: '.toolText', count: 1 },
      { label: '未登记种类不出卡片', selector: '.vCard', count: 0 }
    ],
    note: 'kind 未登记：回落原始 JSON。'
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
    assert: [{ label: '未登记工具的空态只给通用文案', selector: '.vEmpty', text: '没有结果。' }],
    note: '空态提示按工具名回落为通用文案，不出现按 search 的建议。'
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
      {
        label: '首张卡片链接指向作品页',
        selector: '.vCardLink',
        attribute: { name: 'href', value: 'https://bgm.tv/subject/1424' }
      },
      {
        label: '卡片链接在新标签打开',
        selector: '.vCardLink',
        attribute: { name: 'target', value: '_blank' }
      },
      {
        label: '底部外链指向同一作品',
        selector: '.vSrc',
        attribute: { name: 'href', value: 'https://bgm.tv/subject/1424' }
      }
    ],
    note: '只断言首张卡片链接与底部外链的地址，不点击、不出网。'
  },
  ...TEMPLATE_VISUAL_CASES,
  ...TILES_VISUAL_CASES,
  ...CHARACTER_GROUPS_VISUAL_CASES,
  ...REST_VISUAL_CASES,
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
    note: '基线由两条数据生成，本次用三条数据比对：高度不同，必须判 changed。'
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
    note: '基线首条标题不同、尺寸相同：像素比对必须判 changed。'
  }
];

/** 按 ID 找用例。 */
export function caseOf(id: string): VisualCaseDef | undefined {
  return VISUAL_CASES.find(item => item.id === id);
}
