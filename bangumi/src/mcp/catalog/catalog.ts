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
// 模型字段投影与完整DTO契约分开；字段名由固定完整契约派生。
for (const definition of definitions) {
  const fields = registerResourcePolicy(definition.name, definition.outputSchema ?? {}, definition.inputSchema);
  if (definition.effect === 'read' && !['read_cached_resource', 'prepare_candidate_output','get_candidate_coverage','get_candidate_lineage','continue_subject_query','read_community_content'].includes(definition.name)) {
    const schema = { type: 'array', maxItems: 80, uniqueItems: true, items: { type: 'string', enum: fields }, description: '模型只返回身份和查询状态；显式指定判断需要的字段。完整响应缓存，展示资料由宿主展开。' };
    const add = (node: Schema): void => {
      if (node.properties) {
        const properties = node.properties as Schema;
        const existing = properties.fields as Schema | undefined;
        properties.fields = existing ? { ...existing, description: schema.description } : schema;
      }
      for (const branch of node.oneOf as Schema[] ?? []) add(branch);
    };
    add(definition.inputSchema);
    if(definition.name==='get_person_characters'){
      const properties=definition.inputSchema.properties as Record<string,Schema>;
      const candidateFields=structuredClone(properties.fields!);
      const plainFields={...candidateFields,items:{type:'string',enum:fields}};
      properties.fields={...candidateFields,items:{type:'string',enum:[...new Set([...(((candidateFields.items as Schema).enum as string[])??[]),...fields])]}};
      definition.inputSchema.allOf=[...(definition.inputSchema.allOf as Schema[]??[]),{
        if:{properties:{result_mode:{const:'candidates'}},required:['result_mode']},
        then:{properties:{fields:candidateFields}},else:{properties:{fields:plainFields}}
      }];
    }
    const scopes = (node: unknown): void => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(scopes);
        return;
      }
      const row = node as Schema;
      const properties = row.properties as Schema | undefined;
      if (properties?.scope) {
        const scope = properties.scope as Schema;
        if(typeof scope.$ref==='string'&&scope.$ref.startsWith('#/$defs/')){
          const referred=(definition.outputSchema?.$defs as Schema|undefined)?.[scope.$ref.slice(8)];
          if(referred&&typeof referred==='object'){delete scope.$ref;Object.assign(scope,structuredClone(referred));}
        }
        if (scope.properties) (scope.properties as Schema).fields = schema;
      }
      Object.values(row).forEach(scopes);
    };
    scopes(definition.outputSchema);
    // fields读取已取得的事实，include仍只供内部兼容旧调用；不再作为模型唯一字段选择入口。
  }
  // 固定目录完成全部字段与scope扩展后再编译，避免缓存旧的闭合schema。
  if (definition.outputSchema) compileSchema(definition.outputSchema);
  const modelKeys = new Set<string>([...identityProjectionKeys, ...statusProjectionKeys, ...fields, 'value', 'error']);
  const projectSchema = (node: unknown, key?: string): unknown => {
    if (['error', 'page', 'sourcePage', 'coverage', 'filterCoverage', 'scope', 'collectionScope', 'fieldStates', 'accessContext', 'delivery', 'capacity', 'counts', 'wholePlan', 'guidance', 'filter', 'infobox', 'bio', 'ratingDistribution', 'content', 'images', 'stats', 'tagStats', 'excerpt', 'subjectFacts', 'ownCollection', 'stage', 'set', 'relationStage', 'appearanceStage'].includes(String(key))) return structuredClone(node);
    if (Array.isArray(node)) return node.map(item => projectSchema(item, key));
    if (!node || typeof node !== 'object') return node;
    let row = node as Schema;
    if (typeof row.$ref === 'string' && row.$ref.startsWith('#/$defs/')) {
      const referred = (definition.outputSchema?.$defs as Schema | undefined)?.[row.$ref.slice(8)];
      if (referred && typeof referred === 'object') {
        const { $ref: _ref, ...rest } = row;
        row = { ...structuredClone(referred as Schema), ...rest };
      }
    }
    const output: Schema = {};
    for (const [property, item] of Object.entries(row)) {
      if (property === '$defs') {
        output[property] = structuredClone(item);
      }
      else if (property === 'properties') {
        const properties = item as Schema;
        const selected: Schema = {};
        for (const [field, schema] of Object.entries(properties)) if (modelKeys.has(field) && field !== 'presentation') selected[field] = projectSchema(schema, field);
        if (key === 'value') {
          selected.fields = { type: 'array', items: { type: 'string' } };
          selected.availableFields = { type: 'array', items: { type: 'string' } };
        }
        output.properties = selected;
      } else if (property === 'required') output.required = (item as string[]).filter(field => modelKeys.has(field) && field !== 'presentation' && !['scope','filter'].includes(field) && !fields.includes(field));
      else if (property === 'oneOf') output.anyOf = projectSchema(item, key);
      else output[property] = projectSchema(item, key);
    }
    return output;
  };
  definition.modelOutputSchema = definition.name === 'read_cached_resource' ? definition.outputSchema! : projectSchema(definition.outputSchema) as Schema;
  compileSchema(definition.modelOutputSchema!);
  definition.modelInputSchema = structuredClone(definition.inputSchema);
  const hideInclude = (node: Schema): void => {
    const properties = node.properties as Schema | undefined;
    if (properties) delete properties.include;
    if (Array.isArray(node.required)) node.required = (node.required as string[]).filter(field => field !== 'include');
    for (const branch of node.oneOf as Schema[] ?? []) hideInclude(branch);
    // 候选allOf的include禁止条件删去，参数表已经不存在该字段。
    if (Array.isArray(node.allOf)) {
      const branches = (node.allOf as Schema[]).filter(branch => !JSON.stringify(branch).includes('include'));
      if (branches.length) node.allOf = branches; else delete node.allOf;
    }
  };
  hideInclude(definition.modelInputSchema);
  compileSchema(definition.modelInputSchema);
  definition.description = definition.description.replace(/include(?:=\[[^\]]*\])?[^。；]*[。；]?/g, '').replace(/返回统一作品摘要[^。]*。?/g, '').replace(/返回固定白名单资料[^。]*。?/g, '');
  definition.description += '。模型返回身份、resourceRef及流程状态；其他字段通过fields或read_cached_resource按需读取，完整资源供宿主组件展开。';
}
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
