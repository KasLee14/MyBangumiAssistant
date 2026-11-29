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
 * 模型可见 schema 投影
 *
 * 职责：注入固定字段组与 scope 分支，编译完整输出、投影模型可见输出，并生成模型输入 schema。
 * 边界：只改写定义副本，不改原始输出契约，也不放宽任何校验。
 */

export function projectModelSchemas(definitions: McpToolDefinition[]): void {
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
}
