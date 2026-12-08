/**
 * 工具结果视图路由表
 *
 * 职责：按结果种类找到对应视图组件。
 * 边界：只做映射，不判断结果状态与字段完整度。
 */
import type { ComponentType } from 'react';

import type { ToolResultKind, ToolResultOf } from '@bgm/contract';

import { Calendar } from './impl/Calendar';
import { CharacterList } from './impl/CharacterList';
import { CollectionList } from './impl/CollectionList';
import { CommentStream } from './impl/CommentStream';
import { EpisodeDetail } from './impl/EpisodeDetail';
import { EpisodeList } from './impl/EpisodeList';
import { PersonDetail } from './impl/PersonDetail';
import { PersonList } from './impl/PersonList';
import { ReleaseList } from './impl/ReleaseList';
import { SubjectDetail } from './impl/SubjectDetail';
import { SubjectList } from './impl/SubjectList';

/** 路由表形状：结果种类到视图，每种都必须有 */
export type ToolViewTable = {
  [K in ToolResultKind]: ComponentType<{ data: ToolResultOf<K> }>;
};

/** 十八种结果种类各一个视图，漏一个 tsc 就报 */
export const TOOL_VIEWS = {
  subject_search: SubjectList,
  person_search: PersonList,
  character_search: CharacterList,
  calendar: Calendar,
  subject_browse: SubjectList,
  subject_details: SubjectDetail,
  person_details: PersonDetail,
  character_details: PersonDetail,
  episode_details: EpisodeDetail,
  subject_relations: SubjectList,
  subject_characters: CharacterList,
  subject_persons: PersonList,
  episodes: EpisodeList,
  person_subjects: SubjectList,
  person_characters: CharacterList,
  subject_comments: CommentStream,
  user_collections: CollectionList,
  releases: ReleaseList
} satisfies ToolViewTable;
