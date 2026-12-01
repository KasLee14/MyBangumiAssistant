/**
 * 工具契约与分页提示披露
 *
 * 职责：工具执行成功后，把契约与本次取回提示追加到结果文本末尾。
 * 边界：只改结果文本；契约文案在 src/prompt，注册在 factory。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { PromptSection } from '../../contract/prompt.js';
import { renderPromptSection } from '../../text/index.js';

/** 取普通对象，非对象给空对象 */
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** 生成 search 未取回条目的提示 */
function unviewedNote(toolName: string, details: unknown): string {
  if (toolName !== 'search') return '';
  const value = record(record(details)['value']);
  const page = record(value['page']);
  const returned = page['returnedCount'];
  if (page['hasMore'] !== true || typeof returned !== 'number' || !Number.isFinite(returned)) return '';
  return `本次只返回 ${returned} 条；其余条目未查看，不要推断其类型或内容。`;
}

/** 安装披露钩子：成功结果附带契约，失败与未知工具保持原样。 */
export function installToolPromptDisclosure(
  pi: ExtensionAPI,
  prompts: Readonly<Record<string, PromptSection>>,
): void {
  pi.on('tool_result', (event) => {
    if (event.isError) return;
    const section = prompts[event.toolName];
    const contract = section === undefined ? '' : renderPromptSection(section);
    const note = unviewedNote(event.toolName, event.details);
    const suffix = [
      contract,
      note === '' ? '' : renderPromptSection({ tag: 'search_page_note', text: note }),
    ]
      .filter((part) => part !== '')
      .join('\n');
    if (suffix === '') return;
    const content = [...event.content];
    const last = content.at(-1);
    if (last !== undefined && last.type === 'text') {
      content[content.length - 1] = { type: 'text', text: `${last.text}\n\n${suffix}` };
    } else {
      content.push({ type: 'text', text: suffix });
    }
    // 只替换 content 会让 Pi 丢掉 structuredContent，必须显式回传。
    return {
      content,
      details: event.details,
      ...(event.structuredContent === undefined ? {} : { structuredContent: event.structuredContent }),
    };
  });
}
