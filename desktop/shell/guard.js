/**
 * 导航与窗口策略
 *
 * 职责：外链交给系统浏览器、站外导航拦截、F12 打开 DevTools。
 * 边界：只注册事件；不改页面内容，也不碰宿主请求。
 */
import { shell } from 'electron';

import { desktopError } from './log.js';

/** 是否 http(s) 地址；用来决定外链交给系统浏览器还是丢弃。 */
export function isHttpUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/** 是否与启动地址同源；页面内部导航放行，其余交给系统浏览器。 */
export function sameOrigin(value, origin) {
  try {
    return new URL(value).origin === origin;
  } catch {
    return false;
  }
}

/** 交给系统浏览器；失败只记日志，不打断页面。 */
function openExternal(url) {
  void shell.openExternal(url).catch(error => {
    desktopError(
      `打开外链失败：${error instanceof Error ? error.message : String(error)}（${url}）`
    );
  });
}

/**
 * 把窗口锁定成「只显示这台机器自己的页面」。
 *
 * 内容里的外链一律用系统浏览器打开：站外页面没有本应用的 UI 与鉴权，放进同一窗口
 * 只会让用户以为助手已跳到别处；而 `target=_blank` 由 setWindowOpenHandler 接管。
 */
export function guardContents(contents, origin) {
  contents.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) openExternal(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, target) => {
    if (!isHttpUrl(target) || sameOrigin(target, origin)) return;
    event.preventDefault();
    openExternal(target);
  });
  // 去掉默认菜单后 F12 也会消失；排障入口保留，不额外暴露给页面。
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const toggle =
      input.key === 'F12' ||
      ((input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i');
    if (!toggle) return;
    contents.toggleDevTools();
    event.preventDefault();
  });
}
