/**
 * 提示词目录投影
 *
 * 职责：把入口注入的提示词事实投影成 /api/prompts 的只读视图。
 * 边界：只读声明，不渲染字符串、不执行工具。
 */
import type { PromptCatalogView } from '@bgm/contract';
import type { HostCapability } from '../contract/tool.js';

/** 动态段展示用的示例载荷：满足 search 分页条件 */
const NOTE_SAMPLE = { page: { hasMore: true, returnedCount: 20 } };

/** 提示词事实 → 浏览器视图 */
export function promptCatalogView(capability: HostCapability): PromptCatalogView {
  return {
    system: capability.promptSections.map((section, index) => ({
      order: index + 1,
      tag: section.tag,
      text: section.text,
      chars: [...section.text].length,
    })),
    tool: Object.entries(capability.toolPrompts).map(([tool, section]) => {
      const contract = capability.toolContracts[tool];
      return {
        tool,
        tag: section.tag,
        text: section.text,
        chars: [...section.text].length,
        readings: contract === undefined ? [] : [...contract.readings],
        display: contract === undefined ? '' : contract.display,
        example: contract === undefined ? '' : JSON.stringify(contract.example),
      };
    }),
    notes: capability.promptNotes.map((rule) => ({
      tag: rule.tag,
      tool: rule.tool,
      condition: rule.condition,
      sample: rule.text(NOTE_SAMPLE),
    })),
  };
}
