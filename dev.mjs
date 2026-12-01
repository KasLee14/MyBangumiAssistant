#!/usr/bin/env node
/**
 * 仓库根的唯一启动入口：宿主进程 + 前端热更新，一条命令起完整调试环境。
 *
 * 三个 workspace 的分工（本脚本只做编排，不构建）：
 *   - `bangumi/` 只产出宿主产物 `bangumi/dist/src`，产物启动命令 `npm run web`；
 *   - `web/`     只产出前端产物 `web/dist`，开发服务器命令 `npm run dev`（在 web/ 下）；
 *   - `desktop/` 只是 Electron 壳，加载上面前端地址，不另做界面与接口；
 *   - 本脚本把进程拉起来，并把宿主的令牌转交给 Vite 做 `/api` 反代。
 *
 * 根的 `npm run dev` / `npm run dev:app` 只是本文件的薄封装，参数原样透传。
 *
 * **不检查产物是否最新、也不构建**：只断言宿主产物存在。改 `bangumi/src`
 * 之后跑的是旧宿主而且不报错——必须自己先 `npm run build:host` 再重跑本命令。
 * 前端不需要产物（Vite 直接从 `web/src` 服务），改前端即时热更新。
 *
 * **退出**：底下按模式有 2～3 个子进程（宿主、Vite、`--app` 时的桌面壳），任一个先退出
 * 就停掉其余进程，避免留下占着端口的孤儿进程；收尾只有 `shutdownOnce` 一处
 * （Ctrl+C 与「子进程先退出」共用），先打一行理由、停完再打一行结果。
 *
 * 用法（仓库根）：
 *   npm run dev [-- --app --host-port 8787 --web-port 5173 ...]
 *   node dev.mjs --web|--app [--host-port 8787] [--web-port 5173] [--proxy <地址>|--auto-proxy] [--no-open] [-- 宿主参数...]
 *
 * 不带模式参数等同 `--web`（浏览器页面）；`--app` 用 Electron 窗口加载同一个地址，
 * 页面、热更新与 `/api` 反代完全不变，只是把浏览器换成桌面壳。
 *
 * 宿主自己自动发现代理（环境变量 → Windows 系统代理 → 直连），本脚本不再替它选线路：
 * 自动发现要起子进程读注册表，受限沙箱里会以 spawn EPERM 失败，那条路已由宿主侧兜底。
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESKTOP_FAILED_MARK, DESKTOP_READY_MARK } from './desktop/shell/log.js';

const root = dirname(fileURLToPath(import.meta.url));
/** 跨端契约包：产物在 `packages/contract/dist`，宿主与前端都从它取类型与纯投影函数。 */
const contractEntry = join(root, 'packages', 'contract', 'dist', 'index.js');
/** 宿主项目：产物在 `bangumi/dist/src`，入口 `main.js`。 */
const appDir = join(root, 'bangumi');
const hostEntry = join(appDir, 'dist', 'src', 'main.js');
/** 前端项目：Vite 入口；产物在 `web/dist`，由根 `npm run build:web` 生成。 */
const webDir = join(root, 'web');
/** 桌面壳：只有主进程入口与 electron 依赖，界面仍来自 web/。 */
const desktopDir = join(root, 'desktop');
/**
 * 按各包自己的 package.json 位置解析依赖。
 *
 * monorepo 的依赖由根 node_modules 统一提升，`web/node_modules/vite` 这类写死的子路径
 * 在提升后会消失；用 Node 的解析算法问「这个包会解析到哪个文件」，布局怎么变都不会断。
 */
const webRequire = createRequire(join(webDir, 'package.json'));
const desktopRequire = createRequire(join(desktopDir, 'package.json'));
/** 宿主启动地址里的令牌；格式由 src/web/server.ts 固定为 64 位十六进制。 */
const TOKEN_PATTERN = /[?&]token=([0-9a-f]{64})/;
/** 单个端口最多向后顺延的次数，与宿主的 PORT_ATTEMPTS 保持一致。 */
const PORT_ATTEMPTS = 20;
/**
 * 等宿主打印地址的默认上限。
 *
 * 从 60 秒提到 120 秒：宿主自己的启动（加载 Pi 运行时 + 建首个会话）实测 20～31 秒，
 * 但**刚跑完 `npm run build` 的第一次启动**还要额外付出文件缓存冷启动与杀软实时扫描的代价，
 * 实测在这台机器上能翻倍。60 秒的旧上限会在这个窗口里误报「未打印访问地址」，而重跑一次
 * （缓存已热）就正常——那种失败没有任何诊断价值，只会让人怀疑产物坏了。
 */
const DEFAULT_READY_TIMEOUT_MS = 120_000;
/**
 * 收尾时等两个子进程退出的上限。
 *
 * 超时不是错误：`taskkill /T /F` 之后仍可能有孙进程卡在磁盘或杀软里，此时如实写一句
 * 「放弃等待」比让父进程永远挂着要好——但也不能悄悄退出，否则终端看起来像卡死。
 */
const STOP_TIMEOUT_MS = 5000;
/**
 * 等桌面壳打印「窗口已加载/加载失败」的上限。
 *
 * 冷启动 Electron 只要一两秒，慢的是它背后那个已经就绪的页面；30 秒留给杀软首次扫描
 * 与 Windows 的图形栈初始化。超时不算失败：窗口可能已经显示，只是日志没赶上。
 */
const DESKTOP_READY_TIMEOUT_MS = 30_000;
/**
 * 等 Vite 打印本地地址的上限。
 *
 * 这个等待是为了「对齐实际端口」，不是保险丝：Vite 的 strictPort 为 false，5173 被占
 * 时会自己换端口，只有它打印的那一行才是真地址。原来只给 1.5 秒，冷启动、杀软扫描或
 * 宿主启动后磁盘抖动时经常赶在打印之前，桌面壳就会去连候选端口（默认 5173）——现象
 * 正是「端口不是 5173 就打不开」。超时后仍会真连一次候选地址做兜底。
 */
const WEB_READY_TIMEOUT_MS = 10_000;
/** 启动桌面壳前确认前端地址可连接的等待上限；Vite 已打印地址时通常首轮即通。 */
const WEB_TARGET_TIMEOUT_MS = 10_000;

const usage = `用法：node dev.mjs [选项] [-- 宿主参数...]

  --web                打开浏览器页面（默认）
  --app                打开桌面窗口：Electron 壳加载同一个前端地址
  --host-port <端口>   宿主监听端口，默认 8787（被占用时向后顺延）
  --web-port <端口>    前端开发服务器端口，默认 5173（被占用时向后顺延）
  --ready-timeout <秒> 等宿主打印地址的上限，默认 120（构建后首次启动可调大）
  --proxy <地址>       宿主走该 HTTP/HTTPS 代理
  --auto-proxy         宿主按 Pi 原生逻辑自动发现代理（Windows 上需要读注册表）
  --no-open            只打印地址，不自动打开浏览器（仅 --web 用得上）
  -h, --help           显示本帮助

改 bangumi/src 不会热更新：先 npm run build:host，再重跑本命令。
`;

function parseOptions(argv) {
  const options = { mode: 'web', hostPort: 8787, webPort: 5173, autoProxy: false, proxy: undefined, open: true, readyTimeoutMs: DEFAULT_READY_TIMEOUT_MS, passthrough: [] };
  /** 显式选过的模式；`undefined` 表示没写，走默认的 web。 */
  let chosen;
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '-h' || arg === '--help') { process.stdout.write(usage); process.exit(0); }
    if (arg === '--') { options.passthrough.push(...argv.slice(index + 1)); break; }
    if (arg === '--web' || arg === '--app') {
      const mode = arg === '--web' ? 'web' : 'app';
      if (chosen !== undefined && chosen !== mode) throw new Error('--web 与 --app 只能选一个。');
      chosen = mode;
      options.mode = mode;
      continue;
    }
    if (arg === '--no-open') { options.open = false; continue; }
    if (arg === '--auto-proxy') { options.autoProxy = true; continue; }
    if (arg === '--proxy') {
      const value = argv[++index];
      if (!value || value.startsWith('-')) throw new Error('--proxy 需要一个地址。');
      options.proxy = value;
      continue;
    }
    if (arg === '--ready-timeout') {
      const value = Number(argv[++index]);
      if (!Number.isFinite(value) || value < 1) throw new Error('--ready-timeout 需要正数秒。');
      options.readyTimeoutMs = Math.round(value * 1000);
      continue;
    }
    if (arg === '--host-port' || arg === '--web-port') {
      const value = argv[++index];
      const port = Number(value);
      if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error(`${arg} 需要 1～65535 的整数。`);
      if (arg === '--host-port') options.hostPort = port;
      else options.webPort = port;
      continue;
    }
    throw new Error(`未支持的参数：${arg}（用 --help 查看用法）。`);
  }
  return options;
}

/** 探测端口是否可用；只把「被占用」当作可继续的信号，其它错误照实抛出。 */
function portFree(port) {
  return new Promise((accept, reject) => {
    const probe = createServer();
    probe.once('error', error => {
      probe.close();
      if (error.code === 'EADDRINUSE') accept(false);
      else reject(error);
    });
    probe.once('listening', () => probe.close(() => accept(true)));
    probe.listen(port, '127.0.0.1');
  });
}

/** 从起始端口向后找第一个空闲端口，避免宿主与 dev server 撞在一起。 */
async function pickPort(start) {
  for (let offset = 0; offset < PORT_ATTEMPTS; offset++) {
    const candidate = start + offset;
    if (candidate > 65535) break;
    if (await portFree(candidate)) return candidate;
  }
  throw new Error(`${start}～${Math.min(65535, start + PORT_ATTEMPTS - 1)} 都被占用，可用 --host-port/--web-port 另选。`);
}

/**
 * Vite 的启动方式：直接用 node 跑它的 JS 入口。
 *
 * 不走 `node_modules/.bin/vite`（Windows 上是 .cmd）：那会多出一层 cmd 包装进程，
 * 而这层的父进程一旦先退出，`taskkill /T` 就追不到它下面的真正 node 进程，
 * 结果 dev server 会变成孤儿继续占着端口。
 */
function viteEntry() {
  try {
    // 只用 package.json 定位：`vite` 的 exports 不暴露 `bin/`，不能直接解析入口文件。
    return join(dirname(webRequire.resolve('vite/package.json')), 'bin', 'vite.js');
  } catch {
    return undefined;
  }
}

/**
 * 解析桌面壳的 electron 可执行文件。
 *
 * 直接读 electron 包里的 `path.txt` 与 `dist/`，**不** `require('electron')`：那个入口
 * 在新版里会现场下载二进制（几十秒且无进度），放在启动检查里只会让人以为卡住了。
 * 二进制没就绪时返回 `null`，由调用方提示安装，而不是 spawn 一个不存在的路径。
 */
function electronBinary() {
  let packageDir;
  try {
    packageDir = dirname(desktopRequire.resolve('electron/package.json'));
  } catch {
    return null;
  }
  const pathFile = join(packageDir, 'path.txt');
  if (!existsSync(pathFile)) return null;
  const binary = join(packageDir, 'dist', readFileSync(pathFile, 'utf8').trim());
  return existsSync(binary) ? binary : null;
}

/** 用系统默认浏览器打开地址；失败不影响服务本身。 */
function openBrowser(url) {
  const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try { spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true }).unref(); }
  catch { /* 打不开浏览器不是致命错误，地址已经打印出来了。 */ }
}

/**
 * 启动进度：把「静默二三十秒」变成看得见的阶段。
 *
 * 写 stderr 而不是 stdout：stdout 上是要被复制走的地址与提示（`node dev.mjs > log` 时
 * 日志里不该混进动画）。TTY 下用 `\r` 原地刷新一行；管道/CI 下退化成一行一件事，
 * 否则 `\r` 只会变成一堆控制字符。
 *
 * 不做百分比：宿主那段时间里没有可观测的进度事件，假进度比没有进度更误导。
 */
function createProgress() {
  const stream = process.stderr;
  const tty = stream.isTTY === true;
  /** 当前阶段；`undefined` 表示没有阶段在跑。 */
  let stage;
  let ticker;
  /** TTY 下是否有一行心跳待清除。 */
  let line = false;

  const clearLine = () => {
    if (!tty || !line) return;
    stream.write('\r\x1b[2K');
    line = false;
  };
  const paint = text => {
    if (!tty) return;
    stream.write(`\r\x1b[2K${text}`);
    line = true;
  };
  const seconds = since => (performance.now() - since) / 1000;
  const duration = value => (value < 10 ? `${value.toFixed(1)}s` : `${Math.round(value)}s`);

  function beat() {
    if (!stage || !tty) return;
    const spent = seconds(stage.since);
    // 超过 10 秒才解释「为什么还没好」：前 10 秒读者只会觉得正常。
    paint(`  ⠹ ${Math.round(spent)}s${spent >= 10 ? ' · 正在加载 Pi 运行时（首次约 20–40 秒）' : ''}`);
  }

  const stopTicker = () => {
    if (ticker === undefined) return;
    clearInterval(ticker);
    ticker = undefined;
  };

  return {
    begin(label) {
      stopTicker();
      clearLine();
      stage = { label, since: performance.now() };
      if (!tty) { stream.write(`[start] ${label}\n`); return; }
      stream.write(`▶ ${label}\n`);
      ticker = setInterval(beat, 1000);
      ticker.unref();
    },
    done(note) {
      if (!stage) return;
      const spent = seconds(stage.since);
      stopTicker();
      clearLine();
      const text = `${note ?? stage.label} ${duration(spent)}`;
      stream.write(tty ? `  ✓ ${text}\n` : `[ ok  ] ${text}\n`);
      stage = undefined;
    },
    fail(note) {
      if (!stage) return;
      stopTicker();
      clearLine();
      const where = `（停在「${stage.label}」）`;
      stream.write(tty ? `  ✗ ${note}${where}\n` : `[fail] ${note}${where}\n`);
      stage = undefined;
    },
    /** 子进程输出前后调用：原始输出不能粘在心跳行上。 */
    relay(write) {
      clearLine();
      write();
    },
    clear: clearLine,
  };
}

/**
 * 子进程输出原样转发到终端；不缓冲，保证 Vite 的提示与宿主日志实时可见。
 *
 * `onChunk` 给调用方观察原始输出用：Vite 打印的 `Local:` 地址是「前端就绪」的唯一信号。
 */
function forward(child, progress, onChunk) {
  const relay = (stream, chunk) => progress.relay(() => stream.write(chunk));
  child.stdout?.on('data', chunk => { relay(process.stdout, chunk); onChunk?.(chunk); });
  child.stderr?.on('data', chunk => relay(process.stderr, chunk));
}

/**
 * 探测一个本机地址是否真的能连上。
 *
 * 用真实请求而不是端口探测：Vite 打印地址时 socket 可能还没开始 accept，端口也可能
 * 刚被别的进程抢走。连不上就隔一会儿重试，既覆盖冷启动的抖动，也避免把「暂时没就绪」
 * 误判成失败。
 */
async function waitReachable(url, timeoutMs) {
  const deadline = performance.now() + timeoutMs;
  while (performance.now() < deadline) {
    try {
      const response = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(2000) });
      await response.body?.cancel();
      if (response.status < 500) return true;
    } catch { /* 还没开始监听：等下一轮。 */ }
    await new Promise(accept => setTimeout(accept, 250));
  }
  return false;
}

/**
 * 等一个子进程退出；已经退出过就立即返回。
 *
 * `exit` 只触发一次，晚绑的监听永远收不到——收尾阶段等的往往正是那个刚退出的进程，
 * 不先判断就会把收尾日志停在半句上。
 */
function waitForExit(child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve({ code: child.exitCode, signal: child.signalCode });
  }
  return new Promise(accept => child.once('exit', (code, signal) => accept({ code, signal })));
}

/**
 * 等一组子进程全部退出，最多等 `timeoutMs`。
 *
 * 返回 `true` 表示都停了，`false` 表示有人没停（Windows 上通常是终端里还留着孙进程，
 * 或 `taskkill` 被拦）：调用方据此给出不同的收尾文案，而不是默默退出。
 */
async function waitStopped(children, timeoutMs) {
  const all = Promise.all(children.map(waitForExit));
  const timeout = new Promise(accept => {
    const timer = setTimeout(() => accept(false), timeoutMs);
    timer.unref();
  });
  return Promise.race([all.then(() => true), timeout]);
}

/** 收尾结果文案；`names` 是本模式实际起的进程。 */
function stoppedNote(stopped, names) {
  if (stopped) return `已全部停止：${names}。\n`;
  return `有进程 ${STOP_TIMEOUT_MS / 1000} 秒内没有退出，已放弃等待；检查是否还有 node/vite/electron 占着端口。\n`;
}

/** 用「、」连前几项、最后一项用「与」：两项时就是「A 与 B」。 */
function joinNames(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join('、')}与${names.at(-1)}`;
}

/**
 * 启动桌面壳并等它就绪。
 *
 * `getUrl` 每次调用都返回「当前认定的前端地址」：Vite 可能在超时之后才打印真实端口，
 * 所以起窗口前要再取一次，别拿一个过期地址去开窗。
 * 返回子进程与判定结果（`ready` / `failed` / `exited` / `timeout` / `unreachable`）；
 * 判定只用 `shell/log.cjs` 定义的两个标记，不解析其余输出。
 */
async function startDesktop(progress, electron, getUrl) {
  progress.begin('启动桌面窗口（Electron 壳）');
  let url = getUrl();
  // 地址是 Vite 打印出来的，但「打印」不等于「已经能连」：Vite 可能刚换过端口，
  // 或上一次的进程还在收尾。先真连一次，连不上就别开一个只会显示错误页的窗口。
  if (!(await waitReachable(url, WEB_TARGET_TIMEOUT_MS))) {
    const latest = getUrl();
    if (latest !== url && await waitReachable(latest, WEB_TARGET_TIMEOUT_MS)) url = latest;
    else {
      progress.fail(`前端地址 ${url} 连不上：端口可能被其它程序占用，或 Vite 换到了别的端口（见上方前端日志）`);
      return { desktop: undefined, outcome: 'unreachable' };
    }
  }
  // Electron 见到 `ELECTRON_RUN_AS_NODE` 就退化成纯 Node，窗口不会出现，而
  // `require('electron')` 还会解析成 npm 包（拿到路径字符串）。DSH 之类的宿主环境
  // 会带这个变量，所以启动前显式剔除，而不是依赖调用者记得清掉。
  const { ELECTRON_RUN_AS_NODE: _runAsNode, ...appEnv } = process.env;
  // 沙箱开关必须出现在命令行上（`app.commandLine.appendSwitch` 来不及）：本机这类
  // Windows 环境里 Electron 会在 ready 之前因沙箱初始化 0xC0000005 退出。页面只加载
  // 本机回环地址，渲染进程拿不到 Node，因此默认关闭；要恢复时设 BGM_APP_SANDBOX=1。
  const sandboxArgs = process.env.BGM_APP_SANDBOX === '1' ? [] : ['--no-sandbox'];
  const desktop = spawn(electron, [join(desktopDir, 'main.js'), '--url', url, ...sandboxArgs], {
    cwd: desktopDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...appEnv, BGM_APP_URL: url },
  });
  /** 主进程的 stdout 日志是判断「窗口真的加载了页面」的唯一信号。 */
  let seen = '';
  let settled = false;
  let timedOut = false;
  let finish;
  const ready = new Promise(accept => { finish = accept; });
  const settle = () => { if (!settled) { settled = true; finish(); } };
  forward(desktop, progress, chunk => {
    if (settled) return;
    seen += chunk.toString('utf8');
    if (seen.includes(DESKTOP_READY_MARK) || seen.includes(DESKTOP_FAILED_MARK)) settle();
  });
  const timer = setTimeout(() => { timedOut = true; settle(); }, DESKTOP_READY_TIMEOUT_MS);
  timer.unref();
  desktop.once('exit', settle);
  await ready;
  const exited = desktop.exitCode !== null || desktop.signalCode !== null;
  const outcome = seen.includes(DESKTOP_FAILED_MARK) ? 'failed'
    : exited ? 'exited'
      : timedOut ? 'timeout'
        : 'ready';
  return { desktop, outcome };
}

/**
 * 诊断输出里抹掉令牌。
 *
 * 启动地址本身就是要被复制到浏览器的，所以正常路径照样打印；但超时诊断是**日志**性质，
 * 里面不该留一份还能用的令牌——`node dev.mjs > log` 时它会跟着进文件。
 */
function redactTokens(text) {
  return text.replace(/token=[0-9a-f]{64}/g, 'token=***');
}

/**
 * 兜底停止一个子进程。
 *
 * Windows 上 `child.kill()` 只结束直接子进程：npm run 与 .cmd 包装会留下真正的
 * node/vite 进程占着端口，所以走 `taskkill /T` 连同它的进程树一起结束。
 */
function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    return;
  }
  child.kill('SIGTERM');
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  const progress = createProgress();
  const desktopMode = options.mode === 'app';

  progress.begin(desktopMode ? '检查产物、前端依赖与桌面壳' : '检查产物与前端依赖');
  if (!existsSync(contractEntry)) {
    progress.fail('缺少跨端契约产物 packages/contract/dist；请先执行：npm run build:contract');
    return 1;
  }
  if (!existsSync(hostEntry)) {
    progress.fail(`缺少宿主构建产物 ${hostEntry}；请先执行：npm run build:host`);
    return 1;
  }
  const entry = viteEntry();
  if (entry === undefined || !existsSync(entry)) {
    progress.fail('找不到前端依赖 vite；请先在仓库根执行 npm install（或 npm run setup）');
    return 1;
  }
  let electron;
  if (desktopMode) {
    electron = electronBinary();
    if (electron === null) {
      progress.fail('缺少桌面壳的 Electron 运行时（electron 包未下载二进制）；请先执行：npm run setup');
      return 1;
    }
  }
  progress.done('产物与依赖就绪');

  const hostPort = await pickPort(options.hostPort);
  const webPort = await pickPort(options.webPort);
  if (hostPort !== options.hostPort) process.stdout.write(`宿主端口 ${options.hostPort} 被占用，改用 ${hostPort}。\n`);
  if (webPort !== options.webPort) process.stdout.write(`前端端口 ${options.webPort} 被占用，改用 ${webPort}。\n`);

  // 宿主只打印地址、不自己开浏览器：调试入口是 Vite 那个地址。
  const hostArgs = [hostEntry, 'web', '--no-open', '--port', String(hostPort)];
  if (options.proxy !== undefined) hostArgs.push('--proxy', options.proxy);
  hostArgs.push(...options.passthrough);

  progress.begin('启动宿主（加载 Pi 运行时与工具 schema）');
  const host = spawn(process.execPath, hostArgs, { cwd: appDir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let token;
  let seen = '';
  let ready;
  const readyPromise = new Promise(accept => { ready = accept; });
  host.stdout.on('data', chunk => {
    progress.relay(() => process.stdout.write(chunk));
    if (token) return;
    // 地址可能被拆到两个 data 块里，先累积再匹配。
    seen += chunk.toString('utf8');
    const match = TOKEN_PATTERN.exec(seen);
    if (match) { token = match[1]; ready(); }
  });
  host.stderr.on('data', chunk => progress.relay(() => process.stderr.write(chunk)));
  host.once('exit', (code, signal) => {
    if (!token) ready();
    progress.relay(() => process.stderr.write(`\n宿主进程已退出（code=${code ?? 'null'} signal=${signal ?? 'null'}）。\n`));
  });

  const timedOut = await Promise.race([
    readyPromise.then(() => false),
    new Promise(accept => setTimeout(() => accept(true), options.readyTimeoutMs)),
  ]);
  if (!token) {
    const limit = Math.round(options.readyTimeoutMs / 1000);
    progress.fail(timedOut
      ? `宿主 ${limit} 秒内未打印访问地址（可用 --ready-timeout 放宽）；确认端口未被占用、产物已用 npm run build:host 重建`
      : '宿主未能启动，未取得访问令牌');
    // 失败那一刻最需要知道的是「宿主到底有没有输出、停在哪一步」：把它打出来，
    // 否则只剩一句「未打印地址」，既分不清启动慢还是启动崩，也看不出是哪个阶段。
    const trail = redactTokens(seen).trim();
    process.stderr.write(trail
      ? `  宿主已输出（末尾 800 字符）：\n${trail.slice(-800)}\n`
      : '  宿主在整个等待窗口里没有产生任何 stdout。\n');
    killTree(host);
    return 1;
  }
  progress.done(`宿主就绪 → http://127.0.0.1:${hostPort}/`);

  progress.begin('启动前端开发服务器');
  let debugUrl = `http://127.0.0.1:${webPort}/`;
  const web = spawn(process.execPath, [entry], {
    cwd: webDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    env: { ...process.env, BGM_WEB_PORT: String(hostPort), BGM_DEV_PORT: String(webPort), BGM_WEB_TOKEN: token },
  });
  /** Vite 的输出可能把地址拆进两个 chunk，先累积再找那一行。 */
  let webSeen = '';
  let webSettled = false;
  let settleWeb;
  const webReady = new Promise(accept => { settleWeb = accept; });
  forward(web, progress, chunk => {
    webSeen = (webSeen + chunk.toString('utf8')).slice(-4096);
    const urls = [...webSeen.matchAll(/http:\/\/127\.0\.0\.1:(\d+)\//g)];
    if (urls.length === 0) return;
    // Vite 的 strictPort 为 false：端口被占时它会自己顺延，以它最后打印的为准。
    // 超时之后再打印也照样更新——起窗口前会再取一次，别让地址停在候选端口。
    debugUrl = urls[urls.length - 1][0];
    if (webSettled) return;
    webSettled = true;
    settleWeb();
  });
  // 超时后按候选端口继续，别让「前端」阶段永远挂着；地址对齐不了时由起窗口前的真连兜底。
  const settleTimer = setTimeout(() => { if (!webSettled) { webSettled = true; settleWeb(); } }, WEB_READY_TIMEOUT_MS);
  settleTimer.unref();
  web.once('exit', () => { if (!webSettled) { webSettled = true; settleWeb(); } });
  await webReady;
  if (web.exitCode !== null || web.signalCode !== null) progress.fail('前端开发服务器启动后立即退出');
  else progress.done(`前端就绪 → ${debugUrl}`);

  // 桌面壳最后起：它只加载已经就绪的地址，前面任何一步失败都不必开一个空窗口。
  let desktop;
  if (desktopMode) {
    const started = await startDesktop(progress, electron, () => debugUrl);
    desktop = started.desktop;
    if (started.outcome === 'unreachable') {
      killTree(host);
      killTree(web);
      return 1;
    }
    if (started.outcome === 'failed') progress.fail('桌面窗口未能加载页面（原因见上方 electron 日志）');
    else if (started.outcome === 'exited') progress.fail('桌面窗口启动后立即退出');
    else if (started.outcome === 'timeout') progress.fail(`${DESKTOP_READY_TIMEOUT_MS / 1000} 秒内未收到窗口加载完成的日志`);
    else progress.done('桌面窗口已打开');
  }

  if (desktopMode) process.stdout.write(`\n桌面窗口：${debugUrl}（关闭窗口即结束本次运行）\n`);
  else process.stdout.write(`\n调试地址：${debugUrl}  ← 改 web/src 会立即热更新\n`);
  process.stdout.write(`宿主地址：http://127.0.0.1:${hostPort}/（构建产物形态，调试不用它）\n`);
  process.stdout.write('改 bangumi/src 不会热更新：先 npm run build:host，再重跑本命令。\n');
  process.stdout.write(desktopMode ? '停止：关闭桌面窗口，或在本终端按 Ctrl+C。\n\n' : '停止：在本终端按 Ctrl+C。\n\n');
  if (options.open && !desktopMode) openBrowser(debugUrl);

  /** 本模式实际起的子进程；桌面壳只在 `--app` 时存在。 */
  const children = [
    { name: '宿主', child: host },
    { name: '前端开发服务器', child: web },
    ...(desktop === undefined ? [] : [{ name: '桌面窗口', child: desktop }]),
  ];
  const childNames = children.map(item => item.name);

  /**
   * 收尾一次：停掉本模式的全部子进程、报一句结果，返回「是否都停住了」。
   *
   * 两个入口（Ctrl+C 与「任一子进程先退出」）共用它，且只跑一次：先到的那个决定
   * 理由与日志，后到的只是等同一个 Promise——否则会打印两遍，或在半句日志上 exit。
   */
  let shutdown;
  const shutdownOnce = (reason) => {
    shutdown ??= (async () => {
      progress.clear();
      process.stdout.write(`\n${reason}\n`);
      for (const { child } of children) killTree(child);
      const stopped = await waitStopped(children.map(item => item.child), STOP_TIMEOUT_MS);
      process.stdout.write(stoppedNote(stopped, joinNames(childNames)));
      return stopped;
    })();
    return shutdown;
  };

  // Ctrl+C 会广播给同控制台的子进程，但 npm run 与 .cmd 包装会在中间多出一层，
  // 所以这里显式先收掉整棵树再退出，避免留下占着端口的孤儿进程。
  let interrupted = false;
  const stopAll = (signal) => {
    interrupted = true;
    void shutdownOnce(`收到 ${signal}，正在停止${joinNames(childNames)}…`).then(stopped => {
      process.exitCode = 0;
      // 有人没停就只能强制结束；都停了则交给事件循环自然收尾——管道里的最后一行是
      // 异步写出的，直接 `exit` 会把它截掉。
      if (!stopped) { process.exit(0); return; }
      setTimeout(() => process.exit(0), STOP_TIMEOUT_MS).unref();
    });
  };
  const onInterrupt = () => stopAll('Ctrl+C');
  const onTerminate = () => stopAll('SIGTERM');
  process.on('SIGINT', onInterrupt);
  process.on('SIGTERM', onTerminate);

  // 任一进程先退出就整体收尾，避免留下半个环境（例如宿主没了但页面还挂着旧令牌）。
  const first = await Promise.race(children.map(({ name, child }) =>
    waitForExit(child).then(result => ({ who: name, ...result }))));
  const other = joinNames(childNames.filter(name => name !== first.who));
  await shutdownOnce(`${first.who}已退出，正在停止${other}（避免留下占着端口的孤儿进程）…`);
  // 用户自己按的 Ctrl+C 不算失败；否则只在退出码是真实码时透传——Windows 强制结束
  // 报的 4294967295 之类归一成 1，免得外层拿到一个不像退出码的数字。
  if (interrupted || first.signal !== null || first.code === 0) return 0;
  return first.code !== null && first.code > 0 && first.code <= 255 ? first.code : 1;
}

main().then(code => { process.exitCode = code; }).catch(error => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
