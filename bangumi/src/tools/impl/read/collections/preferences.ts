/**
 * 公开收藏本地统计
 *
 * 职责：从已扫描条目提取评分、状态、标签和代表作。
 * 边界：不访问网络，未评分不计入均分。
 */
import type { ToolResultOf, UserCollection } from '@bgm/contract';

type Preferences = NonNullable<ToolResultOf<'user_collections'>['preferences']>;

/** 汇总标签与高低分，保留少量代表作供推荐引用。 */
export function summarizeCollections(rows: UserCollection[]) {
  const tags = new Map<string, Preferences['tags'][number]>();
  const statusCounts: Record<string, number> = {};
  let sum = 0;
  const rated: UserCollection[] = [];
  const watching: UserCollection[] = [];
  for (const row of rows) {
    const status = String(row.collectionStatus);
    statusCounts[status] = (statusCounts[status] ?? 0) + 1;
    if (row.collectionStatus === 3) watching.push(row);
    const score = row.personalRating ?? 0;
    if (score > 0) {
      rated.push(row);
      sum += score;
    }
    const subject = row.subject;
    const labels = 'name' in subject ? [...(subject.tags ?? []), ...(subject.metaTags ?? [])] : [];
    for (const tag of new Set([...labels, ...(row.personalTags ?? [])])) {
      if (/^(?:\d{4}(?:年\d+月)?|TV|日本|动画)$/u.test(tag)) continue;
      const stat = tags.get(tag) ?? { tag, count: 0, high: 0, low: 0 };
      stat.count++;
      if (score >= 8) stat.high++;
      if (score > 0 && score <= 5) stat.low++;
      tags.set(tag, stat);
    }
  }
  rated.sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0));
  const ranked = [...tags.values()];
  const high = ranked.sort((a, b) => b.high - a.high || b.count - a.count).slice(0, 10);
  const low = ranked
    .filter(t => t.low > 0)
    .sort((a, b) => b.low - a.low)
    .slice(0, 4);
  const recent = watching.slice(0, 4);
  const preferences: Preferences = {
    rated: rated.length,
    average: rated.length ? Math.round((sum * 100) / rated.length) / 100 : null,
    statusCounts,
    tags: [...new Set([...high, ...low])],
    watching: recent.flatMap(row => (row.subjectId === null ? [] : [row.subjectId]))
  };
  const examples = rated.length
    ? [...rated.slice(0, 6), ...rated.filter(r => (r.personalRating ?? 0) <= 5).slice(-2)]
    : rows.slice(0, 6);
  return { preferences, data: [...new Set([...examples, ...recent])] };
}
