/**
 * 本地媒体样本
 *
 * 职责：给每条用例独立的目录、合集文件、可解码的视频流和操作记录。
 * 边界：仅覆盖 prepareHome 已隔离的接口。删除只改变内存列表。
 */
import { readFileSync } from 'node:fs';

import type { Page, Route } from 'playwright-core';

import { API_PATHS as api, type LibrarySeries, type LibraryVideo } from '@bgm/contract';

/** 构造与队列共享进度标识的本地文件 */
function train(n: number): LibraryVideo {
  return {
    id: 'library-' + n,
    name: 'Train-' + n + '.webm',
    size: n * 1024 * 1024,
    label: '第 ' + n + ' 集',
    releaseId: 'train-1',
    progressKey: 'train-1.file-' + n
  };
}

/** 32 秒无声 VP9 色块，支持浏览器拖动和恢复播放 */
function stream(route: Route): Promise<void> {
  const bytes = readFileSync(new URL('../../../../../fixtures/playback.webm', import.meta.url));
  const range = route.request().headers().range;
  const headers = { 'Accept-Ranges': 'bytes' };
  if (!range) return route.fulfill({ contentType: 'video/webm', headers, body: bytes });
  const match = /^bytes=(\d+)-(\d*)$/u.exec(range);
  const start = Number(match?.[1]);
  const end = Math.min(Number(match?.[2] || bytes.length - 1), bytes.length - 1);
  if (!match || start > end) return route.fulfill({ status: 416 });
  return route.fulfill({
    status: 206,
    contentType: 'video/webm',
    headers: { ...headers, 'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes.length },
    body: bytes.subarray(start, end + 1)
  });
}

/** 保留变更请求，供取消、提交和刷新断言使用 */
export interface MediaLog {
  /** 按请求分组的文件标识 */
  deletions: string[][];
  /** 提交之后的队列读取次数 */
  reloads: number;
  /** 必须在观察到页面错误之后才允许重试成功 */
  recovered: boolean;
}

/** 主界面启动后、进入资源页之前安装测试响应 */
export async function prepareMedia(page: Page, action: string): Promise<MediaLog> {
  const log: MediaLog = { deletions: [], reloads: 0, recovered: false };
  const series: LibrarySeries[] = [
    {
      id: 'train',
      title: '蓝色列车',
      image: null,
      videos: Array.from({ length: action === 'library-limit' ? 501 : 2 }, (_, i) => train(i + 1))
    },
    {
      id: 'town',
      title: '春日小镇',
      image: null,
      videos: [
        {
          id: 'town-9',
          name: 'Town-9.webm',
          label: '第 9 集',
          size: 8 * 1024 * 1024,
          releaseId: null,
          progressKey: 'town-9'
        }
      ]
    }
  ];
  await page.route('**/api/**', async route => {
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    const failed = (message: string) => route.fulfill({ status: 409, json: { message } });
    switch (pathname) {
      case api.downloads:
        if (log.deletions.length) log.reloads++;
        return route.fallback();
      case api.libraryScan:
        if (action === 'library-scan' && !log.recovered) {
          return failed('无法访问测试目录');
        }
        return route.fulfill({
          json: {
            root: 'X:/fixture',
            warning: action === 'library-scan' ? '已跳过不可读目录' : null,
            series: action === 'library-empty' ? [] : series.filter(item => item.videos.length)
          }
        });
      case api.libraryDelete: {
        if (req.method() !== 'POST') return failed('需要 POST');
        const { ids } = req.postDataJSON() as { ids: string[] };
        log.deletions.push(ids);
        if (action === 'library-denied') return failed('文件被占用');
        let deleted = 0;
        for (const row of series) {
          const keep = row.videos.filter(item => !ids.includes(item.id));
          deleted += row.videos.length - keep.length;
          row.videos = keep;
        }
        return route.fulfill({ json: { deleted, message: null } });
      }
      case api.downloadVideos: {
        const { releaseId } = req.postDataJSON() as { releaseId: string };
        if (action === 'player-missing' && !log.recovered) {
          return failed('任务文件已移动');
        }
        const numbers = releaseId === 'train-1' ? [1, 2] : releaseId === 'train-3' ? [3] : [];
        return route.fulfill({
          json: numbers.map(n => ({ id: 'file-' + n, name: train(n).name }))
        });
      }
      case api.libraryStream:
        if (action === 'player-failure' && searchParams.get('id') === 'library-1')
          return route.fulfill({ contentType: 'video/webm', body: 'invalid' });
        return stream(route);
      case api.downloadStream:
        return stream(route);
      default:
        return route.fallback();
    }
  });
  return log;
}
