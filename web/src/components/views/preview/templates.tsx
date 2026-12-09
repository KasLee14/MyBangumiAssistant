/**
 * 模板工作台预览
 *
 * 职责：登记 12 个模板的示例参数与渲染入口，供模板工作台使用。
 * 边界：只做登记与装配，不解释模板参数。
 */
import type { ReactNode } from 'react';

import { AiringTemplate } from '../template-cards/airing/AiringTemplate';
import type { AiringTemplateProps } from '../template-cards/airing/types';
import { CharacterGroupsTemplate } from '../template-cards/character-groups/CharacterGroupsTemplate';
import type { CharacterGroupsTemplateProps } from '../template-cards/character-groups/types';
import { CollectionRowsTemplate } from '../template-cards/collection-rows/CollectionRowsTemplate';
import type { CollectionRowsTemplateProps } from '../template-cards/collection-rows/types';
import { CommentCardsTemplate } from '../template-cards/comment-cards/CommentCardsTemplate';
import type { CommentCardsTemplateProps } from '../template-cards/comment-cards/types';
import { DossierTemplate } from '../template-cards/dossier/DossierTemplate';
import type { DossierTemplateProps } from '../template-cards/dossier/types';
import { EpisodeGridTemplate } from '../template-cards/episode-grid/EpisodeGridTemplate';
import type { EpisodeGridTemplateProps } from '../template-cards/episode-grid/types';
import { EpisodeSummaryTemplate } from '../template-cards/episode-summary/EpisodeSummaryTemplate';
import type { EpisodeSummaryTemplateProps } from '../template-cards/episode-summary/types';
import { ReleaseRowsTemplate } from '../template-cards/release-rows/ReleaseRowsTemplate';
import type { ReleaseRowsTemplateProps } from '../template-cards/release-rows/types';
import { StaffGroupsTemplate } from '../template-cards/staff-groups/StaffGroupsTemplate';
import type { StaffGroupsTemplateProps } from '../template-cards/staff-groups/types';
import { SubjectCardsTemplate } from '../template-cards/subject-cards/SubjectCardsTemplate';
import type { SubjectCardsTemplateProps } from '../template-cards/subject-cards/types';
import { SubjectDetailTemplate } from '../template-cards/subject-detail/SubjectDetailTemplate';
import type { SubjectDetailTemplateProps } from '../template-cards/subject-detail/types';
import { TilesTemplate } from '../template-cards/tiles/TilesTemplate';
import type { TilesTemplateProps } from '../template-cards/tiles/types';
import { TEMPLATE_SAMPLES } from './template-samples';

/** 模板 id */
export type TemplateId = keyof typeof TEMPLATE_SAMPLES;

/** 一个可预览的模板 */
export interface TemplatePreview {
  /** 模板 id */
  readonly id: TemplateId;
  /** 模板中文名 */
  readonly name: string;
  /** 左栏分组 */
  readonly unit: string;
  /** 使用该模板的结果种类 */
  readonly kinds: readonly string[];
  /** 示例参数 */
  readonly sample: unknown;
}

/** 模板渲染器：接收可编辑参数 */
const RENDERERS: Readonly<Record<TemplateId, (props: unknown) => ReactNode>> = {
  'subject-cards': props => <SubjectCardsTemplate {...(props as SubjectCardsTemplateProps)} />,
  tiles: props => <TilesTemplate {...(props as TilesTemplateProps)} />,
  'character-groups': props => (
    <CharacterGroupsTemplate {...(props as CharacterGroupsTemplateProps)} />
  ),
  'staff-groups': props => <StaffGroupsTemplate {...(props as StaffGroupsTemplateProps)} />,
  'episode-grid': props => <EpisodeGridTemplate {...(props as EpisodeGridTemplateProps)} />,
  airing: props => <AiringTemplate {...(props as AiringTemplateProps)} />,
  'collection-rows': props => (
    <CollectionRowsTemplate {...(props as CollectionRowsTemplateProps)} />
  ),
  'release-rows': props => <ReleaseRowsTemplate {...(props as ReleaseRowsTemplateProps)} />,
  'comment-cards': props => <CommentCardsTemplate {...(props as CommentCardsTemplateProps)} />,
  'subject-detail': props => <SubjectDetailTemplate {...(props as SubjectDetailTemplateProps)} />,
  dossier: props => <DossierTemplate {...(props as DossierTemplateProps)} />,
  'episode-summary': props => <EpisodeSummaryTemplate {...(props as EpisodeSummaryTemplateProps)} />
};

/** 十二个模板，按左栏顺序 */
export const TEMPLATE_PREVIEWS: readonly [TemplatePreview, ...TemplatePreview[]] = [
  {
    id: 'subject-cards',
    name: '作品卡片',
    unit: '条目与卡片',
    kinds: ['subject_search', 'subject_browse', 'subject_relations', 'person_subjects'],
    sample: TEMPLATE_SAMPLES['subject-cards']
  },
  {
    id: 'tiles',
    name: '头像砖',
    unit: '条目与卡片',
    kinds: ['person_search', 'character_search'],
    sample: TEMPLATE_SAMPLES.tiles
  },
  {
    id: 'character-groups',
    name: '角色分组',
    unit: '条目与卡片',
    kinds: ['subject_characters', 'person_characters'],
    sample: TEMPLATE_SAMPLES['character-groups']
  },
  {
    id: 'staff-groups',
    name: '名单分组',
    unit: '条目与卡片',
    kinds: ['subject_persons'],
    sample: TEMPLATE_SAMPLES['staff-groups']
  },
  {
    id: 'episode-grid',
    name: '章节格',
    unit: '条目与卡片',
    kinds: ['episodes'],
    sample: TEMPLATE_SAMPLES['episode-grid']
  },
  {
    id: 'collection-rows',
    name: '收藏行',
    unit: '行与卡',
    kinds: ['user_collections'],
    sample: TEMPLATE_SAMPLES['collection-rows']
  },
  {
    id: 'release-rows',
    name: '资源行',
    unit: '行与卡',
    kinds: ['releases'],
    sample: TEMPLATE_SAMPLES['release-rows']
  },
  {
    id: 'comment-cards',
    name: '评论卡',
    unit: '行与卡',
    kinds: ['subject_comments'],
    sample: TEMPLATE_SAMPLES['comment-cards']
  },
  {
    id: 'subject-detail',
    name: '详情面板',
    unit: '详情',
    kinds: ['subject_details'],
    sample: TEMPLATE_SAMPLES['subject-detail']
  },
  {
    id: 'dossier',
    name: '档案',
    unit: '详情',
    kinds: ['person_details', 'character_details'],
    sample: TEMPLATE_SAMPLES.dossier
  },
  {
    id: 'episode-summary',
    name: '单集摘要',
    unit: '详情',
    kinds: ['episode_details'],
    sample: TEMPLATE_SAMPLES['episode-summary']
  },
  {
    id: 'airing',
    name: '放送表',
    unit: '日历',
    kinds: ['calendar'],
    sample: TEMPLATE_SAMPLES.airing
  }
];

/** 按模板 id 渲染示例参数 */
export function TemplateStage({
  template,
  props
}: {
  template: TemplatePreview;
  props: unknown;
}): ReactNode {
  return RENDERERS[template.id](props);
}
