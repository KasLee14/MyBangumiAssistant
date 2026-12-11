/**
 * 交互用例执行器
 *
 * 职责：起浏览器、点元素、等地址或新标签页，按步返回结果。
 * 边界：不截图、不比对像素、不写基线。
 */
import type { Browser, Page } from 'playwright-core';

import { createBrowser } from '../browser.js';
import { DOM } from '../dom.js';
import { INTERACTION_CASES } from './cases.js';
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
  timeoutMs: number
): Promise<InteractionStepResult> {
  const startedAt = Date.now();
  try {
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
    const popupPromise = page.waitForEvent('popup', { timeout: timeoutMs });
    await page
      .locator(step.selector)
      .nth(step.nth ?? 0)
      .click({ timeout: timeoutMs });
    const popup = await popupPromise;
    try {
      await popup.waitForURL(url => url.href.includes(step.urlContains), {
        timeout: POPUP_TIMEOUT_MS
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
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
    timezoneId: 'UTC'
  });
  try {
    if (options.token !== undefined) {
      await context.addCookies([
        { name: 'bgm_web_token', value: options.token, url: options.origin }
      ]);
    }
    const page = await context.newPage();
    page.setDefaultTimeout(options.timeoutMs);
    await page.goto(`${options.origin}${def.path}`, { waitUntil: 'domcontentloaded' });
    await page
      .locator(DOM.templatePreview)
      .waitFor({ state: 'visible', timeout: options.timeoutMs });

    for (const step of def.steps) {
      const result = await runStep(page, step, STEP_TIMEOUT_MS);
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
    await context.close().catch(() => undefined);
  }
}

/** 批量执行交互用例；自起浏览器并在结束时关掉。 */
export async function runInteractionCases(
  options: InteractionRunOptions,
  cases: readonly InteractionCase[] = INTERACTION_CASES
): Promise<InteractionCaseResult[]> {
  const browser = await createBrowser();
  try {
    const results: InteractionCaseResult[] = [];
    for (const def of cases) {
      results.push(await runInteractionCase(def, options, browser));
    }
    return results;
  } finally {
    await browser.close().catch(() => undefined);
  }
}
