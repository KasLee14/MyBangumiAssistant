/**
 * 桌面启动页
 *
 * 职责：把加载状态与失败原因转成离线 data URL 页面。
 * 边界：同步字符串渲染；不碰窗口、日志与网络。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 打包资源与开发仓库共用的图标文件名。 */
const ICON_FILE = 'app-icon.png';
/** 已读取的图标 data URL；未读取前为 undefined，读取失败缓存为空串。 */
let iconDataUrl;

/** 依次尝试打包资源与开发仓库，读取失败时返回空串。 */
function readIcon() {
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(join(process.resourcesPath, 'assets', 'icon', ICON_FILE));
  }
  candidates.push(join(import.meta.dirname, '..', '..', 'web', 'public', ICON_FILE));
  for (const path of candidates) {
    try {
      return `data:image/png;base64,${readFileSync(path).toString('base64')}`;
    } catch {
      /* 继续尝试下一个候选路径。 */
    }
  }
  return '';
}

/** 读取一次图标并在进程内复用。 */
function brandIcon() {
  if (iconDataUrl === undefined) iconDataUrl = readIcon();
  return iconDataUrl;
}

/** 仅在有图标时输出图片，缺图不影响文案布局。 */
function iconMarkup() {
  const icon = brandIcon();
  return icon === '' ? '' : `<img src="${icon}" alt="" />`;
}

/** 转义后再拼进页面，避免把地址或错误原文当 HTML 执行。 */
function escapeHtml(text) {
  return text.replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );
}

/** 启动页共用的字体、背景与基础排版。 */
const BASE_STYLE = `
*{box-sizing:border-box}
body{margin:0;height:100dvh;display:grid;place-items:center;overflow:hidden;font:14px/1.6 "Segoe UI","Microsoft YaHei",sans-serif;color:#262432;background:#fdf1f2}
main{text-align:center;position:relative}
h1,p{margin:0}
h1{font-size:28px;letter-spacing:-1px;line-height:36px}
h1 span{font-size:.92em;letter-spacing:0}
img{display:block;width:100%;border-radius:23%}
p{color:#776e7d;font-size:13px;margin-top:7px}
.A{background:radial-gradient(ellipse 265px 170px at 50% 50%,#f6dfeaab,transparent),radial-gradient(ellipse 290px 195px at 47% 39%,#dddffc70,transparent),linear-gradient(140deg,#fff 6%,#fcfbfd 60%,#fff8fa)}
.A main{position:absolute;top:calc(50% - 106px)}
`;

/** 加载页：图标、扫光、标题、状态与提示。 */
const LOADING_STYLE = `
.tile{width:128px;margin:0 auto 26px;position:relative;border-radius:23%;box-shadow:0 23px 36px -13px #37213042,0 10px 20px -10px #e564935c}
.tile svg{position:absolute;inset:0;filter:drop-shadow(0 0 3px #ffe0eb)}
.tile path{stroke-dasharray:22 110;animation:trace 2.6s ease-in-out infinite}
@keyframes trace{0%{stroke-dashoffset:23}75%,100%{stroke-dashoffset:-102}}
.status{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:20px;color:#615466}
.dots{display:flex;gap:4px}
.dots i{width:5px;height:5px;background:#ea7198;border-radius:50%;animation:beat 1.6s infinite ease-in-out}
.dots i:nth-child(2){animation-delay:.18s}
.dots i:nth-child(3){animation-delay:.36s}
@keyframes beat{0%,55%,100%{opacity:.4}28%{opacity:1;transform:translateY(-3px)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.tile svg{display:none}}
`;

/** 失败页：错误标识、恢复建议与可展开诊断框。 */
const FAILURE_STYLE = `
body{height:auto;min-height:100dvh;overflow:auto;padding:62px 20px 30px}
main,.A main{position:relative;width:min(450px,100%);top:auto;transform:none;z-index:1}
.mark{position:relative;width:96px;margin:0 auto 25px}
.mark img{width:100%;box-shadow:0 16px 30px -12px #37213052}
.mark b,.alert{display:grid;place-items:center;border-radius:50%;font:700 21px/1 "Segoe UI",sans-serif;color:white;background:#cb4d66}
.mark b{width:34px;height:34px;position:absolute;bottom:-5px;right:-7px;border:3px solid #fdf8fb}
h1{font-size:23px;letter-spacing:-.5px;line-height:1.45;justify-content:center}
p{font-size:14px;color:#685969;margin:10px auto 0;line-height:1.8;border:0;padding:0;display:block}
details{margin:19px auto 0;text-align:left;border-radius:14px;color:#583f50;font-size:13px}
summary{cursor:pointer;list-style:none;width:fit-content;margin:auto;display:flex;align-items:center;gap:7px;padding:8px 14px;border-radius:20px;background:#fff9;border:1px solid #65405b24}
summary::-webkit-details-marker{display:none}
summary:after{content:'';width:6px;height:6px;transform:rotate(45deg);border:solid currentColor;border-width:0 1.5px 1.5px 0;margin:-3px 1px 0 3px}
details[open] summary:after{transform:rotate(225deg);margin-top:4px}
summary:hover{background:white}
summary:focus-visible{outline:2px solid #be516e}
.log{margin-top:10px;border:1px solid #54405d20;background:#ffffffdc;border-radius:12px;padding:14px 16px;max-height:min(24vh,185px);overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.65 Consolas,"Microsoft YaHei",monospace;user-select:text}
.log p{margin:0;font:inherit;color:inherit}
.log code{font:inherit}
`;

/** 把完整 HTML 编成 data URL，供窗口在宿主未就绪时直接加载。 */
function dataUrl(html) {
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

/** 加载失败时的本地错误页：比空白窗口更能说明「服务没起」。 */
export function failurePage(
  url,
  reason,
  advice = '请确认宿主已启动，然后重新启动应用；开发时可用 node dev.mjs --app 重新启动。'
) {
  const target = url === '' ? '' : `<p>目标地址：<code>${escapeHtml(url)}</code></p>`;
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><title>无法打开 Bangumi 助手</title>
<style>${BASE_STYLE}${FAILURE_STYLE}</style>
</head><body class="A"><main><div class="mark">${iconMarkup()}<b aria-hidden="true">!</b></div><h1>无法打开 Bangumi 助手</h1>
<p>${escapeHtml(advice)}</p>
<details><summary>错误详情</summary><div class="log" tabindex="0">${target}<p>原因：${escapeHtml(reason)}</p></div></details>
</main></body></html>`;
  return dataUrl(html);
}

/** 等待宿主启动时显示的本地加载页：不让窗口在二三十秒内看起来像没启动。 */
export function loadingPage() {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" /><title>Bangumi 助手</title>
<style>${BASE_STYLE}${LOADING_STYLE}</style>
</head><body class="A"><main><div class="tile">${iconMarkup()}<svg viewBox="0 0 128 128" aria-hidden="true"><path d="M27 91.2 C43 99 74.6 89.95 100.2 76.4" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" pathLength="100" /></svg></div><h1>Bangumi <span>助手</span></h1><div class="status" role="status">正在启动<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></div><p>首次启动需要加载运行环境，通常需要 20–40 秒。</p></main></body></html>`;
  return dataUrl(html);
}
