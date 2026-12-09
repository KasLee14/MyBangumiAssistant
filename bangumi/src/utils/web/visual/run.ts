/**
 * 视觉用例执行器
 *
 * 职责：起受控 Chromium 跑一条用例，截图、与基线比对，返回判定结果。
 * 边界：不注册路由、不写基线；基线读取与产物落盘都经 store。
 */
import type { Browser, BrowserContext, Page } from 'playwright-core';
import { chromium } from 'playwright-core';

import type { VisualAssertResult, VisualRunView, VisualStepView } from '@bgm/contract';

import { findChromium, findProxy } from './browser.js';
import type { VisualAssert, VisualCaseDef } from './cases.js';
import { diffBitmaps } from './diff.js';
import { decodePng, encodePng, type Bitmap } from './png.js';
import { newRunDir, readBaseline, writeRunFile, writeRunMeta } from './store.js';

/** 截图视口：固定尺寸是可比对的前提。 */
const VIEWPORT = { width: 1440, height: 900 };

/** 截图设备像素比；2x 让详情放大后仍然清晰 */
const SCALE = 2;

/** 单条用例的整体上限。 */
export const VISUAL_TIMEOUT_MS = 60_000;

/** 稳定检测：最多截几轮。 */
const STABLE_ROUNDS = 4;

/** 稳定检测的间隔。 */
const STABLE_GAP_MS = 120;

/** 页面上的稳定选择器；改前端时两边一起改。 */
const DOM = {
  /** 预览容器 */
  preview: '[data-lab-preview]',
  /** 原始载荷文本框 */
  raw: '[data-lab-raw]',
  /** 原始载荷展开钮 */
  rawToggle: '[data-lab-raw-toggle]'
} as const;

/** 截图专用样式：关动画、隐光标、隐滚动条。 */
const SHOT_CSS = `
*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }
::-webkit-scrollbar { display: none !important; }
`;

/** 用例处于哪个阶段：reference 用错误基线参数，test 用正确参数。 */
export type VisualPhase = 'reference' | 'test';

/** 一条用例的执行选项。 */
export interface VisualRunOptions {
  /** 页面地址，必须是回环地址 */
  readonly origin: string;
  /** 单条上限 */
  readonly timeoutMs: number;
  /** 宿主访问令牌；带上它才能在受保护的页面上打开测试页 */
  readonly token?: string;
  /** 复用的浏览器；省略时本函数自己起一个并在结束时关掉 */
  readonly browser?: Browser;
  /** 阶段；省略按 test 处理 */
  readonly phase?: VisualPhase;
}

/** 判断地址是否为本机回环；执行器只允许打开本机页面。 */
export function isLoopbackOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return /^(?:127\.0\.0\.1|localhost|\[::1\]|::1)$/.test(url.hostname);
  } catch {
    return false;
  }
}

/** 断言状态与耗时合成一步记录。 */
function step(
  title: string,
  summary: string,
  startedAt: number,
  state: 'ok' | 'error' = 'ok'
): VisualStepView {
  return { title, summary, ms: Date.now() - startedAt, state };
}

/** 按目标截一张图。 */
async function capture(
  page: Page,
  target: Exclude<VisualCaseDef['shot'], 'none'>
): Promise<Buffer> {
  const options = { animations: 'disabled', caret: 'hide', scale: 'device' } as const;
  if (target === 'viewport') return await page.screenshot({ ...options, fullPage: false });
  if (target === 'document') return await page.screenshot({ ...options, fullPage: true });
  const element = page.locator(DOM.preview);
  await element.waitFor({ state: 'visible', timeout: 15_000 });
  return await element.screenshot(options);
}

/** 截到连续两张一致才算稳定；返回最后一张。 */
async function captureStable(
  page: Page,
  target: Exclude<VisualCaseDef['shot'], 'none'>
): Promise<{ bytes: Buffer; rounds: number }> {
  let previous = await capture(page, target);
  for (let round = 1; round <= STABLE_ROUNDS; round += 1) {
    await page.waitForTimeout(STABLE_GAP_MS);
    const next = await capture(page, target);
    if (next.equals(previous)) return { bytes: next, rounds: round };
    previous = next;
  }
  return { bytes: previous, rounds: STABLE_ROUNDS };
}

/** 起浏览器；找不到本机 Chromium 时让 Playwright 按自己的默认路径试一次。 */
async function launch(proxy: string | undefined): Promise<Browser> {
  const executablePath = findChromium();
  return await chromium.launch({
    headless: false,
    ...(executablePath === undefined ? {} : { executablePath }),
    ...(proxy === undefined
      ? {}
      : { proxy: { server: proxy, bypass: '127.0.0.1,localhost,[::1]' } }),
    // 关掉子像素抗锯齿与 GPU 合成：基线与人工看到的窗口尽量一致。
    args: [
      '--force-device-scale-factor=1',
      '--hide-scrollbars',
      '--disable-gpu',
      '--disable-lcd-text',
      '--disable-font-subpixel-positioning',
      '--force-color-profile=srgb'
    ]
  });
}

/** 起一个可复用的浏览器；批量执行由调用方负责关闭。 */
export async function createBrowser(): Promise<Browser> {
  return await launch(await findProxy());
}

/** 等页面上的图片全部有了结果（成功或失败）；超时也放行。 */
async function settleImages(page: Page): Promise<{ total: number; broken: number }> {
  await page
    .waitForFunction(() => Array.from(document.images).every(image => image.complete), undefined, {
      timeout: 15_000
    })
    .catch(() => {
      /* 超时就按当前状态走，坏图数量会把问题暴露出来。 */
    });
  return await page.evaluate(() => {
    const images = Array.from(document.images);
    return {
      total: images.length,
      broken: images.filter(image => image.naturalWidth === 0).length
    };
  });
}

/** 把载荷写进实验室的原始载荷框，并等预览跟着变。 */
async function applyPayload(page: Page, payload: string): Promise<void> {
  const toggle = page.locator(DOM.rawToggle);
  if ((await toggle.count()) > 0) {
    await toggle.first().click();
  }
  const box = page.locator(DOM.raw);
  await box.waitFor({ state: 'visible', timeout: 15_000 });
  await box.fill(payload);
  await box.blur();
  await page.waitForTimeout(180);
}

/** 逐条执行行为断言；第一条失败就停。 */
async function runAsserts(
  page: Page,
  asserts: readonly VisualAssert[] | undefined
): Promise<{ results: VisualAssertResult[]; failed: boolean }> {
  const results: VisualAssertResult[] = [];
  for (const item of asserts ?? []) {
    const locator = page.locator(item.selector);
    const count = await locator.count();
    if (item.count !== undefined) {
      const result: VisualAssertResult = {
        selector: item.selector,
        ok: count === item.count,
        expected: `${item.count} 个`,
        actual: `${count} 个`
      };
      results.push(result);
      if (!result.ok) return { results, failed: true };
      continue;
    }
    if (item.text !== undefined) {
      const text = count === 0 ? null : await locator.first().textContent();
      const result: VisualAssertResult = {
        selector: item.selector,
        ok: text === item.text,
        expected: item.text,
        actual: text ?? '<不存在>'
      };
      results.push(result);
      if (!result.ok) return { results, failed: true };
      continue;
    }
    if (item.attribute !== undefined) {
      const value = count === 0 ? null : await locator.first().getAttribute(item.attribute.name);
      const result: VisualAssertResult = {
        selector: item.selector,
        ok: value === item.attribute.value,
        expected: item.attribute.value,
        actual: value ?? '<不存在>'
      };
      results.push(result);
      if (!result.ok) return { results, failed: true };
      continue;
    }
    const result: VisualAssertResult = {
      selector: item.selector,
      ok: count > 0,
      expected: '至少 1 个',
      actual: `${count} 个`
    };
    results.push(result);
    if (!result.ok) return { results, failed: true };
  }
  return { results, failed: false };
}

/** 按尺寸与阈值判定；尺寸不同且要求同尺寸时直接判有变化。 */
function judge(
  baseline: Bitmap,
  actual: Bitmap,
  def: VisualCaseDef
): {
  status: 'pass' | 'changed';
  diffPixels: number;
  diffRatio: number;
  image: Bitmap;
  note: string;
} {
  const sizeChanged = baseline.width !== actual.width || baseline.height !== actual.height;
  const result = diffBitmaps(baseline, actual, def.threshold.pixel);
  const overRatio = result.diffRatio > def.threshold.ratio;
  const status = overRatio || (sizeChanged && def.threshold.sameSize) ? 'changed' : 'pass';
  const note =
    sizeChanged && def.threshold.sameSize
      ? `尺寸变化：${baseline.width}×${baseline.height} → ${actual.width}×${actual.height}`
      : overRatio
        ? `${result.diffPixels} 个像素不同（${(result.diffRatio * 100).toFixed(2)}%）`
        : '';
  return {
    status,
    diffPixels: result.diffPixels,
    diffRatio: result.diffRatio,
    image: result.image,
    note
  };
}

/**
 * 执行一条用例。
 *
 * 流程：等就绪 → 施加载荷 → 行为断言 → 稳定后截图 → 与基线比。
 * 任何一步抛错都收敛成 `error` 状态，不把异常抛给调用方。
 */
export async function executeVisualCase(
  def: VisualCaseDef,
  options: VisualRunOptions
): Promise<VisualRunView> {
  const startedAt = Date.now();
  const runId = newRunDir();
  const expected = def.expect ?? 'match';
  const phase: VisualPhase = options.phase ?? 'test';
  const steps: VisualStepView[] = [];
  const ownsBrowser = options.browser === undefined;
  let browser: Browser | undefined;
  let context: BrowserContext | undefined;
  try {
    const mark = Date.now();
    browser = options.browser ?? (await createBrowser());
    steps.push(step('启动浏览器', ownsBrowser ? '本用例自起浏览器' : '复用批量浏览器', mark));

    context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: SCALE,
      locale: 'zh-CN',
      timezoneId: 'UTC',
      colorScheme: 'light'
    });
    context.setDefaultTimeout(options.timeoutMs);
    if (options.token !== undefined) {
      await context.addCookies([
        { name: 'bgm_web_token', value: options.token, url: options.origin }
      ]);
    }
    const page = await context.newPage();

    const markOpen = Date.now();
    const url = `${options.origin}/test?tab=lab&kind=${encodeURIComponent(def.kind)}&case=${encodeURIComponent(def.case)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator(DOM.preview).waitFor({ state: 'visible', timeout: options.timeoutMs });
    await page.addStyleTag({ content: SHOT_CSS });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    steps.push(step('打开组件实验室', `${def.kind} · ${def.case}`, markOpen));

    const payload = phase === 'reference' ? (def.baselinePayload ?? def.payload) : def.payload;
    if (payload !== undefined) {
      const markPayload = Date.now();
      await applyPayload(page, payload);
      steps.push(step('写入载荷', `${payload.length} 字符`, markPayload));
    }

    const markImages = Date.now();
    const images = await settleImages(page);
    steps.push(
      step(
        '等待图片',
        `${images.total} 张，${images.broken} 张没加载出来`,
        markImages,
        images.broken === 0 ? 'ok' : 'error'
      )
    );

    const markAssert = Date.now();
    const asserts = await runAsserts(page, def.assert);
    if (asserts.results.length > 0) {
      steps.push(
        step(
          '断言',
          `${asserts.results.length} 条，${asserts.failed ? '失败' : '通过'}`,
          markAssert,
          asserts.failed ? 'error' : 'ok'
        )
      );
    }
    if (asserts.failed) {
      const first = asserts.results.find(item => !item.ok);
      return {
        caseId: def.id,
        runId,
        status: 'error',
        durationMs: Date.now() - startedAt,
        scale: SCALE,
        expected,
        assertions: asserts.results,
        steps,
        message: `行为断言未通过：${first?.selector ?? ''} 期望 ${first?.expected ?? ''}，实际 ${first?.actual ?? ''}`
      };
    }

    if (def.shot === 'none') {
      return {
        caseId: def.id,
        runId,
        status: 'pass',
        durationMs: Date.now() - startedAt,
        scale: SCALE,
        expected,
        assertions: asserts.results,
        steps
      };
    }

    const markShot = Date.now();
    const stable = await captureStable(page, def.shot);
    const actualBytes = stable.bytes;
    writeRunFile(runId, 'actual.png', actualBytes);
    steps.push(
      step('截图', `${def.shot} · 稳定 ${stable.rounds} 轮 · ${actualBytes.length} 字节`, markShot)
    );

    if (images.broken > 0) {
      return {
        caseId: def.id,
        runId,
        status: 'error',
        durationMs: Date.now() - startedAt,
        scale: SCALE,
        expected,
        actual: 'actual.png',
        steps,
        message: `${images.broken}/${images.total} 张封面没加载出来，这次截图不能当基线；先确认浏览器能用代理访问图床，再重跑。`
      };
    }

    const baseBytes = readBaseline(def.component, def.id);
    if (baseBytes === undefined) {
      steps.push(step('比对基线', '还没有基线，先跑 visual:approve', Date.now()));
      return {
        caseId: def.id,
        runId,
        status: 'missing',
        durationMs: Date.now() - startedAt,
        scale: SCALE,
        expected,
        actual: 'actual.png',
        steps,
        message: '还没有基线图；批准后才会参与比对。'
      };
    }

    const markDiff = Date.now();
    const baseline = decodePng(baseBytes);
    const actual = decodePng(actualBytes);
    const verdict = judge(baseline, actual, def);
    writeRunFile(runId, 'baseline.png', baseBytes);
    if (verdict.status === 'changed') writeRunFile(runId, 'diff.png', encodePng(verdict.image));
    steps.push(
      step(
        '比对基线',
        verdict.note === '' ? '与基线一致' : verdict.note,
        markDiff,
        verdict.status === 'pass' ? 'ok' : 'error'
      )
    );

    return {
      caseId: def.id,
      runId,
      status: verdict.status,
      durationMs: Date.now() - startedAt,
      scale: SCALE,
      expected,
      baseline: 'baseline.png',
      actual: 'actual.png',
      ...(verdict.status === 'changed' ? { diff: 'diff.png' } : {}),
      diffPixels: verdict.diffPixels,
      diffRatio: verdict.diffRatio,
      baselineSize: { width: baseline.width, height: baseline.height },
      actualSize: { width: actual.width, height: actual.height },
      steps,
      ...(verdict.note === '' ? {} : { message: verdict.note })
    };
  } catch (error) {
    steps.push(
      step('执行中断', error instanceof Error ? error.message : String(error), startedAt, 'error')
    );
    return {
      caseId: def.id,
      runId,
      status: 'error',
      durationMs: Date.now() - startedAt,
      scale: SCALE,
      expected,
      steps,
      message: error instanceof Error ? error.message : String(error)
    };
  } finally {
    await context?.close().catch(() => {
      /* 已断开。 */
    });
    if (ownsBrowser)
      await browser?.close().catch(() => {
        /* 已断开。 */
      });
  }
}

/** 执行一条用例，并把这次结果登记成索引，供批准与事后回看认领。 */
export async function runVisualCase(
  def: VisualCaseDef,
  options: VisualRunOptions
): Promise<VisualRunView> {
  const run = await executeVisualCase(def, options);
  writeRunMeta(run.runId, run);
  return run;
}
