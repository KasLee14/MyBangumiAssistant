/**
 * 工具结果载荷契约
 *
 * 职责：把 18 种 result.kind 的形状写成跨端类型，宿主 execute 与前端视图共用。
 * 边界：只是类型；不含校验、默认值与投影逻辑。
 *
 * 落地位置：`packages/contract/src/tool-results.ts`，并从 `packages/contract/src/index.ts` 导出。
 * 依据：`bangumi/src/utils/bangumi/entities.ts` 的投影 + 2026-11-30 的真实抓取样本。
 * 注意：所有可能缺失的字段都写成 `| null`，与投影层的实际行为一致——
 *       `formatSubjectSummary` 等函数遇到缺失会给 null 而不是省略字段。
 */

/* ============================================================
 * 共享原语
 * ============================================================ */

/** 分页口径：total 来自上游时才有，totalKind 说明它是精确还是估计 */
export type TotalKind = 'exact' | 'estimated' | 'unknown';

/** 分页元信息，与 `buildPageMeta` 一一对应 */
export interface PageMeta {
  total: number | null;
  limit: number;
  offset: number;
  returnedCount: number;
  nextOffset: number | null;
  hasMore: boolean;
  complete: boolean;
  totalKind?: TotalKind;
}

/** 作品类型数字：1 书籍 / 2 动画 / 3 音乐 / 4 游戏 / 6 三次元 */
export type SubjectType = 1 | 2 | 3 | 4 | 6;

/** 条目摘要：`formatSubjectSummary` 的产物，五个列表场景共用 */
export interface SubjectSummary {
  id: number | null;
  type: SubjectType | number | null;
  typeLabel: string | null;
  name: string;
  nameCn: string | null;
  /** 放送/发售日期 YYYY-MM-DD */
  date: string | null;
  /** TV / 剧场版 / 漫画 / 游戏… */
  platform: string | null;
  /** 全站评分；0 或缺失为 null */
  score: number | null;
  /** 站内排名；0 或缺失为 null */
  rank: number | null;
  ratingCount: number | null;
  totalEpisodes: number | null;
  totalVolumes: number | null;
  /** 只在有图时出现 */
  image?: string;
  /** 用户标签，最多 12 个 */
  tags?: string[];
  /** 公共元标签 */
  metaTags?: string[];
  /** 关联场景专属：关系名（续集/游戏…） */
  relation?: string;
  /** 关联场景专属：职位（艺术家/声优…） */
  staff?: string;
  url: string | null;
}

/** 人物摘要：`formatPersonSummary` 的产物 */
export interface PersonSummary {
  id: number | null;
  name: string;
  /** 1 个人 / 2 公司 / 3 组合 */
  type: number | null;
  typeLabel: string | null;
  /** 英文枚举：producer / mangaka / artist / seiyu / writer / illustrator / actor */
  career?: string[];
  /** 关联场景专属：职位 */
  relation?: string;
  image?: string;
  url: string | null;
}

/** 角色摘要：`formatCharacterSummary` 的产物 */
export interface CharacterSummary {
  id: number | null;
  name: string;
  /** 1 角色 / 2 机体 / 3 舰船 / 4 组织 */
  type: number | null;
  typeLabel: string | null;
  relation?: string;
  image?: string;
  url: string | null;
}

/** 章节：`formatEpisode` 的产物 */
export interface Episode {
  id: number | null;
  subjectId: number | null;
  /** 0 正片 / 1 SP / 2 OP / 3 ED / 4 预告 / 5 MAD / 6 其他 */
  episodeType: number | null;
  episodeTypeLabel: string | null;
  /** 排序键；`ep` 可能为 null（SP 没有集号） */
  sort: number | null;
  ep: number | null;
  name: string;
  nameCn: string | null;
  airDate: string | null;
  /** 原始形态不统一（24m / 00:24:10），展示请用 durationSeconds */
  duration: string | null;
  durationSeconds: number | null;
  disc: number | null;
  commentCount: number | null;
  url: string | null;
  /** 仅在 include 含 summary 时出现 */
  description?: string | null;
  descriptionTruncated?: boolean;
  descriptionTotalChars?: number;
}

/** infobox 的一行：value 可能是单值，也可能是多值对 */
export interface InfoboxValuePair {
  k?: string;
  v: string;
}

export interface InfoboxItem {
  key: string;
  value: string | InfoboxValuePair[];
}

/** 资料类实体的 bio */
export interface Bio {
  /** 上游原值：male / female */
  gender: string | null;
  bloodType: number | null;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
}

/** 人物/角色详情的统计 */
export interface EntityStats {
  comments: number | null;
  collects: number | null;
}

/** 标签统计项 */
export interface TagStat {
  name: string;
  count: number | null;
}

/** 评论：`formatSubjectComment` 的产物 */
export interface SubjectComment {
  id: number | null;
  subjectId: number;
  author: {
    id: number | null;
    username: string | null;
    nickname: string | null;
    /** 头像绝对地址，缺省为 null */
    avatar: string | null;
    /** 个人主页地址，缺省为 null */
    url: string | null;
  };
  rating: number | null;
  /** 1 想看 / 2 看过 / 3 在看 / 4 搁置 / 5 抛弃 */
  collectionStatus: number | null;
  collectionStatusLabel: string | null;
  /** ISO 字符串 */
  updatedAt: string | null;
  comment: string | null;
  commentTruncated?: boolean;
  commentTotalChars?: number;
  url: string;
}

/** 收藏：`user_collections` 的一项 */
export interface UserCollection {
  subjectId: number | null;
  /** 条目摘要；上游缺 subject 时只有 id 与 url */
  subject: SubjectSummary | { id: number | null; url: string | null };
  collectionStatus: number | null;
  collectionStatusLabel: string | null;
  personalRating: number | null;
  personalTags?: string[];
  /** 已截断到 300 字，没有截断标记 */
  comment?: string;
  epStatus: number | null;
  volStatus: number | null;
  /** 时区不统一：实测有 +08:00 与 Z 两种 */
  updatedAt: string | null;
}

/** 日历的一天 */
export interface CalendarDay {
  weekday: {
    id: number | null;
    cn: string | null;
    ja: string | null;
    en: string | null;
  };
  /** 当日总量（未截断前） */
  total: number;
  /** 实际返回条数 */
  returnedCount: number;
  truncated: boolean;
  subjects: SubjectSummary[];
}

/** 蜜柑命中的一部番剧 */
export interface MikanBangumiItem {
  id: string;
  title: string;
  coverUrl: string;
  hasUpdate: boolean;
}

/** 蜜柑的一条资源种子 */
export interface MikanReleaseItem {
  id: string;
  title: string;
  subgroup: string;
  size: string;
  pubDate: string;
  torrentUrl: string;
  episodeUrl: string;
}

/* ============================================================
 * 18 种载荷：键即 result.kind
 * ============================================================ */

/** 条目详情：在条目摘要之上追加详情字段 */
export interface SubjectDetails extends SubjectSummary {
  series: boolean | null;
  nsfw: boolean | null;
  collectionStats: {
    wish: number | null;
    collect: number | null;
    doing: number | null;
    onHold: number | null;
    dropped: number | null;
  } | null;
  summary?: string | null;
  summaryTruncated?: boolean;
  summaryTotalChars?: number;
  infobox?: InfoboxItem[];
  infoboxTruncated?: boolean;
  tagStats?: TagStat[];
  /** 键是字符串 "1"–"10" */
  ratingDistribution?: Record<string, number> | null;
}

/** 人物详情 */
export interface PersonDetails extends PersonSummary {
  bio: Bio;
  stats: EntityStats | null;
  summary?: string | null;
  summaryTruncated?: boolean;
  summaryTotalChars?: number;
  infobox?: InfoboxItem[];
  infoboxTruncated?: boolean;
}

/** 角色详情（没有 career） */
export interface CharacterDetails extends CharacterSummary {
  bio: Bio;
  stats: EntityStats | null;
  summary?: string | null;
  summaryTruncated?: boolean;
  summaryTotalChars?: number;
  infobox?: InfoboxItem[];
  infoboxTruncated?: boolean;
}

/** 一个角色的声优 */
export interface CharacterActor extends PersonSummary {}

/** 作品关联角色：一个角色可对应多个声优 */
export interface SubjectCharacter {
  id: number | null;
  name: string;
  type: number | null;
  relation: string | null;
  image?: string;
  actors: CharacterActor[];
  url: string | null;
}

/** 人物配音角色：角色 + 所属作品 + 定位 */
export interface PersonCharacter {
  character: {
    id: number | null;
    name: string;
    type: number | null;
    image?: string;
    url: string | null;
  };
  subject: {
    id: number | null;
    type: number | null;
    typeLabel: string | null;
    name: string;
    nameCn: string | null;
    url: string | null;
  };
  staff: string | null;
}

/** 工具结果的完整映射：宿主 execute 的返回类型与前端视图的入参都从这里取 */
export interface ToolResultMap {
  subject_search: { visibility: string; data: SubjectSummary[]; typeCounts?: Record<string, number>; page: PageMeta };
  person_search: { data: PersonSummary[]; page: PageMeta };
  character_search: { visibility: string; data: CharacterSummary[]; page: PageMeta };
  calendar: {
    asOf: string;
    season: string;
    /** 实测跨 1996–2026，含旧作重播，不能当本季首播区间 */
    airDateRange: { min: string; max: string } | null;
    /** 单日聚焦：合成视图带出来，只渲染这一天 */
    focus?: { weekday: number };
    days: CalendarDay[];
  };
  subject_browse: { visibility: string; data: SubjectSummary[]; page: PageMeta };
  subject_details: { included: string[]; data: SubjectDetails };
  person_details: { included: string[]; data: PersonDetails };
  character_details: { included: string[]; data: CharacterDetails };
  episode_details: { data: Episode };
  subject_relations: { subjectId: number; data: SubjectSummary[]; page: PageMeta };
  subject_characters: { subjectId: number; data: SubjectCharacter[]; page: PageMeta };
  subject_persons: { subjectId: number; data: (PersonSummary & { eps?: string })[]; page: PageMeta };
  episodes: { subjectId: number; data: Episode[]; page: PageMeta };
  person_subjects: { personId: number; data: SubjectSummary[]; page: PageMeta };
  person_characters: { personId: number; data: PersonCharacter[]; page: PageMeta };
  subject_comments: { source: string; subjectId: number; data: SubjectComment[]; page: PageMeta };
  user_collections: { visibility: string; username: string; data: UserCollection[]; page: PageMeta };
  releases: { query: string; bangumis: MikanBangumiItem[]; releases: MikanReleaseItem[]; page: PageMeta };
}

/** 判别键 */
export type ToolResultKind = keyof ToolResultMap;

/** 带 kind 的完整结果 */
export type ToolResultOf<K extends ToolResultKind> = ToolResultMap[K] & { kind: K };

/** 任意一种结果（视图路由的入参） */
export type AnyToolResult = {
  [K in ToolResultKind]: ToolResultOf<K>;
}[ToolResultKind];

/** 查询工具名（用于路由表的第一层键） */
export type QueryToolName =
  | 'search'
  | 'search_releases'
  | 'browse'
  | 'get_details'
  | 'get_relations'
  | 'get_subject_comments'
  | 'get_user_collections';

/** 路由表：工具名 → kind → 视图组件 */
export type ViewTable = {
  [T in QueryToolName]?: {
    [K in ToolResultKind]?: (props: { result: ToolResultOf<K> }) => unknown;
  };
};
