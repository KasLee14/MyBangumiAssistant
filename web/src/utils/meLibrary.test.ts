/**
 * 海报墙投影断言
 *
 * 职责：断言收藏、订阅与记录到海报和资源分组的投影。
 * 边界：只比数据，不渲染组件。
 */
import { describe, expect, it } from 'vitest';

import type {
  DownloadRecord,
  MyCollectionItem,
  SubscriptionItem,
  SubscriptionRelease
} from '../types/protocol';
import {
  coverUrl,
  filterReleases,
  groupByEpisode,
  latestEpisodeOf,
  libraryTiles,
  matchesSubscription,
  pickEpisodeKey,
  sizeLabel,
  sortReleasesBySize,
  subscriptionSummary,
  titleOf,
  toneOf,
  yearLabel
} from './meLibrary';

/** 造一条收藏 */
function collectionOf(overrides: Partial<MyCollectionItem> = {}): MyCollectionItem {
  return {
    subjectId: 1,
    name: '葬送のフリーレン',
    nameCn: '葬送的芙莉莲',
    image: null,
    year: 2023,
    score: 8.4,
    updatedAt: null,
    comment: null,
    ...overrides
  };
}

/** 造一条资源 */
function releaseOf(overrides: Partial<SubscriptionRelease> = {}): SubscriptionRelease {
  return {
    releaseId: 'rel_1',
    title: '[组] 番剧 - 01',
    episode: '1',
    episodeNumber: 1,
    size: 1024 * 1024 * 600,
    magnet: null,
    groupName: '喵萌奶茶屋',
    resolution: '1080p',
    subtitle: 'INTERNAL',
    publishedAt: 100,
    ...overrides
  };
}

/** 造一条订阅 */
function subscriptionOf(overrides: Partial<SubscriptionItem> = {}): SubscriptionItem {
  return {
    bgmId: 1,
    name: '葬送のフリーレン',
    nameCn: '葬送的芙莉莲',
    image: null,
    addedAt: 1,
    lastCheckedAt: null,
    state: 'ok',
    download: null,
    lastError: null,
    releases: [],
    ...overrides
  };
}

/** 造一条下载记录 */
function recordOf(overrides: Partial<DownloadRecord> = {}): DownloadRecord {
  return {
    bgmId: 1,
    title: '葬送的芙莉莲',
    image: null,
    releaseId: 'rel_1',
    releaseTitle: '[组] 番剧 - 01',
    groupName: '喵萌奶茶屋',
    resolution: '1080p',
    size: 1024,
    episode: '1',
    episodeNumber: 1,
    infoHash: null,
    savePath: '',
    category: 'Bangumi',
    addedAt: 1,
    status: 'downloading',
    progress: 0.5,
    error: null,
    failureStage: null,
    torrentName: null,
    source: 'auto',
    ...overrides
  };
}

describe('海报文案', () => {
  it('标题优先中文名，其次原名，最后回退 ID', () => {
    expect(titleOf(collectionOf())).toBe('葬送的芙莉莲');
    expect(titleOf(collectionOf({ nameCn: '' }))).toBe('葬送のフリーレン');
    expect(titleOf({ nameCn: '', name: '', bgmId: 42 })).toBe('#42');
  });

  it('年份缺失时不输出半截文案', () => {
    expect(yearLabel(2023)).toBe('2023 年');
    expect(yearLabel(null)).toBe('');
    expect(yearLabel(undefined)).toBe('');
  });

  it('体积按 GB 与 MB 分档', () => {
    expect(sizeLabel(1024 * 1024 * 1024 * 1.5)).toBe('1.5 GB');
    expect(sizeLabel(760 * 1024 * 1024)).toBe('760 MB');
    expect(sizeLabel(null)).toBe('');
  });

  it('任务状态压成四种语气', () => {
    expect(toneOf('downloading')).toBe('active');
    expect(toneOf('submitted')).toBe('active');
    expect(toneOf('paused')).toBe('paused');
    expect(toneOf('completed')).toBe('done');
    expect(toneOf('failed')).toBe('failed');
  });

  it('封面地址升到够卡片显示的尺寸', () => {
    expect(coverUrl('https://lain.bgm.tv/r/200/pic/cover/l/a/b/1_x.jpg')).toBe(
      'https://lain.bgm.tv/r/400/pic/cover/l/a/b/1_x.jpg'
    );
    expect(coverUrl('https://lain.bgm.tv/r/100/pic/cover/l/a/b/1_x.jpg')).toBe(
      'https://lain.bgm.tv/r/400/pic/cover/l/a/b/1_x.jpg'
    );
    expect(coverUrl('https://lain.bgm.tv/r/800/pic/cover/l/a/b/1_x.jpg')).toBe(
      'https://lain.bgm.tv/r/800/pic/cover/l/a/b/1_x.jpg'
    );
    expect(coverUrl('https://lain.bgm.tv/pic/cover/l/a/b/1_x.jpg')).toBe(
      'https://lain.bgm.tv/pic/cover/l/a/b/1_x.jpg'
    );
    expect(coverUrl('https://example.com/cover.jpg')).toBe('https://example.com/cover.jpg');
    expect(coverUrl(null)).toBeNull();
  });
});

describe('海报合并', () => {
  it('收藏带上订阅与最近任务', () => {
    const tiles = libraryTiles(
      [collectionOf()],
      [subscriptionOf()],
      [recordOf(), recordOf({ releaseId: 'rel_2', status: 'completed', addedAt: 9 })]
    );
    expect(tiles).toHaveLength(1);
    expect(tiles[0]?.subscription?.bgmId).toBe(1);
    expect(tiles[0]?.record?.status).toBe('downloading');
    expect(tiles[0]?.year).toBe(2023);
  });

  it('订阅最新集数跳过无法识别的集', () => {
    const item = subscriptionOf({
      releases: [releaseOf({ episodeNumber: null }), releaseOf({ episodeNumber: 7 })]
    });
    expect(latestEpisodeOf(item)).toBe(7);
    expect(latestEpisodeOf(null)).toBeNull();
  });

  it('规则摘要区分仅订阅与自动下载', () => {
    expect(subscriptionSummary(subscriptionOf())).toBe('仅订阅资源，按需手动下载');
    expect(
      subscriptionSummary(
        subscriptionOf({
          download: {
            enabled: true,
            groupName: '喵萌奶茶屋',
            resolution: '1080p',
            subtitle: null,
            scope: 'future',
            startEpisode: null,
            savePath: null,
            includeKeywords: '',
            excludeKeywords: '',
            baselineReleaseIds: [],
            baselineAt: null,
            initializedAt: 1
          }
        })
      )
    ).toBe('自动下载 · 喵萌奶茶屋 · 1080p · 仅新集');
  });
});

describe('资源归组', () => {
  it('资源优先级按宿主规则匹配包含词、排除词与大小写', () => {
    const sub = subscriptionOf({
      download: {
        enabled: true,
        groupName: null,
        resolution: '1080 P',
        subtitle: 'internal',
        scope: 'future',
        startEpisode: null,
        savePath: null,
        includeKeywords: '动画，HEVC',
        excludeKeywords: '简体、预告',
        baselineReleaseIds: [],
        baselineAt: null,
        initializedAt: 1
      }
    });
    expect(matchesSubscription(releaseOf({ title: '动画 hevc' }), sub)).toBe(true);
    expect(matchesSubscription(releaseOf({ title: '动画 HEVC 预告' }), sub)).toBe(false);
    expect(matchesSubscription(releaseOf({ title: '动画' }), sub)).toBe(false);
  });

  it('同一集只默认展示一个版本，集数倒序', () => {
    const groups = groupByEpisode(
      [
        releaseOf({ releaseId: 'a1', episodeNumber: 1 }),
        releaseOf({ releaseId: 'a2', episodeNumber: 2 }),
        releaseOf({
          releaseId: 'a2b',
          episodeNumber: 2,
          groupName: '桜都字幕组',
          publishedAt: 200
        }),
        releaseOf({ releaseId: 'sp', episodeNumber: null, episode: 'SP1' })
      ],
      release => (release.groupName === '桜都字幕组' ? 2 : 1)
    );
    expect(groups.map(group => group.episodeNumber)).toEqual([2, 1, null]);
    expect(groups[0]?.preferred.releaseId).toBe('a2b');
    expect(groups[0]?.others.map(item => item.releaseId)).toEqual(['a2']);
  });

  it('筛选按字幕组与分辨率生效', () => {
    const releases = [
      releaseOf({ releaseId: 'a', groupName: '甲', resolution: '1080p' }),
      releaseOf({ releaseId: 'b', groupName: '乙', resolution: '720p' })
    ];
    expect(filterReleases(releases, { group: '甲', resolution: '' }).map(r => r.releaseId)).toEqual(
      ['a']
    );
    expect(
      filterReleases(releases, { group: '', resolution: '720p' }).map(r => r.releaseId)
    ).toEqual(['b']);
    expect(filterReleases(releases, { group: '丙', resolution: '' })).toEqual([]);
  });

  it('选集保留仍存在项，淘汰后落到首个集且不改回旧键', () => {
    const groups = groupByEpisode(
      [
        releaseOf({ releaseId: 'n1', episodeNumber: 1 }),
        releaseOf({ releaseId: 'n2', episodeNumber: 2 }),
        releaseOf({ releaseId: 'sp', episodeNumber: null, episode: 'SP1' })
      ],
      () => 1
    );
    expect(pickEpisodeKey(groups, 'n:1')).toBe('n:1');
    expect(pickEpisodeKey(groups, 'n:99')).toBe('n:2');
    expect(pickEpisodeKey(groups, '')).toBe('n:2');
    const narrowed = groups.filter(group => group.key !== 'n:1');
    expect(pickEpisodeKey(narrowed, 'n:1')).toBe('n:2');
    expect(pickEpisodeKey(groups, 'n:2')).toBe('n:2');
    expect(pickEpisodeKey([], 'n:2')).toBe('');
  });

  it('体积排序按字节稳定升序，未知与非正数置尾且不改源数组', () => {
    const mb = 1024 * 1024;
    const releases = [
      releaseOf({ releaseId: 'gb', size: 1126 * mb }),
      releaseOf({ releaseId: 'sameA', size: 382 * mb }),
      releaseOf({ releaseId: 'small', size: 269 * mb }),
      releaseOf({ releaseId: 'sameB', size: 382 * mb }),
      releaseOf({ releaseId: 'unknown', size: null }),
      releaseOf({ releaseId: 'zero', size: 0 }),
      releaseOf({ releaseId: 'negative', size: -1 }),
      releaseOf({ releaseId: 'mid', size: 302 * mb })
    ];
    const before = releases.map(release => release.releaseId);
    expect(sortReleasesBySize(releases).map(release => release.releaseId)).toEqual([
      'small',
      'mid',
      'sameA',
      'sameB',
      'gb',
      'unknown',
      'zero',
      'negative'
    ]);
    expect(releases.map(release => release.releaseId)).toEqual(before);
  });
});
