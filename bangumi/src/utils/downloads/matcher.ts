/**
 * 订阅资源匹配
 *
 * 职责：识别集数、按规则筛选并对同一集挑一个版本。
 * 边界：纯函数；拉资源与写记录在 service。
 */
import type {
  DownloadScope,
  SubscriptionDownloadConfig,
  SubscriptionDownloadRule,
  SubscriptionPreviewView,
  SubscriptionRelease
} from '@bgm/contract';

import { normalizeEpisodeNumber, seriesMapOf, type AnibtResources } from '../anibt/index.js';
import { infoHashOfMagnet } from './dedupe.js';
import type { DownloadCandidate, DownloadPlan, PlanContext } from './types.js';

/** 合集、特别篇等不参与自动下载的标记 */
const NON_EPISODE =
  /(?:合集|全集|全\s*\d+\s*[话話集]|(?:\b|\[|\()SP\d*(?:\b|\]|\))|OVA|OAD|特别篇|特別篇|剧场版|劇場版|Movie)/i;

/** 数字区间，例如 01-12 */
const EPISODE_RANGE_KEY = /^\d{1,4}\s*[-~～]\s*\d{1,4}$/;

/** 标题里的合集区间 */
const TITLE_RANGE =
  /(?:(?:\[|【|\(|（)\s*\d{1,4}\s*[-~～]\s*\d{1,4}|[|｜]\s*\d{1,4}\s*[-~～]\s*\d{1,4}|\d{1,4}\s*[-~～]\s*\d{1,4}\s*(?:\+|合集|全集|全))/;

/** 裸区间但排除 S03 - 11 这类单集写法 */
const BARE_RANGE = /\b\d{1,4}\s*[-~～]\s*\d{1,4}\b/;

/** 标题里的集数候选 */
const TITLE_PATTERNS: readonly RegExp[] = [
  /S\d{1,2}E(\d{1,4}(?:\.\d)?)/i,
  /第\s*(\d{1,4}(?:\.\d)?)\s*[话話集回]/,
  /\b(?:EP|E)\s*(\d{1,4}(?:\.\d)?)\b/i,
  /[-–—]\s*(\d{1,4}(?:\.\d)?)(?:v\d+)?\b/i,
  /(?:\[|【)(\d{1,4}(?:\.\d)?)(?:v\d+)?(?:[\]】]|\()/i,
  /\b(\d{1,4}(?:\.\d)?)\s*\(\d{1,4}\)/
];

/** 明确的分辨率写法 */
const RESOLUTION = /^(480p|540p|720p|1080p|1440p|2160p|4k|8k)$/i;

/** 合法的集数范围 */
function episodeNumber(value: number): number | null {
  return Number.isFinite(value) && value > 0 && value <= 9999 ? value : null;
}

/** 从 episodeKey 与标题识别集数；不可靠时返回 null */
export function parseEpisode(episodeKey: string | null, title: string): number | null {
  const key = (episodeKey ?? '').trim();
  if (key !== '') {
    if (EPISODE_RANGE_KEY.test(key) || NON_EPISODE.test(key)) return null;
    if (/^\d{1,4}(?:\.\d)?$/.test(key)) return episodeNumber(Number(key));
    return null;
  }
  if (NON_EPISODE.test(title) || TITLE_RANGE.test(title)) return null;
  const bare = BARE_RANGE.exec(title);
  if (bare !== null && title[bare.index - 1] !== 'S' && title[bare.index - 1] !== 's') return null;
  const found = new Set<number>();
  for (const pattern of TITLE_PATTERNS) {
    const match = pattern.exec(title);
    if (match?.[1] === undefined) continue;
    const value = episodeNumber(Number(match[1]));
    if (value !== null) found.add(value);
  }
  return found.size === 1 ? [...found][0]! : null;
}

/** 把 AniBT 分组摊平成候选 */
export function flattenCandidates(resources: AnibtResources): DownloadCandidate[] {
  const ranges = seriesMapOf(resources);
  return resources.groups.flatMap(group =>
    group.items.map(release => {
      const parsed = parseEpisode(release.episodeKey, release.title);
      return {
        release,
        groupName: group.name,
        groupSlug: group.slug,
        episodeNumber: parsed === null ? null : normalizeEpisodeNumber(parsed, ranges)
      };
    })
  );
}

/** 统一空白与大小写 */
function token(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** 分辨率统一写法 */
function resolution(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

/** 关键词拆成词表 */
function keywords(value: string): string[] {
  return value
    .split(/[,，、\s]+/)
    .map(item => item.trim().toLowerCase())
    .filter(item => item !== '');
}

/** 关键词过滤：包含词全命中、排除词一个都不能中 */
export function matchesKeywords(title: string, include: string, exclude: string): boolean {
  const lower = title.toLowerCase();
  if (!keywords(include).every(word => lower.includes(word))) return false;
  return !keywords(exclude).some(word => lower.includes(word));
}

/** 一条候选是否符合规则（不含下载范围） */
export function matchesRule(candidate: DownloadCandidate, rule: SubscriptionDownloadRule): boolean {
  if (rule.groupName !== null && token(candidate.groupName) !== token(rule.groupName)) return false;
  if (rule.resolution !== null) {
    if (candidate.release.resolution === null) return false;
    if (resolution(candidate.release.resolution) !== resolution(rule.resolution)) return false;
  }
  if (rule.subtitle !== null) {
    if ((candidate.release.subtitle ?? '').toUpperCase() !== rule.subtitle.toUpperCase())
      return false;
  }
  return matchesKeywords(candidate.release.title, rule.includeKeywords, rule.excludeKeywords);
}

/** 判断候选是否落在下载范围内 */
export function inScope(
  candidate: DownloadCandidate,
  config: SubscriptionDownloadConfig,
  releaseIds: ReadonlySet<string>
): boolean {
  const publishedAt = candidate.release.publishedAt;
  if (config.scope === 'from') {
    return (
      candidate.episodeNumber !== null && candidate.episodeNumber >= (config.startEpisode ?? 1)
    );
  }
  if (releaseIds.has(candidate.release.releaseId)) return false;
  if (config.baselineAt !== null && publishedAt !== null && publishedAt <= config.baselineAt) {
    return false;
  }
  return true;
}

/** 记录是否算已处理 */
function handled(record: { status: string }): boolean {
  return record.status !== 'failed';
}

/** 挑同一集里较新的版本 */
function better(left: DownloadCandidate, right: DownloadCandidate): boolean {
  const leftAt = left.release.publishedAt ?? 0;
  const rightAt = right.release.publishedAt ?? 0;
  if (leftAt !== rightAt) return leftAt > rightAt;
  return left.release.releaseId > right.release.releaseId;
}

/** 规划一次自动下载：一集只留一个版本 */
export function planDownloads(
  config: SubscriptionDownloadConfig,
  candidates: readonly DownloadCandidate[],
  context: PlanContext
): DownloadPlan {
  const scoped = candidates.filter(candidate => {
    if (candidate.episodeNumber === null) return false;
    if (context.ignoredReleaseIds.has(candidate.release.releaseId)) return false;
    if (!matchesRule(candidate, config)) return false;
    if (config.scope === 'latest' && context.firstRun) return true;
    return inScope(candidate, config, new Set(config.baselineReleaseIds));
  });
  if (config.scope === 'latest' && context.firstRun) {
    const latest = [...scoped].sort((left, right) => {
      const leftAt = left.release.publishedAt ?? 0;
      const rightAt = right.release.publishedAt ?? 0;
      return rightAt - leftAt;
    })[0];
    return {
      candidates: latest === undefined ? [] : [latest],
      initialized: latest !== undefined
    };
  }
  const matching = scoped;
  const takenReleases = new Set(context.records.filter(handled).map(record => record.releaseId));
  const takenEpisodes = new Set(
    context.records
      .filter(
        record => record.bgmId === context.bgmId && handled(record) && record.episodeNumber !== null
      )
      .map(record => record.episodeNumber ?? 0)
  );
  const byEpisode = new Map<number, DownloadCandidate>();
  for (const candidate of matching) {
    const episode = candidate.episodeNumber;
    if (episode === null) continue;
    if (takenReleases.has(candidate.release.releaseId)) continue;
    const hash =
      candidate.release.magnet === null ? null : infoHashOfMagnet(candidate.release.magnet);
    if (hash !== null && context.activeHashes.has(hash)) continue;
    if (takenEpisodes.has(episode)) continue;
    const current = byEpisode.get(episode);
    if (current === undefined || better(candidate, current)) byEpisode.set(episode, candidate);
  }
  const planned = [...byEpisode.values()].sort((left, right) => {
    const leftEpisode = left.episodeNumber ?? 0;
    const rightEpisode = right.episodeNumber ?? 0;
    if (leftEpisode !== rightEpisode) return leftEpisode - rightEpisode;
    return (left.release.publishedAt ?? 0) - (right.release.publishedAt ?? 0);
  });
  return { candidates: planned, initialized: matching.length > 0 };
}

/** 候选转订阅展示形状 */
export function releaseViewOf(candidate: DownloadCandidate): SubscriptionRelease {
  const release = candidate.release;
  return {
    releaseId: release.releaseId,
    title: release.title,
    episode: release.episodeKey,
    episodeNumber: candidate.episodeNumber,
    size: release.size,
    magnet: release.magnet,
    groupName: candidate.groupName,
    resolution: release.resolution,
    subtitle: release.subtitle,
    publishedAt: release.publishedAt
  };
}

/** 规则预览：按发布时间倒序，最多 12 条 */
export function previewReleases(
  resources: AnibtResources,
  rule: SubscriptionDownloadRule
): Pick<SubscriptionPreviewView, 'releases' | 'matched' | 'truncated'> {
  const matched = flattenCandidates(resources)
    .filter(candidate => matchesRule(candidate, rule))
    .filter(
      candidate =>
        rule.scope !== 'from' ||
        (candidate.episodeNumber !== null && candidate.episodeNumber >= (rule.startEpisode ?? 1))
    )
    .sort((left, right) => (right.release.publishedAt ?? 0) - (left.release.publishedAt ?? 0));
  return {
    releases: matched.slice(0, 12).map(releaseViewOf),
    matched: matched.length,
    truncated: matched.length > 12
  };
}

/** 弹窗选项：字幕组、分辨率、字幕类型与集数范围 */
export function optionsOf(resources: AnibtResources): {
  groups: { name: string; slug: string; count: number }[];
  resolutions: string[];
  subtitles: string[];
  episodeRange: { earliest: number | null; latest: number | null };
  availableCount: number;
} {
  const candidates = flattenCandidates(resources);
  const groups = resources.groups
    .filter(group => group.items.length > 0)
    .map(group => ({ name: group.name, slug: group.slug, count: group.items.length }));
  const resolutions = new Set<string>();
  const subtitles = new Set<string>();
  const episodes: number[] = [];
  for (const candidate of candidates) {
    if (candidate.release.resolution !== null && RESOLUTION.test(candidate.release.resolution))
      resolutions.add(candidate.release.resolution);
    if (candidate.release.subtitle !== null) subtitles.add(candidate.release.subtitle);
    if (candidate.episodeNumber !== null) episodes.push(candidate.episodeNumber);
  }
  return {
    groups,
    resolutions: [...resolutions].sort((left, right) => left.localeCompare(right)),
    subtitles: [...subtitles].sort((left, right) => left.localeCompare(right)),
    episodeRange: {
      earliest: episodes.length === 0 ? null : Math.min(...episodes),
      latest: episodes.length === 0 ? null : Math.max(...episodes)
    },
    availableCount: candidates.length
  };
}

/** 规则的范围文案；界面与提示共用 */
export function scopeLabel(scope: DownloadScope): string {
  return scope === 'future' ? '仅新集' : scope === 'latest' ? '最新一集起' : '指定集数起';
}
