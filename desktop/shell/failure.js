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
export function failurePage(url, reason) {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><title>无法打开 Bangumi 助手</title>
<style>body{margin:0;padding:48px;background:#fdf1f2;color:#3a2a2c;font:15px/1.7 system-ui,sans-serif}h1{font-size:20px}code{padding:2px 6px;background:#ffffffaa;border-radius:4px;word-break:break-all}</style>
</head><body><h1>无法打开 Bangumi 助手</h1>
<p>目标地址：<code>${escapeHtml(url)}</code></p>
<p>原因：${escapeHtml(reason)}</p>
<p>请确认宿主已启动，然后重新运行 <code>node dev.mjs --app</code>。</p>
</body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}
