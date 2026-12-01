/**
 * 实验室载荷原语
 *
 * 职责：提供对象收窄与示例深拷贝。
 * 边界：不做字段校验与降级。
 */

/** 判断是否为普通对象 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 深拷贝一份示例载荷 */
export function cloneSample(sample: unknown): unknown {
  return structuredClone(sample);
}
