/**
 * get_releases 执行
 *
 * 职责：按 bgmId 走共享资源服务，映射集数、语言、格式与偏好顺序。
 * 边界：资源查询链在 utils/anibt 与 downloads；这里只筛选、标注与分页。
 */
import type * as z from 'zod';

import type {
  ReleasePreference,
  ReleasesResult,
  ResourceListView,
  SubscriptionRelease,
  ToolResultOf
} from '@bgm/contract';

import { fetchAnimeResources } from '../../../../utils/anibt/index.js';
import {
  buildPageMeta,
  formatSubjectSummary,
  type BangumiClient
} from '../../../../utils/bangumi/index.js';
import type { ToolDeps } from '../../../../utils/contract/tool.js';
import { flattenCandidates, optionsOf } from '../../../../utils/downloads/index.js';
import { schema } from './schema.js';

type Args = z.infer<z.ZodObject<typeof schema>>;

/** 标题里的字幕语言 */
const LANGUAGE_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/简繁日|简繁日双/i, '简繁日'],
  [/简日|简日双语/i, '简日'],
  [/繁日|繁日双语/i, '繁日'],
  [/简繁/i, '简繁'],
  [/简中|CHS/i, '简中'],
  [/繁中|CHT/i, '繁中'],
  [/简体/i, '简体'],
  [/繁体/i, '繁体'],
  [/RAW/i, 'RAW']
];

/** 标题里的容器格式 */
const FORMAT_PATTERN = /(?:^|[^A-Za-z])(MKV|MP4|AVI|WEBM|TS)(?![A-Za-z])/i;

/** 统一比较文本 */
function normalize(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, '');
}

/** 从标题识别字幕语言 */
export function languageOfTitle(title: string): string | null {
  for (const [pattern, label] of LANGUAGE_PATTERNS) {
    if (pattern.test(title)) return label;
  }
  return null;
}

/** 从标题识别容器格式 */
export function formatOfTitle(title: string): string | null {
  return FORMAT_PATTERN.exec(title)?.[1]?.toUpperCase() ?? null;
}

/** 判断资源是否命中偏好条件 */
function matchesPreference(release: SubscriptionRelease, preferred: ReleasePreference): boolean {
  if (
    preferred.resolution !== null &&
    normalize(release.resolution) !== normalize(preferred.resolution)
  )
    return false;
  if (
    preferred.groupName !== null &&
    normalize(release.groupName) !== normalize(preferred.groupName)
  )
    return false;
  if (preferred.subtitle !== null && release.subtitle !== preferred.subtitle) return false;
  if (preferred.language !== null) {
    const language = normalize(release.language ?? languageOfTitle(release.title));
    const wanted = normalize(preferred.language);
    if (language === '' || !language.includes(wanted)) return false;
  }
  return true;
}

/** 无服务时直接走 AniBT 并补出与 DownloadsService 相同的资源视图 */
async function fallbackResourceView(
  bgmId: number,
  signal?: AbortSignal
): Promise<ResourceListView> {
  const fetched = await fetchAnimeResources(bgmId, signal);
  const options = optionsOf(fetched);
  const releases = flattenCandidates(fetched).map(candidate => ({
    releaseId: candidate.release.releaseId,
    title: candidate.release.title,
    episode: candidate.release.episodeKey,
    episodeNumber: candidate.episodeNumber,
    size: candidate.release.size,
    magnet: candidate.release.magnet,
    groupName: candidate.groupName,
    resolution: candidate.release.resolution,
    subtitle: candidate.release.subtitle,
    publishedAt: candidate.release.publishedAt
  }));
  return {
    bgmId,
    state: fetched.state,
    releases,
    groups: options.groups,
    resolutions: options.resolutions,
    subtitles: options.subtitles,
    episodeRange: options.episodeRange,
    availableCount: options.availableCount,
    fetchedAt: Date.now()
  };
}

/** 保守地读作品元数据；失败时只留空字段 */
async function subjectMeta(
  client: BangumiClient,
  bgmId: number,
  deps: ToolDeps | undefined,
  signal?: AbortSignal
): Promise<{ name: string; nameCn: string; image: string | null; year: number | null }> {
  try {
    const raw = await client.v0(`/v0/subjects/${bgmId}`, { signal });
    const summary = formatSubjectSummary(raw);
    const year = summary.date === null ? null : Number.parseInt(summary.date.slice(0, 4), 10);
    return {
      name: summary.name,
      nameCn: summary.nameCn ?? '',
      image: summary.image ?? null,
      year: Number.isFinite(year) ? year : null
    };
  } catch {
    const item = deps?.services?.subscriptionsView().items.find(entry => entry.bgmId === bgmId);
    return {
      name: item?.name ?? '',
      nameCn: item?.nameCn ?? '',
      image: item?.image ?? null,
      year: null
    };
  }
}

export async function execute(
  client: BangumiClient,
  args: Args,
  signal?: AbortSignal,
  deps?: ToolDeps
): Promise<ToolResultOf<'releases'>> {
  const resources = deps?.services
    ? await deps.services.resourceView(args.bgmId)
    : await fallbackResourceView(args.bgmId, signal);
  const meta = await subjectMeta(client, args.bgmId, deps, signal);
  const preferred: ReleasePreference = {
    groupName: args.groupName ?? null,
    resolution: args.resolution ?? null,
    language: args.language ?? null,
    subtitle: args.subtitle ?? null
  };
  const all = resources.releases;
  const scoped =
    args.episode === undefined
      ? all
      : all.filter(release => release.episodeNumber === args.episode);
  const withFields = scoped.map(release => {
    const enriched: SubscriptionRelease = {
      ...release,
      language: release.language ?? languageOfTitle(release.title),
      format: release.format ?? formatOfTitle(release.title)
    };
    return { ...enriched, preferred: matchesPreference(enriched, preferred) };
  });
  const sorted = withFields.sort((left, right) => {
    const preference = Number(right.preferred === true) - Number(left.preferred === true);
    if (preference !== 0) return preference;
    return (right.publishedAt ?? 0) - (left.publishedAt ?? 0);
  });
  const releases = sorted.slice(0, args.limit);
  const matchedCount = sorted.filter(release => release.preferred === true).length;
  const state: ReleasesResult['state'] =
    resources.state !== 'ok'
      ? resources.state
      : args.episode !== undefined && sorted.length === 0
        ? 'no_match'
        : 'ok';
  const languages = [
    ...new Set(
      all
        .map(release => release.language ?? languageOfTitle(release.title))
        .filter((value): value is string => value !== null)
    )
  ].sort((left, right) => left.localeCompare(right));
  return {
    kind: 'releases',
    bgmId: args.bgmId,
    title:
      meta.nameCn.trim() !== ''
        ? meta.nameCn.trim()
        : meta.name.trim() !== ''
          ? meta.name.trim()
          : `#${args.bgmId}`,
    name: meta.name,
    nameCn: meta.nameCn,
    image: meta.image,
    year: meta.year,
    state,
    episode: args.episode ?? null,
    releases,
    groups: resources.groups,
    resolutions: resources.resolutions,
    subtitles: resources.subtitles,
    languages,
    episodeRange: resources.episodeRange,
    availableCount: resources.availableCount,
    versionCount: sorted.length,
    matchedCount,
    preferred,
    page: buildPageMeta({
      total: sorted.length,
      limit: args.limit,
      offset: 0,
      returnedCount: releases.length,
      totalKind: 'exact'
    }),
    fetchedAt: resources.fetchedAt
  };
}
