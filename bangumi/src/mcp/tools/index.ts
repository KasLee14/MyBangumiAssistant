/**
 * 工具声明聚合
 *
 * 职责：把 tools/ 下每个工具文件导出的 definition 收束成单一对象，顺序即对外目录顺序。
 * 边界：只聚合声明，不 import 实现；入口实现由各工具文件自身提供。
 */

import type { McpToolDefinition } from '../catalog/schema-kit-types.js';
import type { ToolExecute, WriteExecute } from './tool-kit.js';
import { definition as get_daily_broadcast, execute as getDailyBroadcastExecute } from './subject/get-daily-broadcast.js';
import { definition as search_subjects, execute as searchSubjectsExecute } from './subject/search-subjects.js';
import { definition as browse_subjects, execute as browseSubjectsExecute } from './subject/browse-subjects.js';
import { definition as get_subject_details, execute as get_subject_details_execute } from './subject/get-subject-details.js';
import { definition as get_subject_image, execute as getSubjectImageExecute } from './subject/get-subject-image.js';
import { definition as get_subject_persons, execute as getSubjectPersonsExecute } from './subject/get-subject-persons.js';
import { definition as get_subject_characters, execute as getSubjectCharactersExecute } from './subject/get-subject-characters.js';
import { definition as get_subject_relations, execute as getSubjectRelationsExecute } from './subject/get-subject-relations.js';
import { definition as get_episodes, execute as getEpisodesExecute } from './subject/get-episodes.js';
import { definition as get_episode_details, execute as getEpisodeDetailsExecute } from './subject/get-episode-details.js';
import { definition as search_characters, execute as searchCharactersExecute } from './person/search-characters.js';
import { definition as search_persons, execute as searchPersonsExecute } from './person/search-persons.js';
import { definition as get_character_details, execute as getCharacterDetailsExecute } from './person/get-character-details.js';
import { definition as get_character_image, execute as getCharacterImageExecute } from './person/get-character-image.js';
import { definition as get_character_subjects, execute as getCharacterSubjectsExecute } from './person/get-character-subjects.js';
import { definition as get_character_persons, execute as getCharacterPersonsExecute } from './person/get-character-persons.js';
import { definition as collect_character, execute as collectCharacterExecute } from './write/collect-character.js';
import { definition as uncollect_character, execute as uncollectCharacterExecute } from './write/uncollect-character.js';
import { definition as get_user_character_collections, execute as getUserCharacterCollectionsExecute } from './read/get-user-character-collections.js';
import { definition as get_user_character_collection, execute as getUserCharacterCollectionExecute } from './read/get-user-character-collection.js';
import { definition as get_person_details, execute as getPersonDetailsExecute } from './person/get-person-details.js';
import { definition as get_person_image, execute as getPersonImageExecute } from './person/get-person-image.js';
import { definition as get_person_subjects, execute as getPersonSubjectsExecute } from './person/get-person-subjects.js';
import { definition as get_person_characters, execute as getPersonCharactersExecute } from './candidate/get-person-characters.js';
import { definition as collect_person, execute as collectPersonExecute } from './write/collect-person.js';
import { definition as uncollect_person, execute as uncollectPersonExecute } from './write/uncollect-person.js';
import { definition as get_user_person_collections, execute as getUserPersonCollectionsExecute } from './read/get-user-person-collections.js';
import { definition as get_user_person_collection, execute as getUserPersonCollectionExecute } from './read/get-user-person-collection.js';
import { definition as get_user_info, execute as getUserInfoExecute } from './read/get-user-info.js';
import { definition as get_user_avatar, execute as getUserAvatarExecute } from './read/get-user-avatar.js';
import { definition as get_current_user, execute as getCurrentUserExecute } from './read/get-current-user.js';
import { definition as get_user_collections, execute as getUserCollectionsExecute } from './read/get-user-collections.js';
import { definition as query_user_collections, execute as queryUserCollectionsExecute } from './candidate/query-user-collections.js';
import { definition as get_user_subject_collection, execute as getUserSubjectCollectionExecute } from './read/get-user-subject-collection.js';
import { definition as update_subject_collection, execute as updateSubjectCollectionExecute } from './write/update-subject-collection.js';
import { definition as get_user_episode_collection, execute as getUserEpisodeCollectionExecute } from './read/get-user-episode-collection.js';
import { definition as update_episode_collection, execute as updateEpisodeCollectionExecute } from './write/update-episode-collection.js';
import { definition as get_single_episode_collection, execute as getSingleEpisodeCollectionExecute } from './read/get-single-episode-collection.js';
import { definition as update_single_episode_collection, execute as updateSingleEpisodeCollectionExecute } from './write/update-single-episode-collection.js';
import { definition as get_person_revisions, execute as getPersonRevisionsExecute } from './person/get-person-revisions.js';
import { definition as get_person_revision, execute as getPersonRevisionExecute } from './person/get-person-revision.js';
import { definition as get_character_revisions, execute as getCharacterRevisionsExecute } from './person/get-character-revisions.js';
import { definition as get_character_revision, execute as getCharacterRevisionExecute } from './person/get-character-revision.js';
import { definition as get_subject_revisions, execute as getSubjectRevisionsExecute } from './subject/get-subject-revisions.js';
import { definition as get_subject_revision, execute as getSubjectRevisionExecute } from './subject/get-subject-revision.js';
import { definition as get_episode_revisions, execute as getEpisodeRevisionsExecute } from './subject/get-episode-revisions.js';
import { definition as get_episode_revision, execute as getEpisodeRevisionExecute } from './subject/get-episode-revision.js';
import { definition as create_index, execute as createIndexExecute } from './write/create-index.js';
import { definition as get_index, execute as getIndexExecute } from './read/get-index.js';
import { definition as update_index, execute as updateIndexExecute } from './write/update-index.js';
import { definition as get_index_subjects, execute as getIndexSubjectsExecute } from './read/get-index-subjects.js';
import { definition as add_subject_to_index, execute as addSubjectToIndexExecute } from './write/add-subject-to-index.js';
import { definition as update_index_subject, execute as updateIndexSubjectExecute } from './write/update-index-subject.js';
import { definition as remove_subject_from_index, execute as removeSubjectFromIndexExecute } from './write/remove-subject-from-index.js';
import { definition as collect_index, execute as collectIndexExecute } from './write/collect-index.js';
import { definition as uncollect_index, execute as uncollectIndexExecute } from './write/uncollect-index.js';
import { definition as refine_subject_candidates, execute as refineSubjectCandidatesExecute } from './candidate/refine-subject-candidates.js';
import { definition as expand_subject_relations, execute as expandSubjectRelationsExecute } from './relation/expand-subject-relations.js';
import { definition as get_candidate_coverage, execute as getCandidateCoverageExecute } from './candidate/get-candidate-coverage.js';
import { definition as get_candidate_lineage, execute as getCandidateLineageExecute } from './candidate/get-candidate-lineage.js';
import { definition as continue_subject_query, execute as continueSubjectQueryExecute } from './candidate/continue-subject-query.js';
import { definition as prepare_candidate_output, execute as prepareCandidateOutputExecute } from './candidate/prepare-candidate-output.js';
import { definition as read_cached_resource } from './resource/read-cached-resource.js';
import { definition as get_subject_comments, execute as get_subject_comments_execute } from './community/get-subject-comments.js';
import { definition as get_subject_reviews, execute as get_subject_reviews_execute } from './community/get-subject-reviews.js';
import { definition as get_blog_details, execute as get_blog_details_execute } from './community/get-blog-details.js';
import { definition as get_blog_comments, execute as get_blog_comments_execute } from './community/get-blog-comments.js';
import { definition as get_subject_topics, execute as get_subject_topics_execute } from './community/get-subject-topics.js';
import { definition as get_subject_topic_details, execute as get_subject_topic_details_execute } from './community/get-subject-topic-details.js';
import { definition as get_subject_topic_replies, execute as get_subject_topic_replies_execute } from './community/get-subject-topic-replies.js';
import { definition as read_community_content, execute as read_community_content_execute } from './community/read-community-content.js';

const all: readonly McpToolDefinition[] = [
  get_daily_broadcast,
  search_subjects,
  browse_subjects,
  get_subject_details,
  get_subject_image,
  get_subject_persons,
  get_subject_characters,
  get_subject_relations,
  get_episodes,
  get_episode_details,
  search_characters,
  search_persons,
  get_character_details,
  get_character_image,
  get_character_subjects,
  get_character_persons,
  collect_character,
  uncollect_character,
  get_user_character_collections,
  get_user_character_collection,
  get_person_details,
  get_person_image,
  get_person_subjects,
  get_person_characters,
  collect_person,
  uncollect_person,
  get_user_person_collections,
  get_user_person_collection,
  get_user_info,
  get_user_avatar,
  get_current_user,
  get_user_collections,
  query_user_collections,
  get_user_subject_collection,
  update_subject_collection,
  get_user_episode_collection,
  update_episode_collection,
  get_single_episode_collection,
  update_single_episode_collection,
  get_person_revisions,
  get_person_revision,
  get_character_revisions,
  get_character_revision,
  get_subject_revisions,
  get_subject_revision,
  get_episode_revisions,
  get_episode_revision,
  create_index,
  get_index,
  update_index,
  get_index_subjects,
  add_subject_to_index,
  update_index_subject,
  remove_subject_from_index,
  collect_index,
  uncollect_index,
  refine_subject_candidates,
  expand_subject_relations,
  get_candidate_coverage,
  get_candidate_lineage,
  continue_subject_query,
  prepare_candidate_output,
  get_subject_comments,
  get_subject_reviews,
  get_blog_details,
  get_blog_comments,
  get_subject_topics,
  get_subject_topic_details,
  get_subject_topic_replies,
  read_community_content,
  read_cached_resource,
];

export const TOOLS: Readonly<Record<string, McpToolDefinition>> = Object.fromEntries(all.map(definition => [definition.name, definition]));

/** 已迁移入口实现的工具；未登记的工具继续走服务内旧分派，迁移完成后本表覆盖全部 71 项。 */
export const EXECUTORS: Readonly<Record<string, ToolExecute>> = {
  read_community_content: read_community_content_execute,
  get_subject_topic_replies: get_subject_topic_replies_execute,
  get_subject_topic_details: get_subject_topic_details_execute,
  get_subject_topics: get_subject_topics_execute,
  get_blog_comments: get_blog_comments_execute,
  get_blog_details: get_blog_details_execute,
  get_subject_reviews: get_subject_reviews_execute,
  get_subject_comments: get_subject_comments_execute,
  query_user_collections: queryUserCollectionsExecute,
  get_person_characters: getPersonCharactersExecute,
  prepare_candidate_output: prepareCandidateOutputExecute,
  get_candidate_lineage: getCandidateLineageExecute,
  get_candidate_coverage: getCandidateCoverageExecute,
  continue_subject_query: continueSubjectQueryExecute,
  expand_subject_relations: expandSubjectRelationsExecute,
  refine_subject_candidates: refineSubjectCandidatesExecute,
  get_character_revision: getCharacterRevisionExecute,
  get_character_revisions: getCharacterRevisionsExecute,
  get_person_revision: getPersonRevisionExecute,
  get_person_revisions: getPersonRevisionsExecute,
  get_person_subjects: getPersonSubjectsExecute,
  get_character_persons: getCharacterPersonsExecute,
  get_character_subjects: getCharacterSubjectsExecute,
  get_person_image: getPersonImageExecute,
  get_character_image: getCharacterImageExecute,
  get_person_details: getPersonDetailsExecute,
  get_character_details: getCharacterDetailsExecute,
  search_persons: searchPersonsExecute,
  search_characters: searchCharactersExecute,
  get_episode_revision: getEpisodeRevisionExecute,
  get_episode_revisions: getEpisodeRevisionsExecute,
  get_subject_revision: getSubjectRevisionExecute,
  get_subject_revisions: getSubjectRevisionsExecute,
  get_subject_characters: getSubjectCharactersExecute,
  get_subject_persons: getSubjectPersonsExecute,
  get_subject_image: getSubjectImageExecute,
  get_subject_relations: getSubjectRelationsExecute,
  get_episodes: getEpisodesExecute,
  get_episode_details: getEpisodeDetailsExecute,
  browse_subjects: browseSubjectsExecute,
  search_subjects: searchSubjectsExecute,
  get_daily_broadcast: getDailyBroadcastExecute,
  get_index_subjects: getIndexSubjectsExecute,
  get_index: getIndexExecute,
  get_single_episode_collection: getSingleEpisodeCollectionExecute,
  get_user_episode_collection: getUserEpisodeCollectionExecute,
  get_user_person_collection: getUserPersonCollectionExecute,
  get_user_person_collections: getUserPersonCollectionsExecute,
  get_user_character_collection: getUserCharacterCollectionExecute,
  get_user_character_collections: getUserCharacterCollectionsExecute,
  get_user_subject_collection: getUserSubjectCollectionExecute,
  get_user_collections: getUserCollectionsExecute,
  get_user_avatar: getUserAvatarExecute,
  get_user_info: getUserInfoExecute,
  get_current_user: getCurrentUserExecute,
  get_subject_details: get_subject_details_execute,
};

/** 写入工具入口；prepared 与 legacy 两段都在工具文件内，提交函数由 service 注入。 */
export const WRITE_EXECUTORS: Readonly<Record<string, WriteExecute>> = {
  remove_subject_from_index: removeSubjectFromIndexExecute,
  update_index_subject: updateIndexSubjectExecute,
  add_subject_to_index: addSubjectToIndexExecute,
  update_index: updateIndexExecute,
  create_index: createIndexExecute,
  uncollect_index: uncollectIndexExecute,
  collect_index: collectIndexExecute,
  uncollect_person: uncollectPersonExecute,
  collect_person: collectPersonExecute,
  uncollect_character: uncollectCharacterExecute,
  collect_character: collectCharacterExecute,
  update_episode_collection: updateEpisodeCollectionExecute,
  update_single_episode_collection: updateSingleEpisodeCollectionExecute,
  update_subject_collection: updateSubjectCollectionExecute,
};

