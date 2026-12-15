/**
 * 加载失败页
 *
 * 职责：把目标地址与失败原因转成可读的 data URL 错误页。
 * 边界：纯字符串处理，不碰窗口、日志与网络。
 */
/** 转义后再拼进错误页，避免把地址或错误原文当 HTML 执行。 */
function escapeHtml(text) {
  return text.replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );
}

/** 加载失败时的本地错误页：比空白窗口更能说明「服务没起」。 */
export function failurePage(
  url,
  reason,
  advice = '请确认宿主已启动，然后重新启动应用；开发时可用 node dev.mjs --app 重新启动。'
) {
  const target = url === '' ? '' : `<p>目标地址：<code>${escapeHtml(url)}</code></p>`;
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><title>无法打开 Bangumi 助手</title>
<style>body{margin:0;padding:48px;background:#fdf1f2;color:#3a2a2c;font:15px/1.7 system-ui,sans-serif}h1{font-size:20px}code{padding:2px 6px;background:#ffffffaa;border-radius:4px;word-break:break-all}pre{white-space:pre-wrap;font:13px/1.6 ui-monospace,monospace}</style>
</head><body><h1>无法打开 Bangumi 助手</h1>
${target}
<p>原因：${escapeHtml(reason)}</p>
<p>${escapeHtml(advice)}</p>
</body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

/** 等待宿主启动时显示的本地加载页：不让窗口在二三十秒内看起来像没启动。 */
export function loadingPage() {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><title>Bangumi 助手</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fdf1f2;color:#3a2a2c;font:15px/1.7 system-ui,sans-serif}main{text-align:center}p{color:#7b686b}</style>
</head><body><main><h1>正在启动 Bangumi 助手…</h1><p>首次启动需要加载运行环境，通常需要 20–40 秒。</p></main></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}
