/**
 * 工具契约与结果提示披露
 *
 * 职责：工具执行成功后，把契约段与命中的动态段追加到结果文本末尾。
 * 边界：只改结果文本；文案在 src/prompt，注册在 factory。
 */
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { PromptNoteRule, PromptSection } from '../../contract/prompt.js';
import { renderPromptSection } from '../../text/index.js';

/** 取普通对象，非对象给空对象 */
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** 取 `a.b.c` 形式的嵌套字段；任一段缺失即 undefined */
function valueAt(source: Record<string, unknown>, path: string): unknown {
  let current: unknown = source;
  for (const segment of path.split('.')) {
    if (current === null || typeof current !== 'object' || Array.isArray(current)) return undefined;
    const holder = current as Record<string, unknown>;
    if (!(segment in holder)) return undefined;
    current = holder[segment];
  }
  return current;
}

/** 命中工具与 when 条件的动态段；正文为空的不渲染 */
function noteSections(notes: readonly PromptNoteRule[], toolName: string, payload: Record<string, unknown>): string[] {
  return notes
    .filter((rule) => rule.tool === toolName && valueAt(payload, rule.when.field) === rule.when.equals)
    .map((rule) => ({ tag: rule.tag, text: rule.text(payload) }))
    .filter((section) => section.text !== '')
    .map((section) => renderPromptSection(section));
}

/** 安装披露钩子：成功结果附带契约与动态段，失败与未知工具保持原样。 */
export function installToolPromptDisclosure(
  pi: ExtensionAPI,
  prompts: Readonly<Record<string, PromptSection>>,
  notes: readonly PromptNoteRule[] = [],
): void {
  pi.on('tool_result', (event) => {
    if (event.isError) return;
    const section = prompts[event.toolName];
    const contract = section === undefined ? '' : renderPromptSection(section);
    const payload = record(record(event.details)['value']);
    const suffix = [contract, ...noteSections(notes, event.toolName, payload)]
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
