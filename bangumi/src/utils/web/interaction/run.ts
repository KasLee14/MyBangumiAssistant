/**
 * 交互用例执行器
 *
 * 职责：起浏览器、点元素、等地址或新标签页，按步返回结果。
 * 边界：保留交互证据，不审批视觉基线。
 */
import type { Browser, Page } from 'playwright-core';

import { createBrowser } from '../browser.js';
import { DOM } from '../dom.js';
import { INTERACTION_CASES } from './cases.js';
import { isolate, Journey } from './flow.js';
import { formJourney } from './forms.js';
import { record } from './history.js';
import { homeJourney, prepareHome } from './home.js';
import { localJourney, prepareLocal } from './local.js';
import { mediaJourney } from './media.js';
import { commentState, componentState } from './scenarios.js';
import type {
  InteractionCase,
  InteractionCaseResult,
  InteractionRunOptions,
  InteractionStep,
  InteractionStepResult
} from './types.js';

/** 普通动作的单步上限。 */
const STEP_TIMEOUT_MS = 20_000;

/** 外链新标签页要真加载，给更长的上限。 */
const POPUP_TIMEOUT_MS = 45_000;

/** 执行一个动作。 */
async function runStep(
  page: Page,
  step: InteractionStep,
  journey: Journey,
  live: boolean,
  timeoutMs: number
): Promise<InteractionStepResult> {
  const startedAt = Date.now();
  try {
    const pass = (detail: string) => ({
      label: step.label,
      ok: true,
      detail,
      ms: Date.now() - startedAt
    });
    if (step.kind === 'media') return pass(await mediaJourney(page, step.action));
    if (step.kind === 'journey') {
      if (step.action === 'form-custom' || step.action === 'form-presets')
        return pass(await formJourney(page, step.action));
      if (step.action === 'queue' || step.action === 'rule' || step.action === 'chat')
        return pass(await homeJourney(page, step.action));
      return pass(await localJourney(page, step.action));
    }
    if (step.kind === 'component') return pass(await componentState(page, live, step.variant));
    if (step.kind === 'turn') return pass(await journey.send(page, step));
    if (step.kind === 'comment') return pass(await commentState(page, step.expanded));
    if (step.kind === 'press') {
      await page.locator(step.selector).first().press(step.key);
      return pass(step.key);
    }
    if (step.kind === 'link') {
      const link = page.locator(DOM.templatePreview).locator(step.selector).first();
      await link.waitFor({ timeout: 5000 });
      if ((await link.getAttribute('href')) !== step.href) throw new Error('目标地址不符');
      if (step.href === null) {
        await link.focus();
        if (await link.evaluate(el => el === document.activeElement))
          throw new Error('无链接仍可聚焦');
        return pass('无地址，不可聚焦');
      }
      await page.context().route(step.href, route => route.fulfill({ status: 200, body: 'ok' }));
      const [popup] = await Promise.all([
        page.waitForEvent('popup', { timeout: timeoutMs }),
        link.press('Enter')
      ]);
      try {
        await popup.waitForURL(step.href, { timeout: timeoutMs });
        return pass(popup.url());
      } finally {
        await popup.close();
      }
    }
    if (step.kind === 'click') {
      await page
        .locator(step.selector)
        .nth(step.nth ?? 0)
        .click({ timeout: timeoutMs });
      return { label: step.label, ok: true, detail: '已点击', ms: Date.now() - startedAt };
    }
    if (step.kind === 'visible') {
      await page.locator(step.selector).first().waitFor({ state: 'visible', timeout: timeoutMs });
      return { label: step.label, ok: true, detail: '可见', ms: Date.now() - startedAt };
    }
    if (step.kind === 'url') {
      await page.waitForURL(url => url.href.includes(step.contains), { timeout: timeoutMs });
      return { label: step.label, ok: true, detail: page.url(), ms: Date.now() - startedAt };
    }
    const link =
      step.kind === 'popup'
        ? page.locator(step.selector).nth(step.nth ?? 0)
        : page.locator(step.selector + ':visible').first();
    const expected = step.kind === 'popup' ? step.urlContains : await link.getAttribute('href');
    if (
      !expected ||
      (step.kind === 'openResult' && !expected.startsWith('https://bgm.tv' + step.path))
    )
      throw new Error('目标地址错误');
    const [popup] = await Promise.all([
      page.waitForEvent('popup', { timeout: timeoutMs }),
      link.click({ timeout: timeoutMs })
    ]);
    try {
      await popup.waitForURL(url => url.href === expected, {
        timeout: POPUP_TIMEOUT_MS,
        waitUntil: 'commit'
      });
      const actual = popup.url();
      return { label: step.label, ok: true, detail: actual, ms: Date.now() - startedAt };
    } finally {
      await popup.close().catch(() => undefined);
    }
  } catch (error) {
    return {
      label: step.label,
      ok: false,
      detail: error instanceof Error ? (error.message.split('\n')[0] ?? '') : String(error),
      ms: Date.now() - startedAt
    };
  }
}

/** 执行一条交互用例。 */
export async function runInteractionCase(
  def: InteractionCase,
  options: InteractionRunOptions,
  browser: Browser
): Promise<InteractionCaseResult> {
  const startedAt = Date.now();
  const steps: InteractionStepResult[] = [];
  const context = await browser.newContext({
    viewport: { width: def.width ?? 1440, height: 900 },
    locale: 'zh-CN',
    timezoneId: 'UTC'
  });
  let release: (() => Promise<void>) | undefined;
  try {
    if (options.token !== undefined) {
      await context.addCookies([
        { name: 'bgm_web_token', value: options.token, url: options.origin }
      ]);
    }
    if (def.mode !== 'live' && def.mode !== 'flow') {
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === options.origin) return route.continue();
        if (route.request().resourceType() === 'image')
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="112"><rect width="80" height="112" fill="#ebe8eb"/></svg>'
          });
        if (route.request().isNavigationRequest() && url.hostname === 'bgm.tv')
          return route.fulfill({ body: 'ok' });
        return route.abort();
      });
    }
    const page = await context.newPage();
    if (def.page && def.path === '/')
      await prepareHome(
        page,
        def.steps.some(step => step.kind === 'media')
      );
    if (def.id === 'local-tools-retry') await prepareLocal(page);
    page.setDefaultTimeout(options.timeoutMs);
    const journey = new Journey();
    if (def.mode === 'flow') release = await isolate(page);
    await page.goto(`${options.origin}${def.path}`, { waitUntil: 'domcontentloaded' });
    await page
      .locator(
        def.page
          ? 'body'
          : def.mode === 'flow'
            ? '#composer-input'
            : def.mode === 'live' || def.mode === 'replay'
              ? DOM.preview
              : DOM.templatePreview
      )
      .waitFor({ state: 'visible', timeout: options.timeoutMs });

    for (const step of def.steps) {
      const result = await runStep(page, step, journey, def.mode === 'live', STEP_TIMEOUT_MS);
      if (step.kind === 'comment') {
        const bytes = await page
          .locator(DOM.templatePreview)
          .screenshot({ type: 'jpeg', quality: 68, timeout: 4000 })
          .catch(() => undefined);
        if (bytes) result.image = 'data:image/jpeg;base64,' + bytes.toString('base64');
      }
      steps.push(result);
      if (!result.ok) {
        return {
          id: def.id,
          ok: false,
          ms: Date.now() - startedAt,
          steps,
          message: `${step.label}：${result.detail}`
        };
      }
    }
    return { id: def.id, ok: true, ms: Date.now() - startedAt, steps };
  } catch (error) {
    return {
      id: def.id,
      ok: false,
      ms: Date.now() - startedAt,
      steps,
      message: error instanceof Error ? (error.message.split('\n')[0] ?? '') : String(error)
    };
  } finally {
    try {
      await release?.();
    } finally {
      await context.close().catch(() => undefined);
    }
  }
}

/** 批量执行交互用例；自起浏览器并在结束时关掉。 */
export async function runInteractionCases(
  options: InteractionRunOptions,
  cases: readonly InteractionCase[] = INTERACTION_CASES.filter(item => !item.mode),
  onResult?: (result: InteractionCaseResult) => void
): Promise<InteractionCaseResult[]> {
  const browser = await createBrowser();
  try {
    const results: InteractionCaseResult[] = [];
    for (const def of cases) {
      const result = await runInteractionCase(def, options, browser).catch(
        (error: unknown): InteractionCaseResult => ({
          id: def.id,
          ok: false,
          steps: [],
          ms: 0,
          message: String(error)
        })
      );
      record(result);
      onResult?.(result);
      results.push(result);
    }
    return results;
  } finally {
    await browser.close().catch(() => undefined);
  }
}
