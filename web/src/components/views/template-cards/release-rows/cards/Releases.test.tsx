/**
 * AniBT 资源卡断言
 *
 * 职责：断言资源载荷投影、偏好顺序、模板收起与旧载荷降级。
 * 边界：只比参数与静态标记，不请求宿主。
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ReleasesResult, SubscriptionRelease, ToolResultOf } from '@bgm/contract';

import { ReleaseRowsTemplate } from '../ReleaseRowsTemplate';
import type { ReleaseRowsTemplateProps } from '../types';
import { releaseRowsOf, Releases } from './Releases';

/** 构造一条资源 */
function releaseOf(id: string, overrides: Partial<SubscriptionRelease> = {}): SubscriptionRelease {
  return {
    releaseId: id,
    title: '[星野] 星海列车 第 07 集 [1080p][简中][MKV]',
    episode: '7',
    episodeNumber: 7,
    size: 713031680,
    magnet: `magnet:?xt=urn:btih:${'1'.repeat(40)}`,
    groupName: '星野',
    resolution: '1080p',
    subtitle: 'INTERNAL',
    publishedAt: Date.parse('2026-12-14T10:00:00.000Z'),
    language: '简中',
    format: 'MKV',
    preferred: true,
    ...overrides
  };
}

/** 拼一份资源载荷 */
function payloadOf(releases: readonly SubscriptionRelease[]): ToolResultOf<'releases'> {
  const data: ReleasesResult = {
    bgmId: 3141,
    title: '星海列车',
    name: 'Star Rail Express',
    nameCn: '星海列车',
    image: null,
    year: 2026,
    state: 'ok',
    episode: 7,
    releases: [...releases],
    groups: [{ name: '星野', slug: 'hoshino', count: 30 }],
    resolutions: ['1080p'],
    subtitles: ['INTERNAL'],
    languages: ['简中'],
    episodeRange: { earliest: 1, latest: 12 },
    availableCount: 96,
    versionCount: releases.length,
    matchedCount: releases.filter(item => item.preferred === true).length,
    preferred: { groupName: null, resolution: '1080p', language: '简中', subtitle: null },
    page: {
      total: releases.length,
      limit: 30,
      offset: 0,
      returnedCount: releases.length,
      nextOffset: null,
      hasMore: false,
      complete: true,
      totalKind: 'exact'
    },
    fetchedAt: Date.parse('2026-12-14T12:00:00.000Z')
  };
  return { ...data, kind: 'releases' };
}

/** 取模板参数 */
function propsOf(releases: readonly SubscriptionRelease[]): ReleaseRowsTemplateProps {
  const data = payloadOf(releases);
  return {
    title: data.title,
    episode: '第 7 集',
    items: releaseRowsOf(data),
    totalVersions: data.versionCount,
    initialVisible: 2
  };
}

describe('AniBT 资源卡', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('投影字幕组、语言、格式、大小、时间与集数，并优先排列偏好版本', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T14:00:00.000Z'));
    const rows = releaseRowsOf(
      payloadOf([
        releaseOf('r1', { preferred: false, publishedAt: Date.parse('2026-12-14T06:00:00.000Z') }),
        releaseOf('r2', { preferred: true, publishedAt: Date.parse('2026-12-14T12:00:00.000Z') }),
        releaseOf('r3', {
          preferred: false,
          publishedAt: Date.parse('2026-12-12T12:00:00.000Z'),
          title: '[无标签] 星海列车 第 07 集',
          language: null,
          format: null,
          size: null,
          magnet: null,
          groupName: null
        })
      ])
    );
    expect(rows.map(row => row.id)).toEqual(['r2', 'r1', 'r3']);
    expect(rows[0]).toMatchObject({
      groupName: '星野',
      resolution: '1080p',
      language: '简中',
      format: 'MKV',
      size: '680 MB',
      time: '2 小时前',
      episode: '第 7 集',
      preferred: true
    });
    expect(rows[2]).toMatchObject({
      groupName: '',
      language: null,
      format: null,
      size: null,
      magnet: null
    });
  });

  it('已完成任务提供本地播放，暂停任务保留继续下载', () => {
    const props = propsOf([releaseOf('r1'), releaseOf('r2')]);
    const html = renderToStaticMarkup(
      <ReleaseRowsTemplate
        {...props}
        onLocalPlay={() => undefined}
        tasks={{
          r1: { state: 'completed', progress: 1, label: '已完成', error: null },
          r2: { state: 'paused', progress: 0.5, label: '已暂停', error: null }
        }}
      />
    );
    expect(html).toContain('>播放</button>');
    expect(html).toContain('继续</button>');
    expect(html).toContain('已完成');
  });

  it('模板默认收起后只显示两个版本，底部显示 AniBT 版本总数', () => {
    const props = propsOf([
      releaseOf('r1'),
      releaseOf('r2', { groupName: '晴空', format: 'MP4' }),
      releaseOf('r3', { resolution: '720p', preferred: false }),
      releaseOf('r4', {
        groupName: '北极光字幕组 × 星轨压制组',
        language: '繁中',
        preferred: false
      })
    ]);
    const html = renderToStaticMarkup(<ReleaseRowsTemplate {...props} />);
    expect(html.match(/class="vRelRow"/gu)).toHaveLength(2);
    expect(html).toContain('AniBT · 4 个版本');
    expect(html).toContain('查看其他版本');
    expect(html).toContain('星海列车');
    expect(html).toContain('第 7 集');
  });

  it('仅一个版本时不出现展开按钮，多集时按行显示集数', () => {
    const single = propsOf([releaseOf('r1')]);
    const singleHtml = renderToStaticMarkup(<ReleaseRowsTemplate {...single} />);
    expect(singleHtml.match(/class="vRelRow"/gu)).toHaveLength(1);
    expect(singleHtml).not.toContain('vRelToggle');

    const multi = propsOf([
      releaseOf('r1'),
      releaseOf('r2', { episode: '8', episodeNumber: 8, title: '[星野] 星海列车 第 08 集 [1080p]' })
    ]);
    const multiHtml = renderToStaticMarkup(
      <ReleaseRowsTemplate {...multi} title="星海列车" episode={null} />
    );
    expect(multiHtml.match(/class="vRelEp"/gu)).toHaveLength(2);
    expect(multiHtml).toContain('第 7 集');
    expect(multiHtml).toContain('第 8 集');
    expect(multiHtml).not.toContain('vRelToggle');
  });

  it('提供磁力时为每条资源显示复制入口', () => {
    const props = propsOf([releaseOf('r1'), releaseOf('r2')]);
    const html = renderToStaticMarkup(<ReleaseRowsTemplate {...props} />);
    expect(html.match(/class="vRelIcon"/gu)).toHaveLength(2);
    expect(html.match(/aria-label="复制磁力链接：/gu)).toHaveLength(2);
  });

  it('无磁力时只隐藏复制按钮，下载按钮保留', () => {
    const props = propsOf([releaseOf('r1', { magnet: null }), releaseOf('r2', { magnet: null })]);
    const html = renderToStaticMarkup(<ReleaseRowsTemplate {...props} />);
    expect(html).not.toContain('复制磁力链接');
    expect(html.match(/class="vRelAction"/gu)).toHaveLength(2);
  });

  it('旧来源载荷只提示重查，不渲染旧链接也不发请求', () => {
    const legacy = {
      kind: 'releases',
      query: '旧关键词',
      bangumis: [],
      releases: [
        {
          id: 'old',
          title: '旧资源',
          subgroup: '旧组',
          size: '1GB',
          pubDate: '2026-01-01',
          torrentUrl: 'https://legacy.example/Download/old.torrent',
          episodeUrl: 'https://legacy.example/Home/Episode/old'
        }
      ],
      page: {
        total: null,
        limit: 20,
        offset: 0,
        returnedCount: 1,
        nextOffset: null,
        hasMore: false,
        complete: true
      }
    } as unknown as ToolResultOf<'releases'>;
    const element = Releases({ data: legacy }) as ReactElement;
    const html = renderToStaticMarkup(element);
    expect(html).toContain('旧版资源结果');
    expect(html).not.toContain('legacy.example');
    expect(html).not.toContain('vRelRow');
  });
});
