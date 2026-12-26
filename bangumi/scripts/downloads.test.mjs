#!/usr/bin/env node
/**
 * 下载域回归用例
 *
 * 职责：在 Node 里验证 qB 客户端、匹配、去重与服务编排。
 * 边界：全部用假 fetch 与假 qB，不访问真实网络。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  configFromRule,
  DownloadsService,
  LocalLibrary,
  writeRecords,
  flattenCandidates,
  infoHashOfMagnet,
  infoHashOfTorrent,
  normalizeInfoHash,
  parseEpisode,
  planDownloads,
  readRecords
} from '../dist/src/utils/downloads/index.js';
import { QbClient } from '../dist/src/utils/qbittorrent/index.js';

import { localVideos } from '../dist/src/utils/downloads/videos.js';
import { streamVideo } from '../dist/src/utils/web/video-stream.js';

/** 造一个 bencode 种子 */
function torrentFor(name) {
  const info = Buffer.concat([
    Buffer.from(`d4:name${name.length}:`),
    Buffer.from(name),
    Buffer.from('e')
  ]);
  return Buffer.concat([Buffer.from('d4:info'), info, Buffer.from('e')]);
}

/** 造一个固定 hash */
function hashOf(id) {
  return createHash('sha1').update(id).digest('hex');
}

/** 造一条资源 */
function releaseOf(id, episode, group, options = {}) {
  return {
    releaseId: id,
    title: `[${group}] 测试番 - ${episode} [1080p][简繁内封]`,
    size: 1024 * 1024 * 300,
    magnet: `magnet:?xt=urn:btih:${hashOf(id)}&dn=${id}`,
    episodeKey: String(episode),
    resolution: options.resolution ?? '1080p',
    subtitle: options.subtitle ?? 'INTERNAL',
    publishedAt: options.publishedAt ?? 1000 + Number(episode)
  };
}

/** 造一份 AniBT 应答 */
function resourcesOf(groups, seriesNumberMap = undefined) {
  return {
    state: 'ok',
    groups: groups.map(group => ({ slug: group.slug, name: group.name, items: group.items })),
    ...(seriesNumberMap === undefined ? {} : { seriesNumberMap })
  };
}

/** 造一份订阅规则 */
function ruleOf(overrides = {}) {
  return {
    enabled: true,
    groupName: null,
    resolution: null,
    subtitle: null,
    scope: 'future',
    startEpisode: null,
    savePath: null,
    includeKeywords: '',
    excludeKeywords: '',
    ...overrides
  };
}

/** 造一份 qB 假网关 */
function fakeQb(options = {}) {
  const calls = { add: [], list: 0, pause: [], resume: [], delete: [] };
  const torrents = [];
  let failAdds = options.failAdds ?? 0;
  return {
    calls,
    torrents,
    gateway: {
      async test() {
        return '4.6.0';
      },
      async add(input) {
        if (failAdds > 0) {
          failAdds -= 1;
          throw new Error('mock add failed');
        }
        calls.add.push(input);
        await new Promise(resolve => setTimeout(resolve, 15));
        const hash = input.torrent
          ? infoHashOfTorrent(input.torrent)
          : infoHashOfMagnet(input.magnet);
        torrents.push({
          hash,
          name: 'task',
          state: 'downloading',
          progress: 0.25,
          size: 100,
          downloaded: 25,
          amountLeft: 75,
          dlspeed: 0,
          savePath: input.savePath,
          category: input.category,
          addedOn: 1
        });
        return 'Ok.';
      },
      async list(hashes) {
        calls.list += 1;
        return hashes === undefined
          ? [...torrents]
          : torrents.filter(torrent => hashes.includes(torrent.hash));
      },
      async pause(hashes) {
        calls.pause.push([...hashes]);
        for (const torrent of torrents) {
          if (hashes.includes(torrent.hash)) torrent.state = 'pausedDL';
        }
      },
      async resume(hashes) {
        calls.resume.push([...hashes]);
        for (const torrent of torrents) {
          if (hashes.includes(torrent.hash)) torrent.state = 'downloading';
        }
      },
      async delete(hashes, deleteFiles) {
        calls.delete.push({ hashes: [...hashes], deleteFiles });
        for (let index = torrents.length - 1; index >= 0; index -= 1) {
          if (hashes.includes(torrents[index].hash)) torrents.splice(index, 1);
        }
      }
    }
  };
}

/** 建一个临时数据目录与订阅存储 */
function sandbox(resources, torrent = torrentFor('test'), qbOptions = {}) {
  const agentDir = mkdtempSync(join(tmpdir(), 'bgm-downloads-'));
  const root = join(agentDir, 'downloads');
  writeFileSync(
    join(agentDir, 'bgm-download-settings.json'),
    `${JSON.stringify({
      version: 1,
      settings: {
        baseUrl: 'http://127.0.0.1:8080',
        username: 'admin',
        downloadRoot: root,
        category: 'Bangumi',
        autoCheckEnabled: true,
        checkIntervalMinutes: 30,
        checkOnStartup: false
      }
    })}\n`
  );
  let items = [];
  const store = {
    read: () => structuredClone(items),
    write: next => {
      items = [...next];
    },
    notify: () => undefined
  };
  const qb = fakeQb(qbOptions);
  const revealed = [];
  let current = resources;
  const service = new DownloadsService({
    agentDir,
    store,
    deps: {
      fetchResources: async () => current,
      fetchTorrent: async () => torrent,
      createQb: () => qb.gateway,
      reveal: path => {
        revealed.push(path);
        return { opened: true, message: null };
      },
      now: () => 1000
    }
  });
  return {
    agentDir,
    store,
    qb,
    revealed,
    service,
    setResources(next) {
      current = next;
    },
    close() {
      service.dispose();
      rmSync(agentDir, { recursive: true, force: true });
    }
  };
}

/** 从记录里找一条 */
function recordOf(agentDir, episode) {
  return readRecords(agentDir).find(record => record.episodeNumber === episode) ?? null;
}

test('种子 Info Hash 覆盖 info 字典原始字节', () => {
  const torrent = torrentFor('abc');
  const infoStart = torrent.indexOf(Buffer.from('d4:name'));
  const info = torrent.subarray(infoStart, torrent.length - 1);
  assert.equal(infoHashOfTorrent(torrent), createHash('sha1').update(info).digest('hex'));
});

test('磁力 Base32 与十六进制 hash 都能识别', () => {
  const hex = '0123456789abcdef0123456789abcdef01234567';
  assert.equal(infoHashOfMagnet(`magnet:?xt=urn:btih:${hex}`), hex);
  assert.equal(normalizeInfoHash(hex.toUpperCase()), hex);
  assert.equal(normalizeInfoHash('not-a-hash'), null);
});

test('集数识别保留单集、拒绝合集与特别篇', () => {
  assert.equal(parseEpisode('11', '任意标题'), 11);
  assert.equal(parseEpisode('1-28', '合集'), null);
  assert.equal(parseEpisode(null, '[组] 番剧 S03 - 11 [1080p]'), 11);
  assert.equal(parseEpisode(null, '[组] 番剧 01-12+SP [1080p]'), null);
  assert.equal(parseEpisode(null, '[组] 番剧 OVA'), null);
});

test('指定字幕组不在展示前三也能命中', () => {
  const first = ['1', '2', '3', '4', '5'].map(ep => releaseOf(`rel_a${ep}`, ep, 'A'));
  const second = ['1', '2', '3', '4', '5'].map(ep => releaseOf(`rel_b${ep}`, ep, 'B'));
  const candidates = flattenCandidates(
    resourcesOf([
      { slug: 'a', name: 'A', items: first },
      { slug: 'b', name: 'B', items: second }
    ])
  );
  const config = configFromRule(
    ruleOf({ groupName: 'B', scope: 'from', startEpisode: 4 }),
    [],
    null,
    null
  );
  const plan = planDownloads(config, candidates, {
    bgmId: 1,
    records: [],
    activeHashes: new Set(),
    ignoredReleaseIds: new Set(),
    firstRun: true
  });
  assert.deepEqual(
    plan.candidates.map(candidate => candidate.release.releaseId),
    ['rel_b4', 'rel_b5']
  );
});

test('多个字幕组的同一集只规划一个版本', () => {
  const candidates = flattenCandidates(
    resourcesOf([
      { slug: 'a', name: 'A', items: [releaseOf('rel_a1', 1, 'A', { publishedAt: 10 })] },
      { slug: 'b', name: 'B', items: [releaseOf('rel_b1', 1, 'B', { publishedAt: 20 })] }
    ])
  );
  const config = configFromRule(ruleOf({ scope: 'from', startEpisode: 1 }), [], null, null);
  const plan = planDownloads(config, candidates, {
    bgmId: 1,
    records: [],
    activeHashes: new Set(),
    ignoredReleaseIds: new Set(),
    firstRun: true
  });
  assert.equal(plan.candidates.length, 1);
  assert.equal(plan.candidates[0].release.releaseId, 'rel_b1');
});

test('系列编号对照把本季集数换算成绝对集数', () => {
  const candidates = flattenCandidates(
    resourcesOf(
      [
        {
          slug: 'a',
          name: 'A',
          items: [releaseOf('rel_11', 11, 'A', { publishedAt: 10 })]
        },
        {
          slug: 'b',
          name: 'B',
          items: [releaseOf('rel_59', 59, 'B', { publishedAt: 20 })]
        }
      ],
      [{ seriesFrom: 49, seriesTo: 60, episodeFrom: 1 }]
    )
  );
  assert.deepEqual(
    candidates.map(candidate => candidate.episodeNumber),
    [59, 59]
  );
  const plan = planDownloads(
    configFromRule(ruleOf({ scope: 'from', startEpisode: 59 }), [], null, null),
    candidates,
    { bgmId: 1, records: [], activeHashes: new Set(), ignoredReleaseIds: new Set(), firstRun: true }
  );
  assert.equal(plan.candidates.length, 1);
});

test('qB 客户端正常连接返回版本', async () => {
  const client = new QbClient({
    baseUrl: 'http://127.0.0.1:8080',
    username: 'u',
    password: 'p',
    fetchImpl: async url =>
      url.endsWith('/api/v2/auth/login')
        ? new Response('Ok.', { status: 200, headers: { 'set-cookie': 'SID=x; path=/' } })
        : new Response('5.0.0')
  });
  assert.equal(await client.test(), '5.0.0');
});

test('qB 客户端登录失败给出中文认证错误', async () => {
  const client = new QbClient({
    baseUrl: 'http://127.0.0.1:8080',
    username: 'u',
    password: 'bad',
    fetchImpl: async () => new Response('Fails.', { status: 200 })
  });
  await assert.rejects(client.test(), /认证失败/);
});

test('qB 未启动时翻译为可理解的连接错误', async () => {
  const client = new QbClient({
    baseUrl: 'http://127.0.0.1:8080',
    username: 'u',
    password: 'p',
    fetchImpl: async () => {
      throw new TypeError('fetch failed');
    }
  });
  await assert.rejects(client.test(), /无法连接 qBittorrent/);
});

test('qB 请求超时给出超时提示', async () => {
  const client = new QbClient({
    baseUrl: 'http://127.0.0.1:8080',
    username: 'u',
    password: 'p',
    timeoutMs: 10,
    fetchImpl: async (_url, init) =>
      await new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new Error('aborted')));
      })
  });
  await assert.rejects(client.test(), /超时/);
});

test('qB 403 后重新登录再重试一次', async () => {
  let logins = 0;
  let versions = 0;
  const client = new QbClient({
    baseUrl: 'http://127.0.0.1:8080',
    username: 'u',
    password: 'p',
    fetchImpl: async url => {
      if (url.endsWith('/api/v2/auth/login')) {
        logins += 1;
        return new Response('Ok.', { status: 200, headers: { 'set-cookie': 'SID=x; path=/' } });
      }
      versions += 1;
      return versions === 1 ? new Response('', { status: 403 }) : new Response('4.6.0');
    }
  });
  assert.equal(await client.test(), '4.6.0');
  assert.equal(logins, 2);
  assert.equal(versions, 2);
});

test('仅新集：首次不下载当前资源，出现新集后只下新集', async () => {
  const base = [releaseOf('rel_1', 1, 'A'), releaseOf('rel_2', 2, 'A'), releaseOf('rel_3', 3, 'A')];
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: base }]));
  try {
    await box.service.addSubscription({
      bgmId: 1,
      name: '测试番',
      download: ruleOf({ scope: 'future' })
    });
    assert.equal(box.qb.calls.add.length, 0);
    box.setResources(
      resourcesOf([{ slug: 'a', name: 'A', items: [...base, releaseOf('rel_4', 4, 'A')] }])
    );
    const result = await box.service.checkSubscription(1);
    assert.equal(result.added, 1);
    assert.ok(recordOf(box.agentDir, 4));
    assert.equal(box.qb.calls.add.length, 1);
  } finally {
    box.close();
  }
});

test('当前最新一集起：首次只下最新一集，后续再下新集', async () => {
  const base = [releaseOf('rel_1', 1, 'A'), releaseOf('rel_2', 2, 'A'), releaseOf('rel_3', 3, 'A')];
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: base }]));
  try {
    await box.service.addSubscription({
      bgmId: 2,
      name: '测试番',
      download: ruleOf({ scope: 'latest' })
    });
    assert.equal(box.qb.calls.add.length, 1);
    assert.ok(recordOf(box.agentDir, 3));
    box.setResources(
      resourcesOf([{ slug: 'a', name: 'A', items: [...base, releaseOf('rel_4', 4, 'A')] }])
    );
    const result = await box.service.checkSubscription(2);
    assert.equal(result.added, 1);
    assert.ok(recordOf(box.agentDir, 4));
  } finally {
    box.close();
  }
});

test('从指定集数开始：首次补齐当前范围内符合条件的集', async () => {
  const base = [releaseOf('rel_1', 1, 'A'), releaseOf('rel_2', 2, 'A'), releaseOf('rel_3', 3, 'A')];
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: base }]));
  try {
    const item = await box.service.addSubscription({
      bgmId: 3,
      name: '测试番',
      download: ruleOf({ scope: 'from', startEpisode: 2 })
    });
    assert.equal(item.download.enabled, true);
    assert.equal(box.qb.calls.add.length, 2);
    assert.ok(recordOf(box.agentDir, 2));
    assert.ok(recordOf(box.agentDir, 3));
    assert.equal(recordOf(box.agentDir, 1), null);
  } finally {
    box.close();
  }
});

test('同资源并发点击只提交一次', async () => {
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_x', 1, 'A')] }]));
  try {
    await box.service.addSubscription({ bgmId: 4, name: '测试番' });
    await Promise.all([box.service.addManual(4, 'rel_x'), box.service.addManual(4, 'rel_x')]);
    assert.equal(box.qb.calls.add.length, 1);
  } finally {
    box.close();
  }
});

test('种子获取失败时回退磁力链接', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_m', 1, 'A')] }]),
    null
  );
  try {
    await box.service.addSubscription({ bgmId: 5, name: '测试番' });
    const result = await box.service.addManual(5, 'rel_m');
    assert.equal(result.record.status, 'downloading');
    assert.equal(box.qb.calls.add.length, 1);
    assert.equal(box.qb.calls.add[0].torrent, undefined);
    assert.match(box.qb.calls.add[0].magnet, /^magnet:/);
  } finally {
    box.close();
  }
});

test('已有相同种子时识别为已存在，不重复添加', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_dup', 1, 'A')] }])
  );
  try {
    await box.service.addSubscription({ bgmId: 6, name: '测试番' });
    const first = await box.service.addManual(6, 'rel_dup');
    assert.equal(first.existing, false);
    const second = await box.service.addManual(6, 'rel_dup');
    assert.equal(second.existing, true);
    assert.equal(box.qb.calls.add.length, 1);
  } finally {
    box.close();
  }
});

test('qB 里已有同 hash 任务但无本地记录时也不重复添加', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_hash', 1, 'A')] }])
  );
  try {
    await box.service.addSubscription({ bgmId: 10, name: '测试番' });
    const hash = hashOf('rel_hash');
    box.qb.torrents.push({
      hash,
      name: 'existing',
      state: 'uploading',
      progress: 1,
      size: 100,
      downloaded: 100,
      amountLeft: 0,
      dlspeed: 0,
      savePath: 'x',
      category: 'Bangumi',
      addedOn: 1
    });
    const result = await box.service.addManual(10, 'rel_hash');
    assert.equal(result.existing, true);
    assert.equal(box.qb.calls.add.length, 0);
    assert.equal(recordOf(box.agentDir, 1)?.status, 'completed');
  } finally {
    box.close();
  }
});

test('添加失败后保留重试机会', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_retry', 1, 'A')] }]),
    torrentFor('test'),
    { failAdds: 1 }
  );
  try {
    await box.service.addSubscription({ bgmId: 11, name: '测试番' });
    const first = await box.service.addManual(11, 'rel_retry');
    assert.equal(first.record.status, 'failed');
    const second = await box.service.addManual(11, 'rel_retry');
    assert.equal(second.record.status, 'downloading');
    assert.equal(box.qb.calls.add.length, 1);
  } finally {
    box.close();
  }
});

test('手动刷新与定时检查同时执行时只添加一次', async () => {
  const base = [releaseOf('rel_1', 1, 'A')];
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: base }]));
  try {
    await box.service.addSubscription({
      bgmId: 12,
      name: '测试番',
      download: ruleOf({ scope: 'from', startEpisode: 1 })
    });
    const before = box.qb.calls.add.length;
    box.setResources(
      resourcesOf([{ slug: 'a', name: 'A', items: [...base, releaseOf('rel_2', 2, 'A')] }])
    );
    await Promise.all([box.service.refresh(1), box.service.checkAll()]);
    assert.equal(box.qb.calls.add.length, before + 1);
  } finally {
    box.close();
  }
});

test('旧订阅没有 download 字段时升级后不会自动下载', async () => {
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_1', 1, 'A')] }]));
  try {
    box.store.write([
      {
        bgmId: 7,
        name: '旧订阅',
        nameCn: '',
        image: null,
        addedAt: 1,
        lastCheckedAt: null,
        state: 'ok',
        download: null,
        lastError: null,
        releases: []
      }
    ]);
    await box.service.checkAll();
    assert.equal(box.qb.calls.add.length, 0);
    assert.equal(box.store.read()[0].download, null);
  } finally {
    box.close();
  }
});

test('取消订阅后不再自动提交，已有下载记录保留', async () => {
  const base = [releaseOf('rel_1', 1, 'A')];
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: base }]));
  try {
    await box.service.addSubscription({
      bgmId: 8,
      name: '测试番',
      download: ruleOf({ scope: 'from', startEpisode: 1 })
    });
    assert.equal(box.qb.calls.add.length, 1);
    await box.service.updateSubscriptionDownload(8, null);
    box.setResources(
      resourcesOf([{ slug: 'a', name: 'A', items: [...base, releaseOf('rel_2', 2, 'A')] }])
    );
    await box.service.checkAll();
    assert.equal(box.qb.calls.add.length, 1);
    assert.ok(recordOf(box.agentDir, 1));
  } finally {
    box.close();
  }
});

test('设置与记录在重启后仍可读', async () => {
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_1', 1, 'A')] }]));
  try {
    await box.service.addSubscription({ bgmId: 9, name: '测试番' });
    await box.service.addManual(9, 'rel_1');
    const again = new DownloadsService({
      agentDir: box.agentDir,
      store: box.store,
      deps: {
        fetchResources: async () => resourcesOf([{ slug: 'a', name: 'A', items: [] }]),
        fetchTorrent: async () => torrentFor('test'),
        createQb: () => box.qb.gateway,
        now: () => 6000
      }
    });
    assert.equal(again.settingsView().configured, true);
    assert.equal(again.settingsView().downloadRoot, join(box.agentDir, 'downloads'));
    assert.equal(readRecords(box.agentDir).length, 1);
    again.dispose();
  } finally {
    box.close();
  }
});

test('未订阅的番剧也能浏览资源并手动下载', async () => {
  const box = sandbox(
    resourcesOf([
      { slug: 'a', name: 'A', items: [releaseOf('rel_1', 1, 'A'), releaseOf('rel_2', 2, 'A')] }
    ])
  );
  try {
    const view = await box.service.resources(30);
    assert.equal(view.state, 'ok');
    assert.equal(view.availableCount, 2);
    assert.deepEqual(
      view.releases.map(release => release.releaseId),
      ['rel_2', 'rel_1']
    );
    assert.deepEqual(
      view.groups.map(group => group.name),
      ['A']
    );
    const added = await box.service.addManual(30, 'rel_1', { title: '未订阅番' });
    assert.equal(added.existing, false);
    assert.equal(added.record.title, '未订阅番');
    assert.equal(added.record.status, 'downloading');
    assert.equal(box.qb.calls.add.length, 1);
  } finally {
    box.close();
  }
});

test('资源列表区分未收录与已收录无发布', async () => {
  const box = sandbox({ state: 'no_resources', groups: [] });
  try {
    const empty = await box.service.resources(31);
    assert.equal(empty.state, 'no_resources');
    assert.deepEqual(empty.releases, []);
    box.setResources({ state: 'not_found', groups: [] });
    const missing = await box.service.resources(32);
    assert.equal(missing.state, 'not_found');
  } finally {
    box.close();
  }
});

test('暂停与继续回写真实任务状态', async () => {
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_p', 1, 'A')] }]));
  try {
    await box.service.addSubscription({ bgmId: 33, name: '测试番' });
    const added = await box.service.addManual(33, 'rel_p');
    assert.equal(added.record.status, 'downloading');
    const paused = await box.service.pause('rel_p');
    assert.equal(paused.message, null);
    assert.equal(paused.record.status, 'paused');
    assert.equal(box.qb.calls.pause.length, 1);
    const resumed = await box.service.resume('rel_p');
    assert.equal(resumed.record.status, 'downloading');
    assert.equal(box.qb.calls.resume.length, 1);
  } finally {
    box.close();
  }
});

test('外部暂停后再次读取能看到暂停状态', async () => {
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_e', 1, 'A')] }]));
  try {
    await box.service.addSubscription({ bgmId: 34, name: '测试番' });
    const added = await box.service.addManual(34, 'rel_e');
    const torrent = box.qb.torrents.find(item => item.hash === added.record.infoHash);
    torrent.state = 'pausedDL';
    torrent.progress = 0.4;
    const view = await box.service.view();
    const record = view.records.find(item => item.releaseId === 'rel_e');
    assert.equal(record.status, 'paused');
    assert.equal(record.progress, 0.4);
  } finally {
    box.close();
  }
});

test('任务从 qB 消失时标记为失败并给出原因', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_gone', 1, 'A')] }])
  );
  try {
    await box.service.addSubscription({ bgmId: 35, name: '测试番' });
    await box.service.addManual(35, 'rel_gone');
    box.qb.torrents.length = 0;
    const view = await box.service.view();
    const record = view.records.find(item => item.releaseId === 'rel_gone');
    assert.equal(record.status, 'failed');
    assert.equal(record.failureStage, 'task');
    assert.match(record.error, /找不到这个任务/);
  } finally {
    box.close();
  }
});

test('添加失败的任务可以重试并记录失败阶段', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_retry2', 1, 'A')] }]),
    torrentFor('test'),
    { failAdds: 1 }
  );
  try {
    await box.service.addSubscription({ bgmId: 36, name: '测试番' });
    const failed = await box.service.addManual(36, 'rel_retry2');
    assert.equal(failed.record.status, 'failed');
    assert.equal(failed.record.failureStage, 'add');
    const retried = await box.service.retry('rel_retry2');
    assert.equal(retried.record.status, 'downloading');
    assert.equal(retried.record.failureStage, null);
    assert.equal(box.qb.calls.add.length, 1);
  } finally {
    box.close();
  }
});

test('保存目录不在下载根目录内时只回路径不打开', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_dir', 1, 'A')] }])
  );
  try {
    await box.service.addSubscription({ bgmId: 37, name: '测试番' });
    await box.service.addManual(37, 'rel_dir');
    const view = await box.service.view();
    const record = view.records.find(item => item.releaseId === 'rel_dir');
    assert.ok(record.savePath.startsWith(join(box.agentDir, 'downloads')));
    const inside = box.service.reveal('rel_dir');
    assert.equal(inside.path, record.savePath);
    assert.equal(inside.opened, true);
    assert.deepEqual(box.revealed, [record.savePath]);
  } finally {
    box.close();
  }
});

test('本地资源跨目录按番剧归组，跳过未完成、临时文件与目录链接',async()=>{
 const box=sandbox(resourcesOf([]));
 try{
  const root=join(box.agentDir,'downloads');
  const folder=join(root,'动画');
  const other=join(root,'自定义');
  mkdirSync(folder,{recursive:true});
  mkdirSync(other);
  for(const name of ['02.mp4','10.mkv','11.mp4','01.srt','正在下载.mkv.!qB'])writeFileSync(join(folder,name),'video');
  writeFileSync(join(other,'第1集.mkv'),'video');
  writeFileSync(join(root,'空.mp4'),'');
  for(const name of ['[A] 作品 - 01 [1080p].mkv','[B] 作品 - 02 [1080p].mkv'])writeFileSync(join(root,name),'video');
  symlinkSync(box.agentDir,join(root,'越界'),'junction');
  const task={bgmId:42,title:'我的动画',savePath:folder,status:'completed',image:'https://lain.bgm.tv/cover.jpg'};
  writeRecords(box.agentDir,[
    {...task,releaseId:'r2',episodeNumber:2,torrentName:'02.mp4'},
    {...task,releaseId:'r1',episodeNumber:1,torrentName:'第1集.mkv',savePath:other},
    {...task,releaseId:'r11',episodeNumber:11,torrentName:'11.mp4',status:'paused'}
  ]);
  const library=new LocalLibrary(box.agentDir);
  const {series,warning}=await library.scan();
  assert.equal(warning,null);
  assert.equal(series.length,2);
  const show=series.find(item=>item.title===task.title);
  assert.equal(show.image,task.image);
  assert.deepEqual(show.videos.map(item=>item.label),['第 1 集','第 2 集','第 10 集']);
  const file=show.videos[1];
  assert.equal((await library.source(file.id)).path,join(folder,'02.mp4'));
  const opened=[];
  const reveal=path=>{opened.push(path);return {opened:true,message:null};};
  assert.equal((await library.reveal(file.id,reveal)).opened,true);
  await assert.rejects(library.reveal('../secret.mp4',reveal));
  assert.deepEqual(opened,[folder]);
  assert.equal(file.progressKey,'r2.'+(await box.service.videos('r2'))[0].id);
  assert.equal(JSON.stringify(series).includes(box.agentDir),false);
  const loose=series.find(item=>item.title==='作品');
  assert.equal(loose.videos.length,2);
  await assert.rejects(library.remove([file.id,loose.videos[0].id],()=>null));
  await assert.rejects(library.source('../secret.mp4'));
  assert.ok(existsSync(join(folder,'02.mp4')));
 }finally{box.close();}
});

test('本地文件替换或切换下载根后禁止旧标识播放与删除',async()=>{
 const box=sandbox(resourcesOf([]));
 try{
  const root=join(box.agentDir,'downloads');
  mkdirSync(root,{recursive:true});
  const path=join(root,'01.mp4');
  writeFileSync(path,'first');
  const library=new LocalLibrary(box.agentDir);
  const first=(await library.scan()).series[0].videos[0];
  writeFileSync(path,'new version');
  await assert.rejects(library.source(first.id));
  assert.equal((await library.remove([first.id],()=>null)).deleted,0);
  const second=(await library.scan()).series[0].videos[0];
  const next=join(box.agentDir,'next');
  mkdirSync(next);
  writeFileSync(join(box.agentDir,'bgm-download-settings.json'),JSON.stringify({settings:{downloadRoot:next}}));
  await assert.rejects(library.source(second.id));
  assert.equal((await library.remove([second.id],()=>null)).deleted,0);
  assert.deepEqual((await library.scan()).series,[]);
  assert.ok(existsSync(path));
 }finally{box.close();}
});

test('本地合集逐集删除保留字幕和目录，最后一个视频删除后才移出任务',async()=>{
 const box=sandbox(resourcesOf([]));
 try{
  const root=join(box.agentDir,'downloads');
  const dir=join(root,'合集');
  mkdirSync(dir,{recursive:true});
  for(const name of ['1.mkv','2.mkv','3.mkv','1.ass'])writeFileSync(join(dir,name),'content');
  writeRecords(box.agentDir,[{bgmId:1,releaseId:'batch',savePath:root,status:'completed',title:'合集',torrentName:'合集'}]);
  const library=new LocalLibrary(box.agentDir);
  const files=(await library.scan()).series[0].videos;
  const removed=[];
  const removeTask=async id=>{removed.push(id);return null;};
  assert.equal((await library.remove([files[0].id],removeTask)).deleted,1);
  assert.deepEqual(removed,[]);
  assert.equal(existsSync(join(dir,'1.mkv')),false);
  assert.ok(existsSync(join(dir,'2.mkv')));
  assert.equal((await library.remove(files.slice(1).map(file=>file.id),removeTask)).deleted,2);
  assert.deepEqual(removed,['batch']);
  assert.ok(existsSync(join(dir,'1.ass')));
  assert.deepEqual((await library.scan()).series,[]);
 }finally{box.close();}
});

test('本地播放只接受已完成任务的文件标识，移出后立即失效', async () => {
  const box = sandbox(resourcesOf([{slug:'a',name:'A',items:[releaseOf('video',1,'A')]}]));
  try {
    const {record} = await box.service.addManual(40,'video',{title:'测试番'});
    await assert.rejects(box.service.videos('video'), /下载完成/);
    const torrent = box.qb.torrents.find(item => item.hash === record.infoHash);
    Object.assign(torrent,{state:'uploading',progress:1,name:'第1集.mkv'});
    await box.service.view();
    await assert.rejects(box.service.videos('video'),/没有找到/);
    writeFileSync(join(record.savePath,torrent.name),'0123456789');
    const [entry] = await box.service.videos('video');
    assert.deepEqual(Object.keys(entry).sort(),['id','name']);
    assert.equal(entry.name,torrent.name);
    assert.equal((await box.service.videoSource('video',entry.id)).mime,'video/x-matroska');
    await assert.rejects(box.service.videoSource('video','../bad.mp4'));
    await box.service.remove('video',false);
    await assert.rejects(box.service.videoSource('video',entry.id));
  } finally {
    box.close();
  }
});

test('合集按自然顺序列视频，不读相邻任务、越界路径或链接目录',async () => {
  const root = mkdtempSync(join(tmpdir(),'bgm-files-'));
  try {
    const dir = join(root,'合集');
    mkdirSync(dir);
    const outside = join(root,'其他任务');
    mkdirSync(outside);
    writeFileSync(join(outside,'秘密.mp4'),'private');
    symlinkSync(outside,join(dir,'引用'),'junction');
    for (const name of ['10.mkv','2.MP4','1.webm','1.txt','3.mp4.!qB']) writeFileSync(join(dir,name),'video');
    const record = {status:'completed',torrentName:'合集',savePath:root};
    assert.deepEqual((await localVideos(root,record)).map(f=>f.name),['1.webm','2.MP4','10.mkv']);
    for(const name of ['.','..','../合集','引用','C:bad.mp4']) {
      await assert.rejects(localVideos(root,{...record,torrentName:name}));
    }
    await assert.rejects(localVideos(dir,record));
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('视频流支持整段、拖动、末尾、探测与越界响应',async () => {
  const root=mkdtempSync(join(tmpdir(),'bgm-stream-'));
  const path=join(root,'test.mp4');
  writeFileSync(path,'0123456789');
  const server=createServer((req,res)=>{void streamVideo(req,res,{path,mime:'video/mp4'});});
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port;
    const head=await fetch(url,{method:'HEAD'});
    assert.equal(head.headers.get('accept-ranges'),'bytes');
    assert.equal(head.headers.get('content-length'),'10');
    assert.equal(await head.text(),'');
    assert.equal(await (await fetch(url)).text(),'0123456789');
    for (const [range,expected,contentRange] of [['bytes=2-4','234','2-4'],['bytes=7-','789','7-9'],['bytes=-2','89','8-9'],['bytes=8-90','89','8-9']]) {
      const response=await fetch(url,{headers:{range}});
      assert.equal(response.status,206);
      assert.equal(response.headers.get('content-range'),'bytes '+contentRange+'/10');
      assert.equal(await response.text(),expected);
    }
    for(const range of ['bytes=10-','bytes=-0','bytes=3-2','bytes=0-2,5-7']){
      const response=await fetch(url,{headers:{range}});
      assert.equal(response.status,416);
      assert.equal(response.headers.get('content-range'),'bytes */10');
      await response.text();
    }
  } finally { server.close(); rmSync(root,{recursive:true,force:true}); }
});

test('移出已完成任务时删 qB 任务但保留文件' , async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_done', 1, 'A')] }])
  );
  try {
    await box.service.addSubscription({ bgmId: 40, name: '测试番' });
    const added = await box.service.addManual(40, 'rel_done');
    const torrent = box.qb.torrents.find(item => item.hash === added.record.infoHash);
    torrent.state = 'uploading';
    torrent.progress = 1;
    const view = await box.service.view();
    assert.equal(view.records[0].status, 'completed');
    const result = await box.service.remove('rel_done', false);
    assert.equal(result.removed, true);
    assert.equal(result.removedTask, true);
    assert.equal(result.message, null);
    assert.equal(box.qb.calls.delete.length, 1);
    assert.equal(box.qb.calls.delete[0].deleteFiles, false);
    assert.equal(readRecords(box.agentDir).length, 0);
  } finally {
    box.close();
  }
});

test('移出未完成任务时按勾选删除文件', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_half', 1, 'A')] }])
  );
  try {
    await box.service.addSubscription({ bgmId: 41, name: '测试番' });
    await box.service.addManual(41, 'rel_half');
    const result = await box.service.remove('rel_half', true);
    assert.equal(result.removedTask, true);
    assert.equal(box.qb.calls.delete[0].deleteFiles, true);
    assert.equal(readRecords(box.agentDir).length, 0);
  } finally {
    box.close();
  }
});

test('移出不勾选删除时保留未完成文件', async () => {
  const box = sandbox(
    resourcesOf([{ slug: 'a', name: 'A', items: [releaseOf('rel_keepfiles', 1, 'A')] }])
  );
  try {
    await box.service.addSubscription({ bgmId: 43, name: '测试番' });
    await box.service.addManual(43, 'rel_keepfiles');
    const result = await box.service.remove('rel_keepfiles', false);
    assert.equal(result.removedTask, true);
    assert.equal(box.qb.calls.delete[0].deleteFiles, false);
    assert.equal(readRecords(box.agentDir).length, 0);
  } finally {
    box.close();
  }
});

test('移出自动下载的资源后检查不再加回', async () => {
  const base = [releaseOf('rel_again', 1, 'A')];
  const box = sandbox(resourcesOf([{ slug: 'a', name: 'A', items: base }]));
  try {
    await box.service.addSubscription({
      bgmId: 42,
      name: '测试番',
      download: ruleOf({ scope: 'from', startEpisode: 1 })
    });
    assert.equal(box.qb.calls.add.length, 1);
    const result = await box.service.remove('rel_again', false);
    assert.equal(result.removed, true);
    const checked = await box.service.checkSubscription(42);
    assert.equal(checked.added, 0);
    assert.equal(box.qb.calls.add.length, 1);
  } finally {
    box.close();
  }
});
