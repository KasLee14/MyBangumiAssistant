/**
 * 档案资料行
 *
 * 职责：把详情载荷的资料拼成档案资料行与简介提示。
 * 边界：只做字段搬运与去重，不渲染结构。
 */
import type { Bio, CharacterDetails, InfoboxItem, PersonDetails } from '@bgm/contract';

import { countText } from '../../../format';

/** 资料前 N 行的上限 */
const INFOBOX_LIMIT = 10;

/** 生日文本，缺失部分省略 */
export function birthText(bio: Bio): string | null {
  const parts = [bio.birthYear, bio.birthMonth, bio.birthDay].filter(
    (value): value is number => value !== null
  );
  return parts.length === 0 ? null : parts.join(' / ');
}

/** 资料行：infobox 前 N 行再加 bio 去重 */
export function profileRows(
  item: PersonDetails | CharacterDetails,
  extra: readonly (readonly [string, InfoboxItem['value'] | null])[]
): (readonly [string, InfoboxItem['value'] | null])[] {
  const rows: (readonly [string, InfoboxItem['value'] | null])[] = (item.infobox ?? [])
    .slice(0, INFOBOX_LIMIT)
    .map(entry => [entry.key, entry.value] as const);
  const seen = new Set(rows.map(row => row[0]));
  for (const row of extra) {
    if (row[1] === null) continue;
    if (seen.has(row[0])) continue;
    rows.push(row);
  }
  return rows;
}

/** 截断提示 */
export function summaryNote(item: PersonDetails | CharacterDetails): string | null {
  if (item.summaryTruncated !== true) return null;
  return `已截断（原文 ${countText(item.summaryTotalChars) ?? '未知'} 字）`;
}
