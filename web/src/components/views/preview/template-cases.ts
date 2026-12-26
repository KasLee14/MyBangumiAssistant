/**
 * 模板用例参数
 *
 * 职责：按模板给出视觉回归用的参数变体与说明。
 * 边界：只放模板自己接得住的参数，不含载荷与渲染。
 */
import type {
  CharacterGroupItem,
  CharacterGroupsTemplateProps
} from '../template-cards/character-groups/types';
import type {
  SubjectCardItem,
  SubjectCardsTemplateProps
} from '../template-cards/subject-cards/types';
import type { TileItem, TilesTemplateProps } from '../template-cards/tiles/types';
import personSearch from './samples/person-search.json';
import type { TemplateId } from './template-samples';
import { TEMPLATE_SAMPLES } from './template-samples';

/** 一条模板用例 */
export interface TemplateCase<Props> {
  /** 用例键，也是 URL 参数与基线名 */
  readonly key: string;
  /** 分组键：用例主变的 prop */
  readonly group: string;
  /** 中文标题，列表叶子文案 */
  readonly label: string;
  /** 这条用例在测什么 */
  readonly note: string;
  /** 模板参数 */
  readonly props: Props;
}

/** 模板 id 到参数类型的映射 */
export type TemplatePropsOf<Id extends TemplateId> = (typeof TEMPLATE_SAMPLES)[Id];

/** 一条齐全的作品条目，按需覆盖字段 */
function cardOf(id: number, overrides: Partial<SubjectCardItem> = {}): SubjectCardItem {
  return {
    id,
    name: `作品 ${id}`,
    nameCn: `中文 ${id}`,
    image: '',
    url: `https://bgm.tv/subject/${id}`,
    score: 8.3,
    rank: 101,
    ...overrides
  };
}

/** 四条可选字段全缺的作品 */
function bareCards(): SubjectCardItem[] {
  return [1, 2, 3, 4].map(id =>
    cardOf(id, { nameCn: null, score: null, rank: null, url: null, image: '' })
  );
}

/** 一行超长原名 */
const LONG_NAME =
  '这是一个非常长的作品标题用来验证标题区的省略与换行是否正常不应该撑破行宽的数字'.repeat(3);

/** 一行超长中文名 */
const LONG_CN = '这是一个非常长的中文名用来验证副行的省略与换行是否正常不应该撑破行宽的数字'.repeat(
  3
);

/** 六条字段各异的作品 */
function fieldMatrixCards(): SubjectCardItem[] {
  return [
    cardOf(1, { name: '甲作品', nameCn: '甲副行', score: 8.6, rank: 11 }),
    cardOf(2, { name: '乙作品', nameCn: '乙副行', score: 8.2, rank: null }),
    cardOf(3, { name: '丙作品', nameCn: '丙副行', score: null, rank: 42 }),
    cardOf(4, { name: '丁作品', nameCn: '丁副行', score: null, rank: null }),
    cardOf(5, { name: '戊作品', nameCn: '', score: 0, rank: 0, url: null }),
    cardOf(6, { name: '己作品', nameCn: '己作品', score: 7.9, rank: 300 })
  ];
}

/** 作品搜索页脚载荷 */
const SEARCH_FOOTER = { data: { kind: 'subject_search', data: [cardOf(1)] } };

/** 作品卡片用例 */
const subjectCardsCases: readonly TemplateCase<SubjectCardsTemplateProps>[] = [
  {
    key: 'cards-1',
    group: 'layout',
    label: '卡片墙：单条',
    note: '一条齐全数据：评分胶囊、Rank 角标、中文名副行都在。',
    props: { items: [cardOf(1)], layout: 'cards' }
  },
  {
    key: 'cards-4',
    group: 'layout',
    label: '卡片墙：满四列',
    note: '四条数据排满四列，列宽与间距按满格走。',
    props: { items: [1, 2, 3, 4].map(id => cardOf(id)), layout: 'cards' }
  },
  {
    key: 'cards-empty-fields',
    group: 'items',
    label: '卡片墙：可选字段全缺',
    note: '中文名、评分、排名、链接、封面全缺：无破图、无 null 文本、角标消失。',
    props: { items: bareCards(), layout: 'cards' }
  },
  {
    key: 'cards-zero-values',
    group: 'items',
    label: '卡片墙：0 分与 0 名次',
    note: '评分为 0、排名为 0、中文名为空串：评分胶囊、Rank 角标与副行都不出现。',
    props: {
      items: [1, 2, 3, 4].map(id => cardOf(id, { nameCn: '', score: 0, rank: 0 })),
      layout: 'cards'
    }
  },
  {
    key: 'cards-5',
    group: 'layout',
    label: '卡片墙：五条照排',
    note: '模板不按条数切片，五条仍按卡片墙排，证明排布选择在业务层。',
    props: { items: [1, 2, 3, 4, 5].map(id => cardOf(id)), layout: 'cards' }
  },
  {
    key: 'cards-field-matrix',
    group: 'items',
    label: '卡片墙：字段组合矩阵',
    note: '六条分别覆盖两项齐全、仅评分、仅排名、两项都缺、0 分与 0 名次、同名中文名。',
    props: { items: fieldMatrixCards(), layout: 'cards' }
  },
  {
    key: 'cards-text-edges',
    group: 'items',
    label: '卡片墙：超长标题',
    note: '标题与中文名各一百一十字以上：两行标题与单行副行都截断，不撑破卡片。',
    props: { items: [cardOf(1, { name: LONG_NAME, nameCn: LONG_CN })], layout: 'cards' }
  },
  {
    key: 'rows-1',
    group: 'layout',
    label: '清单行：单条',
    note: '一条数据走清单行：缩略图、名称与中文名、评分条与 Rank。',
    props: { items: [cardOf(1)], layout: 'rows' }
  },
  {
    key: 'rows-5',
    group: 'layout',
    label: '清单行：五条',
    note: '五条数据的行距、分隔与 Rank 位置。',
    props: { items: [1, 2, 3, 4, 5].map(id => cardOf(id)), layout: 'rows' }
  },
  {
    key: 'rows-long-text',
    group: 'items',
    label: '清单行：超长标题',
    note: '原名与中文名各一百一十字以上：单行省略，不撑破行宽。',
    props: { items: [cardOf(1, { name: LONG_NAME, nameCn: LONG_CN })], layout: 'rows' }
  },
  {
    key: 'rows-same-name',
    group: 'items',
    label: '清单行：中文名与原名相同',
    note: '中文名等于原名时不重复出现，副行整体消失。',
    props: { items: [cardOf(1, { name: 'けいおん！', nameCn: 'けいおん！' })], layout: 'rows' }
  },
  {
    key: 'rows-field-matrix',
    group: 'items',
    label: '清单行：字段组合矩阵',
    note: '六条分别覆盖两项齐全、仅评分、仅排名、两项都缺、0 分与 0 名次、同名中文名。',
    props: { items: fieldMatrixCards(), layout: 'rows' }
  },
  {
    key: 'empty',
    group: 'items',
    label: '空数组',
    note: '没有条目时模板什么都不渲染，带页脚也不渲染。',
    props: { items: [], layout: 'cards', footer: SEARCH_FOOTER }
  },
  {
    key: 'footer',
    group: 'footer',
    label: '底部外链',
    note: '带页脚参数时底部出现指向作品的外链。',
    props: {
      items: [cardOf(1)],
      layout: 'cards',
      footer: SEARCH_FOOTER
    }
  },
  {
    key: 'empty-rows-footer',
    group: 'items',
    label: '空数组：清单行带页脚',
    note: '空数组合法地选择清单行并带页脚时，模板仍什么都不渲染。',
    props: { items: [], layout: 'rows', footer: SEARCH_FOOTER }
  }
];

/** 通用封面：让基线处于有图状态 */
const TILE_COVER = 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg';

/** 一条齐全的头像砖条目，按需覆盖字段 */
function tileOf(id: number, overrides: Partial<TileItem> = {}): TileItem {
  return {
    id,
    name: `示例人物 ${id}`,
    image: TILE_COVER,
    url: `https://bgm.tv/person/${id}`,
    meta: '示例副行',
    ...overrides
  };
}

/** 六条齐全的头像砖 */
function tileRow(): TileItem[] {
  return [101, 102, 103, 104, 105, 106].map(id => tileOf(id));
}

/** 一行超长人物名 */
const TILE_LONG_NAME =
  '这是一个非常长的人物名称用来验证头像砖的省略与换行是否正常不应该撑破网格宽度的示例名称';

/** 头像砖用例 */
const tilesCases: readonly TemplateCase<TilesTemplateProps>[] = [
  {
    key: 'default',
    group: '基准',
    label: '六块：示例形态',
    note: '六条齐全数据：封面、名称与副行都在，没有页脚外链。',
    props: { items: tileRow() }
  },
  {
    key: 'empty',
    group: 'items',
    label: '空数组',
    note: '没有条目时模板什么都不渲染，带页脚也不渲染。',
    props: { items: [], footer: { data: personSearch } }
  },
  {
    key: 'single',
    group: 'items',
    label: '单块',
    note: '一条数据：砖不拉伸，名称与副行按单块排。',
    props: { items: [tileOf(101)] }
  },
  {
    key: 'many',
    group: 'items',
    label: '十二块：换行',
    note: '十二条数据：网格换行后不溢出，也不按条数切片。',
    props: { items: Array.from({ length: 12 }, (_, index) => tileOf(101 + index)) }
  },
  {
    key: 'meta-blank',
    group: 'items',
    label: '副行全空',
    note: '副行空串：整行不渲染，砖高不塌。',
    props: { items: tileRow().map(item => ({ ...item, meta: '' })) }
  },
  {
    key: 'image-blank',
    group: 'items',
    label: '封面全缺',
    note: '封面空串：出无图片占位，不留破图。',
    props: { items: tileRow().map(item => ({ ...item, image: '' })) }
  },
  {
    key: 'url-null',
    group: 'items',
    label: '链接全缺',
    note: '链接为 null：砖仍渲染，只是没有可跳转地址。',
    props: { items: tileRow().map(item => ({ ...item, url: null })) }
  },
  {
    key: 'name-long',
    group: 'items',
    label: '超长名称',
    note: '首块名称五十余字：省略或换行，不撑破网格。',
    props: {
      items: tileRow().map((item, index) =>
        index === 0 ? { ...item, name: TILE_LONG_NAME } : item
      )
    }
  },
  {
    key: 'field-matrix',
    group: 'items',
    label: '字段组合矩阵',
    note: '六块分别覆盖齐全、空串副行、null 副行、undefined 副行与缺链接、空图有副行、无 id。',
    props: {
      items: [
        tileOf(101, { name: '甲人物', meta: '声优' }),
        tileOf(102, { name: '乙人物', meta: '' }),
        tileOf(103, { name: '丙人物', meta: null }),
        tileOf(104, { name: '丁人物', meta: undefined, url: null }),
        tileOf(105, { name: '戊人物', image: '', meta: '导演' }),
        tileOf(106, { id: null, name: '己人物', url: 'https://bgm.tv/person/106', meta: '脚本' })
      ]
    }
  },
  {
    key: 'footer',
    group: 'footer',
    label: '底部外链',
    note: '带页脚参数时底部出现外链，没传就不渲染。',
    props: { items: tileRow(), footer: { data: personSearch } }
  }
];

/** 一条齐全的角色条目，按需覆盖字段 */
function charOf(id: number, overrides: Partial<CharacterGroupItem> = {}): CharacterGroupItem {
  return {
    id,
    name: `角色 ${id}`,
    image: '',
    url: `https://bgm.tv/character/${id}`,
    group: '主角',
    note: { kind: 'text', text: 'CV 示例声优' },
    ...overrides
  };
}

/** 七条基线：主角两条、配角两条、闲角两条、一条无定位 */
function charRow(): CharacterGroupItem[] {
  return [
    charOf(201, { group: '主角' }),
    charOf(202, { group: '主角' }),
    charOf(203, { group: '配角' }),
    charOf(204, { group: '配角' }),
    charOf(205, { group: '闲角' }),
    charOf(206, { group: '闲角' }),
    charOf(207, { group: null })
  ];
}

/** 角色分组模板的固定入参 */
const CHARACTER_GROUP_PROPS = {
  leadGroup: '主角',
  minorGroups: ['闲角', '其他'],
  order: ['主角', '配角', '闲角'],
  fallbackGroup: '其他'
} as const;

/** 作品说明：验证 work 形态的链接与类型标签 */
const CHAR_WORK_NOTE = {
  kind: 'work' as const,
  title: '示例作品',
  url: 'https://bgm.tv/subject/1',
  type: 2,
  typeLabel: '动画'
};

/** 一行超长角色名 */
const CHAR_LONG_NAME =
  '这是一个非常长的角色名称用来验证角色分组模板的省略与换行是否正常不应该撑破行宽';

/** 角色分组用例 */
const characterGroupsCases: readonly TemplateCase<CharacterGroupsTemplateProps>[] = [
  {
    key: 'default',
    group: '基准',
    label: '四组：示例形态',
    note: '主角、配角、闲角、其他四组都在：立绘卡、名单行、胶囊三种密度齐全。',
    props: { items: charRow(), ...CHARACTER_GROUP_PROPS }
  },
  {
    key: 'empty',
    group: 'items',
    label: '空数组',
    note: '没有条目时模板什么都不渲染，带页脚也不渲染。',
    props: { items: [], ...CHARACTER_GROUP_PROPS, footer: { data: personSearch } }
  },
  {
    key: 'single',
    group: 'items',
    label: '单条：一个主角',
    note: '一条数据只出一张立绘卡，不出现其它组。',
    props: { items: [charOf(201)], ...CHARACTER_GROUP_PROPS }
  },
  {
    key: 'many',
    group: 'items',
    label: '十二角色：三组',
    note: '十二角色按 4/4/4 分三组：立绘、名单、胶囊都不溢出。',
    props: {
      items: Array.from({ length: 12 }, (_, index) =>
        charOf(301 + index, {
          group: index < 4 ? '主角' : index < 8 ? '配角' : '闲角'
        })
      ),
      ...CHARACTER_GROUP_PROPS
    }
  },
  {
    key: 'group-null',
    group: 'items',
    label: '定位全缺',
    note: '定位为 null：全部落到 fallback 组，按胶囊行排列。',
    props: {
      items: charRow().map(item => ({ ...item, group: null })),
      ...CHARACTER_GROUP_PROPS
    }
  },
  {
    key: 'note-work',
    group: 'items',
    label: '说明全为作品',
    note: '说明统一为作品：立绘与名单出作品链接与类型标签，胶囊不显示。',
    props: {
      items: charRow().map(item => ({ ...item, note: CHAR_WORK_NOTE })),
      ...CHARACTER_GROUP_PROPS
    }
  },
  {
    key: 'note-null',
    group: 'items',
    label: '说明全缺',
    note: '说明为 null：三种密度都不出现说明行。',
    props: {
      items: charRow().map(item => ({ ...item, note: null })),
      ...CHARACTER_GROUP_PROPS
    }
  },
  {
    key: 'url-null',
    group: 'items',
    label: '链接全缺',
    note: '链接为 null：条目仍渲染，只是没有可跳转地址。',
    props: {
      items: charRow().map(item => ({ ...item, url: null })),
      ...CHARACTER_GROUP_PROPS
    }
  },
  {
    key: 'name-long',
    group: 'items',
    label: '超长角色名',
    note: '首个主角名称五十余字：省略或换行，不撑破行宽。',
    props: {
      items: charRow().map((item, index) =>
        index === 0 ? { ...item, name: CHAR_LONG_NAME } : item
      ),
      ...CHARACTER_GROUP_PROPS
    }
  },
  {
    key: 'lead-switch',
    group: 'leadGroup',
    label: '主角组换配角',
    note: 'leadGroup 指向配角：配角改用立绘卡，主角退成名单行。',
    props: { items: charRow(), ...CHARACTER_GROUP_PROPS, leadGroup: '配角' }
  },
  {
    key: 'field-matrix',
    group: 'items',
    label: '字段组合矩阵',
    note: '覆盖未列出组排序、空串定位落入兜底组、缺链作品说明、胶囊丢弃作品说明与保留文本说明。',
    props: {
      items: [
        charOf(201, { group: '主角', note: { kind: 'text', text: 'CV 甲' } }),
        charOf(202, {
          group: '主角',
          url: null,
          note: { kind: 'work', title: '缺链作品', url: null, type: 1, typeLabel: null }
        }),
        charOf(203, {
          group: '配角',
          note: {
            kind: 'work',
            title: '有链作品',
            url: 'https://bgm.tv/subject/9',
            type: 3,
            typeLabel: '音乐'
          }
        }),
        charOf(204, { group: '闲角', url: null, note: { kind: 'text', text: 'CV 乙' } }),
        charOf(205, { id: null, group: '', note: CHAR_WORK_NOTE }),
        charOf(206, { group: '客串', note: null })
      ],
      ...CHARACTER_GROUP_PROPS
    }
  },
  {
    key: 'footer',
    group: 'footer',
    label: '底部外链',
    note: '带页脚参数时底部出现外链，没传就不渲染。',
    props: { items: charRow(), ...CHARACTER_GROUP_PROPS, footer: { data: personSearch } }
  }
];

/** 模板用例；没有用例的模板不出现在这里 */
export const TEMPLATE_CASES: {
  readonly [Id in TemplateId]?: readonly TemplateCase<TemplatePropsOf<Id>>[];
} = {
  'subject-cards': subjectCardsCases,
  tiles: tilesCases,
  'character-groups': characterGroupsCases,
  'staff-groups': [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：按职位分组的完整演职员表。',
      props: TEMPLATE_SAMPLES['staff-groups']
    },
    {
      key: 'empty',
      group: 'items',
      label: '空数组',
      note: '没有条目时模板什么都不渲染，带页脚也不渲染。',
      props: { ...TEMPLATE_SAMPLES['staff-groups'], items: [], footer: { data: personSearch } }
    },
    {
      key: 'group-null',
      group: 'items',
      label: '职位全缺',
      note: '职位为 null：全部落到 fallback 组，只剩一行。',
      props: {
        ...TEMPLATE_SAMPLES['staff-groups'],
        items: TEMPLATE_SAMPLES['staff-groups'].items.map(item => ({ ...item, group: null }))
      }
    },
    {
      key: 'eps-missing',
      group: 'items',
      label: '集数全缺',
      note: '集数为 undefined：人名后不再补「（全 N 话）」；',
      props: {
        ...TEMPLATE_SAMPLES['staff-groups'],
        items: TEMPLATE_SAMPLES['staff-groups'].items.map(item => ({ ...item, eps: undefined }))
      }
    },
    {
      key: 'url-null',
      group: 'items',
      label: '链接全缺',
      note: '链接为 null：人名仍渲染，只是没有可跳转地址。',
      props: {
        ...TEMPLATE_SAMPLES['staff-groups'],
        items: TEMPLATE_SAMPLES['staff-groups'].items.map(item => ({ ...item, url: null }))
      }
    },
    {
      key: 'name-long',
      group: 'items',
      label: '超长人名',
      note: '首个人名五十余字：换行或省略，不撑破分组行。',
      props: {
        ...TEMPLATE_SAMPLES['staff-groups'],
        items: TEMPLATE_SAMPLES['staff-groups'].items.map((item, index) =>
          index === 0
            ? {
                ...item,
                name: '这是一个非常长的演职员名称用来验证名单分组模板的省略与换行是否正常不应该撑破行宽'
              }
            : item
        )
      }
    },
    {
      key: 'field-matrix',
      group: 'items',
      label: '字段组合矩阵',
      note: '覆盖人数降序、顿号分隔、纯数字与区间集数、空串集数与空串职位落入兜底组。',
      props: {
        items: [
          { id: 301, name: '甲分镜', url: 'https://bgm.tv/person/301', eps: '24', group: '分镜' },
          { id: 302, name: '乙分镜', url: null, eps: '1-12', group: '分镜' },
          { id: null, name: '丙分镜', url: 'https://bgm.tv/person/303', eps: '', group: '分镜' },
          { id: 304, name: '甲原画', url: 'https://bgm.tv/person/304', group: '原画' },
          { id: 305, name: '乙原画', url: 'https://bgm.tv/person/305', eps: '0', group: '原画' },
          { id: 306, name: '甲其他', url: null, group: '' }
        ],
        fallbackGroup: '其他'
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES['staff-groups'], footer: { data: personSearch } }
    }
  ],
  'episode-grid': [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：按组排列的章节网格。',
      props: TEMPLATE_SAMPLES['episode-grid']
    },
    {
      key: 'empty',
      group: 'items',
      label: '空数组',
      note: '没有条目时模板什么都不渲染，带页脚也不渲染。',
      props: { ...TEMPLATE_SAMPLES['episode-grid'], items: [], footer: { data: personSearch } }
    },
    {
      key: 'group-null',
      group: 'items',
      label: '类型全缺',
      note: '类型为 null：全部落到默认组「正片」。',
      props: {
        ...TEMPLATE_SAMPLES['episode-grid'],
        items: TEMPLATE_SAMPLES['episode-grid'].items.map(item => ({ ...item, group: null }))
      }
    },
    {
      key: 'name-cn-missing',
      group: 'items',
      label: '中文名全缺',
      note: '中文名为 null：标题回退到原名。',
      props: {
        ...TEMPLATE_SAMPLES['episode-grid'],
        items: TEMPLATE_SAMPLES['episode-grid'].items.map(item => ({ ...item, nameCn: null }))
      }
    },
    {
      key: 'url-null',
      group: 'items',
      label: '链接全缺',
      note: '链接为 null：章节格仍渲染，只是没有可跳转地址。',
      props: {
        ...TEMPLATE_SAMPLES['episode-grid'],
        items: TEMPLATE_SAMPLES['episode-grid'].items.map(item => ({ ...item, url: null }))
      }
    },
    {
      key: 'name-long',
      group: 'items',
      label: '超长标题',
      note: '首格标题五十余字：换行或省略，不撑破格子。',
      props: {
        ...TEMPLATE_SAMPLES['episode-grid'],
        items: TEMPLATE_SAMPLES['episode-grid'].items.map((item, index) =>
          index === 0
            ? {
                ...item,
                name: '这是一个非常长的章节标题用来验证章节格模板的省略与换行是否正常不应该撑破格子宽度',
                nameCn:
                  '这是一个非常长的章节标题用来验证章节格模板的省略与换行是否正常不应该撑破格子宽度'
              }
            : item
        )
      }
    },
    {
      key: 'field-matrix',
      group: 'items',
      label: '字段组合矩阵',
      note: '覆盖中文名优先、空串中文名回退原名、0 集与两位数集号、小数排序键、SP 兜底、自定义组名与单位。',
      props: {
        items: [
          {
            id: 401,
            name: 'Original 1',
            nameCn: '中文优先 1',
            ep: 1,
            sort: 1,
            group: '正片',
            url: 'https://bgm.tv/ep/401'
          },
          {
            id: 402,
            name: 'Original 2',
            nameCn: '',
            ep: 12,
            sort: 12,
            group: '正片',
            url: null
          },
          {
            id: 403,
            name: '序幕',
            nameCn: null,
            ep: 0,
            sort: 0,
            group: '',
            url: 'https://bgm.tv/ep/403'
          },
          {
            id: 404,
            name: 'SP 番外',
            nameCn: '番外中文',
            ep: null,
            sort: 5.5,
            group: 'SP',
            url: null
          },
          {
            id: null,
            name: '特典',
            nameCn: null,
            ep: null,
            sort: null,
            group: 'SP',
            url: 'https://bgm.tv/ep/405'
          }
        ],
        fallbackGroup: '本篇',
        unit: '话'
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES['episode-grid'], footer: { data: personSearch } }
    }
  ],
  'collection-rows': [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：收藏列表行，含评分与状态。',
      props: TEMPLATE_SAMPLES['collection-rows']
    },
    {
      key: 'empty',
      group: 'items',
      label: '空数组',
      note: '没有条目时模板什么都不渲染，带页脚也不渲染。',
      props: { ...TEMPLATE_SAMPLES['collection-rows'], items: [], footer: { data: personSearch } }
    },
    {
      key: 'comment-missing',
      group: 'items',
      label: '短评全缺',
      note: '短评为 null：行内不再出现短评，行高不塌。',
      props: {
        ...TEMPLATE_SAMPLES['collection-rows'],
        items: TEMPLATE_SAMPLES['collection-rows'].items.map(item => ({ ...item, comment: null }))
      }
    },
    {
      key: 'status-null',
      group: 'items',
      label: '状态全缺',
      note: '状态为 null：评分与时间仍在，状态标签不出现。',
      props: {
        ...TEMPLATE_SAMPLES['collection-rows'],
        items: TEMPLATE_SAMPLES['collection-rows'].items.map(item => ({ ...item, status: null }))
      }
    },
    {
      key: 'rating-null',
      group: 'items',
      label: '评分全缺',
      note: '评分为 null：星级为 0，其余字段不动。',
      props: {
        ...TEMPLATE_SAMPLES['collection-rows'],
        items: TEMPLATE_SAMPLES['collection-rows'].items.map(item => ({ ...item, rating: null }))
      }
    },
    {
      key: 'name-long',
      group: 'items',
      label: '超长标题',
      note: '首行标题五十余字：换行或省略，不撑破行宽。',
      props: {
        ...TEMPLATE_SAMPLES['collection-rows'],
        items: TEMPLATE_SAMPLES['collection-rows'].items.map((item, index) =>
          index === 0
            ? {
                ...item,
                name: '这是一个非常长的收藏标题用来验证收藏行模板的省略与换行是否正常不应该撑破行宽',
                nameCn:
                  '这是一个非常长的收藏标题用来验证收藏行模板的省略与换行是否正常不应该撑破行宽'
              }
            : item
        )
      }
    },
    {
      key: 'field-matrix',
      group: 'items',
      label: '字段组合矩阵',
      note: '覆盖同名中文名省略、空串中文名、0 分无星、空串短评、缺链接无 href、缺状态与无 id。',
      props: {
        items: [
          {
            id: 601,
            name: '甲收藏',
            nameCn: '甲中文',
            image: '',
            url: 'https://bgm.tv/subject/601',
            rating: 10,
            status: '看过',
            time: '今天',
            comment: '甲短评'
          },
          {
            id: 602,
            name: '同名收藏',
            nameCn: '同名收藏',
            image: '',
            url: 'https://bgm.tv/subject/602',
            rating: 7,
            status: '在看',
            time: '昨天',
            comment: ''
          },
          {
            id: 603,
            name: '零分条目',
            nameCn: '',
            image: '',
            url: null,
            rating: 0,
            status: null,
            time: null,
            comment: null
          },
          {
            id: null,
            name: '无号条目',
            nameCn: null,
            image: '',
            url: 'https://bgm.tv/subject/604',
            rating: 5.5,
            status: '想看',
            time: '3 天前',
            comment: '补充短评'
          }
        ]
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES['collection-rows'], footer: { data: personSearch } }
    }
  ],
  'release-rows': [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：动画资源卡，默认只露出前两个版本。',
      props: TEMPLATE_SAMPLES['release-rows']
    },
    {
      key: 'empty',
      group: 'items',
      label: '空数组',
      note: '没有条目时只显示空态与说明。',
      props: {
        ...TEMPLATE_SAMPLES['release-rows'],
        items: [],
        totalVersions: 0,
        message: '没有可用资源。'
      }
    },
    {
      key: 'language-null',
      group: 'items',
      label: '语言全缺',
      note: '语言为 null：该标签不出现，其它标签不动。',
      props: {
        ...TEMPLATE_SAMPLES['release-rows'],
        items: TEMPLATE_SAMPLES['release-rows'].items.map(item => ({ ...item, language: null }))
      }
    },
    {
      key: 'resolution-null',
      group: 'items',
      label: '分辨率全缺',
      note: '分辨率为 null：该标签不出现，行不塌。',
      props: {
        ...TEMPLATE_SAMPLES['release-rows'],
        items: TEMPLATE_SAMPLES['release-rows'].items.map(item => ({ ...item, resolution: null }))
      }
    },
    {
      key: 'time-null',
      group: 'items',
      label: '时间全缺',
      note: '时间为 null：时间不出现，大小仍在。',
      props: {
        ...TEMPLATE_SAMPLES['release-rows'],
        items: TEMPLATE_SAMPLES['release-rows'].items.map(item => ({ ...item, time: null }))
      }
    },
    {
      key: 'title-long',
      group: 'items',
      label: '超长标题',
      note: '首行标题八十余字：换行或省略，不撑破行宽。',
      props: {
        ...TEMPLATE_SAMPLES['release-rows'],
        items: TEMPLATE_SAMPLES['release-rows'].items.map((item, index) =>
          index === 0
            ? {
                ...item,
                groupName:
                  '这是一个非常长的字幕组名称用来验证资源行模板的字幕组换行是否正常不应该撑破行宽',
                title:
                  '【示例字幕组】这是一个非常长的资源标题用来验证资源行模板的省略与换行是否正常不应该撑破行宽 [1080p][简繁日内嵌][合集]'
              }
            : item
        )
      }
    },
    {
      key: 'field-matrix',
      group: 'items',
      label: '字段组合矩阵',
      note: '覆盖空字段、无磁力、任务行与偏好未命中说明。',
      props: {
        title: '字段组合',
        episode: '第 7 集',
        totalVersions: 3,
        items: [
          {
            id: 'm1',
            title: '全字段资源',
            groupName: '甲组',
            resolution: '1080p',
            language: '简中',
            format: 'MKV',
            size: '1.1 GB',
            time: '今天',
            episode: '第 7 集',
            magnet: 'magnet:?xt=urn:btih:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
            preferred: true
          },
          {
            id: 'm2',
            title: '空字幕组与全缺标签',
            groupName: '',
            resolution: null,
            language: null,
            format: null,
            size: null,
            time: null,
            episode: '第 7 集',
            magnet: null,
            preferred: false
          },
          {
            id: 'm3',
            title: '仅语言标签无时间',
            groupName: '乙组',
            resolution: null,
            language: '简日',
            format: null,
            size: '800 MB',
            time: null,
            episode: '第 7 集',
            magnet: 'magnet:?xt=urn:btih:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
            preferred: false
          }
        ],
        tasks: {
          m1: { state: 'downloading', progress: 0.32, label: '下载中 · 32%', error: null },
          m2: { state: 'failed', progress: 0, label: '添加失败', error: 'qBittorrent 离线' }
        },
        message: '没有完全符合偏好的版本，以下为全部可用版本。'
      }
    }
  ],
  'comment-cards': [
    {
      key: 'overflow',
      group: 'items',
      label: '两条长评与短评',
      note: '独立展开、键盘收起与长文本换行。',
      props: {
        ...TEMPLATE_SAMPLES['comment-cards'],
        items: TEMPLATE_SAMPLES['comment-cards'].items.map((item, index) => ({
          ...item,
          text: index < 2 ? item.text.repeat(40) : item.text
        }))
      }
    },
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：评论卡，含头像、评分与正文。',
      props: TEMPLATE_SAMPLES['comment-cards']
    },
    {
      key: 'empty',
      group: 'items',
      label: '空数组',
      note: '没有条目时模板什么都不渲染，带页脚也不渲染。',
      props: { ...TEMPLATE_SAMPLES['comment-cards'], items: [], footer: { data: personSearch } }
    },
    {
      key: 'home-null',
      group: 'items',
      label: '主页全缺',
      note: '主页为 null：头像与名字不再包链接，仍是首字头像。',
      props: {
        ...TEMPLATE_SAMPLES['comment-cards'],
        items: TEMPLATE_SAMPLES['comment-cards'].items.map(item => ({ ...item, home: null }))
      }
    },
    {
      key: 'status-null',
      group: 'items',
      label: '状态全缺',
      note: '状态为 null：评分仍在，状态标签不出现。',
      props: {
        ...TEMPLATE_SAMPLES['comment-cards'],
        items: TEMPLATE_SAMPLES['comment-cards'].items.map(item => ({ ...item, status: null }))
      }
    },
    {
      key: 'rating-null',
      group: 'items',
      label: '评分全缺',
      note: '评分为 null：星级与分数不出现，其余不动。',
      props: {
        ...TEMPLATE_SAMPLES['comment-cards'],
        items: TEMPLATE_SAMPLES['comment-cards'].items.map(item => ({ ...item, rating: null }))
      }
    },
    {
      key: 'cutnote-null',
      group: 'items',
      label: '截断提示全缺',
      note: '截断提示为 null：卡片底部不再出现「已截断」。',
      props: {
        ...TEMPLATE_SAMPLES['comment-cards'],
        items: TEMPLATE_SAMPLES['comment-cards'].items.map(item => ({ ...item, cutNote: null }))
      }
    },
    {
      key: 'field-matrix',
      group: 'items',
      label: '字段组合矩阵',
      note: '覆盖 0 分无星无分、空时间、空作者名首字兜底、非白名单头像回落首字头像。',
      props: {
        items: [
          {
            id: 711,
            name: '甲用户',
            avatar: 'https://example.com/blocked.jpg',
            home: 'https://bgm.tv/user/a',
            time: null,
            status: '看过',
            rating: 0,
            text: '0 分且时间缺失且头像不在白名单。',
            cutNote: null
          },
          {
            id: null,
            name: '',
            avatar: null,
            home: null,
            time: '昨天',
            status: null,
            rating: 9,
            text: '空作者名兜底问号头像，带截断说明。',
            cutNote: '原文 90 字'
          }
        ]
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES['comment-cards'], footer: { data: personSearch } }
    }
  ],
  'subject-detail': [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：作品详情的主栏与侧栏。',
      props: TEMPLATE_SAMPLES['subject-detail']
    },
    {
      key: 'empty-sections',
      group: 'sections',
      label: '主栏区块全空',
      note: '主栏区块为空：简介与评分分布都不渲染，侧栏仍在。',
      props: { ...TEMPLATE_SAMPLES['subject-detail'], sections: [] }
    },
    {
      key: 'summary-empty',
      group: 'sections',
      label: '简介为空串',
      note: '简介正文为空串：显示「暂无简介」缺省文案。',
      props: {
        ...TEMPLATE_SAMPLES['subject-detail'],
        sections: TEMPLATE_SAMPLES['subject-detail'].sections.map(section =>
          section.kind === 'summary' ? { ...section, text: '' } : section
        )
      }
    },
    {
      key: 'score-null',
      group: 'score',
      label: '评分全缺',
      note: '评分为 null：评分大字与尾注都不渲染，其余不动。',
      props: {
        ...TEMPLATE_SAMPLES['subject-detail'],
        score: { value: null, count: null, rank: null }
      }
    },
    {
      key: 'tag-null',
      group: 'facts',
      label: '类型标签全缺',
      note: '类型标签为 null：事实行只剩元信息文本。',
      props: {
        ...TEMPLATE_SAMPLES['subject-detail'],
        facts: { ...TEMPLATE_SAMPLES['subject-detail'].facts, tag: null }
      }
    },
    {
      key: 'aside-missing',
      group: 'aside',
      label: '侧栏全缺',
      note: '侧栏未传：主栏占满，资料与收藏构成都不渲染。',
      props: { ...TEMPLATE_SAMPLES['subject-detail'], aside: undefined }
    },
    {
      key: 'field-matrix',
      group: 'sections',
      label: '字段组合矩阵',
      note: '覆盖缺链接无 href、元信息全空隐藏、0 评分人数无排名、全零与 null 分布、全零与 null 收藏、自定义空白文案。',
      props: {
        media: { name: '无链作品', src: '' },
        name: '无链作品',
        url: null,
        facts: { tag: { type: 1, label: null }, meta: [null, ''] },
        score: { value: 8.0, count: 0, rank: 0 },
        sections: [
          { kind: 'summary', text: '', note: null, emptyText: '暂无收录简介' },
          { kind: 'bars', distribution: { '10': 0, '9': 0 } },
          { kind: 'bars', distribution: null }
        ],
        aside: [
          {
            kind: 'kv',
            title: '附加资料',
            rows: [
              ['多值', [{ k: '别名', v: '甲' }, { v: 'https://bgm.tv/subject/9' }]],
              ['空行', ''],
              ['空数组', []]
            ]
          },
          {
            kind: 'collect',
            stats: { wish: 0, collect: 0, doing: 0, onHold: 0, dropped: 0 }
          },
          { kind: 'collect', stats: null }
        ]
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES['subject-detail'], footer: { data: personSearch } }
    }
  ],
  dossier: [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：人物档案的信息行与摘要。',
      props: TEMPLATE_SAMPLES.dossier
    },
    {
      key: 'empty-rows',
      group: 'rows',
      label: '资料行全空',
      note: '资料行为空：键值表整体消失，简介仍在。',
      props: { ...TEMPLATE_SAMPLES.dossier, rows: [] }
    },
    {
      key: 'summary-null',
      group: 'summary',
      label: '简介全缺',
      note: '简介为 null：简介区不渲染，资料行仍在。',
      props: { ...TEMPLATE_SAMPLES.dossier, summary: null }
    },
    {
      key: 'collects-null',
      group: 'collects',
      label: '收藏数全缺',
      note: '收藏数为 null：名字旁不再出现计数。',
      props: { ...TEMPLATE_SAMPLES.dossier, collects: null }
    },
    {
      key: 'facts-null',
      group: 'facts',
      label: '定位全缺',
      note: '定位与类型都为 null：名字下方的事实行不渲染。',
      props: { ...TEMPLATE_SAMPLES.dossier, facts: { lead: null, kind: null } }
    },
    {
      key: 'url-null',
      group: 'url',
      label: '链接全缺',
      note: '链接为 null：相框与名字仍渲染，只是没有可跳转地址。',
      props: { ...TEMPLATE_SAMPLES.dossier, url: null }
    },
    {
      key: 'field-matrix',
      group: 'rows',
      label: '字段组合矩阵',
      note: '覆盖仅类型事实行、多值对与裸地址成链、空资料行过滤、简介截断提示与缺链接。',
      props: {
        name: '矩阵人物',
        image: '',
        url: null,
        collects: '0 人收藏',
        facts: { lead: null, kind: '个人' },
        rows: [
          ['别名', [{ k: '日文', v: '甲' }, { v: '乙' }]],
          ['主页', 'https://bgm.tv/character/9'],
          ['空值', null],
          ['空串', ''],
          ['空数组', []]
        ],
        summary: { text: '档案正文', note: '已截断（原文 500 字）' }
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES.dossier, footer: { data: personSearch } }
    }
  ],
  'episode-summary': [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：单集标题、元信息与摘要。',
      props: TEMPLATE_SAMPLES['episode-summary']
    },
    {
      key: 'number-null',
      group: 'number',
      label: '集号全缺',
      note: '集号为 null：行首编号不出现，标题仍在。',
      props: { ...TEMPLATE_SAMPLES['episode-summary'], number: null }
    },
    {
      key: 'name-cn-missing',
      group: 'nameCn',
      label: '中文名全缺',
      note: '中文名为 null：标题行不再补中文名。',
      props: { ...TEMPLATE_SAMPLES['episode-summary'], nameCn: null }
    },
    {
      key: 'meta-empty',
      group: 'meta',
      label: '元信息全空',
      note: '元信息为空数组：标题下不再出现元信息行。',
      props: { ...TEMPLATE_SAMPLES['episode-summary'], meta: [] }
    },
    {
      key: 'summary-null',
      group: 'summary',
      label: '简介全缺',
      note: '简介为 null：简介区不渲染，标题行仍在。',
      props: { ...TEMPLATE_SAMPLES['episode-summary'], summary: null }
    },
    {
      key: 'field-matrix',
      group: 'nameCn',
      label: '字段组合矩阵',
      note: '覆盖同名中文名省略、缺链接无 href、稀疏元信息点分隔与简介截断提示。',
      props: {
        number: null,
        name: 'Same Title',
        nameCn: 'Same Title',
        url: null,
        meta: ['正片', null, '', '0 条评论'],
        summary: { text: '单集正文', note: '已截断（原文 200 字）' }
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES['episode-summary'], footer: { data: personSearch } }
    }
  ],
  airing: [
    {
      key: 'default',
      group: '基准',
      label: '示例形态',
      note: '示例数据：按星期分组的放送列表。',
      props: TEMPLATE_SAMPLES.airing
    },
    {
      key: 'single-mode',
      group: 'mode',
      label: '单日模式',
      note: 'mode 为 single：只渲染第一天，其余天不出现。',
      props: { ...TEMPLATE_SAMPLES.airing, mode: 'single' }
    },
    {
      key: 'cap-1',
      group: 'cap',
      label: '每列只留一条',
      note: 'cap 为 1：七列各只显示评分最高的一条。',
      props: { ...TEMPLATE_SAMPLES.airing, cap: 1 }
    },
    {
      key: 'score-null',
      group: 'days',
      label: '评分全缺',
      note: '评分为 null：卡片角标不出现，卡片仍在。',
      props: {
        ...TEMPLATE_SAMPLES.airing,
        days: TEMPLATE_SAMPLES.airing.days.map(day => ({
          ...day,
          items: day.items.map(item => ({ ...item, score: null }))
        }))
      }
    },
    {
      key: 'empty-days',
      group: 'days',
      label: '空数组',
      note: '没有放送日：只留标题，栅格为空。',
      props: { ...TEMPLATE_SAMPLES.airing, days: [] }
    },
    {
      key: 'empty-single',
      group: 'days',
      label: '单日空数组',
      note: 'single 模式且 days 为空时，连同标题和页脚都不渲染。',
      props: {
        ...TEMPLATE_SAMPLES.airing,
        mode: 'single',
        days: [],
        footer: { data: personSearch }
      }
    },
    {
      key: 'single-many',
      group: 'mode',
      label: '单日模式：多条不截断',
      note: 'single 模式不吃每列上限，五条按评分降序全出，0 分排序高于 null。',
      props: {
        mode: 'single',
        title: '周一放送',
        cap: 2,
        days: [
          {
            weekday: '星期一',
            items: [
              { id: 1, name: 'Orig 1', nameCn: null, url: 'https://bgm.tv/subject/1', score: 6.2 },
              {
                id: 2,
                name: 'Orig 2',
                nameCn: '中文高分',
                url: 'https://bgm.tv/subject/2',
                score: 9.1
              },
              { id: 3, name: 'Orig 3', nameCn: '', url: null, score: 0 },
              {
                id: 4,
                name: 'Orig 4',
                nameCn: '无分作品',
                url: 'https://bgm.tv/subject/4',
                score: null
              },
              {
                id: 5,
                name: 'Orig 5',
                nameCn: '次高分',
                url: 'https://bgm.tv/subject/5',
                score: 8.4
              }
            ]
          }
        ]
      }
    },
    {
      key: 'field-matrix',
      group: 'days',
      label: '字段组合矩阵',
      note: '覆盖默认 cap=3 截断四条、中文名优先与空串回退、0 分、未知周几、空日列。',
      props: {
        mode: 'week',
        title: '混合测试表',
        days: [
          {
            weekday: '星期一',
            items: [
              { id: 11, name: 'Orig A', nameCn: '', url: 'https://bgm.tv/subject/11', score: 5.1 },
              {
                id: 12,
                name: 'Orig B',
                nameCn: '中文 B',
                url: 'https://bgm.tv/subject/12',
                score: 8.8
              },
              { id: 13, name: 'Orig C', nameCn: null, url: null, score: 0 },
              {
                id: 14,
                name: 'Orig D',
                nameCn: '中文 D',
                url: 'https://bgm.tv/subject/14',
                score: 7.3
              }
            ]
          },
          { weekday: null, items: [] },
          {
            weekday: '礼拜三',
            items: [{ id: 15, name: 'Orig E', nameCn: null, url: null, score: null }]
          }
        ]
      }
    },
    {
      key: 'footer',
      group: 'footer',
      label: '底部外链',
      note: '带页脚参数时底部出现外链，没传就不渲染。',
      props: { ...TEMPLATE_SAMPLES.airing, footer: { data: personSearch } }
    }
  ]
};
