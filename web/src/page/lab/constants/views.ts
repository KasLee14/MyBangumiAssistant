/**
 * 实验室条目表
 *
 * 职责：把十七种结果、示例载荷与边界状态选项集中成一张表。
 * 边界：只读常量；预览装配在 components。
 */
import type { LabCase, LabView } from '../types';
import calendar from '../samples/calendar.json';
import characterDetails from '../samples/character-details.json';
import characterSearch from '../samples/character-search.json';
import episodeDetails from '../samples/episode-details.json';
import episodes from '../samples/episodes.json';
import personCharacters from '../samples/person-characters.json';
import personDetails from '../samples/person-details.json';
import personSearch from '../samples/person-search.json';
import personSubjects from '../samples/person-subjects.json';
import subjectBrowse from '../samples/subject-browse.json';
import subjectCharacters from '../samples/subject-characters.json';
import subjectComments from '../samples/subject-comments.json';
import subjectDetails from '../samples/subject-details.json';
import subjectPersons from '../samples/subject-persons.json';
import subjectRelations from '../samples/subject-relations.json';
import subjectSearch from '../samples/subject-search.json';
import userCollections from '../samples/user-collections.json';

/** 边界状态选项 */
export const LAB_CASES: readonly { key: LabCase; label: string }[] = [
  { key: 'default', label: '正常' },
  { key: 'empty', label: '空结果' },
  { key: 'error', label: '调用失败' },
  { key: 'unknownKind', label: '未登记种类' },
  { key: 'unknownTool', label: '未登记工具' },
];

/** 十七种可预览结果，按视图单元顺序 */
export const LAB_VIEWS: readonly LabView[] = [
  { kind: 'subject_search', name: '作品搜索', unit: '条目', tool: 'search', sample: subjectSearch },
  { kind: 'subject_browse', name: '分类浏览', unit: '条目', tool: 'browse', sample: subjectBrowse },
  { kind: 'subject_relations', name: '关联作品', unit: '条目', tool: 'get_relations', sample: subjectRelations },
  { kind: 'person_subjects', name: '参与作品', unit: '条目', tool: 'get_relations', sample: personSubjects },
  { kind: 'person_search', name: '人物搜索', unit: '人物与角色', tool: 'search', sample: personSearch },
  { kind: 'subject_persons', name: '制作人员', unit: '人物与角色', tool: 'get_relations', sample: subjectPersons },
  { kind: 'character_search', name: '角色搜索', unit: '人物与角色', tool: 'search', sample: characterSearch },
  { kind: 'subject_characters', name: '角色与声优', unit: '人物与角色', tool: 'get_relations', sample: subjectCharacters },
  { kind: 'person_characters', name: '配音角色', unit: '人物与角色', tool: 'get_relations', sample: personCharacters },
  { kind: 'calendar', name: '每日放送', unit: '章节与日历', tool: 'browse', sample: calendar },
  { kind: 'episodes', name: '章节列表', unit: '章节与日历', tool: 'get_relations', sample: episodes },
  { kind: 'episode_details', name: '单集详情', unit: '章节与日历', tool: 'get_details', sample: episodeDetails },
  { kind: 'subject_details', name: '作品详情', unit: '详情', tool: 'get_details', sample: subjectDetails },
  { kind: 'person_details', name: '人物详情', unit: '详情', tool: 'get_details', sample: personDetails },
  { kind: 'character_details', name: '角色详情', unit: '详情', tool: 'get_details', sample: characterDetails },
  { kind: 'subject_comments', name: '作品评论', unit: '评论与收藏', tool: 'get_subject_comments', sample: subjectComments },
  { kind: 'user_collections', name: '公开收藏', unit: '评论与收藏', tool: 'get_user_collections', sample: userCollections },
];
