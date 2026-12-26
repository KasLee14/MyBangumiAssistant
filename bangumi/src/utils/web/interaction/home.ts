/**
 * 主界面隔离流程
 *
 * 职责：从正式界面验证对话中止、追番规则与下载队列。
 * 边界：仅在一次性浏览器上下文模拟事件和接口，禁止实际提交。
 */
import type { Page } from 'playwright-core';

import { API_PATHS as api, type SubscriptionUpdatePayload } from '@bgm/contract';

/** 加载两个独立对象并拦截全部宿主接口 */
export async function prepareHome(page: Page, media = false): Promise<void> {
  const now = Date.now();
  const items = ['蓝色列车', '春日小镇'].map((name, index) => ({
    bgmId: 501 + index,
    name,
    nameCn: name,
    image: null,
    addedAt: now,
    lastCheckedAt: null,
    state: 'no_resources',
    lastError: null,
    releases: [],
    download: {
      enabled: true,
      groupName: null,
      resolution: null,
      subtitle: null,
      scope: 'future',
      startEpisode: null,
      savePath: null,
      includeKeywords: '原文' + index,
      excludeKeywords: '',
      baselineReleaseIds: [],
      baselineAt: null,
      initializedAt: null
    }
  }));
  const records = items.map(item => ({
    title: item.name,
    bgmId: item.bgmId,
    image: null,
    releaseId: 'release-' + item.bgmId,
    releaseTitle: item.name + ' 第 4 集',
    groupName: null,
    resolution: null,
    size: null,
    episode: '04',
    episodeNumber: 4,
    infoHash: null,
    savePath: '',
    category: '',
    addedAt: now,
    status: 'downloading',
    progress: 0.3,
    error: null,
    failureStage: null,
    torrentName: null,
    source: 'manual'
  }));
  if (media) {
    const first = records[0]!;
    const second = records[1]!;
    records.push(
      {
        ...first,
        releaseId: 'train-1',
        episode: '01',
        episodeNumber: 1,
        status: 'completed',
        progress: 1,
        releaseTitle: '蓝色列车 合集'
      },
      {
        ...first,
        releaseId: 'train-3',
        episode: '03',
        episodeNumber: 3,
        status: 'completed',
        progress: 1,
        releaseTitle: '蓝色列车 第 3 集'
      }
    );
    second.status = 'completed';
    second.progress = 1;
  }
  const lane = { items: [], total: 0 };
  await page.addInitScript(() => {
    class FixtureEvents {
      static CONNECTING = 0;
      readyState = 1;
      onopen?: () => void;
      onmessage?: (event: MessageEvent) => void;
      revision = 0;
      send = (event: Event): void => {
        const busy = Boolean((event as CustomEvent).detail);
        const state = {
          ready: true,
          busy,
          cancelling: false,
          startedAt: Date.now(),
          status: '',
          modelLabel: 'fixture',
          sessionId: 'local-test',
          sessionName: '测试会话',
          thinking: { current: '', currentLabel: '', available: [] },
          tokenUsage: null,
          contextUsage: null,
          liveContent: [],
          liveThinking: ''
        };
        this.onmessage?.(
          new MessageEvent('message', {
            data: JSON.stringify({
              type: 'state',
              instanceId: 'fixture',
              revision: ++this.revision,
              full: true,
              items: [],
              state
            })
          })
        );
      };
      constructor() {
        window.addEventListener('fixture-state', this.send);
        queueMicrotask(() => {
          this.onopen?.();
          this.send(new Event('fixture-state'));
        });
      }
      close(): void {
        window.removeEventListener('fixture-state', this.send);
        this.readyState = 2;
      }
    }
    Object.defineProperty(window, 'EventSource', { value: FixtureEvents });
  });
  await page.route('**/api/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const reply = (json: unknown) => route.fulfill({ json });
    switch (path) {
      case api.collections:
        return reply({
          username: 'demo',
          nickname: 'demo',
          avatar: null,
          doing: lane,
          wish: lane,
          fetchedAt: now
        });
      case api.subscriptions:
        return reply({ username: 'demo', items, fetchedAt: now });
      case api.downloads:
        return reply({
          settings: {
            configured: true,
            connection: { state: 'connected', version: '4.6' },
            downloadRoot: media ? 'X:/fixture' : '',
            category: '',
            autoCheckEnabled: false
          },
          activeCount: records.filter(item => item.status === 'downloading').length,
          records,
          fetchedAt: now
        });
      case api.downloadPause:
      case api.downloadResume: {
        const record = records.find(
          item => item.releaseId === (req.postDataJSON() as { releaseId: string }).releaseId
        );
        if (!record) return route.abort();
        record.status = path === api.downloadPause ? 'paused' : 'downloading';
        return reply({ record, message: null });
      }
      case api.subscriptionOptions:
        return reply({
          bgmId: (req.postDataJSON() as { bgmId: number }).bgmId,
          groups: [],
          resolutions: [],
          subtitles: [],
          episodeRange: { earliest: null, latest: null },
          availableCount: 0
        });
      case api.subscriptionPreview:
        return reply({ releases: [], matched: 0, additions: 0, skipped: 0, truncated: false });
      case api.subscriptionUpdate: {
        const body = req.postDataJSON() as SubscriptionUpdatePayload;
        const item = items.find(x => x.bgmId === body.bgmId);
        if (!item || !body.download) return route.abort();
        Object.assign(item.download, body.download);
        return reply({ item, added: 0, error: null });
      }
      case api.submit:
      case api.cancel:
        return reply({});
      case api.sessions:
        return reply({ sessions: [] });
      case api.commands:
        return reply({ commands: [] });
      default:
        return route.fulfill({ status: 404, json: { message: '隔离环境未配置该请求' } });
    }
  });
}

/** 在任务行校验操作、刷新与邻行隔离 */
async function queue(page: Page): Promise<string> {
  await page.getByRole('tab', { name: /下载/ }).click();
  const target = page.locator('.meTask').filter({ hasText: '春日小镇' });
  const neighbor = page.locator('.meTask').filter({ hasText: '蓝色列车' });
  for (const pause of [true, false]) {
    const url = pause ? api.downloadPause : api.downloadResume;
    const [request] = await Promise.all([
      page.waitForRequest('**' + url),
      page.waitForResponse('**' + api.downloads),
      target.getByLabel(pause ? '暂停下载' : '继续下载').click()
    ]);
    if (
      request.method() !== 'POST' ||
      (request.postDataJSON() as { releaseId: string }).releaseId !== 'release-502'
    )
      throw Error('操作目标不是第二个任务');
    await target.getByLabel(pause ? '继续下载' : '暂停下载').waitFor();
    if (
      !(await neighbor.getByLabel('暂停下载').isVisible()) ||
      (await neighbor.getByLabel('继续下载').count())
    )
      throw Error('相邻任务被误改');
  }
  return 'release-502 暂停再继续，release-501 保持下载';
}

/** 从订阅卡进入规则编辑，保存后重开核对 */
async function subscription(page: Page): Promise<string> {
  await page.getByRole('tab', { name: /订阅/ }).click();
  const edit = page.getByTitle('春日小镇 · 订阅设置');
  const field = page.getByPlaceholder('例如 HEVC，空格分隔');
  await edit.click();
  await field.waitFor();
  if ((await field.inputValue()) !== '原文1') throw Error('规则未加载第二个作品');
  await field.fill('HEVC 10bit');
  const [request] = await Promise.all([
    page.waitForRequest('**' + api.subscriptionUpdate),
    page.getByRole('button', { name: '保存并检查' }).click()
  ]);
  const body = request.postDataJSON() as SubscriptionUpdatePayload;
  if (
    body.bgmId !== 502 ||
    body.download?.includeKeywords !== 'HEVC 10bit' ||
    body.download.scope !== 'future'
  )
    throw Error('规则保存的作品、关键词或范围有误');
  await field.waitFor({ state: 'detached' });
  await edit.click();
  await field.waitFor();
  if ((await field.inputValue()) !== 'HEVC 10bit') throw Error('重新打开后未恢复新规则');
  return '作品 502 · 原文1 → HEVC 10bit · 仅新集';
}

/** 用隔离事件帧驱动发送、中止与再次发送 */
export async function homeJourney(page: Page, action: 'queue' | 'rule' | 'chat'): Promise<string> {
  if (action !== 'chat') {
    await page.getByText('我的 Bangumi', { exact: true }).click();
    return action === 'queue' ? queue(page) : subscription(page);
  }
  await page.getByText('已连接', { exact: true }).first().waitFor();
  const composer = page.locator('#composer-input:not([disabled])');
  const frame = (busy: boolean) =>
    page.evaluate(value => {
      window.dispatchEvent(new CustomEvent('fixture-state', { detail: value }));
    }, busy);
  for (const input of ['第一轮', '第二轮']) {
    await composer.click();
    await page.keyboard.insertText(input);
    if ((await composer.inputValue()) !== input) throw Error('输入框未保留消息：' + input);
    const [request] = await Promise.all([
      page.waitForRequest('**' + api.submit),
      page.getByLabel('发送', { exact: true }).click()
    ]);
    if (
      (request.postDataJSON() as { input: string }).input !== input ||
      request.headers()['x-bgm-session'] !== 'local-test'
    )
      throw Error('轮次输入或会话身份不一致');
    await frame(true);
    const stop = page.getByLabel('停止本轮');
    await stop.waitFor();
    if (input === '第一轮') {
      const [cancel] = await Promise.all([page.waitForRequest('**' + api.cancel), stop.click()]);
      if (cancel.headers()['x-bgm-session'] !== 'local-test') throw Error('中止请求会话不符');
    }
    await frame(false);
    await page.getByLabel('发送', { exact: true }).waitFor();
  }
  return '第一轮提交 → 中止 → 同一会话第二轮提交';
}
