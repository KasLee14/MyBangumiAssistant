/**
 * 工具结果视图路由表
 *
 * 职责：按结果种类找到对应业务组件。
 * 边界：只做映射，不判断结果状态与字段完整度。
 */
import type { ComponentType } from 'react';

import type { ToolResultKind, ToolResultOf } from '@bgm/contract';

import { Calendar } from './template-cards/airing/cards/Calendar';
import { PersonCharacters } from './template-cards/character-groups/cards/PersonCharacters';
import { SubjectCharacters } from './template-cards/character-groups/cards/SubjectCharacters';
import { UserCollections } from './template-cards/collection-rows/cards/UserCollections';
import { SubjectComments } from './template-cards/comment-cards/cards/SubjectComments';
import { CharacterDetail } from './template-cards/dossier/cards/CharacterDetail';
import { PersonDetail } from './template-cards/dossier/cards/PersonDetail';
import { Episodes } from './template-cards/episode-grid/cards/Episodes';
import { EpisodeDetail } from './template-cards/episode-summary/cards/EpisodeDetail';
import { Releases } from './template-cards/release-rows/cards/Releases';
import { SubjectPersons } from './template-cards/staff-groups/cards/SubjectPersons';
import { PersonSubjects } from './template-cards/subject-cards/cards/PersonSubjects';
import { SubjectBrowse } from './template-cards/subject-cards/cards/SubjectBrowse';
import { SubjectRelations } from './template-cards/subject-cards/cards/SubjectRelations';
import { SubjectSearch } from './template-cards/subject-cards/cards/SubjectSearch';
import { SubjectDetail } from './template-cards/subject-detail/cards/SubjectDetail';
import { CharacterSearch } from './template-cards/tiles/cards/CharacterSearch';
import { PersonSearch } from './template-cards/tiles/cards/PersonSearch';

/** 路由表形状：结果种类到业务组件，每种都必须有 */
export type ToolViewTable = {
  [K in ToolResultKind]: ComponentType<{ data: ToolResultOf<K> }>;
};

/** 十八种结果种类各一个业务组件，漏一个 tsc 就报 */
export const TOOL_VIEWS = {
  subject_search: SubjectSearch,
  person_search: PersonSearch,
  character_search: CharacterSearch,
  calendar: Calendar,
  subject_browse: SubjectBrowse,
  subject_details: SubjectDetail,
  person_details: PersonDetail,
  character_details: CharacterDetail,
  episode_details: EpisodeDetail,
  subject_relations: SubjectRelations,
  subject_characters: SubjectCharacters,
  subject_persons: SubjectPersons,
  episodes: Episodes,
  person_subjects: PersonSubjects,
  person_characters: PersonCharacters,
  subject_comments: SubjectComments,
  user_collections: UserCollections,
  releases: Releases
} satisfies ToolViewTable;
