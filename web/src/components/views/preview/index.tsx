/**
 * 结果预览
 *
 * 职责：把任一结果种类按示例载荷渲染成视图，供实验室与配置页共用。
 * 边界：只做装配，不改写载荷字段；示例数据随本目录。
 */
import type { ReactNode } from 'react';
import type { QueryToolName, ToolFamily, ToolResultKind } from '@bgm/contract';
import type { ToolItemView, ToolResultView as ToolResultData } from '../../../types/protocol';
import { ToolResultView } from '../ToolResultView';
import calendar from './samples/calendar.json';
import characterDetails from './samples/character-details.json';
import characterSearch from './samples/character-search.json';
import episodeDetails from './samples/episode-details.json';
import episodes from './samples/episodes.json';
import personCharacters from './samples/person-characters.json';
import personDetails from './samples/person-details.json';
import personSearch from './samples/person-search.json';
import personSubjects from './samples/person-subjects.json';
import subjectBrowse from './samples/subject-browse.json';
import subjectCharacters from './samples/subject-characters.json';
import subjectComments from './samples/subject-comments.json';
import subjectDetails from './samples/subject-details.json';
import subjectPersons from './samples/subject-persons.json';
import subjectRelations from './samples/subject-relations.json';
import subjectSearch from './samples/subject-search.json';
import userCollections from './samples/user-collections.json';

/** 一个可预览的结果种类 */
export interface PreviewView {
  /** 结果种类 */
  readonly kind: ToolResultKind;
  /** 组件名 */
  readonly component: string;
  /** 中文名 */
  readonly name: string;
  /** 分组 */
  readonly unit: string;
  /** 产生它的查询工具名 */
  readonly tool: QueryToolName;
  /** 示例载荷 */
  readonly sample: unknown;
}

/** 工具名到过程区图标族 */
const FAMILY: Readonly<Record<QueryToolName, ToolFamily>> = {
  search: 'search',
  browse: 'calendar',
  get_details: 'detail',
  get_relations: 'list',
  get_subject_comments: 'tools',
  get_user_collections: 'list',
};

/** 十七种可预览结果，按视图单元顺序 */
export const PREVIEW_VIEWS: readonly PreviewView[] = [
  { kind: 'subject_search', component: 'SubjectList', name: '作品搜索', unit: '条目', tool: 'search', sample: subjectSearch },
  { kind: 'subject_browse', component: 'SubjectList', name: '分类浏览', unit: '条目', tool: 'browse', sample: subjectBrowse },
  { kind: 'subject_relations', component: 'SubjectList', name: '关联作品', unit: '条目', tool: 'get_relations', sample: subjectRelations },
  { kind: 'person_subjects', component: 'SubjectList', name: '参与作品', unit: '条目', tool: 'get_relations', sample: personSubjects },
  { kind: 'person_search', component: 'PersonList', name: '人物搜索', unit: '人物与角色', tool: 'search', sample: personSearch },
  { kind: 'subject_persons', component: 'PersonList', name: '制作人员', unit: '人物与角色', tool: 'get_relations', sample: subjectPersons },
  { kind: 'character_search', component: 'CharacterList', name: '角色搜索', unit: '人物与角色', tool: 'search', sample: characterSearch },
  { kind: 'subject_characters', component: 'CharacterList', name: '角色与声优', unit: '人物与角色', tool: 'get_relations', sample: subjectCharacters },
  { kind: 'person_characters', component: 'CharacterList', name: '配音角色', unit: '人物与角色', tool: 'get_relations', sample: personCharacters },
  { kind: 'calendar', component: 'Calendar', name: '每日放送', unit: '章节与日历', tool: 'browse', sample: calendar },
  { kind: 'episodes', component: 'EpisodeList', name: '章节列表', unit: '章节与日历', tool: 'get_relations', sample: episodes },
  { kind: 'episode_details', component: 'EpisodeDetail', name: '单集详情', unit: '章节与日历', tool: 'get_details', sample: episodeDetails },
  { kind: 'subject_details', component: 'SubjectDetail', name: '作品详情', unit: '详情', tool: 'get_details', sample: subjectDetails },
  { kind: 'person_details', component: 'PersonDetail', name: '人物详情', unit: '详情', tool: 'get_details', sample: personDetails },
  { kind: 'character_details', component: 'PersonDetail', name: '角色详情', unit: '详情', tool: 'get_details', sample: characterDetails },
  { kind: 'subject_comments', component: 'CommentStream', name: '作品评论', unit: '评论与收藏', tool: 'get_subject_comments', sample: subjectComments },
  { kind: 'user_collections', component: 'CollectionList', name: '公开收藏', unit: '评论与收藏', tool: 'get_user_collections', sample: userCollections },
];

/** 按种类取预览条目 */
export function previewViewOf(kind: ToolResultKind): PreviewView | undefined {
  return PREVIEW_VIEWS.find((view) => view.kind === kind);
}

/** 组装一条工具行：名字、标题与族都取自预览条目 */
function itemOf(view: PreviewView, payload: unknown): ToolItemView {
  const result: ToolResultData = { blocks: [], isError: false, data: payload };
  return {
    id: 1,
    version: 1,
    kind: 'tool',
    turn: 1,
    step: 1,
    callId: 'preview',
    name: view.tool,
    title: view.name,
    family: FAMILY[view.tool],
    summary: '',
    state: 'ok',
    access: 'read',
    startedAt: 0,
    endedAt: 0,
    durationMs: 0,
    result,
  };
}

/** 预览区：渲染指定条目与载荷 */
export function PreviewStage({ view, payload }: { view: PreviewView; payload?: unknown }): ReactNode {
  return <ToolResultView item={itemOf(view, payload ?? view.sample)} />;
}
