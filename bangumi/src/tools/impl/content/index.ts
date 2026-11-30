/**
 * 内容展示工具
 *
 * 职责：为每种内容卡片生成一个独立的展示工具。
 * 边界：只做展示；字段、校验与场景文案由 content 契约给。
 */
import type { BangumiTool } from '../../../utils/contract/tool.js';
import { CONTENT_KINDS, CONTENT_SPECS, type ContentKind } from '../../../utils/generated/index.js';
import { BangumiError } from '../../../utils/bangumi/index.js';
import { defineTool } from '../../lib/contract.js';

/** 单张卡片载荷上限 */
const MAX_CARD_CHARS = 64 * 1024;

/** 链接列表上限 */
const MAX_LINKS = 8;

/** 判断是否为普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** 进度卡：current 必须与唯一的当前章节一致 */
function validateProgress(props: unknown): void {
  const data = props as { current?: unknown; episodes?: unknown };
  if (typeof data.current !== 'number' || !Array.isArray(data.episodes)) return;
  const currentEpisodes = data.episodes.filter(
    (episode): episode is Record<string, unknown> => isRecord(episode) && episode.state === 'current',
  );
  if (currentEpisodes.length !== 1) {
    throw new BangumiError('INVALID_INPUT', 'progress_view 的 episodes 必须恰好有一个 state="current" 的章节。');
  }
  const label = currentEpisodes[0]?.label;
  const parsed = typeof label === 'string' ? Number(label) : Number.NaN;
  if (Number.isFinite(parsed) && parsed !== data.current) {
    throw new BangumiError(
      'INVALID_INPUT',
      `progress_view 的 current=${data.current} 与 episodes 中当前章节 label=${String(label)} 不一致。`,
      { hint: '两者只能表示同一集；不一致时请只保留一种进度表达。' },
    );
  }
}

/** 链接列表：超过上限直接拒绝 */
function validateLinks(props: unknown): void {
  const links = (props as { links?: unknown }).links;
  if (Array.isArray(links) && links.length > MAX_LINKS) {
    throw new BangumiError('INVALID_INPUT', `链接列表一次最多 ${MAX_LINKS} 条，当前 ${links.length} 条。`, {
      hint: '只保留用户要的层级（例如条目页、角色页、制作人员页），不要逐个人物展开。',
    });
  }
}

/** 按卡片类型做额外校验 */
function validateProps(kind: ContentKind, props: unknown): void {
  if (kind === 'ProgressView') validateProgress(props);
  if (kind === 'LinkList') validateLinks(props);
}

/** 一个工具的必填字段摘要 */
function requiredFields(spec: (typeof CONTENT_SPECS)[keyof typeof CONTENT_SPECS]): string {
  return spec.fields
    .filter(field => field.required)
    .map(field => `${field.key}（${field.hint}）`)
    .join('，') || '无';
}

/** 一个工具的描述：场景 → props 字段 → 规则 */
function descriptionOf(spec: (typeof CONTENT_SPECS)[keyof typeof CONTENT_SPECS]): string {
  const target = spec.root === 'array'
    ? '参数 props 是数组，每项必填字段'
    : '参数 props 的必填字段';
  return [
    spec.usage,
    `${target}：${requiredFields(spec)}。`,
    '数据必须来自本轮工具结果或上下文，禁止编造；调用前用不超过 40 字的结论说明，不复述卡片字段，调用后本步不要再写正文。',
  ].join('\n');
}

/** 一种卡片一个工具 */
export const CONTENT_TOOLS: readonly BangumiTool[] = CONTENT_KINDS.map(kind => {
  const spec = CONTENT_SPECS[kind];
  return defineTool({
    name: spec.toolName,
    description: descriptionOf(spec),
    presentation: {
      title: spec.title,
      family: 'tools',
      summaryKeys: [],
      group: 'display',
      contentResult: true,
      contentKind: kind,
    },
    terminate: true,
    input: { props: spec.schema },
    async execute(_client, args) {
      const props = (args as { props: unknown }).props;
      if (props === undefined) {
        throw new BangumiError('INVALID_INPUT', '缺少卡片载荷 props。');
      }
      if (JSON.stringify(props).length > MAX_CARD_CHARS) {
        throw new BangumiError(
          'INVALID_INPUT',
          `卡片数据超过 ${MAX_CARD_CHARS} 字符上限，请减少条目后重试。`,
        );
      }
      validateProps(kind, props);
      return { props };
    },
  });
});
