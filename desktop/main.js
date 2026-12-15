/**
 * 桌面壳入口
 *
 * 职责：设数据目录、装配窗口与守卫、注册单实例与退出。
 * 边界：窗口外观、地址校验、导航策略在 shell/ 下，本文件只做顺序编排。
 */
import { join } from 'node:path';

import { app, BrowserWindow, Menu, session } from 'electron';

import { failurePage, loadingPage } from './shell/failure.js';
import { guardContents } from './shell/guard.js';
import { startHost } from './shell/host.js';
import { DESKTOP_FAILED_MARK, DESKTOP_READY_MARK, desktopError, desktopLog } from './shell/log.js';
import { applyProxy } from './shell/proxy.js';
import { readTarget } from './shell/target.js';
import { installTitlebar, registerWindowControls, watchMaximized } from './shell/titlebar.js';
import { windowOptions } from './shell/window.js';

/**
 * Chromium 的用户数据目录。
 *
 * 开发形态放在仓库内的 `runtime/desktop`：部分机器的默认 `%APPDATA%/<应用名>`
 * 对 Chromium 的沙箱文件访问返回「拒绝访问」，GPU 与网络缓存建不起来会让进程在
 * `whenReady` 之前就以 0xC0000005 退出（实测 Windows 11 build 26300）。`runtime/`
 * 已被仓库 .gitignore 忽略，缓存落在这里不污染版本库。安装包形态不能用只读安装目录，
 * 改用系统给当前用户的 userData；两种形态都可用 BGM_APP_DATA_DIR 覆盖。
 */
const dataDir =
  process.env.BGM_APP_DATA_DIR ||
  (app.isPackaged
    ? app.getPath('userData')
    : join(import.meta.dirname, '..', 'runtime', 'desktop'));
app.setPath('userData', dataDir);

/** 当前窗口；第二实例请求聚焦时用它。 */
let mainWindow;
/** 打包形态由本应用启动的宿主；开发形态由 dev.mjs 启动，这里为 undefined。 */
let host;
/** 正在退出时不再把宿主退出显示成错误。 */
let quitting = false;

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
async function load(contents, url, advice) {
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
  await contents.loadURL(failurePage(url, reason, advice)).catch(() => {
    /* 连错误页都打不开时保持空白。 */
  });
}

/** 显示打包形态的宿主启动/退出失败页；窗口已关闭时不碰它。 */
function showHostFailure(reason) {
  if (quitting || mainWindow === undefined || mainWindow.isDestroyed()) return Promise.resolve();
  return mainWindow.webContents
    .loadURL(failurePage('', reason, '请重新启动 Bangumi 助手；若仍失败，请重新安装应用。'))
    .catch(() => {
      /* 连错误页都打不开时保持空白。 */
    });
}

/** 建窗口；导航守卫与首次加载由调用方在拿到地址后接上。 */
function createWindow() {
  const window = new BrowserWindow(windowOptions());
  const { webContents } = window;
  watchMaximized(window);
  webContents.on('dom-ready', () => installTitlebar(webContents));
  window.once('ready-to-show', () => window.show());
  webContents.on('render-process-gone', (_event, details) => {
    desktopError(`渲染进程已退出：${details.reason}`);
  });
  return window;
}

/** 单窗口应用：窗口全关即退出，让编排进程能感知到「用户关了桌面端」。 */
async function start() {
  let explicitUrl;
  let targetError;
  try {
    explicitUrl = readTarget(process.argv, process.env);
  } catch (error) {
    targetError = error;
  }
  // 单实例锁已取得。打包入口先启动宿主，让模块加载与窗口初始化重叠。
  let hostFailure;
  if (app.isPackaged && explicitUrl === undefined) {
    try {
      host = startHost(process.resourcesPath);
      // 窗口创建前也可能失败，先接住拒绝，随后统一展示错误页。
      void host.ready.catch(() => undefined);
    } catch (error) {
      hostFailure = error;
    }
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

  // 开发形态与外部调试仍只加载传进来的地址；打包形态没有地址时自己启动宿主。
  if (!app.isPackaged || explicitUrl !== undefined) {
    if (explicitUrl === undefined) {
      desktopError(targetError instanceof Error ? targetError.message : String(targetError));
      app.exit(1);
      return;
    }
    mainWindow = createWindow();
    guardContents(mainWindow.webContents, new URL(explicitUrl).origin);
    void load(mainWindow.webContents, explicitUrl);
    return;
  }

  mainWindow = createWindow();
  void mainWindow.webContents.loadURL(loadingPage()).catch(() => {
    /* 加载页打不开时继续等宿主，后面的错误页会覆盖它。 */
  });
  const started = host;
  if (!started) {
    const reason = hostFailure instanceof Error ? hostFailure.message : String(hostFailure);
    desktopError(`宿主启动失败：${reason}`);
    await showHostFailure(reason);
    return;
  }
  let ready = false;
  started.child.once('exit', (code, signal) => {
    if (quitting || !ready) return;
    const output = started.output().trim();
    const reason = `宿主进程已退出（code=${code ?? 'null'} signal=${signal ?? 'null'}）${output === '' ? '' : `\n宿主输出末尾：\n${output}`}`;
    desktopError(reason);
    void showHostFailure(reason);
  });
  try {
    const target = await started.ready;
    if (quitting) return;
    if (started.child.exitCode !== null || started.child.signalCode !== null) {
      throw new Error('宿主在窗口初始化期间退出。');
    }
    ready = true;
    guardContents(mainWindow.webContents, new URL(target.url).origin);
    await load(mainWindow.webContents, target.url);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    desktopError(`宿主启动失败：${reason}`);
    started.stop();
    await showHostFailure(reason);
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.on('before-quit', () => {
    quitting = true;
    host?.stop();
  });
  app.on('window-all-closed', () => {
    quitting = true;
    host?.stop();
    app.quit();
  });
  void start();
}
