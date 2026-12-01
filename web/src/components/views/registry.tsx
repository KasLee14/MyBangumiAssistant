/**
 * 工具结果视图路由表
 *
 * 职责：按工具名与结果种类找到对应视图组件。
 * 边界：只做映射，不判断结果状态与字段完整度。
 */
import type { ComponentType } from 'react';
import type { QueryToolName, ToolResultKind, ToolResultOf } from '@bgm/contract';
import { Calendar } from './impl/Calendar';
import { CharacterList } from './impl/CharacterList';
import { CollectionList } from './impl/CollectionList';
import { CommentStream } from './impl/CommentStream';
import { EpisodeDetail } from './impl/EpisodeDetail';
import { EpisodeList } from './impl/EpisodeList';
import { PersonDetail } from './impl/PersonDetail';
import { PersonList } from './impl/PersonList';
import { SubjectDetail } from './impl/SubjectDetail';
import { SubjectList } from './impl/SubjectList';

/** 路由表形状：工具名到种类再到视图 */
export type ToolViewTable = {
  [T in QueryToolName]?: {
    [K in ToolResultKind]?: ComponentType<{ data: ToolResultOf<K> }>;
  };
};

/** 六个查询工具下的十七种视图 */
export const TOOL_VIEWS: ToolViewTable = {
  search: {
    subject_search: SubjectList,
    person_search: PersonList,
    character_search: CharacterList,
  },
  browse: {
    calendar: Calendar,
    subject_browse: SubjectList,
  },
  get_details: {
    subject_details: SubjectDetail,
    person_details: PersonDetail,
    character_details: PersonDetail,
    episode_details: EpisodeDetail,
  },
  get_relations: {
    subject_relations: SubjectList,
    subject_characters: CharacterList,
    subject_persons: PersonList,
    episodes: EpisodeList,
    person_subjects: SubjectList,
    person_characters: CharacterList,
  },
  get_subject_comments: {
    subject_comments: CommentStream,
  },
  get_user_collections: {
    user_collections: CollectionList,
  },
};
