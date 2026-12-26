/**
 * 本地播放器回归
 *
 * 职责：从队列和资源页操作真实视频元素，验证选集、续播、控制和错误恢复。
 * 边界：所有媒体和下载接口均由一次性页面拦截，浏览器负责解码与进度事件。
 */
import assert from 'node:assert/strict';

import type { Page } from 'playwright-core';

import { API_PATHS as api } from '@bgm/contract';

import { libraryActions } from './library.js';
import { prepareMedia, type MediaLog } from './media-fixture.js';

/** 从下载队列打开同番的第一条已完成任务 */
async function queue(page: Page): Promise<void> {
  await page.getByRole('tab', { name: /下载/ }).click();
  await page.getByRole('tab', { name: /全部/ }).click();
  const train = page.locator('.meTask').filter({ hasText: '蓝色列车' });
  const active = train.filter({ hasText: '第 4 集' });
  await active.waitFor();
  assert.equal(await active.getByRole('button', { name: '播放' }).count(), 0);
  await page.getByRole('tab', { name: /已完成/ }).click();
  await train.filter({ hasText: '第 1 集' }).getByRole('button', { name: '播放' }).click();
}

/** 等待目标视频真正开始自动播放，暂停以便精确断言时间 */
async function decoded(page: Page, n: number, task = false): Promise<void> {
  const expected = task
    ? api.downloadStream + '?releaseId=train-' + (n === 3 ? 3 : 1) + '&id=file-' + n
    : api.libraryStream + '?id=library-' + n;
  await page.waitForFunction(path => {
    const video = document.querySelector<HTMLVideoElement>('dialog video');
    if (
      video?.getAttribute('src') !== path ||
      video.readyState < 3 ||
      video.seeking ||
      video.paused
    )
      return false;
    video.pause();
    return video.videoWidth > 0 && video.duration === 32;
  }, expected);
  assert.equal(
    await page.locator('dialog video').getAttribute('aria-label'),
    'Train-' + n + '.webm'
  );
}

/** 等待定位完成，不用固定时长等待媒体事件 */
async function at(page: Page, time: number): Promise<void> {
  await page.waitForFunction(value => {
    const video = document.querySelector<HTMLVideoElement>('dialog video');
    return video && !video.seeking && Math.abs(video.currentTime - value) < 0.1;
  }, time);
}

/** 跳转到指定秒数 */
async function seek(page: Page, time: number): Promise<void> {
  await page.locator('dialog video').evaluate((el: HTMLVideoElement, value) => {
    el.currentTime = value;
  }, time);
  await at(page, time);
}

/** 从组播放按钮进入首集 */
async function first(page: Page): Promise<void> {
  await page
    .locator('.libSeries')
    .filter({ hasText: '蓝色列车' })
    .getByRole('button', { name: '播放', exact: true })
    .click();
}

/** 关闭后确认视频已卸载 */
async function close(page: Page): Promise<void> {
  await page.getByLabel('关闭播放器').click();
  await page.getByRole('dialog', { name: '本地播放' }).waitFor({ state: 'detached' });
}

/** 同番任务与合集文件的两级切换 */
async function episodes(page: Page): Promise<string> {
  await queue(page);
  await decoded(page, 1, true);
  const tasks = page.locator('.localPlayer header .nr-select select');
  const files = page
    .locator('.localPlayer .nr-select')
    .filter({ has: page.getByRole('combobox', { name: '选择合集文件' }) })
    .locator('select');
  const prev = page.getByLabel('上一集', { exact: true });
  const next = page.getByLabel('下一集', { exact: true });
  assert.deepEqual(
    await tasks
      .locator('option')
      .evaluateAll(items => items.map(el => (el as HTMLOptionElement).value)),
    ['train-1', 'train-3']
  );
  assert.deepEqual(await files.locator('option').allTextContents(), [
    'Train-1.webm',
    'Train-2.webm'
  ]);
  assert.ok(await prev.isDisabled());
  await page.getByRole('combobox', { name: '播放速度' }).click();
  await page.getByRole('option', { name: '1.5×', exact: true }).click();
  await next.click();
  await decoded(page, 2, true);
  assert.equal(await files.inputValue(), '1');
  await next.click();
  await decoded(page, 3, true);
  assert.equal(await tasks.inputValue(), 'train-3');
  assert.ok(await next.isDisabled());
  assert.equal(await files.count(), 0);
  assert.equal(
    await page.locator('dialog video').evaluate((el: HTMLVideoElement) => el.playbackRate),
    1.5
  );
  await prev.click();
  await decoded(page, 1, true);
  await page.getByRole('combobox', { name: '选择合集文件' }).click();
  await page.getByRole('option', { name: 'Train-2.webm' }).click();
  await decoded(page, 2, true);
  await page.getByRole('combobox', { name: '选择已下载的集数' }).click();
  await page.getByRole('option').nth(1).click();
  await decoded(page, 3, true);
  return '仅两个已完成任务，合集 1 → 2 → 任务 3，手动选集与 1.5 倍速正常';
}

/** 从队列定位后关闭，再从目录按单集进入 */
async function resume(page: Page): Promise<string> {
  await queue(page);
  await page.getByRole('combobox', { name: '选择合集文件' }).click();
  await page.getByRole('option', { name: 'Train-2.webm' }).click();
  await decoded(page, 2, true);
  await seek(page, 12);
  await close(page);
  assert.equal(await progress(page, 2), '12', '关闭后未保存合集第 2 个文件的进度');
  await page.getByRole('tab', { name: /本地资源/ }).click();
  await page.locator('.libFile').filter({ hasText: 'Train-2.webm' }).click();
  await decoded(page, 2);
  const time = await page
    .locator('dialog video')
    .evaluate((el: HTMLVideoElement) => el.currentTime);
  assert.ok(time >= 12 && time < 13, '重开后播放位置为 ' + time + ' 秒');
  const restart = page.getByRole('button', { name: /已续播/ });
  await restart.click();
  await at(page, 0);
  assert.equal(await restart.count(), 0);
  return '队列合集第 2 个文件 → 资源页同文件续播 12 秒 → 从头播放';
}

/** 读取播放器实际保存的独立进度 */
async function progress(page: Page, n: number): Promise<string | null> {
  return page.evaluate(index => localStorage.getItem('bgm.video.train-1.file-' + index), n);
}

/** 核对片头、片尾临界点和切集隔离 */
async function bounds(page: Page): Promise<string> {
  await first(page);
  await decoded(page, 1);
  await seek(page, 3);
  await page.getByLabel('下一集', { exact: true }).click();
  await decoded(page, 2);
  assert.equal(await progress(page, 1), '3');
  assert.equal(await progress(page, 2), null);
  assert.ok(
    await page.locator('dialog video').evaluate((el: HTMLVideoElement) => el.currentTime < 3)
  );
  await seek(page, 14);
  await page.getByLabel('上一集', { exact: true }).click();
  assert.equal(await progress(page, 2), '14', '切回首集时未保存第二集进度');
  await decoded(page, 1);
  await page.getByRole('button', { name: /已续播/ }).waitFor();
  await seek(page, 2);
  await page.getByLabel('下一集', { exact: true }).click();
  await decoded(page, 2);
  assert.equal(await progress(page, 1), null);
  const resumed = await page
    .locator('dialog video')
    .evaluate((el: HTMLVideoElement) => el.currentTime);
  assert.ok(
    resumed >= 14 && resumed < 15,
    '第二集没有从自己的进度继续播放，实际为 ' + resumed + ' 秒'
  );
  await seek(page, 29);
  await close(page);
  assert.equal(await progress(page, 2), null);
  return '3 秒可续播，2 秒与剩余 3 秒清除，各集进度独立';
}

/** 发送真实键盘事件，检查播放状态和资源释放 */
async function keys(page: Page): Promise<string> {
  await first(page);
  await decoded(page, 1);
  const video = page.locator('dialog video');
  const handle = await video.elementHandle();
  await video.press('Space');
  await page.waitForFunction(
    () => document.querySelector<HTMLVideoElement>('dialog video')?.paused === false
  );
  await video.press('Space');
  assert.ok(await video.evaluate((el: HTMLVideoElement) => el.paused));
  await seek(page, 4);
  await video.press('ArrowRight');
  await at(page, 14);
  await video.press('ArrowLeft');
  await at(page, 4);
  await video.press('ArrowLeft');
  await at(page, 0);
  await video.press('Escape');
  await video.waitFor({ state: 'detached' });
  assert.ok(
    await handle.evaluate(el => !el.hasAttribute('src') && (el as HTMLVideoElement).paused)
  );
  return '空格播放与暂停，4 → 14 → 4 → 0 秒，Esc 后源已释放';
}

/** 通过原生文件选择器载入错误和正确的本地字幕 */
async function subtitle(page: Page): Promise<string> {
  await first(page);
  await decoded(page, 1);
  const load = async (text: string) => {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: '字幕', exact: true }).click()
    ]);
    await chooser.setFiles({ name: 'demo.srt', mimeType: 'text/plain', buffer: Buffer.from(text) });
  };
  await load('无效字幕');
  await page.getByRole('button', { name: /字幕加载失败/ }).click();
  await load('1\n00:00:00,000 --> 00:00:20,000\n测试列车\n');
  await page.waitForFunction(() => {
    const track = document.querySelector<HTMLTrackElement>('dialog track')?.track;
    return (
      track?.mode === 'showing' && (track.cues?.[0] as VTTCue | undefined)?.text === '测试列车'
    );
  });
  await page.getByLabel('下一集', { exact: true }).click();
  await decoded(page, 2);
  assert.equal(await page.locator('dialog track').getAttribute('src'), null);
  assert.equal(await page.getByTitle('demo.srt').count(), 0);
  return '无效字幕提示 → SRT 文本已显示 → 切集清空';
}

/** 非法媒体不能阻碍下一集播放 */
async function failure(page: Page): Promise<string> {
  await first(page);
  const error = page.getByRole('alert').filter({ hasText: '无法播放此视频' });
  await error.waitFor();
  assert.ok(await page.locator('dialog video').isHidden());
  await page.getByLabel('下一集', { exact: true }).click();
  await decoded(page, 2);
  assert.equal(await error.count(), 0);
  return '损坏视频已提示，第二集实际解码成功';
}

/** 任务文件读取失败后关闭重开 */
async function missing(page: Page, log: MediaLog): Promise<string> {
  await queue(page);
  await page.getByText('任务文件已移动').waitFor();
  assert.ok(await page.getByRole('button', { name: '字幕', exact: true }).isDisabled());
  log.recovered = true;
  await close(page);
  await page
    .locator('.meTask')
    .filter({ hasText: '蓝色列车' })
    .filter({ hasText: '第 1 集' })
    .getByRole('button', { name: '播放' })
    .click();
  await decoded(page, 1, true);
  assert.equal(await page.getByText('任务文件已移动').count(), 0);
  return '文件列表错误可见，关闭重开后播放成功';
}

/** 回归动作与执行函数一一对应 */
const actions = {
  ...libraryActions,
  'player-episodes': episodes,
  'player-resume': resume,
  'player-bounds': bounds,
  'player-keys': keys,
  'player-subtitle': subtitle,
  'player-failure': failure,
  'player-missing': missing
};

/** 工作台可登记的媒体动作 */
export type MediaAction = keyof typeof actions;

/** 在真实主页进入对应入口 */
export async function mediaJourney(page: Page, action: MediaAction): Promise<string> {
  const log = await prepareMedia(page, action);
  await page.getByText('我的 Bangumi', { exact: true }).click();
  if (action !== 'player-episodes' && action !== 'player-resume' && action !== 'player-missing') {
    await page.getByRole('tab', { name: /本地资源/ }).click();
    if (action !== 'library-scan' && action !== 'library-empty')
      await page.locator('.libTitle strong').first().waitFor();
  }
  return actions[action](page, log);
}
