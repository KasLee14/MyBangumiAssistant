/**
 * 桌面壳入口
 *
 * 职责：设数据目录、装配窗口与守卫、注册单实例与退出。
 * 边界：窗口外观、地址校验、导航策略在 shell/ 下，本文件只做顺序编排。
 */
import { app, BrowserWindow, Menu } from 'electron';
import { join } from 'node:path';
import { failurePage } from './shell/failure.mjs';
import { guardContents } from './shell/guard.mjs';
import { DESKTOP_FAILED_MARK, DESKTOP_READY_MARK, desktopError, desktopLog } from './shell/log.mjs';
import { readTarget } from './shell/target.mjs';
import { installTitlebar, registerWindowControls, watchMaximized } from './shell/titlebar.mjs';
import { windowOptions } from './shell/window.mjs';

/**
 * 把 Chromium 的用户数据目录放到仓库内的可写位置。
 *
 * 不能依赖默认的 `%APPDATA%/<应用名>`：部分机器的用户配置目录对 Chromium 的沙箱
 * 文件访问返回「拒绝访问」，GPU 与网络缓存建不起来会让进程在 `whenReady` 之前就以
 * 0xC0000005 退出（实测 Windows 11 build 26300）。`runtime/` 已被仓库 .gitignore
 * 忽略，缓存落在这里不污染版本库；需要换位置时用 BGM_APP_DATA_DIR 指定。
 */
const dataDir = process.env.BGM_APP_DATA_DIR || join(import.meta.dirname, '..', 'runtime', 'desktop');
app.setPath('userData', dataDir);

/** 当前窗口；第二实例请求聚焦时用它。 */
let mainWindow;

/** 加载启动地址；失败时换成错误页，并留下可被编排进程读到的日志行。 */
async function load(contents, url) {
  try {
    await contents.loadURL(url);
    desktopLog(`${DESKTOP_READY_MARK} ${url}`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    desktopError(`${DESKTOP_FAILED_MARK} ${reason}`);
    await contents.loadURL(failurePage(url, reason)).catch(() => { /* 连错误页都打不开时保持空白。 */ });
  }
}

/** 建窗口并加载地址；返回窗口以便第二实例聚焦。 */
function createWindow(url) {
  const window = new BrowserWindow(windowOptions());
  const { webContents } = window;
  guardContents(webContents, new URL(url).origin);
  watchMaximized(window);
  webContents.on('dom-ready', () => installTitlebar(webContents));
  window.once('ready-to-show', () => window.show());
  webContents.on('render-process-gone', (_event, details) => {
    desktopError(`渲染进程已退出：${details.reason}`);
  });
  void load(webContents, url);
  return window;
}

/** 单窗口应用：窗口全关即退出，让编排进程能感知到「用户关了桌面端」。 */
async function start() {
  let url;
  try { url = readTarget(process.argv, process.env); }
  catch (error) {
    desktopError(error instanceof Error ? error.message : String(error));
    app.exit(1);
    return;
  }
  await app.whenReady();
  Menu.setApplicationMenu(null);
  registerWindowControls();
  mainWindow = createWindow(url);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void start();
}
