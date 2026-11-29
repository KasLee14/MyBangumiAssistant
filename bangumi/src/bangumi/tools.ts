/**
 * Bangumi 只读工具声明
 *
 * 职责：6 个聚合工具的 zod 输入契约与执行入口，行为与 bangumi-mcp-lite 的 compact 模式逐项一致。
 * 边界：只做参数校验与分派；HTTP、格式化与错误分类在 client / handlers / formatters。
 */
import * as z from 'zod';
import type { BangumiClient } from './client.js';
import { BangumiError } from './errors.js';
import type { JsonRecord } from './formatters.js';
import {
  handleBrowseSubjects,
  handleGetCalendar,
  handleGetCharacter,
  handleGetEpisode,
  handleGetEpisodes,
  handleGetPerson,
  handleGetPersonCharacters,
  handleGetPersonSubjects,
  handleGetSubject,
  handleGetSubjectCharacters,
  handleGetSubjectComments,
  handleGetSubjectPersons,
  handleGetSubjectRelations,
  handleGetUserCollections,
  handleSearchCharacters,
  handleSearchPersons,
  handleSearchSubjects,
} from './handlers.js';

/** 一个工具：输入契约与执行入口。execute 接收未经校验的原始参数。 */
export interface BangumiTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodRawShape;
  execute(client: BangumiClient, rawArgs: unknown, signal?: AbortSignal): Promise<JsonRecord>;
}

const SUBJECT_TYPE = z
  .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(6)])
  .describe('作品类型：1=书籍, 2=动画, 3=音乐, 4=游戏, 6=三次元');

const CAREER_ENUM = z.enum(['producer', 'mangaka', 'artist', 'seiyu', 'writer', 'illustrator', 'actor']);

/** 按契约校验参数；失败转成统一的输入错误，不回显原始值。 */
function parseArgs<S extends z.ZodRawShape>(schema: S, raw: unknown): z.infer<z.ZodObject<S>> {
  const parsed = z.object(schema).safeParse(raw ?? {});
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const path = issue === undefined ? '' : issue.path.join('.');
  throw new BangumiError('INVALID_INPUT', `参数${path ? ` ${path} ` : ''}无效：${issue?.message ?? '不符合契约'}。`);
}

function rejectUnexpectedFields(contextLabel: string, fields: Record<string, unknown>, hint: string): void {
  const invalid = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key]) => key);
  if (invalid.length > 0) {
    throw new BangumiError('INVALID_INPUT', `${contextLabel} 不支持参数：${invalid.join(', ')}。`, { hint });
  }
}

function searchTool(): BangumiTool {
  const schema = {
    target: z.enum(['subject', 'person', 'character']).describe('搜索目标类型：subject(作品) / person(人物/公司) / character(角色)'),
    keyword: z.string().max(300).describe('搜索关键词（target=subject 时可为空字符串以纯条件筛选；person/character 必填非空）'),
    subject_type: SUBJECT_TYPE.optional().describe('仅 target=subject 可用'),
    sort: z
      .enum(['match', 'heat', 'rank', 'score'])
      .optional()
      .describe('仅 target=subject 可用，默认 match：match(相关度)/heat(热度)/rank(排名)/score(评分)'),
    tags: z.array(z.string().min(1).max(100)).max(10).optional().describe('仅 target=subject 可用：用户标签（同时满足）'),
    meta_tags: z.array(z.string().min(1).max(100)).max(10).optional().describe('仅 target=subject 可用：公共元标签（支持 -标签 排除）'),
    rating_min: z.number().min(0).max(10).optional().describe('仅 target=subject 可用：最低评分'),
    rating_max: z.number().min(0).max(10).optional().describe('仅 target=subject 可用：最高评分'),
    rating_count_min: z.number().int().min(0).optional().describe('仅 target=subject 可用：最少评分人数'),
    rating_count_max: z.number().int().min(0).optional().describe('仅 target=subject 可用：最多评分人数'),
    rank_min: z.number().int().min(1).optional().describe('仅 target=subject 可用：排名起始（>=1）'),
    rank_max: z.number().int().min(1).optional().describe('仅 target=subject 可用：排名上限'),
    air_date_min: z.string().optional().describe('仅 target=subject 可用：发售/放送起始日期（YYYY-MM-DD）'),
    air_date_max: z.string().optional().describe('仅 target=subject 可用：发售/放送截止日期（YYYY-MM-DD）'),
    career: z
      .array(CAREER_ENUM)
      .max(7)
      .optional()
      .describe('仅 target=person 可用：职业筛选（producer/mangaka/artist/seiyu/writer/illustrator/actor）'),
    limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
    offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
  } as const;
  return {
    name: 'search',
    description:
      '按关键词搜索 Bangumi 作品（subject）、现实人物/公司（person）或虚构角色（character）。匿名公开模式不包含 NSFW（R18）条目。',
    inputSchema: schema,
    async execute(client, rawArgs, signal) {
      const args = parseArgs(schema, rawArgs);
      if (args.target === 'subject') {
        rejectUnexpectedFields('search(target="subject")', { career: args.career }, '若需按职业搜索人物/声优，请将 target 设为 "person"。');
        return handleSearchSubjects(
          client,
          {
            keyword: args.keyword,
            subject_type: args.subject_type,
            sort: args.sort ?? 'match',
            tags: args.tags,
            meta_tags: args.meta_tags,
            rating_min: args.rating_min,
            rating_max: args.rating_max,
            rating_count_min: args.rating_count_min,
            rating_count_max: args.rating_count_max,
            rank_min: args.rank_min,
            rank_max: args.rank_max,
            air_date_min: args.air_date_min,
            air_date_max: args.air_date_max,
            limit: args.limit,
            offset: args.offset,
          },
          signal,
        );
      }
      if (!args.keyword.trim()) {
        throw new BangumiError('INVALID_INPUT', `search(target="${args.target}") 需要非空 keyword。`);
      }
      const subjectOnlyFields = {
        subject_type: args.subject_type,
        sort: args.sort,
        tags: args.tags,
        meta_tags: args.meta_tags,
        rating_min: args.rating_min,
        rating_max: args.rating_max,
        rating_count_min: args.rating_count_min,
        rating_count_max: args.rating_count_max,
        rank_min: args.rank_min,
        rank_max: args.rank_max,
        air_date_min: args.air_date_min,
        air_date_max: args.air_date_max,
      };
      if (args.target === 'person') {
        rejectUnexpectedFields('search(target="person")', subjectOnlyFields, '人物搜索仅支持 keyword、career、limit、offset。');
        return handleSearchPersons(
          client,
          { keyword: args.keyword.trim(), career: args.career, limit: args.limit, offset: args.offset },
          signal,
        );
      }
      rejectUnexpectedFields(
        'search(target="character")',
        { ...subjectOnlyFields, career: args.career },
        '角色搜索仅支持 keyword、limit、offset。',
      );
      return handleSearchCharacters(
        client,
        { keyword: args.keyword.trim(), limit: args.limit, offset: args.offset },
        signal,
      );
    },
  };
}

function browseTool(): BangumiTool {
  const schema = {
    mode: z.enum(['calendar', 'catalog']).describe('浏览模式：calendar(当季每日放送) / catalog(按分类/年月/排行浏览)'),
    weekday: z.number().int().min(1).max(7).optional().describe('仅 mode=calendar 可用：星期几（1=周一 … 7=周日）'),
    subject_type: SUBJECT_TYPE.optional().describe('仅 mode=catalog 必填：1书籍/2动画/3音乐/4游戏/6三次元'),
    cat: z
      .number()
      .int()
      .optional()
      .describe(
        '仅 mode=catalog 可用：书籍(1001漫画/1002小说/1003画集/0其他)；动画(1TV/2OVA/3剧场版/5WEB/0其他)；游戏(4001游戏/4002软件/4003扩展包/4005桌游/0其他)；三次元(1日剧/2欧美剧/3华语剧/6001电视剧/6002电影/6003演出/6004综艺/0其他)',
      ),
    series: z.boolean().optional().describe('仅 mode=catalog 且书籍有效：是否仅看系列主条目'),
    platform: z.string().max(50).optional().describe('仅 mode=catalog 且游戏有效：平台（如 PC/Switch/PS5）'),
    sort: z.enum(['date', 'rank']).optional().describe('仅 mode=catalog 可用，默认 rank：date(日期) / rank(排名)'),
    year: z.number().int().min(1800).max(2200).optional().describe('仅 mode=catalog 可用：年份'),
    month: z.number().int().min(1).max(12).optional().describe('仅 mode=catalog 可用：月份（需配合 year）'),
    limit: z.number().int().min(1).max(50).default(20).describe('每页条数（mode=calendar 时表示每天最多条数），默认 20'),
    offset: z.number().int().min(0).max(10000).optional().describe('仅 mode=catalog 可用：分页偏移量，默认 0'),
  } as const;
  return {
    name: 'browse',
    description:
      '无关键词发现 Bangumi 条目：mode="calendar" 查看当季每日放送表；mode="catalog" 按作品类型、分类、年月、平台和排行浏览列表。',
    inputSchema: schema,
    async execute(client, rawArgs, signal) {
      const args = parseArgs(schema, rawArgs);
      if (args.mode === 'calendar') {
        rejectUnexpectedFields(
          'browse(mode="calendar")',
          {
            subject_type: args.subject_type,
            cat: args.cat,
            series: args.series,
            platform: args.platform,
            sort: args.sort,
            year: args.year,
            month: args.month,
            offset: args.offset,
          },
          '每日放送仅支持 weekday 和 limit；若需按分类/年月/排行浏览，请设 mode="catalog"。',
        );
        return handleGetCalendar(client, { weekday: args.weekday, limit_per_day: args.limit }, signal);
      }
      rejectUnexpectedFields('browse(mode="catalog")', { weekday: args.weekday }, 'weekday 仅用于 mode="calendar" 每日放送。');
      if (args.subject_type === undefined) {
        throw new BangumiError('INVALID_INPUT', 'browse(mode="catalog") 必须提供 subject_type（1书籍/2动画/3音乐/4游戏/6三次元）。');
      }
      return handleBrowseSubjects(
        client,
        {
          subject_type: args.subject_type,
          cat: args.cat,
          series: args.series,
          platform: args.platform,
          sort: args.sort ?? 'rank',
          year: args.year,
          month: args.month,
          limit: args.limit,
          offset: args.offset ?? 0,
        },
        signal,
      );
    },
  };
}

function detailsTool(): BangumiTool {
  const schema = {
    entity: z.enum(['subject', 'person', 'character', 'episode']).describe('实体类型'),
    id: z.number().int().min(1).describe('Bangumi 实体 ID（须先通过查询确认，禁止编造）'),
    include: z
      .array(z.enum(['summary', 'infobox', 'tagStats', 'ratingDistribution']))
      .optional()
      .describe(
        '按需返回的详细字段组，默认 ["summary"]：subject 支持全部 4 项；person/character 支持 summary、infobox；episode 支持 summary（对应单集简介）或空数组',
      ),
    max_text_chars: z.number().int().min(100).max(10000).default(1500).describe('简介/描述最大字符数，默认 1500'),
  } as const;
  return {
    name: 'get_details',
    description:
      '按实体类型和明确 ID 读取详细资料：支持作品（subject）、人物/公司（person）、角色（character）与单章节（episode）。',
    inputSchema: schema,
    async execute(client, rawArgs, signal) {
      const args = parseArgs(schema, rawArgs);
      const include = args.include ?? ['summary'];
      if (args.entity === 'subject') {
        return handleGetSubject(
          client,
          { subject_id: args.id, include, max_summary_chars: args.max_text_chars },
          signal,
        );
      }
      if (args.entity === 'person' || args.entity === 'character') {
        const unsupported = include.filter((item) => item !== 'summary' && item !== 'infobox');
        if (unsupported.length > 0) {
          throw new BangumiError('INVALID_INPUT', `get_details(entity="${args.entity}") 的 include 不支持：${unsupported.join(', ')}。`, {
            hint: 'person 与 character 仅支持 include 中的 "summary" 与 "infobox"。',
          });
        }
        const filtered = include as ('summary' | 'infobox')[];
        return args.entity === 'person'
          ? handleGetPerson(client, { person_id: args.id, include: filtered, max_summary_chars: args.max_text_chars }, signal)
          : handleGetCharacter(
              client,
              { character_id: args.id, include: filtered, max_summary_chars: args.max_text_chars },
              signal,
            );
      }
      const unsupported = include.filter((item) => item !== 'summary');
      if (unsupported.length > 0) {
        throw new BangumiError('INVALID_INPUT', `get_details(entity="episode") 的 include 不支持：${unsupported.join(', ')}。`, {
          hint: 'episode 仅支持 include=["summary"]（返回单集简介）或 include=[]。',
        });
      }
      return handleGetEpisode(
        client,
        {
          episode_id: args.id,
          include_description: include.includes('summary'),
          max_description_chars: args.max_text_chars,
        },
        signal,
      );
    },
  };
}

function relationsTool(): BangumiTool {
  const schema = {
    source_type: z.enum(['subject', 'person']).describe('源实体类型：subject 或 person'),
    source_id: z.number().int().min(1).describe('源实体 ID'),
    kind: z
      .enum(['relations', 'characters', 'persons', 'episodes', 'subjects'])
      .describe('关系列表类型：subject 可选 relations/characters/persons/episodes；person 可选 subjects/characters'),
    filter_role: z
      .string()
      .max(50)
      .optional()
      .describe('可选，按关系/职位/角色定位过滤（如 "续集"、"主角"、"导演"、"动画制作"；kind=episodes 不可用）'),
    subject_type: SUBJECT_TYPE.optional().describe('仅 source_type=person 时可用：按作品类型筛选'),
    episode_type: z
      .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)])
      .optional()
      .describe('仅 source_type=subject 且 kind=episodes 可用：0正片/1SP/2OP/3ED/4预告/5MAD/6其他'),
    limit: z.number().int().min(1).max(100).default(30).describe('每页条数（1-100，默认 30）'),
    offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
  } as const;
  return {
    name: 'get_relations',
    description:
      '沿作品或人物查询关联列表。source_type="subject" 时 kind 可选 relations(关联作品)/characters(角色与声优)/persons(制作人员Staff)/episodes(章节列表)；source_type="person" 时 kind 可选 subjects(参与制作作品)/characters(配音/出演角色)。',
    inputSchema: schema,
    async execute(client, rawArgs, signal) {
      const args = parseArgs(schema, rawArgs);
      if (args.source_type === 'subject') {
        if (args.kind === 'subjects') {
          throw new BangumiError('INVALID_INPUT', 'source_type="subject" 不支持 kind="subjects"。', {
            hint: '查作品的关联作品请使用 kind="relations"。',
          });
        }
        if (args.kind === 'episodes') {
          rejectUnexpectedFields(
            'get_relations(subject, episodes)',
            { filter_role: args.filter_role, subject_type: args.subject_type },
            '查章节列表仅支持 episode_type、limit、offset。',
          );
          return handleGetEpisodes(
            client,
            { subject_id: args.source_id, episode_type: args.episode_type, limit: args.limit, offset: args.offset },
            signal,
          );
        }
        rejectUnexpectedFields(
          `get_relations(subject, ${args.kind})`,
          { subject_type: args.subject_type, episode_type: args.episode_type },
          '作品关联/角色/制作人员查询支持 filter_role、limit、offset。',
        );
        if (args.kind === 'relations') {
          return handleGetSubjectRelations(
            client,
            { subject_id: args.source_id, relation: args.filter_role, limit: args.limit, offset: args.offset },
            signal,
          );
        }
        if (args.kind === 'characters') {
          return handleGetSubjectCharacters(
            client,
            { subject_id: args.source_id, relation: args.filter_role, limit: args.limit, offset: args.offset },
            signal,
          );
        }
        return handleGetSubjectPersons(
          client,
          { subject_id: args.source_id, relation: args.filter_role, limit: args.limit, offset: args.offset },
          signal,
        );
      }
      if (args.kind !== 'subjects' && args.kind !== 'characters') {
        throw new BangumiError('INVALID_INPUT', `source_type="person" 不支持 kind="${args.kind}"。`, {
          hint: '人物查询仅支持 kind="subjects"（制作参与作品）或 kind="characters"（配音/出演角色）。',
        });
      }
      rejectUnexpectedFields(
        `get_relations(person, ${args.kind})`,
        { episode_type: args.episode_type },
        '人物关联查询支持 filter_role、subject_type、limit、offset。',
      );
      return args.kind === 'subjects'
        ? handleGetPersonSubjects(
            client,
            { person_id: args.source_id, subject_type: args.subject_type, staff: args.filter_role, limit: args.limit, offset: args.offset },
            signal,
          )
        : handleGetPersonCharacters(
            client,
            { person_id: args.source_id, subject_type: args.subject_type, staff: args.filter_role, limit: args.limit, offset: args.offset },
            signal,
          );
    },
  };
}

function commentsTool(): BangumiTool {
  const schema = {
    subject_id: z.number().int().min(1).describe('Bangumi 作品 ID'),
    limit: z.number().int().min(1).max(20).default(10).describe('每页返回条数（1-20，默认 10）'),
    offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
    max_comment_chars: z.number().int().min(50).max(2000).default(400).describe('单条吐槽最大字符数，默认 400'),
  } as const;
  return {
    name: 'get_subject_comments',
    description: '获取 Bangumi 作品的公开用户吐槽/短评（来自 next.bgm.tv/p1 社区接口，已清洗 BBCode，用于了解大众评价与口碑）。',
    inputSchema: schema,
    async execute(client, rawArgs, signal) {
      const args = parseArgs(schema, rawArgs);
      return handleGetSubjectComments(client, args, signal);
    },
  };
}

function userCollectionsTool(): BangumiTool {
  const schema = {
    username: z
      .string()
      .max(100)
      .describe('Bangumi 公开用户名（仅字母/数字/下划线）或数字 UID；匿名模式不支持 "-"'),
    subject_type: SUBJECT_TYPE.optional(),
    collection_type: z
      .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
      .optional()
      .describe('收藏状态：1=想看/读/听/玩, 2=看过/读/听/玩, 3=在看/读/听/玩, 4=搁置, 5=抛弃'),
    limit: z.number().int().min(1).max(50).default(20).describe('每页条数（1-50，默认 20）'),
    offset: z.number().int().min(0).max(10000).default(0).describe('分页偏移量，默认 0'),
  } as const;
  return {
    name: 'get_user_collections',
    description: '查询指定 Bangumi 用户名的公开作品收藏列表（无需登录，仅返回该用户公开可见的收藏）。',
    inputSchema: schema,
    async execute(client, rawArgs, signal) {
      const args = parseArgs(schema, rawArgs);
      return handleGetUserCollections(client, args, signal);
    },
  };
}

/** 目录顺序即模型看到的声明顺序。 */
export const BANGUMI_TOOLS: readonly BangumiTool[] = [
  searchTool(),
  browseTool(),
  detailsTool(),
  relationsTool(),
  commentsTool(),
  userCollectionsTool(),
];

/** 面向模型的全局路由说明，与工具声明一起注入。 */
export const BANGUMI_INSTRUCTIONS = `Bangumi 公开只读查询服务（6 个聚合工具，无需登录）。速查路由：
- 关键词找作品/人物/角色：search(target="subject"|"person"|"character")
- 当季放送表 / 分类年月排行：browse(mode="calendar"|"catalog")
- 按 ID 看详情：get_details(entity="subject"|"person"|"character"|"episode", id, include?)
- 查关联列表：get_relations(source_type="subject", kind="relations"|"characters"|"persons"|"episodes") 或 get_relations(source_type="person", kind="subjects"|"characters")
- 查口碑吐槽：get_subject_comments(subject_id)；查公开收藏：get_user_collections(username)
规则：
1. 传任何 ID 前必须先通过 search / browse / get_relations 确认，禁止编造。
2. 搜索接口的 page.total 为 estimated（估计值），不可称为全站精确数量；续页请沿 page.nextOffset 调用。
3. 匿名公开模式不含 NSFW（R18）条目与私密收藏；若遇 404，需如实说明可能是 ID 不存在或受匿名 NSFW 限制。
4. get_details 默认仅返 summary；查制作信息/标签统计/评分分布请在 include 显式加 infobox / tagStats / ratingDistribution。
5. 本服务仅支持只读查询，不支持写入或修改收藏。`;
