#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { delimiter, dirname, existsSync, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

function run(command, args, cwd, env) {
  const result = spawnSync(command, args, { cwd, windowsHide: true, shell: false,
    stdio: 'inherit', ...(env ? { env: { ...process.env, ...env } } : {}) });
  if (result.error || result.status !== 0) throw new Error(`构建步骤失败：${command} ${args[0] ?? ''}`);
}

function findNpmCli() {
  const candidates = [process.env.npm_execpath,
    join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    ...(process.env.PATH ?? '').split(delimiter).map(path => join(path, 'node_modules', 'npm', 'bin', 'npm-cli.js')),
  ];
  const found = candidates.find(path => path && path.endsWith('npm-cli.js') && existsSync(path));
  if (!found) throw new Error('无法定位 npm-cli.js；请在已安装 Node/npm 的终端运行，或通过 npm exec 启动本脚本。');
  return found;
}

export function bootstrap(argv = process.argv.slice(2)) {
  let proxy;
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--proxy') {
      const raw = argv[++index];
      if (!raw) throw new Error('--proxy 需要 HTTP/HTTPS 地址。');
      const parsed = new URL(raw);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
        throw new Error('--proxy 仅接受不含凭据的 HTTP/HTTPS 地址。');
      }
      proxy = parsed.href;
      continue;
    }
    throw new Error('用法：node bootstrap-pi.mjs [--proxy http://127.0.0.1:7890]');
  }
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major !== 24 || minor < 14) throw new Error('本工程需要 Node.js >=24.14.0 <25。');
  const rootDir = dirname(fileURLToPath(import.meta.url));
  const appDir = join(rootDir, 'bangumi');
  /** 前端是独立 npm 项目：自己的依赖与产物都在 `web/` 下，初始化必须一并处理。 */
  const webDir = join(rootDir, 'web');
  /** 桌面壳：electron 是它唯一的依赖，界面仍来自 `web/`。 */
  const desktopDir = join(rootDir, 'desktop');
  if (!existsSync(join(appDir, 'package.json'))) {
    throw new Error('仓库缺少 Bangumi 宿主（bangumi/package.json），请获取完整的 MyBangumiAssistant 仓库。');
  }
  const npmCli = findNpmCli();
  const installArgs = ['ci', '--ignore-scripts', '--no-audit', '--no-fund', ...(proxy ? [`--proxy=${proxy}`] : [])];
  // Pi 以 npm 包形式随宿主的依赖一起安装，不再单独构建。
  run(process.execPath, [npmCli, ...installArgs], appDir);
  run(process.execPath, [npmCli, 'run', 'typecheck'], appDir);
  run(process.execPath, [npmCli, 'run', 'build'], appDir);
  // `--ignore-scripts` 会跳过 web 的 `prepare`（husky 钩子）；那只影响提交流程，
  // 不影响运行与构建，保持与本脚本其它安装步骤一致。
  run(process.execPath, [npmCli, ...installArgs], webDir);
  run(process.execPath, [npmCli, 'run', 'build'], webDir);
  // 桌面壳只装 electron；它没有 postinstall，二进制由包里的 install.js 下载
  //（@electron/get：代理与国内镜像分别读 ELECTRON_GET_USE_PROXY / ELECTRON_MIRROR）。
  run(process.execPath, [npmCli, 'ci', '--no-audit', '--no-fund', ...(proxy ? [`--proxy=${proxy}`] : [])], desktopDir);
  run(process.execPath, [join(desktopDir, 'node_modules', 'electron', 'install.js')], desktopDir,
    proxy ? { ELECTRON_GET_USE_PROXY: '1', GLOBAL_AGENT_HTTP_PROXY: proxy, GLOBAL_AGENT_HTTPS_PROXY: proxy } : undefined);
  console.log('Bangumi 应用、前端与桌面壳构建完成。');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { bootstrap(); } catch (error) { console.error(error instanceof Error ? error.message : '初始化失败。'); process.exitCode = 1; }
}
