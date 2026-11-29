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
import { Schema, text, int, enumeration, id, counter, boolean, subjectType, collectionType, episodeType, episodeCollection, page, relationPage, username, image, own, nsfwScope, range, tags, dateRange, BROWSE_CATEGORIES, categoryDescriptions, browseCommon, candidateMode } from './schema-kit.js';
import type { McpToolDefinition } from './schema-kit-types.js';
import type { ToolRegistrar } from './schema-kit.js';

/**
 * 工具声明表
 *
 * 职责：逐条登记 71 个底层工具的身份、输入 schema、读写与可访问属性；顺序即对外目录顺序。
 * 边界：只做声明，不编译、不改写 schema；模型可见投影与字段注入都在 catalog.ts 的派生管线里。
 */

export function registerToolDefinitions(tool: ToolRegistrar, definitions: McpToolDefinition[]): void {
tool('get_daily_broadcast', '获取按星期组织的公开放送日历，每天分别分页并标明完整性；它是周计划，不能据此声称今天某集已播出。', relationPage);

tool('search_subjects', '搜索五类作品。keyword仅作文字检索，题材用filter.tag/meta_tags、评分范围用filter.rating；不同条件为且。默认公共v0/SFW，明确需要NSFW时filter.nsfw=account补充账户源，日期、小数评分、评分人数等不可靠组合报能力不足。可保留硬条件继续SFW并说明缺口。总数为估计，page.complete只表示源内分页耗尽，完整覆盖须结合accessContext.queryCoverage。sort只改变排序。', {
  keyword: text(300, 0, { description: '文字关键词，不是标签条件；只按结构化filter筛选时填空字符串，不能用拼接题材词替代filter。空关键词必须提供有效filter。' }), subject_type: subjectType,
  filter: {
    type: 'object', properties: {
      tag: tags, meta_tags: { ...tags, description: '网站公共标签，多值为且，可用-标签排除。' }, rating: range('number', 0, 10),
      rating_count: range('integer', 0, Number.MAX_SAFE_INTEGER), rank: range('integer', 1, Number.MAX_SAFE_INTEGER), air_date: dateRange, nsfw: nsfwScope
    },
    minProperties: 1, additionalProperties: false
  },
  sort: enumeration(['match', 'heat', 'rank', 'score'], 'string', { default: 'match', description: 'match匹配、heat收藏人数、rank排名、score评分；不按基准分差排序。' }), ...page
}, ['keyword']);
tool('browse_subjects', '按媒体、作品形式、日期浏览；cat不是题材标签。年月按dateEvidence精度核实，date缺失时可用固定infobox日期字段，不补造具体日。日期筛选证据不足的条目列入filterCoverage.unknownDateSubjectIds；complete仅表示当前来源窗口日期核实无缺口，不代表全站完整。按page.nextOffset续页，不能按过滤后条数推进。默认公共SFW，浏览源不覆盖R18；显式nsfw=account也保留SFW结果并报告缺口，补充NSFW须选支持账户范围的来源。sort=date日期、rank排名，与搜索排序枚举不同。未指定TV时不自动添加cat=1。返回覆盖限制见accessContext.queryCoverage。series仅书籍可提供（false也一样），platform仅游戏可提供。标签和评分条件使用search_subjects。', {
  subject_type: subjectType, cat: enumeration([...new Set(Object.values(BROWSE_CATEGORIES).flat())]),
  series: { ...boolean, description: '仅书籍；其他媒体必须省略，包括false。' }, platform: text(100, 1, { description: '仅游戏平台；动画TV/OVA用cat，不能传platform。' }), ...browseCommon
}, ['subject_type']);
const browse = definitions.at(-1)!;
browse.inputSchema.oneOf = Object.entries(BROWSE_CATEGORIES).map(([type, categories]) => ({
  type: 'object', properties: {
    subject_type: { type: 'integer', const: Number(type) }, cat: enumeration(categories, 'integer', { description: categoryDescriptions[Number(type)] }), ...browseCommon,
    ...(type === '1' ? { series: boolean } : {}), ...(type === '4' ? { platform: text(100, 1) } : {}),
  }, required: ['subject_type'], additionalProperties: false
}));
tool('get_subject_details', '读取作品基本资料；默认include=[summary]取得简介，include=[]只取基本字段。infobox/tagStats/ratingDistribution按需显式请求；列表不带简介，标签只代表接口实际提供的线索。', {
  subject_id: id,
  include: { type: 'array', maxItems: 4, uniqueItems: true, items: { type: 'string', enum: [...SUBJECT_INCLUDES] }, default: ['summary'] },
}, ['subject_id']);
tool('get_subject_image', '取得作品图片地址。', { subject_id: id, image_type: enumeration(['large', 'common', 'medium', 'small', 'grid'], 'string', { default: 'large' }) }, ['subject_id']);
tool('get_subject_persons', '分页查询作品的制作人员，返回本页和真实总数。', { subject_id: id, ...relationPage }, ['subject_id']);
tool('get_subject_characters', '分页查询作品的角色，返回本页和真实总数。', { subject_id: id, ...relationPage }, ['subject_id']);
tool('get_subject_relations', '分页查询作品的关联作品及关系，返回本页和真实总数。', { subject_id: id, ...relationPage }, ['subject_id']);
tool('get_episodes', '分页读取公开章节；放送日期不表示个人观看状态。', { subject_id: id, episode_type: episodeType, ...page, limit: int(1, 100, { default: 100 }) }, ['subject_id']);
tool('get_episode_details', '获取公开章节详情和所属作品。', { episode_id: id }, ['episode_id']);
tool('search_characters', '搜索角色，返回结构化分页结果。', { keyword: text(300, 1), ...page, nsfw_filter: boolean }, ['keyword']);
tool('search_persons', '搜索人物或组织，支持职业筛选。', { keyword: text(300, 1), ...page, career_filter: { type: 'array', minItems: 1, maxItems: 7, uniqueItems: true, items: enumeration(['producer', 'mangaka', 'artist', 'seiyu', 'writer', 'illustrator', 'actor'], 'string') } }, ['keyword']);
tool('get_character_details', '获取角色详情。', { character_id: id }, ['character_id']);
tool('get_character_image', '获取图片地址。', { character_id: id, image_type: image }, ['character_id']);
tool('get_character_subjects', '分页查询结构化关联资料，返回本页和真实总数。', { character_id: id, ...relationPage }, ['character_id']);
tool('get_character_persons', '分页查询结构化关联资料，返回本页和真实总数。', { character_id: id, ...relationPage }, ['character_id']);
tool('collect_character', '新增当前账户的角色收藏；宿主授权和独立回读必需。', { character_id: id }, ['character_id'], 'write', 'account');
tool('uncollect_character', '删除当前账户的角色收藏；宿主授权和独立回读必需。', { character_id: id }, ['character_id'], 'write', 'account');
tool('get_user_character_collections', '读取用户角色收藏；本人按完整分页读取并核实账户。', { username, ...page }, ['username']);
tool('get_user_character_collection', '查询指定收藏，未收藏返回 null。', { username, character_id: id }, ['username', 'character_id']);
tool('get_person_details', '获取人物详情。', { person_id: id }, ['person_id']);
tool('get_person_image', '获取图片地址。', { person_id: id, image_type: image }, ['person_id']);
tool('get_person_subjects', '分页查询结构化关联资料，返回本页和真实总数。', { person_id: id, ...relationPage }, ['person_id']);
tool('get_person_characters', '分页查询结构化关联资料，返回本页和真实总数。', { person_id: id, ...relationPage }, ['person_id']);
tool('collect_person', '新增当前账户的人物收藏；宿主授权和独立回读必需。', { person_id: id }, ['person_id'], 'write', 'account');
tool('uncollect_person', '删除当前账户的人物收藏；宿主授权和独立回读必需。', { person_id: id }, ['person_id'], 'write', 'account');
tool('get_user_person_collections', '读取用户人物收藏；本人按完整分页读取并核实账户。', { username, ...page }, ['username']);
tool('get_user_person_collection', '查询指定收藏，未收藏返回 null。', { username, person_id: id }, ['username', 'person_id']);
tool('get_user_info', '获取用户公开资料，- 为本应用当前账户。', { username }, ['username']);
tool('get_user_avatar', '取得用户头像地址。', { username, avatar_type: enumeration(['large', 'medium', 'small'], 'string', { default: 'large' }) }, ['username']);
tool('get_current_user', '在线核实当前账户；check_nsfw默认false，仅用户明确要求检查NSFW状态时设true核实显示偏好和实际权限。accessContext.nsfw.state为enabled/disabled/unknown/not_checked，preference与allowed分别报告，不能由条目标签或404猜测开关。', { check_nsfw: { ...boolean, default: false } }, [], 'read', 'account');
tool('get_user_collections', '分页读取用户作品收藏；本人支持私密记录，其他账户仅公开记录。明确看过传collection_type=2；开播日期范围或完整整理优先query_user_collections，不能把收藏更新时间当开播日期。', { username, subject_type: subjectType, collection_type: collectionType, ...page }, ['username']);
tool('query_user_collections', '按账户和媒体采集连续收藏快照。后续需要多状态核对或排除时，省略collection_type取得全状态来源，再用filter.collection_types筛选当前层；仅需单状态最终列表时可用collection_type。候选模式用reference和必要fields，collectionRef复用完整收藏证据，resultRef为本层匹配集合。collection_ref冻结原来源状态范围，不能扩为其他状态，窄范围缺席不证明未收藏。日期筛选用开播日期，extra_subject_ids只保留用户明确补入的作品。本人覆盖私密记录，第三方仅公开；coverage.complete针对实际可见范围。', {
  username, subject_type: subjectType, collection_type: collectionType, air_date: dateRange,
  sort: enumeration(['date_desc', 'date_asc'], 'string', { default: 'date_desc' }),
  extra_subject_ids: { type: 'array', maxItems: 100, uniqueItems: true, items: id, default: [] },
}, ['username', 'subject_type', 'air_date']);
tool('get_user_subject_collection', '查询用户指定作品收藏；本人读取单条p1快照，明确未收藏返回 null，缺个人字段拒绝推断。', { username, subject_id: id }, ['username', 'subject_id']);
tool('update_subject_collection', '修改本账户收藏指定字段，保留其他字段；不会自动把所有章节标为看过。ep_status/vol_status仅支持已收藏书籍；动画和三次元通过章节工具修改并回读派生已看集数，不能额外写ep_status。', {
  subject_id: id, collection_type: collectionType, rating: int(0, 10), comment: text(2000), tags: { type: 'array', maxItems: 40, uniqueItems: true, items: text(100, 1, { pattern: '^\\S+$' }) }, private: boolean,
  ep_status: { ...counter, description: '仅已收藏书籍的已读章数；禁止用于动画/三次元已看集数。' }, vol_status: { ...counter, description: '仅已收藏书籍的已读卷数。' }
}, ['subject_id'], 'write', 'account');
tool('get_user_episode_collection', '分页读取当前账户指定作品章节及个人状态。', { subject_id: id, episode_type: episodeType, ...page, limit: int(1, 100, { default: 100 }) }, ['subject_id'], 'read', 'account');
tool('update_episode_collection', '逐项修改本账户章节状态；先完整验证所属作品，结果提交后宿主独立回读。', { subject_id: id, episode_ids: { type: 'array', minItems: 1, maxItems: 100, uniqueItems: true, items: id }, collection_type: episodeCollection }, ['subject_id', 'episode_ids'], 'write', 'account');
tool('get_single_episode_collection', '读取当前账户单章节状态；未收藏为 0，保留所属作品ID。', { episode_id: id }, ['episode_id'], 'read', 'account');
tool('update_single_episode_collection', 'batch省略或false只修改目标集状态；batch=true为官方“看到此集”，一次请求补齐同作品sort不大于目标的所有正篇为看过，禁止同时传collection_type。不回退后续已看状态；宿主核实完整范围、预览及独立回读。', { episode_id: id, collection_type: episodeCollection, batch: boolean }, ['episode_id'], 'write', 'account');
definitions.at(-1)!.inputSchema = {
  type: 'object', oneOf: [
    { type: 'object', properties: { episode_id: id, collection_type: episodeCollection, batch: { type: 'boolean', const: false } }, required: ['episode_id'], additionalProperties: false },
    { type: 'object', properties: { episode_id: id, batch: { type: 'boolean', const: true, description: '官方看到此集；自动补齐前序正篇。' } }, required: ['episode_id', 'batch'], additionalProperties: false },
  ]
};
tool('get_person_revisions', '分页查询公开编辑历史。', { person_id: id, ...page }, ['person_id']);
tool('get_person_revision', '获取一条公开编辑历史详情。', { revision_id: id }, ['revision_id']);
tool('get_character_revisions', '分页查询公开编辑历史。', { character_id: id, ...page }, ['character_id']);
tool('get_character_revision', '获取一条公开编辑历史详情。', { revision_id: id }, ['revision_id']);
tool('get_subject_revisions', '分页查询公开编辑历史。', { subject_id: id, ...page }, ['subject_id']);
tool('get_subject_revision', '获取一条公开编辑历史详情。', { revision_id: id }, ['revision_id']);
tool('get_episode_revisions', '分页查询公开编辑历史。', { episode_id: id, ...page }, ['episode_id']);
tool('get_episode_revision', '获取一条公开编辑历史详情。', { revision_id: id }, ['revision_id']);
tool('create_index', '创建本账户目录，返回新目录ID；超时不会重发。', { title: text(80, 1), description: text(10000), private: boolean }, ['title', 'description'], 'write', 'account');
tool('get_index', '读取目录详情；own=true 包含本人可见完整字段及是否收藏。', { index_id: id, own }, ['index_id']);
tool('update_index', '修改本账户拥有的目录指定字段，保留未请求字段。', { index_id: id, title: text(80, 1), description: text(10000), private: boolean }, ['index_id'], 'write', 'account');
tool('get_index_subjects', '分页读取目录作品；own=true 使用本人会话并返回关系ID、顺序及短评。', { index_id: id, subject_type: subjectType, ...page, own }, ['index_id']);
tool('add_subject_to_index', '向本账户目录加入作品。', { index_id: id, subject_id: id, comment: text(2000), order: int(0, 1000000) }, ['index_id', 'subject_id'], 'write', 'account');
tool('update_index_subject', '修改本账户目录中作品的短评或顺序，保留另一字段。', { index_id: id, subject_id: id, comment: text(2000), order: int(0, 1000000) }, ['index_id', 'subject_id'], 'write', 'account');
tool('remove_subject_from_index', '从本账户拥有的目录移除指定作品。', { index_id: id, subject_id: id }, ['index_id', 'subject_id'], 'write', 'account');
tool('collect_index', '收藏目录。', { index_id: id }, ['index_id'], 'write', 'account');
tool('uncollect_index', '取消目录收藏。', { index_id: id }, ['index_id'], 'write', 'account');
if (definitions.length !== 56) throw new Error('Bangumi MCP 基础能力目录数量错误。');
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
    properties.fields.items = { ...(properties.fields.items as Schema), enum: ((properties.fields.items as Schema).enum as string[]).filter(field => !PERSONAL_CANDIDATE_FIELDS.includes(field as never)) };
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
      then: {}, else: { properties: { air_date: dateRange }, required: ['air_date'] }
    }];
  }
  // 浏览按媒体采用闭合oneOf分支；投影能力须加到每个分支，媒体本身约束仍由原分支执行。
  if (definition.name === 'browse_subjects') for (const branch of definition.inputSchema.oneOf as Schema[] ?? []) {
    branch.properties = {
      ...(branch.properties as Record<string, Schema>),
      ...Object.fromEntries(['result_mode', 'response_view', 'fields', 'merge_ref'].map(key => [key, properties[key]]))
    };
  }
  definition.description += '。推荐与组合检索使用result_mode=candidates，fields只返回必要字段，后续用refine_subject_candidates按已有ID筛选并补缺，不把原始列表搬入模型。';
}
definitions.push({ name: 'refine_subject_candidates', description: '筛选已有作品候选或读取更多字段。filter执行事实条件，fields从缓存或固定资源补取并只返回所需资料；未知条件保留pending。collection_ref可复用收藏证据，filter.subject_ids可选择本集合成员。分页用continue_subject_query。', inputSchema: refineCandidateInputSchema, access: 'public', effect: 'read' });
definitions.push({ name: 'expand_subject_relations', description: '从父候选批量展开关联作品；parent_filter筛父，filter筛目标，按作品ID去重并保留父边。fields读取目标的必要资料，分页用continue_subject_query。', inputSchema: relationInputSchema, access: 'public', effect: 'read' });
definitions.push({ name: 'get_candidate_coverage', description: '按coverage_ref分页读取候选来源覆盖明细；常规续查使用工具默认紧凑摘要，只有追查具体缺口时取明细。引用仅当前读取任务有效。', inputSchema: candidateCoverageInputSchema, access: 'public', effect: 'read' });
definitions.push({ name: 'get_candidate_lineage', description: '按候选引用分页读取关联作品的已核实直接父边及缓存名称；subject_ids可限定需要回溯的本集合成员。多跳每次只回溯当前一跳，原始关系图留在宿主。', inputSchema: candidateLineageInputSchema, access: 'public', effect: 'read' });
definitions.push({ name: 'continue_subject_query', description: '以候选引用和page.nextCursor继续原查询；宿主恢复条件与字段，可调整视图和窗口大小。实际候选结果在result内。', inputSchema: continueSubjectQueryInputSchema, access: 'public', effect: 'read' });
definitions.push({ name: 'prepare_candidate_output', description: '可选的缓存结果展示工具，生成合法表格或作品卡片presentation；不取网络资料。超过单次容量时返回分页位置，可继续交付同一结果集合。', inputSchema: candidateOutputInputSchema, access: 'public', effect: 'read' });
definitions.push(...COMMUNITY_TOOL_DEFINITIONS);
definitions.push({ name: 'read_cached_resource', description: '仅从当前读取轮次缓存读取已声明字段，不发API请求；resource_ref来自前次工具，keys筛本引用成员，range按Unicode字符或数组成员分段。缺失字段返回状态；reference视图没有成员窗口时，沿原resultRef/candidateRef用refine_subject_candidates(hydrate_fields:false)读取已知事实，不把空窗口当字段已知。', inputSchema: cachedResourceInputSchema, effect: 'read', access: 'public' });
}
