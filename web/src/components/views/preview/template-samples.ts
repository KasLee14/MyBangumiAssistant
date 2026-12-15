/**
 * 模板示例参数
 *
 * 职责：给 12 个模板各准备一份可编辑的示例 props。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { AiringTemplateProps } from '../template-cards/airing/types';
import type { CharacterGroupsTemplateProps } from '../template-cards/character-groups/types';
import type { CollectionRowsTemplateProps } from '../template-cards/collection-rows/types';
import type { CommentCardsTemplateProps } from '../template-cards/comment-cards/types';
import type { DossierTemplateProps } from '../template-cards/dossier/types';
import type { EpisodeGridTemplateProps } from '../template-cards/episode-grid/types';
import type { EpisodeSummaryTemplateProps } from '../template-cards/episode-summary/types';
import type { ReleaseRowsTemplateProps } from '../template-cards/release-rows/types';
import type { StaffGroupsTemplateProps } from '../template-cards/staff-groups/types';
import type { SubjectCardsTemplateProps } from '../template-cards/subject-cards/types';
import type { SubjectDetailTemplateProps } from '../template-cards/subject-detail/types';
import type { TilesTemplateProps } from '../template-cards/tiles/types';

/** 作品卡片示例 */
const subjectCards: SubjectCardsTemplateProps = {
  items: [
    {
      id: 1,
      name: '示例作品 1',
      nameCn: '示例作品 1',
      image: '',
      url: 'https://bgm.tv/subject/1',
      score: 8.6,
      rank: 12
    },
    {
      id: 2,
      name: '示例作品 2',
      nameCn: '示例作品 2 中文',
      image: '',
      url: 'https://bgm.tv/subject/2',
      score: 7.9,
      rank: null
    },
    {
      id: 3,
      name: '示例作品 3',
      nameCn: null,
      image: '',
      url: 'https://bgm.tv/subject/3',
      score: 8.1,
      rank: 300
    },
    {
      id: 4,
      name: '示例作品 4',
      nameCn: '示例作品 4 中文',
      image: '',
      url: 'https://bgm.tv/subject/4',
      score: null,
      rank: null
    },
    {
      id: 5,
      name: '示例作品 5',
      nameCn: '示例作品 5 中文',
      image: '',
      url: 'https://bgm.tv/subject/5',
      score: 6.5,
      rank: 9999
    },
    {
      id: 6,
      name: '示例作品 6',
      nameCn: '示例作品 6 中文',
      image: '',
      url: 'https://bgm.tv/subject/6',
      score: 9,
      rank: 1
    }
  ],
  layout: 'rows'
};

/** 头像砖示例 */
const tiles: TilesTemplateProps = {
  items: [
    { id: 101, name: '示例人物 1', image: '', url: 'https://bgm.tv/person/101', meta: '声优' },
    { id: 102, name: '示例人物 2', image: '', url: 'https://bgm.tv/person/102', meta: '演员' },
    { id: 103, name: '示例人物 3', image: '', url: 'https://bgm.tv/person/103', meta: '制作人' },
    { id: 104, name: '示例人物 4', image: '', url: 'https://bgm.tv/person/104', meta: '漫画家' },
    { id: 105, name: '示例人物 5', image: '', url: 'https://bgm.tv/person/105', meta: null },
    { id: 106, name: '示例人物 6', image: '', url: 'https://bgm.tv/person/106', meta: '插画师' }
  ]
};

/** 角色分组示例 */
const characterGroups: CharacterGroupsTemplateProps = {
  items: [
    {
      id: 201,
      name: '主角 A',
      image: '',
      url: 'https://bgm.tv/character/201',
      group: '主角',
      note: { kind: 'text', text: 'CV 示例声优 A' }
    },
    {
      id: 202,
      name: '主角 B',
      image: '',
      url: 'https://bgm.tv/character/202',
      group: '主角',
      note: {
        kind: 'work',
        title: '示例作品 1',
        url: 'https://bgm.tv/subject/1',
        type: 2,
        typeLabel: '动画'
      }
    },
    {
      id: 203,
      name: '配角 C',
      image: '',
      url: 'https://bgm.tv/character/203',
      group: '配角',
      note: { kind: 'text', text: 'CV 示例声优 C' }
    },
    {
      id: 204,
      name: '配角 D',
      image: '',
      url: 'https://bgm.tv/character/204',
      group: '配角',
      note: {
        kind: 'work',
        title: '示例作品 2',
        url: 'https://bgm.tv/subject/2',
        type: 1,
        typeLabel: '书籍'
      }
    },
    {
      id: 205,
      name: '闲角 E',
      image: '',
      url: 'https://bgm.tv/character/205',
      group: '闲角',
      note: { kind: 'text', text: 'CV 示例声优 E' }
    },
    {
      id: 206,
      name: '其他 F',
      image: '',
      url: 'https://bgm.tv/character/206',
      group: null,
      note: null
    }
  ],
  order: ['主角', '配角', '闲角'],
  leadGroup: '主角',
  minorGroups: ['闲角', '其他'],
  fallbackGroup: '其他'
};

/** 名单分组示例 */
const staffGroups: StaffGroupsTemplateProps = {
  items: [
    { id: 301, name: '示例导演', url: 'https://bgm.tv/person/301', eps: '12', group: '导演' },
    { id: 302, name: '示例脚本 A', url: 'https://bgm.tv/person/302', eps: '1-6', group: '脚本' },
    { id: 303, name: '示例脚本 B', url: 'https://bgm.tv/person/303', eps: '7-12', group: '脚本' },
    {
      id: 304,
      name: '示例动画制作',
      url: 'https://bgm.tv/person/304',
      group: '动画制作'
    },
    { id: 305, name: '示例其他', url: 'https://bgm.tv/person/305', group: null }
  ],
  fallbackGroup: '其他'
};

/** 章节格示例 */
const episodeGrid: EpisodeGridTemplateProps = {
  items: [
    { id: 401, name: '示例章节 1', nameCn: '示例章节 1', ep: 1, sort: 1, group: '正片' },
    { id: 402, name: '示例章节 2', nameCn: '示例章节 2', ep: 2, sort: 2, group: '正片' },
    { id: 403, name: '示例章节 3', nameCn: null, ep: 3, sort: 3, group: '正片' },
    { id: 404, name: '示例章节 4', nameCn: '示例章节 4', ep: 4, sort: 4, group: '正片' },
    { id: 405, name: '示例 SP 1', nameCn: '示例 SP 1', ep: null, sort: 5.5, group: 'SP' },
    { id: 406, name: '示例 SP 2', nameCn: '示例 SP 2', ep: null, sort: 6, group: 'SP' },
    { id: 407, name: '示例 OP', nameCn: '示例 OP', ep: null, sort: 1, group: 'OP' },
    { id: 408, name: '示例 ED', nameCn: '示例 ED', ep: null, sort: 2, group: 'ED' }
  ],
  unit: '集'
};

/** 放送表示例 */
const airing: AiringTemplateProps = {
  days: [
    {
      weekday: '星期一',
      items: [
        { id: 501, name: '周一作品 A', score: 8.1 },
        { id: 502, name: '周一作品 B', score: 7.2 }
      ]
    },
    {
      weekday: '星期二',
      items: [
        { id: 503, name: '周二作品 A', score: 6.8 },
        { id: 504, name: '周二作品 B', score: 8.4 }
      ]
    },
    {
      weekday: '星期三',
      items: [
        { id: 505, name: '周三作品 A', score: 7.6 },
        { id: 506, name: '周三作品 B', score: 5.9 }
      ]
    },
    {
      weekday: '星期四',
      items: [
        { id: 507, name: '周四作品 A', score: 8.0 },
        { id: 508, name: '周四作品 B', score: 7.1 }
      ]
    },
    {
      weekday: '星期五',
      items: [
        { id: 509, name: '周五作品 A', score: 6.3 },
        { id: 510, name: '周五作品 B', score: 9.0 }
      ]
    },
    {
      weekday: '星期六',
      items: [
        { id: 511, name: '周六作品 A', score: 7.8 },
        { id: 512, name: '周六作品 B', score: 8.2 }
      ]
    },
    {
      weekday: '星期日',
      items: [
        { id: 513, name: '周日作品 A', score: 7.4 },
        { id: 514, name: '周日作品 B', score: 6.7 }
      ]
    }
  ],
  mode: 'week',
  title: '示例季度',
  cap: 3
};

/** 收藏行示例 */
const collectionRows: CollectionRowsTemplateProps = {
  items: [
    {
      id: 601,
      name: '示例收藏 1',
      nameCn: '示例收藏 1 中文',
      image: '',
      url: 'https://bgm.tv/subject/601',
      rating: 9,
      status: '看过',
      time: '3 天前',
      comment: '短评示例：结构、排版与收藏状态。'
    },
    {
      id: 602,
      name: '示例收藏 2',
      nameCn: null,
      image: '',
      url: 'https://bgm.tv/subject/602',
      rating: 7,
      status: '在看',
      time: '2 周前',
      comment: null
    },
    {
      id: 603,
      name: '未知条目',
      nameCn: null,
      image: '',
      url: null,
      rating: null,
      status: '想看',
      time: '1 个月前'
    }
  ]
};

/** 资源卡示例 */
const releaseRows: ReleaseRowsTemplateProps = {
  title: '星海列车',
  episode: '第 7 集',
  totalVersions: 4,
  initialVisible: 2,
  items: [
    {
      id: 'release-1',
      title: '[星野] 星海列车 第 07 集 [1080p][简中][MKV]',
      groupName: '星野',
      resolution: '1080p',
      language: '简中',
      format: 'MKV',
      size: '680 MB',
      time: '2 小时前',
      episode: '第 7 集',
      magnet: 'magnet:?xt=urn:btih:1111111111111111111111111111111111111111',
      preferred: true
    },
    {
      id: 'release-2',
      title: '[晴空] 星海列车 第 07 集 [1080p][简中][MP4]',
      groupName: '晴空',
      resolution: '1080p',
      language: '简中',
      format: 'MP4',
      size: '720 MB',
      time: '3 小时前',
      episode: '第 7 集',
      magnet: 'magnet:?xt=urn:btih:2222222222222222222222222222222222222222',
      preferred: true
    },
    {
      id: 'release-3',
      title: '[星野] 星海列车 第 07 集 [720p][简中][MP4]',
      groupName: '星野',
      resolution: '720p',
      language: '简中',
      format: 'MP4',
      size: '360 MB',
      time: '5 小时前',
      episode: '第 7 集',
      magnet: 'magnet:?xt=urn:btih:3333333333333333333333333333333333333333',
      preferred: false
    },
    {
      id: 'release-4',
      title: '[北极光字幕组 × 星轨压制组] 星海列车 第 07 集 [1080p][繁中][MKV]',
      groupName: '北极光字幕组 × 星轨压制组',
      resolution: '1080p',
      language: '繁中',
      format: 'MKV',
      size: '812 MB',
      time: '8 小时前',
      episode: '第 7 集',
      magnet: null,
      preferred: false
    }
  ]
};

/** 评论卡示例 */
const commentCards: CommentCardsTemplateProps = {
  items: [
    {
      id: 701,
      name: '示例用户 1',
      avatar: null,
      home: 'https://bgm.tv/user/demo1',
      time: '3 天前',
      status: '看过',
      rating: 9,
      text: '示例评论：这条评论用来展示正文、评分与时间。',
      cutNote: null
    },
    {
      id: 702,
      name: '示例用户 2',
      avatar: null,
      home: null,
      time: '1 周前',
      status: '在看',
      rating: 7,
      text: '示例评论：这条评论没有作者主页链接。',
      cutNote: null
    },
    {
      id: 703,
      name: '示例用户 3',
      avatar: null,
      home: 'https://bgm.tv/user/demo3',
      time: '1 个月前',
      status: '看过',
      rating: 8,
      text: '示例评论：这条评论带截断提示，正文较长时会出展开按钮。',
      cutNote: '原文 320 字'
    }
  ]
};

/** 详情面板示例 */
const subjectDetail: SubjectDetailTemplateProps = {
  media: { name: '示例作品 1', src: '' },
  name: '示例作品 1',
  url: 'https://bgm.tv/subject/1',
  facts: { tag: { type: 2, label: '动画' }, meta: ['2026.10.01', '12 话'] },
  score: { value: 8.6, count: 1248, rank: 56 },
  sections: [
    {
      kind: 'summary',
      text: '示例简介：这一段用来展示正文、截断提示与缺省文案。',
      note: '已截断（原文 800 字）',
      emptyText: '暂无简介'
    },
    {
      kind: 'bars',
      distribution: {
        '10': 120,
        '9': 300,
        '8': 500,
        '7': 200,
        '6': 80,
        '5': 30,
        '4': 10,
        '3': 5,
        '2': 2,
        '1': 1
      }
    }
  ],
  aside: [
    {
      kind: 'kv',
      rows: [
        ['中文名', '示例作品 1'],
        ['放送开始', '2026.10.01'],
        ['官方网站', 'https://bgm.tv/subject/1']
      ]
    },
    {
      kind: 'collect',
      stats: { wish: 100, collect: 800, doing: 50, onHold: 20, dropped: 10 }
    }
  ]
};

/** 档案示例 */
const dossier: DossierTemplateProps = {
  name: '示例人物 1',
  image: '',
  url: 'https://bgm.tv/person/1',
  collects: '123 人收藏',
  facts: { lead: '声优 · 演员', kind: '个人' },
  rows: [
    ['性别', '女'],
    ['生日', '1990 / 1 / 1'],
    ['出生地', '东京'],
    ['官方网站', 'https://example.com/person']
  ],
  summary: { text: '示例简介：这一段用来展示档案右栏的正文。', note: null }
};

/** 单集摘要示例 */
const episodeSummary: EpisodeSummaryTemplateProps = {
  number: '第 3 话',
  name: '示例单集 3',
  nameCn: '示例单集 3 中文',
  url: 'https://bgm.tv/ep/3',
  meta: ['正片', '2026.10.03', '24 分钟', '12 条评论'],
  summary: { text: '示例简介：单集摘要的正文。', note: null }
};

/** 模板示例参数：按模板 id 索引 */
export const TEMPLATE_SAMPLES = {
  'subject-cards': subjectCards,
  tiles,
  'character-groups': characterGroups,
  'staff-groups': staffGroups,
  'episode-grid': episodeGrid,
  airing,
  'collection-rows': collectionRows,
  'release-rows': releaseRows,
  'comment-cards': commentCards,
  'subject-detail': subjectDetail,
  dossier,
  'episode-summary': episodeSummary
} as const;

/** 模板 id */
export type TemplateId = keyof typeof TEMPLATE_SAMPLES;
