/**
 * AGE 标题匹配
 *
 * 职责：规范标题并判断候选是否唯一、可靠地等价。
 * 边界：只比较标题与年份；不查网络，不按顺序取首项。
 */
import { ageTitleOf, type AgeCandidate } from '@bgm/contract';

/** 规范化标题：NFKC、大小写、空白与等价符号 */
export function normalizeTitle(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘‚‛`´]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‐‑‒–—―−]/g, '-')
    .replace(/[・•‧･∙]/g, '·')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 比较键：在规范化基础上忽略空白差异 */
export function titleKey(value: string): string {
  return normalizeTitle(value).replace(/\s+/g, '');
}

/** 两个标题是否等价 */
export function sameTitle(left: string, right: string): boolean {
  const key = titleKey(left);
  return key !== '' && key === titleKey(right);
}

/** 年份是否明确冲突 */
function yearConflict(candidateYear: number | undefined, targetYear: number | null): boolean {
  if (candidateYear === undefined || targetYear === null) return false;
  return candidateYear !== targetYear;
}

/** 自动匹配：只有唯一等价且年份不冲突时返回候选 */
export function pickAutoCandidate(
  items: readonly AgeCandidate[],
  title: string,
  year: number | null
): AgeCandidate | null {
  if (titleKey(title) === '') return null;
  const eligible = items.filter(
    item => sameTitle(item.title, title) && !yearConflict(item.year, year)
  );
  return eligible.length === 1 ? eligible[0]! : null;
}

/** 当前有效标题：中文名优先，其次原名 */
export function effectiveTitle(nameCn: string, name: string): string {
  return ageTitleOf(nameCn, name);
}
