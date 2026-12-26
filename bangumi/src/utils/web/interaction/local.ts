/**
 * 本地页面流程
 *
 * 职责：验证目录、配置、资源和请求恢复的页面状态。
 * 边界：只读本机目录，样本请求全部由浏览器拦截。
 */
import type { Page } from 'playwright-core';

import { API_PATHS } from '@bgm/contract';

import { DOM } from '../dom.js';
import type { InteractionStep } from './types.js';

/** 仅首轮目录读取返回故障 */
export async function prepareLocal(page: Page): Promise<void> {
  await page.route('**' + API_PATHS.tools, route =>
    route.fulfill({ status: 503, json: { message: '目录暂不可用' } })
  );
}

/** 比较目录选择和权限标记 */
async function tools(page: Page, retry: boolean): Promise<string> {
  if (retry) {
    await page.locator('.toolsStateError').filter({ hasText: '目录暂不可用' }).waitFor();
    if (await page.locator('.toolsDetail').count()) throw Error('失败后残留工具详情');
    await page.unroute('**' + API_PATHS.tools);
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await page.locator('.toolsDetailName').waitFor();
  const names = await page.locator('.toolsNavCode').allTextContents();
  const expected =
    'search_subjects search_persons search_characters get_releases get_calendar browse_subjects get_details get_relations get_subject_comments get_user_collections resolve_age get_subscriptions manage_subscription get_subscription_options preview_subscription update_subscription_rule check_subscription get_downloads manage_download test_download_connection'.split(
      ' '
    );
  if (names.length !== expected.length || expected.some(name => !names.includes(name)))
    throw Error('工具目录不匹配：' + names.join(','));
  for (const [name, access] of [
    ['manage_download', '写入'],
    ['search_subjects', '只读']
  ] as const) {
    await page.locator('.toolsNavItem').filter({ hasText: name }).click();
    if (
      (await page.locator('.toolsNavItem[data-current=true] .toolsNavCode').innerText()) !== name ||
      (await page.locator('.toolsDetailName').innerText()) !== name ||
      (await page.locator('.toolsBadges .appPill').first().innerText()) !== access
    )
      throw Error('选择与详情或权限不一致：' + name);
  }
  return '20 项，下载管理写入 → 作品搜索只读';
}

/** 验证提示词、工具和 API 详情来回切换 */
async function agent(page: Page): Promise<string> {
  const paper = page.locator('.agentMain .paper');
  const first = await paper.innerText();
  if (!first.trim()) throw Error('提示词正文为空');
  await page.locator('.agentSideViews').getByText('工具', { exact: true }).click();
  const target = page.locator('.api-block').filter({ hasText: 'subject_search' });
  await target.click();
  await page.locator('.agentMain .crumb').filter({ hasText: 'search_subjects' }).waitFor();
  await page.locator('.side-card .tag.pink').filter({ hasText: 'subject_search' }).waitFor();
  await page
    .locator('.preview-stage .vRowCardLink[href="https://bgm.tv/subject/1424"]')
    .first()
    .waitFor();
  await page.locator('.agentSideViews').getByText('提示词', { exact: true }).click();
  if ((await paper.innerText()) !== first || (await page.locator('.preview-stage').count()))
    throw Error('提示词未还原');
  return '原提示词 → search_subjects → subject_search → 原提示词';
}

/** 模拟可控响应并验证重试与迟到结果隔离 */
async function sample(page: Page, reset: boolean): Promise<string> {
  const root = page.locator(DOM.preview);
  const original = root.locator('.vRowCardLink[href="https://bgm.tv/subject/1424"]');
  await original.first().waitFor();
  await page.locator(DOM.rawToggle).click();
  const data = JSON.parse(await page.locator(DOM.raw).inputValue()) as {
    data: Record<string, unknown>[];
  };
  data.data = [
    { ...data.data[1], name: '仅重试可见', id: 99123, url: 'https://bgm.tv/subject/99123' }
  ];
  const source = page.locator('[data-regression-source]');
  const button = page.locator('[data-regression-live]');
  const path = '**' + API_PATHS.regressionSample;
  let count = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(path, async route => {
    count++;
    if (reset) await gate;
    if (!reset && count === 1)
      await route.fulfill({ status: 503, json: { message: '样本暂不可用' } });
    else await route.fulfill({ json: data });
  });
  try {
    const [req] = await Promise.all([page.waitForRequest(path), button.click()]);
    if (
      req.method() !== 'POST' ||
      (req.postDataJSON() as { kind: string }).kind !== 'subject_search'
    )
      throw Error('样本请求目标错误');
    if (reset) {
      await page.getByRole('button', { name: '重置参数' }).click();
      const done = page.waitForResponse(path);
      release();
      await (await done).finished();
      await page.evaluate(
        () =>
          new Promise<void>(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      );
    } else await page.locator('.labRequestError').filter({ hasText: '样本暂不可用' }).waitFor();
    if (
      !(await original.first().isVisible()) ||
      (await source.innerText()) !== '本地样本' ||
      (await button.isDisabled())
    )
      throw Error('原样本丢失或请求按钮未恢复');
    if (reset) return '重置后仍为本地样本 1424';
    await button.click();
    await root
      .locator('.vCardLink[href="https://bgm.tv/subject/99123"]')
      .filter({ hasText: '仅重试可见' })
      .waitFor();
    if (
      count !== 2 ||
      (await source.innerText()) !== '真实响应' ||
      (await page.locator('.labRequestError').count()) ||
      (await original.count())
    )
      throw Error('重试后未清除错误或旧结果');
    return '503 → 保留 1424 → 重试显示 99123';
  } finally {
    release();
  }
}

/** 执行本机页面验证 */
export async function localJourney(
  page: Page,
  action: Extract<InteractionStep, { kind: 'journey' }>['action']
): Promise<string> {
  if (action === 'tools' || action === 'tools-retry') return tools(page, action === 'tools-retry');
  if (action === 'agent') return agent(page);
  if (action === 'sample-reset' || action === 'sample-retry')
    return sample(page, action === 'sample-reset');
  const rows = page.locator(DOM.templatePreview + ' .vRelRow');
  const titles = () => rows.evaluateAll(els => els.map(el => el.getAttribute('title')));
  await rows.first().waitFor();
  const before = await titles();
  if (before.length !== 2 || !before[0] || before[0] === before[1]) throw Error('初始版本不符');
  await page.getByRole('button', { name: '查看其他版本' }).click();
  const all = await titles();
  if (
    all.length < 4 ||
    new Set(all).size !== all.length ||
    before.some((item, n) => item !== all[n])
  )
    throw Error('展开后版本丢失、重复或重排');
  await page.getByRole('button', { name: '收起其他版本' }).click();
  if (JSON.stringify(await titles()) !== JSON.stringify(before)) throw Error('收起后版本未恢复');
  return '2 → ' + all.length + ' → 2';
}
