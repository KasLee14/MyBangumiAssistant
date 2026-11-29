import { AppError, SchemaInputError, type InputIssue } from '../../../support/errors.js';
import { compileSchema, inputIssue, schemaArguments, selectedSchema, type JsonSchema } from '../../../support/tool-schema.js';
import { SUBJECT_INCLUDES, subjectOutputSchema } from '../../contract/subject/subject-output.js';
import { RESOURCE_INPUT_SCHEMAS, resourceOutputSchema } from '../../contract/resource/resource-schemas.js';
import { collectionQuerySchema } from '../../contract/read/collection-query.js';
import { collectionQueryInputIssue } from '../../contract/read/collection-query-input.js';
import { withAccessContext } from '../../contract/access-context.js';
import { communityOutputSchema } from '../../tools/community/lib/community-schemas.js';
import {
  candidateFieldsSchema, candidateFilterSchema, candidateValueSchema,
  candidateOutputSchema, refineCandidateInputSchema, validateCandidateFilter, PERSONAL_CANDIDATE_FIELDS, type CandidateFilter,
  candidateCoverageInputSchema, candidateCoverageOutputSchema, candidateResponseViewSchema
} from '../../contract/candidate/candidate-contract.js';
import {
  relationInputSchema, relationOutputSchema, validateRelationArguments, type RelationQueryArgs,
  candidateLineageInputSchema, candidateLineageOutputSchema
} from '../../contract/relation/relation-contract.js';
import { continueSubjectQueryInputSchema, continueSubjectQueryOutputSchema } from '../../contract/read/continuation-contract.js';
import { candidateOutputInputSchema, candidateOutputOutputSchema } from '../../contract/candidate/candidate-output-contract.js';
import { personCandidateValueSchema } from '../../contract/candidate/person-candidates.js';
import { cachedResourceInputSchema, cachedResourceOutputSchema, RESOURCE_REF_PATTERN } from '../../contract/resource/resource-contract.js';
import { identityProjectionKeys, statusProjectionKeys } from '../../bridge/model-projection.js';
import { registerResourcePolicy } from '../../contract/resource/resource-policy.js';
/** 保留原55项固定工具，另登记收藏范围查询及社区只读能力；输入输出由双端锁定。 */
import { Schema, text, int, enumeration, id, counter, boolean, subjectType, collectionType, episodeType, episodeCollection, page, relationPage, username, image, own, nsfwScope, range, tags, dateRange, BROWSE_CATEGORIES, categoryDescriptions, browseCommon, candidateMode } from '../schema-kit.js';
import type { McpToolDefinition } from '../schema-kit-types.js';
export type { McpToolDefinition } from '../schema-kit-types.js';

/**
 * 输出契约装配
 *
 * 职责：逐工具装配输出 schema、附加 resourceRef 引用，并补上该工具固定的返回值说明。
 * 边界：只读已登记的定义与固定 schema 表，不发起请求、不改输入 schema 的业务字段。
 */

export function attachOutputSchemas(definitions: McpToolDefinition[]): void {
for (const definition of definitions) {
  if (RESOURCE_INPUT_SCHEMAS[definition.name] && definition.name !== 'browse_subjects') definition.inputSchema = structuredClone(RESOURCE_INPUT_SCHEMAS[definition.name]!);
  if (definition.name === 'get_person_characters') {
    const properties = definition.inputSchema.properties as Record<string, Schema>;
    properties.result_mode = candidateMode;
    const { default: _personFieldDefault, ...personFields } = candidateFieldsSchema;
    const { default: _personViewDefault, ...personView } = candidateResponseViewSchema;
    properties.fields = personFields; properties.response_view = personView;
    properties.merge_ref = text(100, 1, { description: '候选模式同轮上一阶段引用，配合snapshot_ref和准确offset续读；按作品ID合并，不重取来源。' });
    definition.inputSchema.allOf = [...(definition.inputSchema.allOf as Schema[] ?? []), {
      if: { properties: { result_mode: { const: 'candidates' } }, required: ['result_mode'] },
      then: { not: { type: 'object', properties: { include: {} }, required: ['include'] } },
    }];
  }
  if (definition.name === 'get_person_characters') definition.description = '分页查询人物的角色及出演作品。可按subject_type、appearance_role及动画subject_form筛选，宿主完成关联读取和筛选；include按需附带subjectFacts或本人ownCollection。subject_form须subject_type=2，并自动附带subjectFacts作为形式证据。增强查询续页保持相同参数并传page.snapshotRef，coverage.complete报告全源覆盖和资料缺口，page.complete仅指本页覆盖所有匹配关系；同一作品可能对应多个角色，按subject.id汇总。sourceTypeCode因源而异，主角/配角只看appearanceRole.meaning；制作职务查询使用get_person_subjects。';
  if (definition.name === 'get_person_characters') definition.description += '。候选模式只用fields选择资料，不提供include；宿主按作品去重，sourcePage.nextOffset与appearanceStage.snapshotRef用于续来源，resultRef可继续筛选或读取字段。';
  if (definition.name === 'get_character_persons') definition.description = '分页查询角色的声优及作品关系。角色/人物实体type与出演关系独立；主角/配角只看appearanceRole.meaning，不能使用sourceTypeCode判断。';
  if ((definition.inputSchema.properties as Record<string, Schema> | undefined)?.username) (definition.inputSchema.properties as Record<string, Schema>).username!.description = username.description;
  const subjectOutput = subjectOutputSchema(definition.name, definition.inputSchema);
  let output = definition.name === 'read_cached_resource' ? { type:'object', oneOf: [cachedResourceOutputSchema, { type: 'object', properties: { error: { type: 'object' } }, required: ['error'], additionalProperties: false }] } : definition.name === 'refine_subject_candidates' ? candidateOutputSchema(definition.inputSchema)
    : definition.name === 'expand_subject_relations' ? relationOutputSchema()
      : definition.name === 'get_candidate_coverage' ? candidateCoverageOutputSchema
        : definition.name === 'get_candidate_lineage' ? candidateLineageOutputSchema
          : definition.name === 'continue_subject_query' ? continueSubjectQueryOutputSchema
            : definition.name === 'prepare_candidate_output' ? candidateOutputOutputSchema
              : definition.name === 'query_user_collections' ? withAccessContext(collectionQuerySchema(definition.inputSchema)) : communityOutputSchema(definition.name) ?? subjectOutput ?? resourceOutputSchema(definition.name);
  if (output && ['search_subjects', 'browse_subjects', 'get_user_collections', 'query_user_collections', 'get_person_characters'].includes(definition.name)) {
    output = structuredClone(output);
    (output.oneOf as Schema[]).splice(1, 0, {
      type: 'object', properties: {
        value: definition.name === 'get_person_characters'
          ? personCandidateValueSchema(definition.inputSchema) : candidateValueSchema(definition.inputSchema)
      }, required: ['value'], additionalProperties: false
    });
  }
  if (output) {
    output = structuredClone(output);
    // 只给公开 value 根节点加引用，子实体契约继续保持闭合。
    const augmentValue = (node: Schema): void => {
      if (typeof node.$ref === 'string' && node.$ref.startsWith('#/$defs/')) {
        const referred = (output!.$defs as Schema | undefined)?.[node.$ref.slice(8)];
        if (referred && typeof referred === 'object') { const copy = structuredClone(referred); delete node.$ref; Object.assign(node, copy); }
      }
      if (node.type === 'object' && node.properties) (node.properties as Schema).resourceRef = { type: 'string', pattern: RESOURCE_REF_PATTERN };
      for (const branch of [...(node.oneOf as Schema[] ?? []), ...(node.anyOf as Schema[] ?? []), ...(node.allOf as Schema[] ?? [])]) augmentValue(branch);
    };
    const augmentEnvelope = (node: Schema): void => {
      const value = (node.properties as Schema | undefined)?.value;
      if (value && typeof value === 'object') augmentValue(value as Schema);
      for (const branch of [...(node.oneOf as Schema[] ?? []), ...(node.anyOf as Schema[] ?? [])]) augmentEnvelope(branch);
    };
    augmentEnvelope(output);
    definition.outputSchema = output;
    if (subjectOutput && definition.name !== 'get_subject_details') definition.description += '。返回统一作品摘要和真实分页，不附简介/infobox/图片；名称、日期、评分及实际标签名可直接使用，介绍需调用作品详情。';
    if (!subjectOutput && definition.effect === 'read' && !communityOutputSchema(definition.name)
      && !['refine_subject_candidates', 'expand_subject_relations', 'get_candidate_coverage', 'get_candidate_lineage', 'continue_subject_query', 'prepare_candidate_output'].includes(definition.name))
      definition.description += '。返回固定白名单资料，列表不附简介或全部图片；详情通过include固定字段组按需读取。个人现状保持完整，公开不可见不表示未收藏。';
    if (definition.effect === 'write') definition.description += '。返回逐目标/阶段提交回执，verification=pending不表示持久化成功；最终结果仍由宿主独立回读核实，不自动重发。';
  }
  if (definition.effect === 'read' && !communityOutputSchema(definition.name)) definition.description += '。按本次来源需求核实账户或NSFW，公共SFW读取不要求登录；accessContext报告实际权限核实范围与数据来源。';
}
}
