/**
 * 桌面壳入口
 *
 * 职责：设数据目录、装配窗口与守卫、注册单实例与退出。
 * 边界：窗口外观、地址校验、导航策略在 shell/ 下，本文件只做顺序编排。
 */
import { join } from 'node:path';

import { app, BrowserWindow, Menu, session } from 'electron';

import { failurePage } from './shell/failure.js';
import { guardContents } from './shell/guard.js';
import { DESKTOP_FAILED_MARK, DESKTOP_READY_MARK, desktopError, desktopLog } from './shell/log.js';
import { applyProxy } from './shell/proxy.js';
import { readTarget } from './shell/target.js';
import { installTitlebar, registerWindowControls, watchMaximized } from './shell/titlebar.js';
import { windowOptions } from './shell/window.js';

/**
 * 把 Chromium 的用户数据目录放到仓库内的可写位置。
 *
 * 不能依赖默认的 `%APPDATA%/<应用名>`：部分机器的用户配置目录对 Chromium 的沙箱
 * 文件访问返回「拒绝访问」，GPU 与网络缓存建不起来会让进程在 `whenReady` 之前就以
 * 0xC0000005 退出（实测 Windows 11 build 26300）。`runtime/` 已被仓库 .gitignore
 * 忽略，缓存落在这里不污染版本库；需要换位置时用 BGM_APP_DATA_DIR 指定。
 */
const dataDir =
  process.env.BGM_APP_DATA_DIR || join(import.meta.dirname, '..', 'runtime', 'desktop');
app.setPath('userData', dataDir);

/** 当前窗口；第二实例请求聚焦时用它。 */
let mainWindow;

/**
 * 加载失败后的重试间隔（毫秒）。
 *
 * Vite 刚打印地址时 socket 可能还没开始接受连接，冷启动或杀软扫描会把这段窗口拉长；
 * 一次失败就换成错误页，会让「端口不是 5173」看起来像彻底打不开。重试完仍失败才是真失败。
 */
const LOAD_RETRY_DELAYS = [400, 1200, 2500];

/**
 * 加载启动地址；失败时先重试几次，仍失败才换成错误页，并留下可被编排进程读到的日志行。
 */
async function load(contents, url) {
  let reason = '';
  for (const delay of [0, ...LOAD_RETRY_DELAYS]) {
    if (delay > 0) await new Promise(accept => setTimeout(accept, delay));
    try {
      await contents.loadURL(url);
      desktopLog(`${DESKTOP_READY_MARK} ${url}`);
      return;
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error);
    }
  }
  desktopError(`${DESKTOP_FAILED_MARK} ${reason}`);
  await contents.loadURL(failurePage(url, reason)).catch(() => {
    /* 连错误页都打不开时保持空白。 */
  });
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
  try {
    url = readTarget(process.argv, process.env);
  } catch (error) {
    desktopError(error instanceof Error ? error.message : String(error));
    app.exit(1);
    return;
  }
  await app.whenReady();
  Menu.setApplicationMenu(null);
  registerWindowControls();
  // 图片与字体由渲染进程自己发请求，和宿主的代理线路是两条：先把线路接上，再开窗口。
  try {
    const proxy = await applyProxy(session.defaultSession);
    desktopLog(
      proxy.applied
        ? `代理：${proxy.source} ${proxy.proxyRules}`
        : '代理：直连（未发现环境变量或系统代理）'
    );
  } catch (error) {
    desktopError(`代理设置失败：${error instanceof Error ? error.message : String(error)}`);
  }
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
