/**
 * 作品条目映射
 *
 * 职责：把作品摘要投影成作品卡片条目。
 * 边界：只做字段搬运，不选排布、不判空。
 */
import type { SubjectSummary } from '@bgm/contract';

import type { SubjectCardItem } from '../types';

/** 不超过这个数出卡片墙 */
const CARD_LIMIT = 4;

/** 作品摘要投影成卡片条目 */
export function subjectCardItems(items: readonly SubjectSummary[]): SubjectCardItem[] {
  return items.map(item => ({
    id: item.id,
    name: item.name,
    nameCn: item.nameCn,
    image: item.image,
    url: item.url,
    score: item.score,
    rank: item.rank
  }));
}

/** 按条数选卡片墙或清单行 */
export function subjectLayout(count: number): 'cards' | 'rows' {
  return count <= CARD_LIMIT ? 'cards' : 'rows';
}
