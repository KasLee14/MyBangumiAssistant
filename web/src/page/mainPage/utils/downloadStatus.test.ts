/**
 * 下载状态投影断言
 *
 * 职责：断言记录与规则到卡片文案的投影。
 * 边界：只比字符串，不渲染组件。
 */
import { describe, expect, it } from 'vitest';

import type { DownloadRecord, SubscriptionDownloadConfig } from '../../../types/protocol';
import { downloadStatusLabel, formatPercent, latestRecordFor, ruleSummary } from './downloadStatus';

/** 造一条记录 */
function recordOf(overrides: Partial<DownloadRecord> = {}): DownloadRecord {
  return {
    bgmId: 1,
    title: '测试番',
    image: null,
    releaseId: 'rel_1',
    releaseTitle: '[组] 测试番 - 01',
    groupName: '组',
    resolution: '1080p',
    size: 1024,
    episode: '1',
    episodeNumber: 1,
    infoHash: null,
    savePath: 'D:\\Anime\\测试番',
    category: 'Bangumi',
    addedAt: 1,
    status: 'submitted',
    progress: 0,
    error: null,
    failureStage: null,
    torrentName: null,
    source: 'auto',
    ...overrides
  };
}

/** 造一份下载规则 */
function configOf(overrides: Partial<SubscriptionDownloadConfig> = {}): SubscriptionDownloadConfig {
  return {
    enabled: true,
    groupName: '组',
    resolution: '1080p',
    subtitle: 'INTERNAL',
    scope: 'future',
    startEpisode: null,
    savePath: null,
    includeKeywords: '',
    excludeKeywords: '',
    baselineReleaseIds: [],
    baselineAt: null,
    initializedAt: null,
    ...overrides
  };
}

describe('下载状态文案', () => {
  it('五种状态各有中文名', () => {
    expect(downloadStatusLabel('submitted')).toBe('已提交');
    expect(downloadStatusLabel('downloading')).toBe('下载中');
    expect(downloadStatusLabel('completed')).toBe('已完成');
    expect(downloadStatusLabel('paused')).toBe('已暂停');
    expect(downloadStatusLabel('failed')).toBe('添加失败');
  });

  it('进度四舍五入并夹在 0–100', () => {
    expect(formatPercent(0.456)).toBe('46%');
    expect(formatPercent(-1)).toBe('0%');
    expect(formatPercent(2)).toBe('100%');
  });

  it('规则摘要按字幕组、分辨率、字幕与范围拼一行', () => {
    expect(ruleSummary(configOf())).toBe('组 · 1080p · 内封字幕 · 仅新集');
    expect(
      ruleSummary(configOf({ groupName: null, subtitle: null, scope: 'from', startEpisode: 5 }))
    ).toBe('不限字幕组 · 1080p · 不限字幕 · 第 5 集起');
  });

  it('同一部番优先展示活跃任务', () => {
    const records = [
      recordOf({ releaseId: 'done', status: 'completed', addedAt: 3 }),
      recordOf({ releaseId: 'down', status: 'downloading', addedAt: 2 }),
      recordOf({ releaseId: 'fail', status: 'failed', addedAt: 1 })
    ];
    expect(latestRecordFor(records, 1)?.releaseId).toBe('down');
  });

  it('没有记录时返回 null', () => {
    expect(latestRecordFor([], 1)).toBeNull();
  });
});
