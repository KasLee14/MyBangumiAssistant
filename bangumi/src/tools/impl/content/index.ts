/**
 * 内容展示工具
 *
 * 职责：为每种内容卡片生成一个独立的展示工具。
 * 边界：只做展示；字段、校验与场景文案由 content 契约给。
 */
import type { BangumiTool } from '../../../utils/contract/tool.js';
import { CONTENT_KINDS, CONTENT_SPECS } from '../../../utils/generated/index.js';
import { BangumiError } from '../../../utils/bangumi/index.js';
import { defineTool } from '../../lib/contract.js';

/** 单张卡片载荷上限 */
const MAX_CARD_CHARS = 64 * 1024;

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
    '数据必须来自本轮工具结果或上下文，禁止编造；调用前用一句话说明，调用后本步不要再写正文。',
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
      return { props };
    },
  });
});
