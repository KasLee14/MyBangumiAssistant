/**
 * 参数 schema 摊平
 *
 * 职责：把工具参数的 JSON Schema 摊成可读的参数行。
 * 边界：只读 properties 与 required，不解释业务含义。
 */
import type { ToolParametersView } from '../../../types/protocol';
import type { ToolParameterRow } from '../types/toolParams';

/** 把未知值收窄成普通对象 */
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** 类型摘要：优先字面量与枚举，其次数组与引用 */
function typeLabel(schema: Record<string, unknown>): string {
  const constant = schema.const;
  if (constant !== undefined) return JSON.stringify(constant) ?? '未知';
  const values = schema.enum;
  if (Array.isArray(values))
    return values.map(value => JSON.stringify(value) ?? String(value)).join(' | ');
  const type = schema.type;
  if (typeof type === 'string') {
    if (type === 'array') {
      const item = typeLabel(record(schema.items));
      return item === '未知' ? 'array' : `array<${item}>`;
    }
    return type;
  }
  for (const key of ['anyOf', 'oneOf', 'allOf'] as const) {
    const members = schema[key];
    if (!Array.isArray(members)) continue;
    const labels = members
      .map(member => typeLabel(record(member)))
      .filter(label => label !== '未知');
    if (labels.length > 0) return labels.join(key === 'allOf' ? ' & ' : ' | ');
  }
  const ref = schema.$ref;
  if (typeof ref === 'string') return ref.split('/').at(-1) ?? ref;
  if (schema.properties !== undefined) return 'object';
  return '未知';
}

/** 默认值摘要：字符串保留引号，其余序列化 */
function defaultValueLabel(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  const json = JSON.stringify(value);
  if (json !== undefined) return json;
  return typeof value === 'function' || typeof value === 'symbol' ? String(value) : '未知';
}

/** 摊平一个工具的参数 */
export function schemaParams(parameters: ToolParametersView): ToolParameterRow[] {
  const root = record(parameters);
  const properties = record(root.properties);
  const required = new Set<string>();
  const requiredValues = root.required;
  if (Array.isArray(requiredValues)) {
    for (const value of requiredValues) if (typeof value === 'string') required.add(value);
  }
  return Object.entries(properties).map(([name, value]) => {
    const schema = record(value);
    const description = typeof schema.description === 'string' ? schema.description : '';
    const defaultValue = defaultValueLabel(schema.default);
    return {
      name,
      type: typeLabel(schema),
      required: required.has(name),
      description,
      ...(defaultValue === undefined ? {} : { defaultValue })
    };
  });
}
