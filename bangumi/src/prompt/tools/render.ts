/**
 * 工具契约渲染
 *
 * 职责：把契约对象与工具声明的结果种类渲染成一段 <xxx_contract> 正文。
 * 边界：只拼接与排版；口径文案在 tools/<工具>.ts，披露在 utils/agent/extension。
 */
import { RESULT_SPECS, type ToolResultKind } from '@bgm/contract';
import type { PromptSection, ToolContract } from '../../utils/contract/prompt.js';

/** 结果清单：中文名后括注默认展示意图，按工具声明顺序；没有结果种类时说明是本地数据 */
function outcomeList(kinds: readonly ToolResultKind[]): string {
  if (kinds.length === 0) return '本机订阅数据（无对应卡片）';
  return kinds
    .map((kind) => `${RESULT_SPECS[kind].label}（${RESULT_SPECS[kind].intent ?? '无对应卡片'}）`)
    .join('、');
}

/** 渲染一段工具契约：首句列结果，随后是口径与示例。 */
export function renderToolContract(
  name: string,
  contract: ToolContract,
  kinds: readonly ToolResultKind[],
): PromptSection {
  const lines = [
    `${name} 返回${outcomeList(kinds)}。`,
    '口径：',
    ...contract.readings.map((reading) => `- ${reading}`),
    `示例：${JSON.stringify(contract.example)}`,
  ];
  return { tag: contract.tag, text: lines.join('\n') };
}
