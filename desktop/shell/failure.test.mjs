/**
 * 桌面启动页测试
 *
 * 职责：校验加载页与失败页的离线 HTML、转义、日志保留和缺图回退。
 * 边界：只读正式模块与其输出，不改窗口、宿主或用户文件。
 */
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

import { failurePage, loadingPage } from './failure.js';

/** 解码正式函数的 data URL 返回值，保留完整 HTML。 */
function decodePage(output) {
  const prefix = 'data:text/html;charset=utf-8,';
  assert.ok(output.startsWith(prefix), '应返回 UTF-8 HTML data URL');
  return decodeURIComponent(output.slice(prefix.length));
}

/** 与正式页面相同的 HTML 转义，用于构造预期文本。 */
function escapeHtml(text) {
  return text.replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );
}

/** 正式页面应只使用内嵌样式、内嵌图标与本地脚本。 */
function assertOffline(html) {
  assert.ok(!/<link\b/i.test(html), '不应引用外部样式');
  assert.ok(!/<script\b/i.test(html), '不应执行外部脚本');
  assert.ok(!/url\(/i.test(html), '不应引用外部资源');
  assert.ok(!/(?:src|href)\s*=\s*["']https?:/i.test(html), '不应加载网络资源');
}

test('加载页包含标题、状态、图标和减少动态效果规则', () => {
  const html = decodePage(loadingPage());
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /<title>Bangumi 助手<\/title>/);
  assert.match(html, /<img src="data:image\/png;base64,[A-Za-z0-9+/=]+" alt="" \/>/);
  assert.match(html, /<h1>Bangumi <span>助手<\/span><\/h1>/);
  assert.match(html, /role="status"[^>]*>正在启动<span class="dots" aria-hidden="true">/);
  assert.match(
    html,
    /@media\(prefers-reduced-motion:reduce\)\{\*\{animation:none!important\}\.tile svg\{display:none\}\}/
  );
  assert.ok(html.includes('首次启动需要加载运行环境，通常需要 20–40 秒。'));
  assertOffline(html);
});

test('失败页默认折叠详情，空地址省略目标地址', () => {
  const html = decodePage(
    failurePage(
      '',
      '宿主 120 秒内未打印访问地址',
      '请重新启动 Bangumi 助手；若仍失败，请重新安装应用。'
    )
  );
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /<title>无法打开 Bangumi 助手<\/title>/);
  assert.match(html, /<details><summary>错误详情<\/summary>/);
  assert.ok(!/<details[^>]*\sopen\b/.test(html), '详情默认应折叠');
  assert.ok(!html.includes('目标地址：'));
  assert.ok(html.includes('原因：宿主 120 秒内未打印访问地址'));
  assert.ok(html.includes('<p>请重新启动 Bangumi 助手；若仍失败，请重新安装应用。</p>'));
  assert.match(html, /<div class="log" tabindex="0"><p>原因：/);
  assertOffline(html);
});

test('失败页展示非空地址并保留默认建议', () => {
  const html = decodePage(failurePage('http://127.0.0.1:5173/', 'ERR_CONNECTION_REFUSED'));
  assert.ok(html.includes('目标地址：<code>http://127.0.0.1:5173/</code>'));
  assert.ok(
    html.includes('请确认宿主已启动，然后重新启动应用；开发时可用 node dev.mjs --app 重新启动。')
  );
  assertOffline(html);
});

test('失败页完整保留多行长日志与长串', () => {
  const lines = Array.from({ length: 24 }, (_, index) => `[host] ${index + 1} ${'x'.repeat(200)}`);
  lines[23] = `${lines[23]} F2-END-MARKER`;
  const reason = lines.join('\n');
  const html = decodePage(failurePage('', reason));
  assert.ok(html.includes(escapeHtml(reason)));
  assert.ok(html.includes('F2-END-MARKER'));
  assert.ok(html.includes('white-space:pre-wrap'));
  assert.ok(html.includes('overflow-wrap:anywhere'));
  assert.ok(html.includes('max-height:min(24vh,185px)'));
  assert.ok(html.includes('overflow:auto'));
});

test('失败页逐参数转义且不产生 HTML 元素或二次编码', () => {
  const special = `<em>测试</em> & "双引号" '单引号'`;
  const url = `http://127.0.0.1:5173/?q=${special}`;
  const html = decodePage(failurePage(url, special, special));
  const escaped = escapeHtml(special);
  assert.ok(html.includes(`<p>目标地址：<code>${escapeHtml(url)}</code></p>`));
  assert.ok(html.includes(`<p>${escaped}</p>`));
  assert.ok(html.includes(`<p>原因：${escaped}</p>`));
  assert.ok(!html.includes('<em>'));
  assert.ok(!html.includes('&amp;lt;'));
});

test('图标读取失败时仍返回可读的加载页与失败页', async () => {
  const root = mkdtempSync(join(tmpdir(), 'bgm-desktop-startup-'));
  const shell = join(root, 'desktop', 'shell');
  mkdirSync(shell, { recursive: true });
  copyFileSync(join(import.meta.dirname, 'failure.js'), join(shell, 'failure.js'));
  const previousResourcesPath = process.resourcesPath;
  process.resourcesPath = join(root, 'resources');
  try {
    const moduleUrl = `${pathToFileURL(join(shell, 'failure.js')).href}?fallback=1`;
    const fallback = await import(moduleUrl);
    const loading = decodePage(fallback.loadingPage());
    const failure = decodePage(fallback.failurePage('', '读取失败的宿主日志'));
    for (const html of [loading, failure]) {
      assert.ok(html.includes('Bangumi 助手'));
      assert.ok(!html.includes('<img '), '缺图时不应输出空 img');
      assertOffline(html);
    }
    assert.ok(loading.includes('正在启动'));
    assert.ok(failure.includes('原因：读取失败的宿主日志'));
    assert.ok(failure.includes('错误详情'));
  } finally {
    process.resourcesPath = previousResourcesPath;
    rmSync(root, { recursive: true, force: true });
  }
});
