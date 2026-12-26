/**
 * 本地资源页回归
 *
 * 职责：验证目录展示、恢复、选中范围、确认和删除结果。
 * 边界：只操作临时浏览器页面及其内存目录。
 */
import assert from 'node:assert/strict';

import type { Page } from 'playwright-core';

import { API_PATHS as api } from '@bgm/contract';

import type { MediaLog } from './media-fixture.js';

/** 校验当前可见的分组和顺序 */
async function titles(page: Page, ...expected: string[]): Promise<void> {
  assert.deepEqual(
    await page.locator('.libTitle strong').allTextContents(),
    expected,
    '番剧分组或顺序不符'
  );
}

/** 核对目录摘要和排序，恢复名称顺序 */
async function browse(page: Page): Promise<string> {
  await page.getByText('2 部番剧 · 3 个视频 · 11 MB', { exact: true }).waitFor();
  await titles(page, '蓝色列车', '春日小镇');
  const toggle = page.locator('.libToggle').filter({ hasText: '蓝色列车' });
  const files = page.locator('.libFile span');
  assert.deepEqual(await files.allTextContents(), ['Train-1.webm', 'Train-2.webm']);
  await toggle.click();
  assert.equal(await files.count(), 0);
  await page.getByRole('button', { name: '按名称 ↑' }).click();
  await titles(page, '春日小镇', '蓝色列车');
  await page.getByRole('button', { name: '按大小 ↓' }).click();
  await toggle.click();
  await titles(page, '蓝色列车', '春日小镇');
  assert.equal(await files.count(), 2);
  return '11 MB · 展开两集，按容量降序后恢复原序';
}

/** 逐次切换关键词，防止上一次的结果残留 */
async function search(page: Page): Promise<string> {
  const query = page.getByPlaceholder('搜索番名或文件');
  await query.fill('蓝色');
  await titles(page, '蓝色列车');
  await query.fill('  tOwN-9  ');
  await titles(page, '春日小镇');
  await query.fill('第 2 集');
  await titles(page, '蓝色列车');
  await query.fill('不存在');
  await page.getByText('没有匹配的番剧或视频。').waitFor();
  await titles(page);
  await page.getByLabel('清空搜索').click();
  await titles(page, '蓝色列车', '春日小镇');
  return '番名、文件名、集号均命中目标组，清空后恢复两组';
}

/** 失败后重新读取，部分目录跳过时仍可访问成功项 */
async function scan(page: Page, log: MediaLog): Promise<string> {
  await page.getByText('无法访问测试目录').waitFor();
  await titles(page);
  log.recovered = true;
  await page.getByRole('button', { name: '重新扫描' }).click();
  await page.getByText('已跳过不可读目录').waitFor();
  await titles(page, '蓝色列车', '春日小镇');
  assert.equal(await page.getByText('无法访问测试目录').count(), 0);
  return '重扫恢复两组，旧错误消失，跳过目录提示保留';
}

/** 从空目录直接定位下载设置 */
async function empty(page: Page): Promise<string> {
  await page.getByText('下载目录里还没有视频。').waitFor();
  await titles(page);
  await page.getByRole('button', { name: '设置下载目录' }).click();
  const root = page.getByLabel('下载根目录', { exact: true });
  await root.waitFor();
  assert.equal(await root.inputValue(), 'X:/fixture');
  return '空目录 → 下载设置 → X:/fixture';
}

/** 对照确认清单、实际提交和重扫后的相邻文件 */
async function remove(
  page: Page,
  log: MediaLog,
  mode: 'single' | 'batch' | 'denied' | 'limit'
): Promise<string> {
  const confirm = page.getByRole('button', { name: '永久删除', exact: true });
  const cancel = page.getByRole('button', { name: '取消', exact: true });
  const list = page.locator('.libConfirm li');
  const single = page.getByLabel('删除 Train-2.webm', { exact: true });
  await page.getByLabel('删除《蓝色列车》的全部视频').click();
  await confirm.waitFor();
  if (mode === 'limit') {
    assert.equal(await list.count(), 501);
    await page.getByText(/一次最多删除 500 个视频/).waitFor();
    assert.ok(await confirm.isDisabled());
    await cancel.click();
    assert.deepEqual(log.deletions, []);
    return '501 项禁止提交，取消没有删除请求';
  }
  assert.deepEqual(await list.allTextContents(), ['Train-1.webm', 'Train-2.webm']);
  await page.getByText(/移出对应下载任务/).waitFor();
  if (mode !== 'batch') {
    await cancel.click();
    await confirm.waitFor({ state: 'detached' });
    assert.deepEqual(log.deletions, []);
    await single.click();
    assert.deepEqual(await list.allTextContents(), ['Train-2.webm']);
  }
  const expected = mode === 'batch' ? ['library-1', 'library-2'] : ['library-2'];
  await Promise.all([page.waitForResponse('**' + api.libraryScan), confirm.click()]);
  assert.deepEqual(log.deletions, [expected], '提交次数或目标文件不符');
  await page
    .getByText(mode === 'denied' ? '文件被占用' : '已删除 ' + expected.length + ' 个视频。')
    .waitFor();
  await page.locator('.libTitle strong').first().waitFor();
  if (mode === 'denied') {
    await single.waitFor();
    assert.ok(await single.isEnabled());
    assert.equal(await page.getByText(/已删除 \d+ 个视频/).count(), 0);
    await titles(page, '蓝色列车', '春日小镇');
    return '删除被拒，原文件与相邻番剧均保留';
  }
  assert.ok(log.reloads > 0, '关联任务未刷新');
  if (mode === 'batch') {
    await titles(page, '春日小镇');
    await page.getByText('1 部番剧 · 1 个视频 · 8 MB').waitFor();
  } else {
    await titles(page, '蓝色列车', '春日小镇');
    await page.getByText('2 部番剧 · 2 个视频 · 9 MB').waitFor();
    assert.deepEqual(await page.locator('.libFile span').allTextContents(), ['Train-1.webm']);
  }
  return '仅删除 ' + expected.join('、') + '，目录与任务已刷新';
}

/** 按场景执行页面操作 */
export const libraryActions = {
  'library-browse': browse,
  'library-search': search,
  'library-scan': scan,
  'library-empty': empty,
  'library-delete': (page: Page, log: MediaLog) => remove(page, log, 'single'),
  'library-batch': (page: Page, log: MediaLog) => remove(page, log, 'batch'),
  'library-denied': (page: Page, log: MediaLog) => remove(page, log, 'denied'),
  'library-limit': (page: Page, log: MediaLog) => remove(page, log, 'limit')
};
