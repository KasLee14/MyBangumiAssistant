/**
 * AGE 在线播放界面断言
 *
 * 职责：验证按钮顺序、候选展示与状态文案。
 * 边界：服务端静态渲染，不点击、不访问网络。
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { MeAgePanel } from '../../../../components/me/MeAgePanel';
import type { ResourceListView, SubscriptionRelease } from '../../../../types/protocol';
import type { AgeState } from '../../../../utils/age/ageResolve';
import type { MeTile } from '../../../../utils/meLibrary';
import { MeResourcePanel } from './MeResourcePanel';

/** 测试作品 */
const TILE: MeTile = {
  bgmId: 1,
  name: '薬屋のひとりごと',
  nameCn: '药屋少女的呢喃',
  image: null,
  year: 2023,
  collection: null,
  subscription: null,
  record: null,
  latestEpisode: null
};

/** 空闲状态 */
const IDLE: AgeState = {
  phase: 'idle',
  bgmId: null,
  keyword: '',
  items: [],
  title: '',
  target: null,
  ageId: null,
  url: null,
  opened: false,
  errorReason: null,
  errorMessage: null
};

/** 静态渲染用空回调 */
const noop = (): void => {
  /* 静态渲染不触发回调 */
};

/** 同集多版本资源 */
const RESOURCES: ResourceListView = {
  bgmId: 1,
  state: 'ok',
  releases: [
    {
      releaseId: 'ep2-a',
      title: '[同组] 作品 - 02',
      episode: '2',
      episodeNumber: 2,
      size: 400 * 1024 * 1024,
      magnet: 'magnet:a',
      groupName: '同组',
      resolution: '1080p',
      subtitle: 'INTERNAL',
      publishedAt: 2
    },
    {
      releaseId: 'ep2-b',
      title: '[同组] 作品 - 02',
      episode: '2',
      episodeNumber: 2,
      size: 400 * 1024 * 1024,
      magnet: 'magnet:b',
      groupName: '同组',
      resolution: '1080p',
      subtitle: 'INTERNAL',
      publishedAt: 1
    },
    {
      releaseId: 'ep1',
      title: '[甲] 作品 - 01',
      episode: '1',
      episodeNumber: 1,
      size: 300 * 1024 * 1024,
      magnet: 'magnet:c',
      groupName: '甲',
      resolution: '1080p',
      subtitle: 'EXTERNAL',
      publishedAt: 0
    },
    {
      releaseId: 'special',
      title: '[乙] 特别篇',
      episode: 'SP1',
      episodeNumber: null,
      size: null,
      magnet: null,
      groupName: '乙',
      resolution: '720p',
      subtitle: 'NONE',
      publishedAt: 0
    }
  ] satisfies SubscriptionRelease[],
  groups: [{ name: '同组', slug: 'same', count: 4 }],
  resolutions: ['1080p', '720p'],
  subtitles: ['INTERNAL', 'EXTERNAL', 'NONE'],
  episodeRange: { earliest: 1, latest: 2 },
  availableCount: 4,
  fetchedAt: 0
};

/** 渲染资源面板 */
function renderResource(age: AgeState, resources: ResourceListView | null = null): string {
  return renderToStaticMarkup(
    <MeResourcePanel
      tile={TILE}
      resources={resources}
      loading={false}
      error={null}
      checking={false}
      configured={false}
      records={[]}
      busyKeys={new Set()}
      releaseErrors={{}}
      age={age}
      onReload={noop}
      onCheck={noop}
      onSubscribe={noop}
      onAgePlay={noop}
      onAgeSearch={noop}
      onAgeSelect={noop}
      onAgeRetry={noop}
      onAgeRematch={noop}
      onAgeCancel={noop}
      onDownload={noop}
      onCopyResult={noop}
      onOpenTask={noop}
      onRetry={noop}
      onOpenSettings={noop}
    />
  );
}

/** 渲染 AGE 区域 */
function renderPanel(age: AgeState): string {
  return renderToStaticMarkup(
    <MeAgePanel
      state={age}
      onSearch={noop}
      onSelect={noop}
      onRetry={noop}
      onRematch={noop}
      onCancel={noop}
    />
  );
}

describe('AGE 在线播放界面', () => {
  it('7-A 播放入口只在封面，条目在年份行，订阅与检查同组有序且无独立原名', () => {
    const html = renderResource(IDLE);
    expect(html).toContain('药屋少女的呢喃');
    expect(html).not.toContain('薬屋のひとりごと');
    const header = html.slice(html.indexOf('<header class="meIdent">'), html.indexOf('</header>'));
    expect(header.match(/class="meIdentPlay"/g)).toHaveLength(1);
    expect(header.indexOf('class="meIdentPlay"')).toBeLessThan(header.indexOf('<h3>'));
    const metaStart = header.indexOf('class="meIdentMeta"');
    const metaEnd = header.indexOf('</div>', metaStart);
    const meta = header.slice(metaStart, metaEnd);
    expect(meta).toContain('2023 年');
    expect(meta).toContain('Bangumi 条目');
    expect(meta).toContain('href="https://bgm.tv/subject/1"');
    const actions = header.slice(header.indexOf('class="meIdentActions"'));
    expect(actions).toContain('添加订阅');
    expect(actions).toContain('检查更新');
    expect(actions).not.toContain('在线播放');
    expect(actions).not.toContain('Bangumi 条目');
    expect(actions.indexOf('添加订阅')).toBeLessThan(actions.indexOf('检查更新'));
  });

  it('R1 默认选中最新数字集，只渲染该集版本且没有展开入口', () => {
    const html = renderResource(IDLE, RESOURCES);
    expect(html).toContain('3 集 · 4 个版本');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-label="第 2 集"');
    expect(html).toContain('第 2 集 · 2 个版本');
    expect(html.match(/class="meReleaseWrap"/g)).toHaveLength(2);
    expect(html.match(/title="\[同组\] 作品 - 02"/g)).toHaveLength(2);
    expect(html).not.toContain('[甲] 作品 - 01');
    expect(html).not.toContain('[乙] 特别篇');
    expect(html).not.toMatch(/另有|收起其他版本|meExpand/);
  });

  it('7-I 不包含演示控件、固定数据或跳转预览', () => {
    const html = renderResource({
      ...IDLE,
      phase: 'candidates',
      bgmId: 1,
      keyword: '药屋少女的呢喃',
      items: [{ ageId: '20230220', title: '药屋少女的呢喃', year: 2023, type: 'TV' }]
    });
    expect(html).not.toMatch(/外部跳转预览|方案切换|模拟收藏|window\.saved|24 集/);
    expect(html).toContain('AGE · 选择番剧');
  });

  it('候选展示真实标题、年份、类型与同名 ID', () => {
    const html = renderPanel({
      ...IDLE,
      phase: 'candidates',
      bgmId: 1,
      keyword: '药屋少女的呢喃',
      items: [
        { ageId: '20230220', title: '药屋少女的呢喃', year: 2023, type: 'TV' },
        { ageId: '20239999', title: '药屋少女的呢喃', year: 2023, type: 'TV' }
      ]
    });
    expect(html).toContain('无法唯一确认，请选择对应版本。');
    expect(html).toContain('药屋少女的呢喃');
    expect(html).toContain('2023 年 · TV · ID 20230220');
    expect(html).toContain('ID 20239999');
    expect(html).toContain('收起');
    expect(html).toContain('在 AGE 搜索');
  });

  it('加载中可取消，错误可重试且显示简短反馈', () => {
    const loading = renderPanel({ ...IDLE, phase: 'loading', bgmId: 1, keyword: '药屋少女的呢喃' });
    expect(loading).toContain('匹配中…');
    expect(loading).toContain('取消');
    const error = renderPanel({
      ...IDLE,
      phase: 'error',
      bgmId: 1,
      keyword: '药屋少女的呢喃',
      errorReason: 'blocked',
      errorMessage: 'AGE 暂时拒绝访问或需要验证，请稍后在浏览器打开。'
    });
    expect(error).toContain('AGE 暂时拒绝访问或需要验证');
    expect(error).toContain('重试');
    expect(error).toContain('在 AGE 搜索');
    expect(error).not.toContain('stack');
  });

  it('详情降级提示选集并保留重新匹配', () => {
    const html = renderPanel({
      ...IDLE,
      phase: 'resolved',
      bgmId: 1,
      keyword: '药屋少女的呢喃',
      title: '药屋少女的呢喃',
      target: 'detail',
      ageId: '20230220',
      url: 'https://www.agedm.io/detail/20230220',
      opened: true
    });
    expect(html).toContain('AGE 无法确认第一集，已打开详情页，请在 AGE 选集。');
    expect(html).toContain('重新匹配');
    expect(html).not.toContain('打开播放页');
  });
});
