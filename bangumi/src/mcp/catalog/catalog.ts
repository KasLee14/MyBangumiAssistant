import { AppError, SchemaInputError, type InputIssue } from '../../support/errors.js';
import { compileSchema, inputIssue, schemaArguments, selectedSchema, type JsonSchema } from '../../support/tool-schema.js';
import { SUBJECT_INCLUDES, subjectOutputSchema } from '../subject/subject-output.js';
import { RESOURCE_INPUT_SCHEMAS, resourceOutputSchema } from '../resource/resource-schemas.js';
import { collectionQuerySchema } from '../read/collection-query.js';
import { collectionQueryInputIssue } from '../read/collection-query-input.js';
import { withAccessContext } from '../contract/access-context.js';
import { COMMUNITY_TOOL_DEFINITIONS, communityOutputSchema } from '../community/community-schemas.js';
import {
  candidateFieldsSchema, candidateFilterSchema, candidateValueSchema,
  candidateOutputSchema, refineCandidateInputSchema, validateCandidateFilter, PERSONAL_CANDIDATE_FIELDS, type CandidateFilter,
  candidateCoverageInputSchema, candidateCoverageOutputSchema, candidateResponseViewSchema
} from '../candidate/candidate-contract.js';
import {
  relationInputSchema, relationOutputSchema, validateRelationArguments, type RelationQueryArgs,
  candidateLineageInputSchema, candidateLineageOutputSchema
} from '../relation/relation-contract.js';
import { continueSubjectQueryInputSchema, continueSubjectQueryOutputSchema } from '../read/continuation-contract.js';
import { candidateOutputInputSchema, candidateOutputOutputSchema } from '../candidate/candidate-output-contract.js';
import { personCandidateValueSchema } from '../candidate/person-candidates.js';
import { cachedResourceInputSchema, cachedResourceOutputSchema, RESOURCE_REF_PATTERN } from '../resource/resource-contract.js';
import { identityProjectionKeys, statusProjectionKeys } from '../bridge/model-projection.js';
import { registerResourcePolicy } from '../resource/resource-policy.js';
/** 保留原55项固定工具，另登记收藏范围查询及社区只读能力；输入输出由双端锁定。 */
import { Schema, text, int, enumeration, id, counter, boolean, subjectType, collectionType, episodeType, episodeCollection, page, relationPage, username, image, own, nsfwScope, range, tags, dateRange, BROWSE_CATEGORIES, categoryDescriptions, browseCommon, candidateMode } from './schema-kit.js';
import type { McpToolDefinition } from './schema-kit-types.js';
export type { McpToolDefinition } from './schema-kit-types.js';
import { registerToolDefinitions } from './definitions.js';

const definitions: McpToolDefinition[] = [];
function tool(name: string, description: string, properties: Record<string, Schema> = {}, required: string[] = [], effect: 'read' | 'write' = 'read', access: 'public' | 'account' = 'public'): void {
  definitions.push({ name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, effect, access });
}
registerToolDefinitions(tool, definitions);
import { attachOutputSchemas } from './derivation/output.js';
import { projectModelSchemas } from './derivation/model.js';

// 派生顺序固定：先装配输出契约，再投影模型可见 schema；两者都逐个工具遍历。
attachOutputSchemas(definitions);
projectModelSchemas(definitions);

export const TOOL_DEFINITIONS: readonly McpToolDefinition[] = definitions;
export function findToolDefinition(name: string): McpToolDefinition {
  const definition = TOOL_DEFINITIONS.find(item => item.name === name);
  if (!definition) throw new AppError('UNKNOWN_TOOL', '未登记的 Bangumi MCP 工具。');
  return definition;
}
// 在启动时编译固定目录，schema写错立即失败；不依赖模型或SDK自动验证。
for (const definition of definitions) {
  compileSchema(definition.inputSchema);
  for (const branch of definition.inputSchema.oneOf as JsonSchema[] ?? []) compileSchema(branch);
}
export function validateToolArguments(name: string, value: unknown): Record<string, unknown> {
  const definition = findToolDefinition(name);
  const output = schemaArguments(definition.inputSchema, value);
  const active = selectedSchema(definition.inputSchema, output);
  if (output.result_mode !== 'candidates' && Array.isArray(output.fields)) {
    const includeSchema = (active.properties as Schema | undefined)?.include as Schema | undefined;
    const groups = (includeSchema?.items as Schema | undefined)?.enum as string[] | undefined;
    if (groups) {
const aliases:Record<string,string>=name==='get_person_characters'?{subjectFacts:'subject_facts',ownCollection:'own_collection'}:{};
      const selected = (output.fields as string[]).map(field=>aliases[field]??field).filter(field => groups.includes(field));
      if (selected.length) output.include = [...new Set([...(Array.isArray(output.include) ? output.include as string[] : []), ...selected])];
}
  }
  const issues: InputIssue[] = [];
  for (const key of ['keyword', 'title', 'platform']) if (typeof output[key] === 'string' && !(output[key] as string).trim()
    && !(name === 'search_subjects' && key === 'keyword' && output.keyword === '' && output.filter !== undefined)) issues.push(inputIssue(active, `/${key}`, 'blank')!);
  if (name === 'search_subjects' && output.filter) {
    const filter = output.filter as Record<string, Record<string, unknown>>;
    for (const key of ['rating', 'rating_count', 'rank', 'air_date']) {
      const bounds = filter[key];
      if (!bounds) continue;
      if (key === 'air_date') for (const side of ['min', 'max']) {
        const date = bounds[side];
        if (typeof date !== 'string') continue;
        const parsed = new Date(`${date}T00:00:00.000Z`);
        if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) issues.push(inputIssue(active, `/filter/air_date/${side}`, 'date')!);
      }
      if ((typeof bounds.min === 'number' && typeof bounds.max === 'number' && bounds.min > bounds.max)
        || (typeof bounds.min === 'string' && typeof bounds.max === 'string' && bounds.min > bounds.max)) issues.push(inputIssue(active, `/filter/${key}`, 'rangeOrder')!);
    }
  }
  if (name === 'refine_subject_candidates' || name === 'query_user_collections' && output.result_mode === 'candidates') validateCandidateFilter((output.filter ?? {}) as CandidateFilter);
  if (name === 'expand_subject_relations') {
    validateRelationArguments(output as RelationQueryArgs);
    validateCandidateFilter((output.parent_filter ?? {}) as CandidateFilter);
    validateCandidateFilter((output.filter ?? {}) as CandidateFilter);
  }
  if (name === 'query_user_collections') {
    if (output.result_mode === 'candidates' && Array.isArray(output.extra_subject_ids) && output.extra_subject_ids.length) throw new AppError('INVALID_INPUT', 'extra_subject_ids仅旧日期查询可用，候选模式请以subject_ids建立明确集合。');
    if (output.result_mode !== 'candidates' && output.sort === 'source') throw new AppError('INVALID_INPUT', '来源排序仅候选模式可用。');
    if (output.result_mode !== 'candidates') output.sort ??= 'date_desc';
    else if (output.air_date) {
      if ((output.filter as CandidateFilter | undefined)?.air_date) throw new AppError('INVALID_INPUT', '日期条件只能提供一处。');
      output.filter = { ...(output.filter as CandidateFilter ?? {}), air_date: output.air_date };
      delete output.air_date;
      validateCandidateFilter(output.filter as CandidateFilter);
    }
  }
  if (['search_subjects', 'browse_subjects', 'get_user_collections', 'query_user_collections'].includes(name) && output.result_mode !== 'candidates'
    && ['include', 'merge_ref', 'collection_ref', 'source_limit', 'cursor', 'filter', 'coverage_mode', 'response_view'].some(field => Object.hasOwn(value as object, field) && (name !== 'search_subjects' || field !== 'filter'))) throw new AppError('INVALID_INPUT', '字段投影、集合引用与分阶段筛选须使用result_mode=candidates。');
  if (name === 'query_user_collections' && output.air_date) {
    const bounds = output.air_date as Record<string, string>;
    for (const side of ['min', 'max']) if (bounds[side] !== undefined) {
      const parsed = new Date(`${bounds[side]}T00:00:00.000Z`);
      if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== bounds[side]) issues.push(inputIssue(active, `/air_date/${side}`, 'date')!);
    }
    if (bounds.min !== undefined && bounds.max !== undefined && bounds.min > bounds.max) issues.push(inputIssue(active, '/air_date', 'rangeOrder')!);
  }
  if (issues.length) throw new SchemaInputError(issues);
  if (name === 'update_subject_collection' && !['collection_type', 'rating', 'comment', 'tags', 'private', 'ep_status', 'vol_status'].some(key => Object.hasOwn(output, key))) throw new AppError('INVALID_INPUT', '至少指定一个收藏修改字段。');
  if (name === 'update_index' && !['title', 'description', 'private'].some(key => Object.hasOwn(output, key))) throw new AppError('INVALID_INPUT', '至少指定一个目录修改字段。');
  if (name === 'update_index_subject' && !['comment', 'order'].some(key => Object.hasOwn(output, key))) throw new AppError('INVALID_INPUT', '至少指定短评或顺序。');
  if (name === 'get_index' && output.own !== true && output.include === undefined) output.include = ['description'];
  if (name === 'get_person_characters' && Number(output.offset) > 0 && output.snapshot_ref === undefined
    && (output.result_mode === 'candidates' || ['subject_type', 'appearance_role', 'subject_form', 'include'].some(key => Object.hasOwn(output, key)))) throw new SchemaInputError([inputIssue(active, '/snapshot_ref', 'required')!]);
  if (name === 'get_person_characters' && output.result_mode !== 'candidates'
    && ['response_view', 'coverage_mode', 'merge_ref'].some(key => Object.hasOwn(value as object, key)))
    throw new AppError('INVALID_INPUT', '出演字段投影与作品候选引用须使用result_mode=candidates。');
  return output;
}
/** 远端只可提供已登记的字段路径和规则；消息、hint及allowed均重新从本地schema生成。 */
export function remoteInputError(name: string, args: Record<string, unknown>, value: unknown): SchemaInputError | null {
  if (!Array.isArray(value) || value.length > 8) return null;
  const schema = selectedSchema(findToolDefinition(name).inputSchema, args);
  const issues: InputIssue[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const { path, rule } = raw as Record<string, unknown>;
    if (typeof path !== 'string' || path.length > 200 || typeof rule !== 'string') return null;
    const issue = (name === 'query_user_collections' && args.result_mode === 'candidates' ? collectionQueryInputIssue(path, rule) : null)
      ?? inputIssue(schema, path, rule);
    if (!issue) return null;
    issues.push(issue);
  }
  return issues.length ? new SchemaInputError(issues) : null;
}
