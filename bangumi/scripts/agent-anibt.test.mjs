#!/usr/bin/env node
/**
 * Agent 业务工具回归用例
 *
 * 职责：验证 AniBT 资源映射、本人收藏筛选、订阅快照与工具清单对账。
 * 边界：全部用离线夹具与假客户端/假 qB，不访问真实网络。
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { buildToolPrompts } from '../dist/src/prompt/index.js';
import { downloadTaskTool } from '../dist/src/tools/impl/local/download-task/index.js';
import { collectionsTool } from '../dist/src/tools/impl/read/collections/index.js';
import { releasesTool } from '../dist/src/tools/impl/read/releases/index.js';
import { assertToolResultCoverage, BANGUMI_TOOLS } from '../dist/src/tools/index.js';
import { DownloadsService } from '../dist/src/utils/downloads/index.js';
import { writeQbPassword } from '../dist/src/utils/qbittorrent/index.js';

/** 造临时目录 */
function tempDir() {
  return mkdtempSync(join(tmpdir(), 'bgm-agent-'));
}

/** 造一条资源视图项 */
function releaseView(id, overrides = {}) {
  return {
    releaseId: id,
    title: `[星野] 星海列车 第 07 集 [1080p][简中][MKV]`,
    episode: '7',
    episodeNumber: 7,
    size: 1024 * 1024 * 680,
    magnet: `magnet:?xt=urn:btih:${'1'.repeat(40)}`,
    groupName: '星野',
    resolution: '1080p',
    subtitle: 'INTERNAL',
    publishedAt: 1790000000000,
    ...overrides
  };
}

/** 造 ResourceListView */
function resourceView(releases, state = 'ok') {
  return {
    bgmId: 3141,
    state,
    releases,
    groups: [{ name: '星野', slug: 'hoshino', count: 30 }],
    resolutions: ['1080p', '720p'],
    subtitles: ['INTERNAL'],
    episodeRange: { earliest: 1, latest: 12 },
    availableCount: releases.length,
    fetchedAt: 1790000000000
  };
}

/** 假 Bangumi 客户端 */
function fakeClient() {
  return {
    async v0() {
      return {
        id: 3141,
        type: 2,
        name: 'Star Rail Express',
        name_cn: '星海列车',
        date: '2026-04-01',
        images: { large: 'https://lain.bgm.tv/pic/cover/l/x.jpg' }
      };
    }
  };
}

/** 只包含资源读取的假服务 */
function resourceServices(view) {
  return {
    resourceView: async () => view,
    subscriptionsView: () => ({ username: null, items: [], fetchedAt: 0 })
  };
}

test('工具清单与契约对账：20 个工具，旧资源工具已移除', () => {
  assertToolResultCoverage(BANGUMI_TOOLS);
  const prompts = buildToolPrompts(BANGUMI_TOOLS);
  assert.equal(BANGUMI_TOOLS.length, 20);
  assert.equal(prompts.get_releases.tag, 'get_releases_contract');
  assert.equal(
    BANGUMI_TOOLS.some(tool => tool.name === 'search_releases'),
    false
  );
});

test('B02 同集多版本按偏好排序、无磁力保留空值、跨集筛选与缺失状态可区分', async () => {
  const releases = [
    releaseView('a-720', {
      resolution: '720p',
      title: '[星野] 星海列车 第 07 集 [720p][简中][MP4]'
    }),
    releaseView('b-1080', {
      groupName: '晴空',
      title: '[晴空] 星海列车 第 07 集 [1080p][简中][MP4]'
    }),
    releaseView('c-trad', {
      groupName: '北极光字幕组 × 星轨压制组',
      language: undefined,
      title: '[北极光字幕组 × 星轨压制组] 星海列车 第 07 集 [1080p][繁中][MKV]',
      magnet: null
    })
  ];
  const tool = releasesTool;
  const services = resourceServices(resourceView(releases));
  const result = await tool.execute(
    fakeClient(),
    { bgmId: 3141, episode: 7, resolution: '1080p', language: '简中', limit: 30 },
    undefined,
    { agentDir: tempDir(), services }
  );
  assert.equal(result.kind, 'releases');
  assert.equal(result.title, '星海列车');
  assert.equal(result.episode, 7);
  assert.equal(result.versionCount, 3);
  assert.equal(result.matchedCount, 1);
  assert.equal(result.releases[0].releaseId, 'b-1080');
  assert.equal(result.releases[0].preferred, true);
  assert.equal(result.releases.find(item => item.releaseId === 'c-trad').magnet, null);
  assert.equal(result.releases.find(item => item.releaseId === 'c-trad').language, '繁中');

  const noMatch = await tool.execute(
    fakeClient(),
    { bgmId: 3141, episode: 9, limit: 30 },
    undefined,
    { agentDir: tempDir(), services }
  );
  assert.equal(noMatch.state, 'no_match');
  assert.equal(noMatch.releases.length, 0);

  const notFound = await tool.execute(fakeClient(), { bgmId: 3141, limit: 30 }, undefined, {
    agentDir: tempDir(),
    services: resourceServices(resourceView([], 'not_found'))
  });
  assert.equal(notFound.state, 'not_found');
});

test('B02 请求失败保留领域错误，不伪装成空结果', async () => {
  const services = {
    resourceView: async () => {
      const error = new Error('AniBT 查询超时');
      error.code = 'BGM_TIMEOUT';
      throw error;
    }
  };
  await assert.rejects(
    () =>
      releasesTool.execute(fakeClient(), { bgmId: 3141, limit: 30 }, undefined, {
        agentDir: tempDir(),
        services
      }),
    /超时/
  );
});

test('跨季 resourceView 已把本季集数换算成系列编号', async () => {
  const agentDir = tempDir();
  let items = [];
  const store = { read: () => items, write: () => undefined, notify: () => undefined };
  const service = new DownloadsService({
    agentDir,
    store,
    deps: {
      fetchResources: async () => ({
        state: 'ok',
        groups: [
          {
            slug: 'hoshino',
            name: '星野',
            items: [
              {
                releaseId: 's2e2',
                title: '[星野] 星海列车 第二季 第 02 集 [1080p]',
                size: 1,
                magnet: null,
                episodeKey: '2',
                resolution: '1080p',
                subtitle: 'INTERNAL',
                publishedAt: 2
              }
            ]
          }
        ],
        seriesNumberMap: [{ seriesFrom: 13, seriesTo: 24, episodeFrom: 1 }]
      }),
      fetchTorrent: async () => null,
      createQb: () => {
        throw new Error('no qb');
      }
    }
  });
  const view = await service.resources(3141);
  assert.equal(view.releases[0].episodeNumber, 14);
  items = [];
});

test('C01 本人收藏按原名跨页筛选、未绑定引导、他人公开收藏走显式用户名', async () => {
  const agentDir = tempDir();
  writeFileSync(join(agentDir, 'bangumi-profile.json'), JSON.stringify({ username: 'owner' }));
  const makeRow = (id, name, nameCn) => ({
    subject_id: id,
    type: 2,
    rate: 8,
    updated_at: '2026-01-01T00:00:00Z',
    subject: { id, type: 2, name, name_cn: nameCn, images: { large: 'x' } }
  });
  const firstPage = Array.from({ length: 50 }, (_, index) =>
    makeRow(index + 1, `Other ${index}`, `其他 ${index}`)
  );
  const calls = [];
  const client = {
    async v0(path, options) {
      calls.push({ path, query: options.query });
      const offset = options.query.offset;
      const data = offset === 0 ? firstPage : [makeRow(9001, 'Original Target', '中文目标')];
      return { data, total: 51 };
    }
  };
  const result = await collectionsTool.execute(
    client,
    { subject_type: 2, collection_type: 2, query: 'Original', limit: 20, offset: 0 },
    undefined,
    { agentDir }
  );
  assert.equal(result.username, 'owner');
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].subjectId, 9001);
  assert.equal(result.matchedTotal, 1);
  assert.equal(result.page.total, 51);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].path, '/v0/users/owner/collections');

  const unboundDir = tempDir();
  await assert.rejects(
    () =>
      collectionsTool.execute(client, { subject_type: 2, limit: 20, offset: 0 }, undefined, {
        agentDir: unboundDir
      }),
    error => error.code === 'INVALID_INPUT' && /账号/.test(error.message)
  );

  const other = await collectionsTool.execute(
    client,
    { username: 'sai', subject_type: 2, limit: 20, offset: 0 },
    undefined,
    { agentDir: unboundDir }
  );
  assert.equal(other.username, 'sai');
});

test('D02 快照刷新零提交，立即检查才按规则提交一次', async () => {
  const agentDir = tempDir();
  const root = join(agentDir, 'downloads');
  writeFileSync(
    join(agentDir, 'bgm-download-settings.json'),
    JSON.stringify({
      version: 1,
      settings: {
        baseUrl: 'http://127.0.0.1:8080',
        username: 'admin',
        downloadRoot: root,
        category: 'Bangumi',
        autoCheckEnabled: false,
        checkIntervalMinutes: 30,
        checkOnStartup: false
      }
    })
  );
  let items = [];
  const store = {
    read: () => structuredClone(items),
    write: next => {
      items = [...next];
    },
    notify: () => undefined
  };
  let current = {
    state: 'ok',
    groups: [
      {
        slug: 'a',
        name: '星野',
        items: [
          {
            releaseId: 'old',
            title: '[星野] 星海列车 第 01 集 [1080p]',
            size: 1,
            magnet: null,
            episodeKey: '1',
            resolution: '1080p',
            subtitle: 'INTERNAL',
            publishedAt: 1
          }
        ]
      }
    ]
  };
  const calls = { add: [] };
  const qb = {
    async test() {
      return '4.6.0';
    },
    async add(input) {
      calls.add.push(input);
      return 'Ok.';
    },
    async list() {
      return [];
    },
    async pause() {},
    async resume() {},
    async delete() {}
  };
  const service = new DownloadsService({
    agentDir,
    store,
    deps: {
      fetchResources: async () => current,
      fetchTorrent: async () => {
        const body = Buffer.from('d4:name3:abc4:infoe');
        return body;
      },
      createQb: () => qb,
      now: () => 1000
    }
  });
  await service.addSubscription({
    bgmId: 42,
    name: '星海列车',
    download: {
      enabled: true,
      groupName: '星野',
      resolution: '1080p',
      subtitle: 'INTERNAL',
      scope: 'from',
      startEpisode: 8,
      savePath: null,
      includeKeywords: '',
      excludeKeywords: ''
    }
  });
  assert.equal(calls.add.length, 0);
  current = {
    state: 'ok',
    groups: [
      {
        slug: 'a',
        name: '星野',
        items: [
          current.groups[0].items[0],
          {
            releaseId: 'target',
            title: '[星野] 星海列车 第 08 集 [1080p]',
            size: 1,
            magnet: `magnet:?xt=urn:btih:${'2'.repeat(40)}`,
            episodeKey: '8',
            resolution: '1080p',
            subtitle: 'INTERNAL',
            publishedAt: 2
          }
        ]
      }
    ]
  };
  await service.refresh(1);
  assert.equal(calls.add.length, 0);
  const checked = await service.checkSubscription(42);
  assert.equal(checked.added, 1);
  assert.equal(calls.add.length, 1);
  const again = await service.checkSubscription(42);
  assert.equal(again.added, 0);
  assert.equal(calls.add.length, 1);
});

test('D04 下载设置视图与工具输出不含保存的密码哨兵', async () => {
  const agentDir = tempDir();
  writeFileSync(
    join(agentDir, 'bgm-download-settings.json'),
    JSON.stringify({
      version: 1,
      settings: {
        baseUrl: 'http://127.0.0.1:8080',
        username: 'admin',
        downloadRoot: join(agentDir, 'downloads'),
        category: 'Bangumi',
        autoCheckEnabled: false,
        checkIntervalMinutes: 30,
        checkOnStartup: false
      }
    })
  );
  const sentinel = 'SENTINEL-PASSWORD-DO-NOT-LEAK';
  await writeQbPassword(agentDir, sentinel);
  const service = new DownloadsService({
    agentDir,
    store: { read: () => [], write: () => undefined, notify: () => undefined }
  });
  const view = service.settingsView();
  assert.equal(view.passwordSet, true);
  assert.equal(JSON.stringify(view).includes(sentinel), false);
  const stored = readFileSync(join(agentDir, 'bgm-download-secret.json'), 'utf8');
  assert.equal(stored.includes(sentinel), false);
});

test('D05 manage_download 移出始终不删除本地文件', async () => {
  const seen = [];
  const services = {
    removeDownload: async (releaseId, deleteFiles) => {
      seen.push({ releaseId, deleteFiles });
      return { removed: true, removedTask: true, message: null };
    }
  };
  const result = await downloadTaskTool.execute(
    {},
    { action: 'remove', releaseId: 'r1' },
    undefined,
    { agentDir: tempDir(), services }
  );
  assert.equal(result.removed, true);
  assert.deepEqual(seen, [{ releaseId: 'r1', deleteFiles: false }]);
});
