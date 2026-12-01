/**
 * 提示词段渲染
 *
 * 职责：把一段提示词渲染成 `<tag>正文</tag>`，并校验标签名。
 * 边界：只管标签与换行；只认结构，不依赖契约层。
 */

/** 渲染需要的两字段：与 PromptSection 结构一致，但不引入该依赖。 */
interface Section {
  /** 小写蛇形标签名 */
  readonly tag: string;
  /** 标签内正文 */
  readonly text: string;
}

/** 标签名规则与 Pi 的 section 名一致：小写字母开头，其后小写字母、数字或下划线。 */
const TAG_NAME = /^[a-z][a-z0-9_]*$/;

/** 渲染一段提示词；标签名不合法直接抛出。 */
export function renderPromptSection(section: Section): string {
  if (!TAG_NAME.test(section.tag)) {
    throw new Error(`提示词标签名不合法：${section.tag}`);
  }
  return `<${section.tag}>\n${section.text}\n</${section.tag}>`;
}

/** 按顺序渲染多段，段间空一行。 */
export function renderPromptSections(sections: readonly Section[]): string {
  return sections.map(renderPromptSection).join('\n\n');
}
