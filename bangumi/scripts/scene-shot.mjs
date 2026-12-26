/** 用例场景示例图：从本地预览页截图，不发真实请求。 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { createBrowser } from '../dist/src/utils/web/browser.js';
import { INTERACTION_CASES } from '../dist/src/utils/web/interaction/index.js';
import { hasScene, scenePath } from '../dist/src/utils/web/regression/index.js';

const args = process.argv.slice(2);
const origin = args.includes('--origin')
  ? args[args.indexOf('--origin') + 1]
  : 'http://127.0.0.1:5173';
const token = args.includes('--token') ? args[args.indexOf('--token') + 1] : '';
const force = args.includes('--force');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '';
if (!/^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?\//.test(origin + '/'))
  throw Error('需要本机服务地址');

/** 用户流程的示例页取第一轮结果种类 */
const FLOW_KINDS = {
  search: 'subject_search',
  follow: 'subject_details',
  comments: 'subject_comments',
  empty: 'subject_search',
  calendar: 'calendar'
};

/** 用例对应的本地预览页 */
function pagePathOf(item) {
  const variant = item.steps.find(step => step.kind === 'component')?.variant;
  if (variant === 'empty' || variant === 'error')
    return item.path.replace('case=default', 'case=' + variant);
  if (item.mode !== 'flow') return item.path;
  const turn = item.steps.find(step => step.kind === 'turn');
  const kind = FLOW_KINDS[turn?.goal] ?? 'subject_search';
  return '/test?tab=lab&kind=' + kind;
}

/** 页面里要截图的预览区 */
function selectorOf(item) {
  return item.mode === undefined ? '[data-template-preview]' : '[data-lab-preview]';
}

const pending = INTERACTION_CASES.filter(
  item => !item.page && (only === '' || item.id.startsWith(only)) && (force || !hasScene(item.id))
);
console.log('待截取', pending.length, '共', INTERACTION_CASES.length, '目标', origin);
if (!pending.length) process.exit(0);
const browser = await createBrowser();
try {
  for (const item of pending) {
    const context = await browser.newContext({
      viewport: { width: 1200, height: 900 },
      locale: 'zh-CN',
      timezoneId: 'UTC'
    });
    try {
      const page = await context.newPage();
      if (token !== '') {
        await page.goto(origin + '/?token=' + token, { waitUntil: 'domcontentloaded' });
      }
      await page.goto(origin + pagePathOf(item), { waitUntil: 'domcontentloaded' });
      const target = page.locator(selectorOf(item));
      await target.waitFor({ state: 'visible', timeout: 30_000 });
      await page.waitForTimeout(400);
      const bytes = await target.screenshot({ type: 'png' });
      const file = scenePath(item.id);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, bytes);
      console.log('已截取', item.id);
    } catch (error) {
      console.error('失败', item.id, error instanceof Error ? error.message.split('\n')[0] : error);
      process.exitCode = 1;
    } finally {
      await context.close().catch(() => undefined);
    }
  }
} finally {
  await browser.close().catch(() => undefined);
}
