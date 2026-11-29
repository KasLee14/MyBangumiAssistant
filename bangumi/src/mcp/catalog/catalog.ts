import { AppError, SchemaInputError, type InputIssue } from '../../support/errors.js';
import { compileSchema, inputIssue, schemaArguments, selectedSchema, type JsonSchema } from '../../support/tool-schema.js';
import { SUBJECT_INCLUDES, subjectOutputSchema } from '../contract/subject/subject-output.js';
import { RESOURCE_INPUT_SCHEMAS, resourceOutputSchema } from '../contract/resource/resource-schemas.js';
import { collectionQuerySchema } from '../contract/read/collection-query.js';
import { collectionQueryInputIssue } from '../contract/read/collection-query-input.js';
import { withAccessContext } from '../contract/access-context.js';
import { communityOutputSchema } from '../tools/community/lib/community-schemas.js';
import {
  candidateFieldsSchema, candidateFilterSchema, candidateValueSchema,
  candidateOutputSchema, refineCandidateInputSchema, validateCandidateFilter, PERSONAL_CANDIDATE_FIELDS, type CandidateFilter,
  candidateCoverageInputSchema, candidateCoverageOutputSchema, candidateResponseViewSchema
} from '../contract/candidate/candidate-contract.js';
import {
  relationInputSchema, relationOutputSchema, validateRelationArguments, type RelationQueryArgs,
  candidateLineageInputSchema, candidateLineageOutputSchema
} from '../contract/relation/relation-contract.js';
import { continueSubjectQueryInputSchema, continueSubjectQueryOutputSchema } from '../contract/read/continuation-contract.js';
import { candidateOutputInputSchema, candidateOutputOutputSchema } from '../contract/candidate/candidate-output-contract.js';
import { personCandidateValueSchema } from '../contract/candidate/person-candidates.js';
import { cachedResourceInputSchema, cachedResourceOutputSchema, RESOURCE_REF_PATTERN } from '../contract/resource/resource-contract.js';
import { identityProjectionKeys, statusProjectionKeys } from '../bridge/model-projection.js';
import { registerResourcePolicy } from '../contract/resource/resource-policy.js';
/** 保留原55项固定工具，另登记收藏范围查询及社区只读能力；输入输出由双端锁定。 */
import { Schema, text, int, enumeration, id, counter, boolean, subjectType, collectionType, episodeType, episodeCollection, page, relationPage, username, image, own, nsfwScope, range, tags, dateRange, BROWSE_CATEGORIES, categoryDescriptions, browseCommon, candidateMode } from './schema-kit.js';
import type { McpToolDefinition } from './schema-kit-types.js';
export type { McpToolDefinition } from './schema-kit-types.js';
import { registerToolDefinitions } from './definitions.js';
import { attachOutputSchemas } from './derivation/output.js';
import { projectModelSchemas } from './derivation/model.js';

/** 运行期工具目录：装配一次后只读，调用点不再各自持有可变定义数组。 */
export interface ToolCatalog {
  /** 目录顺序即 tools/index.ts 的书写顺序；加载期已编译并完成派生。 */
  readonly tools: readonly McpToolDefinition[];
  /** 按名取定义；未登记的工具直接失败，调用点不各自处理 undefined。 */
  find(name: string): McpToolDefinition;
  /** 校验并规整单次工具调用参数。 */
  validateArguments(name: string, value: unknown): Record<string, unknown>;
  /** 远端只可提供已登记的字段路径和规则；消息、hint及allowed均重新从本地schema生成。 */
  remoteInputError(name: string, args: Record<string, unknown>, value: unknown): SchemaInputError | null;
}

/** 4 个查询工具的共享候选字段：注册后统一注入，避免每个工具文件重复同一组字段。 */
function applyCandidateQuery(definitions: McpToolDefinition[]): void {
  for (const definition of definitions.filter(item => ['search_subjects', 'browse_subjects', 'get_user_collections', 'query_user_collections'].includes(item.name))) {
    if (RESOURCE_INPUT_SCHEMAS[definition.name]) definition.inputSchema = structuredClone(RESOURCE_INPUT_SCHEMAS[definition.name]!);
    const properties = definition.inputSchema.properties as Record<string, Schema>;
    properties.result_mode = candidateMode;
    const { default: _fieldsDefault, ...projectionFields } = candidateFieldsSchema;
    const { default: _responseDefault, ...responseView } = candidateResponseViewSchema;
    properties.response_view = responseView;
    properties.fields = projectionFields;
    properties.fields.description = '仅候选模式可提供；省略为id/name/nameCn/subjectType，只投影已取得字段；缺失字段后续refine补取。';
    if (['search_subjects', 'browse_subjects'].includes(definition.name)) {
      properties.fields.items = {
        ...(properties.fields.items as Schema),
        enum: ((properties.fields.items as Schema).enum as string[]).filter(field => !PERSONAL_CANDIDATE_FIELDS.includes(field as never)),
      };
    }
    if (definition.name === 'get_user_collections') properties.offset = int(0, Number.MAX_SAFE_INTEGER, { default: 0 });
    if (['search_subjects', 'browse_subjects', 'get_user_collections'].includes(definition.name)) properties.merge_ref = text(100, 1, { description: '同读取任务中已有候选集合；分支合并按作品ID去重并复用事实。' });
    if (definition.name === 'query_user_collections') {
      properties.filter = { ...candidateFilterSchema, description: '本层明确筛选。收藏引用上次查询有筛选时，续读须重复提供filter或air_date；明确取消筛选传空对象。' };
      properties.source_limit = int(1, 10000, { description: '候选模式省略100；本次宿主扫描的来源条数预算，按100条整页读取，可续读累计超过一万条；不是匹配数或候选总量限制。' });
      properties.collection_ref = text(100, 1, { description: '续读或重新筛选已取得的同账户同范围收藏快照；本读取轮次同账户、媒体及来源状态范围已有快照时必填，不能重复建立同范围来源。' });
      properties.sort = enumeration(['source', 'date_desc', 'date_asc'], 'string', { description: '候选模式省略保持来源顺序；日期排序仅针对当前已读来源范围。旧日期模式默认date_desc。' });
      properties.limit = int(1, 100, { default: 30 });
      definition.inputSchema.required = ['username', 'subject_type'];
      definition.inputSchema.allOf = [{
        if: { properties: { result_mode: { const: 'candidates' } }, required: ['result_mode'] },
        then: {},
        else: { properties: { air_date: dateRange }, required: ['air_date'] },
      }];
    }
    if (definition.name === 'browse_subjects') {
      for (const branch of (definition.inputSchema.oneOf as Schema[]) ?? []) {
        branch.properties = {
          ...(branch.properties as Record<string, Schema>),
          ...Object.fromEntries(['result_mode', 'response_view', 'fields', 'merge_ref'].map(key => [key, properties[key]])),
        };
      }
    }
    definition.description += '。推荐与组合检索使用result_mode=candidates，fields只返回必要字段，后续用refine_subject_candidates按已有ID筛选并补缺，不把原始列表搬入模型。';
  }
  if (definitions.length !== 71) throw new Error(`Bangumi MCP 工具数量错误：${definitions.length}`);
}

/** 在启动时编译固定目录，schema写错立即失败；不依赖模型或SDK自动验证。 */
function compileDefinitions(definitions: readonly McpToolDefinition[]): void {
  for (const definition of definitions) {
    compileSchema(definition.inputSchema);
    for (const branch of definition.inputSchema.oneOf as JsonSchema[] ?? []) compileSchema(branch);
  }
}

function validateArguments(find: (name: string) => McpToolDefinition, name: string, value: unknown): Record<string, unknown> {
  const definition = find(name);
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

function validateRemoteInputError(find: (name: string) => McpToolDefinition, name: string, args: Record<string, unknown>, value: unknown): SchemaInputError | null {
  if (!Array.isArray(value) || value.length > 8) return null;
  const schema = selectedSchema(find(name).inputSchema, args);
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

/**
 * 装配工具目录：注册声明、注入候选字段、派生输出与模型 schema、编译输入 schema，返回只读目录。
 * 装配是有序的副作用；调用方只在单例处调用一次，测试可另建独立目录。
 */
export function createCatalog(): ToolCatalog {
  const definitions: McpToolDefinition[] = [];
  registerToolDefinitions(definition => { definitions.push(definition); });
  applyCandidateQuery(definitions);
  // 派生顺序固定：先装配输出契约，再投影模型可见 schema；两者都逐个工具遍历。
  attachOutputSchemas(definitions);
  projectModelSchemas(definitions);
  compileDefinitions(definitions);
  const tools: readonly McpToolDefinition[] = definitions;
  const find = (name: string): McpToolDefinition => {
    const definition = tools.find(item => item.name === name);
    if (!definition) throw new AppError('UNKNOWN_TOOL', '未登记的 Bangumi MCP 工具。');
    return definition;
  };
  return {
    tools, find,
    validateArguments: (name, value) => validateArguments(find, name, value),
    remoteInputError: (name, args, value) => validateRemoteInputError(find, name, args, value),
  };
}

/**
 * 进程内共享目录：加载即装配一次，重复名、总数与 schema 错误都在加载期抛出。
 * 具名导出保留给既有调用点，全部指向这份单例。
 */
export const catalog: ToolCatalog = createCatalog();
export const TOOL_DEFINITIONS: readonly McpToolDefinition[] = catalog.tools;
export function findToolDefinition(name: string): McpToolDefinition {
  return catalog.find(name);
}
export function validateToolArguments(name: string, value: unknown): Record<string, unknown> {
  return catalog.validateArguments(name, value);
}
export function remoteInputError(name: string, args: Record<string, unknown>, value: unknown): SchemaInputError | null {
  return catalog.remoteInputError(name, args, value);
}
