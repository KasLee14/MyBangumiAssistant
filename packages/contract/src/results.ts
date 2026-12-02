/**
 * 结果契约
 *
 * 职责：每种工具结果用哪个视图、怎么回链到 bgm.tv 的唯一来源。
 * 边界：只描述结果；请求、执行与组件实现不在这里。
 */
import type { QueryToolName, ToolResultKind } from './tool-results.js';
import type { ViewName } from './views.js';

/** 站点回链规则 */
export interface SiteSpec {
  /** 运行态：按顺序取第一个占位符齐全的模板 */
  readonly templates: readonly string[];
  /** 文档态：工具页展示的页面样例模板 */
  readonly page?: string;
  /** 无占位符可填时的固定地址 */
  readonly fallback?: string;
}

/** 一种结果的展示事实 */
export interface ResultSpec {
  /** 产出该结果的查询工具 */
  readonly tool: QueryToolName;
  /** 结果的中文名，工具契约首句由它渲染 */
  readonly label: string;
  /** 正文标记使用的视图名 */
  readonly view: ViewName;
  /** 回链到 bgm.tv 的规则 */
  readonly site: SiteSpec;
}

/** 17 种结果：kind → 工具、视图与回链 */
export const RESULT_SPECS = {
  subject_search: {
    tool: 'search',
    label: '作品列表',
    view: 'subject-list',
    site: {
      templates: ['https://bgm.tv/subject_search/{sourceQuery}'],
      page: 'https://bgm.tv/subject_search/{sourceQuery}?cat={cat}',
    },
  },
  person_search: {
    tool: 'search',
    label: '人物列表',
    view: 'person-list',
    site: {
      templates: ['https://bgm.tv/mono_search/{sourceQuery}?cat=prsn'],
      page: 'https://bgm.tv/mono_search/{sourceQuery}?cat=prsn',
    },
  },
  character_search: {
    tool: 'search',
    label: '角色列表',
    view: 'character-list',
    site: {
      templates: ['https://bgm.tv/subject_search/{sourceQuery}?cat=crt'],
      page: 'https://bgm.tv/mono_search/{sourceQuery}?cat=crt',
    },
  },
  calendar: {
    tool: 'browse',
    label: '放送表',
    view: 'calendar',
    site: {
      templates: [],
      page: 'https://bgm.tv/calendar',
      fallback: 'https://bgm.tv/anime/calendar',
    },
  },
  subject_browse: {
    tool: 'browse',
    label: '作品列表',
    view: 'subject-list',
    site: {
      templates: ['https://bgm.tv/subject_search/{sourceQuery}', 'https://bgm.tv/anime/browser'],
      page: 'https://bgm.tv/{typePath}/browser?sort=rank&year={year}',
    },
  },
  subject_details: {
    tool: 'get_details',
    label: '作品详情',
    view: 'subject-detail',
    site: {
      templates: ['https://bgm.tv/subject/{data.id}'],
      page: 'https://bgm.tv/subject/{data.id}',
    },
  },
  person_details: {
    tool: 'get_details',
    label: '人物详情',
    view: 'person-detail',
    site: {
      templates: ['https://bgm.tv/person/{data.id}'],
      page: 'https://bgm.tv/person/{data.id}',
    },
  },
  character_details: {
    tool: 'get_details',
    label: '角色详情',
    view: 'character-detail',
    site: {
      templates: ['https://bgm.tv/character/{data.id}'],
      page: 'https://bgm.tv/character/{data.id}',
    },
  },
  episode_details: {
    tool: 'get_details',
    label: '单集详情',
    view: 'episode-detail',
    site: {
      templates: ['https://bgm.tv/ep/{data.id}'],
      page: 'https://bgm.tv/ep/{data.id}',
    },
  },
  subject_relations: {
    tool: 'get_relations',
    label: '关联作品',
    view: 'subject-list',
    site: {
      templates: ['https://bgm.tv/subject/{subjectId}/relations'],
      page: 'https://bgm.tv/subject/{subjectId}/relations',
    },
  },
  subject_characters: {
    tool: 'get_relations',
    label: '作品角色',
    view: 'subject-characters',
    site: {
      templates: ['https://bgm.tv/subject/{subjectId}/characters'],
      page: 'https://bgm.tv/subject/{subjectId}/characters',
    },
  },
  subject_persons: {
    tool: 'get_relations',
    label: 'Staff 名单',
    view: 'person-list',
    site: {
      templates: ['https://bgm.tv/subject/{subjectId}/persons'],
      page: 'https://bgm.tv/subject/{subjectId}/persons',
    },
  },
  episodes: {
    tool: 'get_relations',
    label: '章节列表',
    view: 'episode-list',
    site: {
      templates: ['https://bgm.tv/subject/{subjectId}/ep'],
      page: 'https://bgm.tv/subject/{subjectId}/episodes',
    },
  },
  person_subjects: {
    tool: 'get_relations',
    label: '参与作品',
    view: 'subject-list',
    site: {
      templates: ['https://bgm.tv/person/{personId}/works'],
      page: 'https://bgm.tv/person/{personId}/works',
    },
  },
  person_characters: {
    tool: 'get_relations',
    label: '声优作品',
    view: 'character-list',
    site: {
      templates: ['https://bgm.tv/person/{personId}/works/voice'],
      page: 'https://bgm.tv/person/{personId}/works/voice',
    },
  },
  subject_comments: {
    tool: 'get_subject_comments',
    label: '评论流',
    view: 'comment-stream',
    site: {
      templates: ['https://bgm.tv/subject/{subjectId}/comments'],
      page: 'https://bgm.tv/subject/{subjectId}/comments',
    },
  },
  user_collections: {
    tool: 'get_user_collections',
    label: '收藏列表',
    view: 'collection-list',
    site: {
      templates: ['https://bgm.tv/user/{username}/collections'],
      page: 'https://bgm.tv/user/{username}/collections',
    },
  },
} as const satisfies Record<ToolResultKind, ResultSpec>;

/** 模板占位符：`{a.b}` 从载荷取嵌套字段 */
const PLACEHOLDER = /\{([a-zA-Z0-9_.]+)\}/gu;

/** 取嵌套字段；任一段缺失返回 undefined */
function valueAt(source: Record<string, unknown>, path: string): unknown {
  let current: unknown = source;
  for (const segment of path.split('.')) {
    if (current === null || typeof current !== 'object' || Array.isArray(current)) return undefined;
    const holder = current as Record<string, unknown>;
    if (!(segment in holder)) return undefined;
    current = holder[segment];
  }
  return current;
}

/** 填模板；任一占位符取不到就返回 null。运行态编码，文档态保留原文。 */
function fillTemplate(template: string, data: Record<string, unknown>, encode: boolean): string | null {
  let missing = false;
  const filled = template.replace(PLACEHOLDER, (_match, path: string) => {
    const value = valueAt(data, path);
    if (value === null || value === undefined || value === '') {
      missing = true;
      return '';
    }
    return encode ? encodeURIComponent(String(value)) : String(value);
  });
  return missing ? null : filled;
}

/** 运行态回链：第一个可填模板，其次固定地址；都不可用返回空串 */
export function renderSiteUrl(site: SiteSpec, data: Record<string, unknown>): string {
  for (const template of site.templates) {
    const url = fillTemplate(template, data, true);
    if (url !== null) return url;
  }
  if (site.fallback !== undefined) {
    return fillTemplate(site.fallback, data, true) ?? '';
  }
  return '';
}

/** 文档态回链：page 模板加样例参数；不可填返回空串 */
export function renderSitePage(site: SiteSpec, sample: Record<string, unknown>): string {
  if (site.page === undefined) return '';
  return fillTemplate(site.page, sample, false) ?? '';
}
