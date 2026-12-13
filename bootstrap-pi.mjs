#!/usr/bin/env node
/**
 * 仓库根的一次性初始化：装全部 workspace 依赖、跑生成器、构建三端产物。
 *
 * 职责：按固定顺序执行构建步骤，任一失败即停；不启动任何常驻进程。
 * 边界：依赖安装与 electron 二进制下载都在这里，`dev.mjs` 只消费产物。
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { prepareElectronRuntime } from './tools/electron-runtime.mjs';

function run(command, args, cwd, env) {
  const result = spawnSync(command, args, {
    cwd,
    windowsHide: true,
    shell: false,
    stdio: 'inherit',
    ...(env ? { env: { ...process.env, ...env } } : {})
  });
  if (result.error || result.status !== 0)
    throw new Error(`构建步骤失败：${command} ${args[0] ?? ''}`);
}

function findNpmCli() {
  const candidates = [
    process.env.npm_execpath,
    join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    ...(process.env.PATH ?? '')
      .split(delimiter)
      .map(path => join(path, 'node_modules', 'npm', 'bin', 'npm-cli.js'))
  ];
  const found = candidates.find(path => path && path.endsWith('npm-cli.js') && existsSync(path));
  if (!found)
    throw new Error(
      '无法定位 npm-cli.js；请在已安装 Node/npm 的终端运行，或通过 npm exec 启动本脚本。'
    );
  return found;
}

/**
 * 读根 package.json 的 `engines.node`，把它当作版本要求的唯一声明处。
 *
 * 支持 `>=x.y.z <N` 这种本项目实际使用的写法；解析不出来就直接报错，
 * 不退回硬编码——两处版本数字必然会漂移。
 */
function readNodeRange(rootDir) {
  const text = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')).engines?.node;
  const min = />=(\d+)\.(\d+)\.(\d+)/.exec(text ?? '');
  const max = /<(\d+)/.exec(text ?? '');
  if (min === null || max === null)
    throw new Error('根 package.json 的 engines.node 应为 ">=x.y.z <N" 形式。');
  return { text, min: min.slice(1).map(Number), maxMajor: Number(max[1]) };
}

/** 当前 Node 是否落在 `engines.node` 区间内。 */
function nodeAllowed([minMajor, minMinor, minPatch], maxMajor) {
  const [major, minor, patch] = process.versions.node.split('.').map(Number);
  if (major >= maxMajor) return false;
  if (major !== minMajor) return major > minMajor;
  if (minor !== minMinor) return minor > minMinor;
  return patch >= minPatch;
}

export async function bootstrap(argv = process.argv.slice(2)) {
  let proxy;
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--proxy') {
      const raw = argv[++index];
      if (!raw) throw new Error('--proxy 需要 HTTP/HTTPS 地址。');
      const parsed = new URL(raw);
      if (
        !['http:', 'https:'].includes(parsed.protocol) ||
        parsed.username ||
        parsed.password ||
        parsed.pathname !== '/' ||
        parsed.search ||
        parsed.hash
      ) {
        throw new Error('--proxy 仅接受不含凭据的 HTTP/HTTPS 地址。');
      }
      proxy = parsed.href;
      continue;
    }
    throw new Error('用法：npm run setup [-- --proxy http://127.0.0.1:7890]');
  }
  const rootDir = dirname(fileURLToPath(import.meta.url));
  const { text: nodeRange, min, maxMajor } = readNodeRange(rootDir);
  if (!nodeAllowed(min, maxMajor)) throw new Error(`本工程需要 Node.js ${nodeRange}。`);
  if (!existsSync(join(rootDir, 'bangumi', 'package.json'))) {
    throw new Error(
      '仓库缺少 Bangumi 宿主（bangumi/package.json），请获取完整的 MyBangumiAssistant 仓库。'
    );
  }
  const npmCli = findNpmCli();
  const installArgs = [
    'ci',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    ...(proxy ? [`--proxy=${proxy}`] : [])
  ];
  // 三个 workspace 共用根 node_modules 与一份 lockfile：一次 ci 装齐宿主、前端与桌面壳的依赖。
  run(process.execPath, [npmCli, ...installArgs], rootDir);
  // 跨端契约包先出 dist：宿主与前端都按包名解析它的类型与运行时。
  run(process.execPath, [npmCli, 'run', 'build', '--workspace', '@bgm/contract'], rootDir);
  run(process.execPath, [npmCli, 'run', 'typecheck', '--workspace', 'bangumi'], rootDir);
  run(process.execPath, [npmCli, 'run', 'build', '--workspace', 'bangumi'], rootDir);
  run(process.execPath, [npmCli, 'run', 'build', '--workspace', 'web'], rootDir);
  // 桌面壳只装 electron；`--ignore-scripts` 跳过了它的 postinstall，二进制由包里的
  // install.js 下载（@electron/get：代理与国内镜像分别读 ELECTRON_GET_USE_PROXY / ELECTRON_MIRROR）。
  const desktopRequire = createRequire(join(rootDir, 'desktop', 'package.json'));
  const electronInstall = desktopRequire.resolve('electron/install.js');
  run(
    process.execPath,
    [electronInstall],
    dirname(electronInstall),
    proxy
      ? {
          ELECTRON_GET_USE_PROXY: '1',
          GLOBAL_AGENT_HTTP_PROXY: proxy,
          GLOBAL_AGENT_HTTPS_PROXY: proxy
        }
      : undefined
  );
  // Windows 开发启动实际执行仓库外的完整运行时：仓库目录可能被沙箱工具持续标成 Low，
  // 只把 exe 拷出来不够（dist 资源也要完整），所以在这里按版本/架构准备一次。
  if (process.platform === 'win32') {
    // `--proxy` 原本只传给 electron/install.js；外部运行时首次下载也要走同一条线路。
    if (proxy) {
      process.env.ELECTRON_GET_USE_PROXY = '1';
      process.env.GLOBAL_AGENT_HTTP_PROXY = proxy;
      process.env.GLOBAL_AGENT_HTTPS_PROXY = proxy;
    }
    const runtime = await prepareElectronRuntime({ log: text => console.log(`  ${text}`) });
    console.log(`Electron 外部运行时：${runtime.dir}（${runtime.version}）`);
  }
  console.log('Bangumi 应用、前端与桌面壳构建完成。');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await bootstrap();
  } catch (error) {
    console.error(error instanceof Error ? error.message : '初始化失败。');
    process.exitCode = 1;
  }
}
