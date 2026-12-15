/**
 * 打包形态的宿主进程
 *
 * 职责：定位安装包内的宿主产物、启动并等待访问地址、退出时结束进程。
 * 边界：只管理子进程与行协议；窗口加载和错误页由 main.js 决定。
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** 宿主打印的访问地址；格式与 bangumi/src/utils/web/server.ts 一致。 */
const HOST_URL_PATTERN = /http:\/\/127\.0\.0\.1:\d+\/\?token=[0-9a-f]{64}/;
/** 与 dev.mjs 相同的启动上限：首次加载 Pi 运行时可能超过 20 秒。 */
const READY_TIMEOUT_MS = 120_000;
/** 失败时附带的输出末尾长度，足够看出卡在哪个阶段又不至于淹没错误页。 */
const OUTPUT_TAIL_LENGTH = 4000;

/**
 * 找到安装包内的宿主入口。
 *
 * electron-builder 把宿主放在 resources/runtime/host；布局与仓库一致，
 * 这样宿主的相对路径（web/dist、契约包）不用为打包另写一套。
 */
export function hostEntry(resourcesPath) {
  return join(resourcesPath, 'runtime', 'host', 'app', 'bangumi', 'dist', 'src', 'main.js');
}

/** 结束宿主进程树；Windows 上直接子进程下面可能还有子进程。 */
export function stopHost(child) {
  if (child === undefined || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true
    });
    return;
  }
  child.kill('SIGTERM');
}

/**
 * 启动安装包内的宿主，并等它打印访问地址。
 *
 * 复用 Electron 自带的 Node（ELECTRON_RUN_AS_NODE），不额外打包 Node 运行时；
 * Electron 44 内置 Node 24.19，满足宿主的 Node 24 要求，宿主也不依赖执行文件名。
 * 返回的 ready 在地址就绪时兑现；提前退出或超时会带着输出末尾报错。
 */
export function startHost(resourcesPath) {
  const entry = hostEntry(resourcesPath);
  if (!existsSync(entry)) throw new Error(`安装包缺少宿主产物：${entry}`);
  const hostRoot = join(resourcesPath, 'runtime', 'host', 'app');
  const child = spawn(process.execPath, [entry, 'web', '--no-open', '--port', '8787'], {
    cwd: join(hostRoot, 'bangumi'),
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  let tail = '';
  let settled = false;
  const ready = new Promise((accept, reject) => {
    const settle = (finish, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      finish(value);
    };
    const timer = setTimeout(() => {
      settle(reject, new Error(`宿主 ${READY_TIMEOUT_MS / 1000} 秒内未打印访问地址${tailText()}`));
    }, READY_TIMEOUT_MS);
    timer.unref();
    const tailText = () => (tail.trim() === '' ? '' : `\n宿主输出末尾：\n${tail.trim()}`);
    const read = chunk => {
      tail = (tail + chunk.toString('utf8')).slice(-OUTPUT_TAIL_LENGTH);
      const match = HOST_URL_PATTERN.exec(tail);
      if (match !== null) settle(accept, { url: match[0], child, output: () => tail });
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.once('error', error => {
      settle(reject, new Error(`无法启动宿主：${error.message}`));
    });
    child.once('exit', (code, signal) => {
      settle(
        reject,
        new Error(`宿主启动失败（code=${code ?? 'null'} signal=${signal ?? 'null'}）${tailText()}`)
      );
    });
  });
  return { child, ready, stop: () => stopHost(child), output: () => tail };
}
