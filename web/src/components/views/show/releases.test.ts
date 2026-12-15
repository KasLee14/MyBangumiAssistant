/**
 * 资源展示标记断言
 *
 * 职责：验证按 releaseId 区分同番多次筛选、重复与缺失引用。
 * 边界：只测解析、入池与取数，不渲染组件。
 */
import { describe, expect, it } from 'vitest';

import type { ReleasesResult, ToolResultOf, TranscriptItemView } from '@bgm/contract';

import { buildPool } from '../pool';
import { splitShowLine } from './parse';
import { isMissing, resolveShow } from './resolve';

/** 拼一份资源载荷 */
function payloadOf(
  bgmId: number,
  title: string,
  releases: readonly string[]
): ToolResultOf<'releases'> {
  const data: ReleasesResult = {
    bgmId,
    title,
    name: title,
    nameCn: title,
    image: null,
    year: 2026,
    state: 'ok',
    episode: 7,
    releases: releases.map((releaseId, index) => ({
      releaseId,
      title: `${title} ${releaseId}`,
      episode: '7',
      episodeNumber: 7,
      size: 1,
      magnet: null,
      groupName: `组${index}`,
      resolution: '1080p',
      subtitle: 'INTERNAL',
      publishedAt: 1,
      preferred: index === 0
    })),
    groups: [],
    resolutions: ['1080p'],
    subtitles: ['INTERNAL'],
    languages: ['简中'],
    episodeRange: { earliest: 7, latest: 7 },
    availableCount: releases.length,
    versionCount: releases.length,
    matchedCount: releases.length > 0 ? 1 : 0,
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
    fetchedAt: 1
  };
  return { ...data, kind: 'releases' };
}

/** 造一条工具条目 */
function toolItem(id: number, name: string, data: ToolResultOf<'releases'>): TranscriptItemView {
  return {
    id,
    version: 1,
    kind: 'tool',
    turn: 1,
    step: 1,
    callId: `call-${id}`,
    name,
    title: '查询资源',
    family: 'search',
    summary: '',
    state: 'ok',
    access: 'read',
    startedAt: 1,
    endedAt: 2,
    durationMs: 1,
    result: { blocks: [], isError: false, data }
  };
}

describe('releases 展示标记', () => {
  it('同番两次筛选用 ids 按标记顺序取对应版本，无 ids 时取最近一次', () => {
    const first = payloadOf(1, '星海列车', ['a', 'b']);
    const second = payloadOf(1, '星海列车', ['c', 'd']);
    const pool = buildPool([
      toolItem(1, 'get_releases', first),
      toolItem(2, 'get_releases', second)
    ]);

    const reversed = splitShowLine('[[show:releases|bgm=1&ids=d,c]]');
    expect(reversed?.[0]?.kind).toBe('show');
    const block = reversed?.[0]?.kind === 'show' ? reversed[0].block : null;
    expect(block).not.toBeNull();
    const data = resolveShow(block!, pool);
    expect(isMissing(data)).toBe(false);
    if (!isMissing(data) && data.kind === 'releases') {
      expect(data.payload.releases.map(item => item.releaseId)).toEqual(['d', 'c']);
      expect(data.payload.versionCount).toBe(2);
    }

    const latest = splitShowLine('[[show:releases|bgm=1]]');
    const latestBlock = latest?.[0]?.kind === 'show' ? latest[0].block : null;
    const latestData = resolveShow(latestBlock!, pool);
    if (!isMissing(latestData) && latestData.kind === 'releases') {
      expect(latestData.payload.releases.map(item => item.releaseId)).toEqual(['c', 'd']);
    }
  });

  it('两个不同作品按正文相反顺序引用时各取各的标题与版本', () => {
    const pool = buildPool([
      toolItem(1, 'get_releases', payloadOf(10, '作品甲', ['a1', 'a2'])),
      toolItem(2, 'get_releases', payloadOf(20, '作品乙', ['b1', 'b2']))
    ]);
    const markers = ['[[show:releases|bgm=20&ids=b1]]', '[[show:releases|bgm=10&ids=a2]]'];
    const picked = markers.map(line => {
      const pieces = splitShowLine(line);
      const block = pieces?.[0]?.kind === 'show' ? pieces[0].block : null;
      return block === null ? null : resolveShow(block, pool);
    });
    expect(picked[0] && !isMissing(picked[0]) && picked[0].kind === 'releases').toBe(true);
    expect(picked[1] && !isMissing(picked[1]) && picked[1].kind === 'releases').toBe(true);
    if (
      picked[0] &&
      !isMissing(picked[0]) &&
      picked[0].kind === 'releases' &&
      picked[1] &&
      !isMissing(picked[1]) &&
      picked[1].kind === 'releases'
    ) {
      expect(picked[0].payload.title).toBe('作品乙');
      expect(picked[0].payload.releases.map(item => item.releaseId)).toEqual(['b1']);
      expect(picked[1].payload.title).toBe('作品甲');
      expect(picked[1].payload.releases.map(item => item.releaseId)).toEqual(['a2']);
    }
  });

  it('缺失资源引用返回缺数说明，非法资源 ID 标记整段丢弃', () => {
    const pool = buildPool([toolItem(1, 'get_releases', payloadOf(1, '星海列车', ['a']))]);
    const missing = splitShowLine('[[show:releases|bgm=1&ids=zzz]]');
    const block = missing?.[0]?.kind === 'show' ? missing[0].block : null;
    expect(isMissing(resolveShow(block!, pool))).toBe(true);
    expect(
      splitShowLine('[[show:releases|bgm=1&ids=a,a]]')?.some(p => p.kind === 'show') ?? false
    ).toBe(false);
    expect(
      splitShowLine('[[show:releases|bgm=1&ids=../x]]')?.some(p => p.kind === 'show') ?? false
    ).toBe(false);
  });
});
