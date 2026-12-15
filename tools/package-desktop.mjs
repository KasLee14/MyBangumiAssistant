#!/usr/bin/env node
/**
 * Windows 安装包构建入口
 *
 * 职责：构建三端产物、准备安装包内的宿主运行目录、调用 electron-builder 生成安装包。
 * 边界：只写 runtime/package 与 desktop/dist-package；不改源码与仓库依赖。
 */
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync
} from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runtimeCopyFilter } from './package-filters.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const stageRoot = join(root, 'runtime', 'package', 'host');
/** electron-builder 会跳过 extraResources 根目录下的 node_modules，宿主应用放在下一层。 */
const appRoot = join(stageRoot, 'app');

/** 执行一条命令；失败时带上命令行，不吞掉子进程错误。 */
function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
    ...options
  });
  if (result.error || result.status !== 0)
    throw new Error(`构建步骤失败：${command} ${args.slice(0, 2).join(' ')}`);
  return result;
}

/** 定位 npm-cli.js：不依赖 PATH 上的 npm.cmd 包装进程。 */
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
      '无法定位 npm-cli.js；请在已安装 Node/npm 的环境运行，或通过 npm run 启动本脚本。'
    );
  return found;
}

/** 复制一个文件或目录；目标父目录按需创建。 */
function copy(source, target, filter) {
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target, {
    recursive: true,
    force: true,
    dereference: true,
    ...(filter ? { filter } : {})
  });
}

/**
 * 列出宿主的生产依赖目录。
 *
 * 以 npm ls 的结果为准，不靠 workspace 布局猜：依赖可能提升到根 node_modules，
 * 也可能嵌套在 bangumi/node_modules 或某个包自己的 node_modules 下。workspace
 * 自身与 @bgm/contract 是链接，单独复制真实内容，避免把仓库捷径带进安装包。
 */
function productionDependencies(npmCli) {
  const result = spawnSync(
    process.execPath,
    [npmCli, 'ls', '--omit=dev', '--workspace', 'bangumi', '--parseable', '--all'],
    { cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 50 * 1024 * 1024 }
  );
  if (result.status !== 0)
    throw new Error(`无法列出宿主生产依赖：${result.stderr || result.stdout || 'npm ls 失败'}`);
  const entries = [
    ...new Set(
      result.stdout
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean)
    )
  ]
    .map(path => resolve(path))
    .filter(
      path => path !== root && path.startsWith(root + sep) && !isAbsolute(relative(root, path))
    )
    .filter(path => {
      try {
        return !lstatSync(path).isSymbolicLink();
      } catch {
        return false;
      }
    })
    .sort((left, right) => left.length - right.length);
  const selected = [];
  for (const path of entries) {
    if (selected.some(parent => path === parent || path.startsWith(parent + sep))) continue;
    selected.push(path);
  }
  return selected;
}

/** 准备 resources/runtime/host：宿主、前端产物、契约与宿主生产依赖。 */
function stageHost(npmCli) {
  if (!stageRoot.startsWith(join(root, 'runtime', 'package') + sep))
    throw new Error(`拒绝清理可疑的宿主运行目录：${stageRoot}`);
  rmSync(stageRoot, { recursive: true, force: true });
  mkdirSync(appRoot, { recursive: true });

  copy(join(root, 'bangumi', 'dist'), join(appRoot, 'bangumi', 'dist'), runtimeCopyFilter);
  copy(join(root, 'bangumi', 'package.json'), join(appRoot, 'bangumi', 'package.json'));
  copy(join(root, 'web', 'dist'), join(appRoot, 'web', 'dist'));
  const contractTarget = join(appRoot, 'node_modules', '@bgm', 'contract');
  copy(join(root, 'packages', 'contract', 'package.json'), join(contractTarget, 'package.json'));
  copy(join(root, 'packages', 'contract', 'dist'), join(contractTarget, 'dist'), runtimeCopyFilter);

  const dependencies = productionDependencies(npmCli);
  for (const source of dependencies) {
    copy(source, join(appRoot, relative(root, source)), runtimeCopyFilter);
  }
  const entry = join(appRoot, 'bangumi', 'dist', 'src', 'main.js');
  const index = join(appRoot, 'web', 'dist', 'index.html');
  if (!existsSync(entry)) throw new Error(`宿主入口缺失：${entry}`);
  if (!existsSync(index)) throw new Error(`前端产物缺失：${index}`);
  console.log(`宿主运行目录已准备：${stageRoot}（${dependencies.length} 个生产依赖）`);
}

/** 调用 electron-builder；默认生成 NSIS 安装包，--dir 只生成未打包目录。 */
function runBuilder(dirOnly) {
  const desktopRequire = createRequire(join(root, 'desktop', 'package.json'));
  const builderPkgPath = desktopRequire.resolve('electron-builder/package.json');
  const builderPkg = JSON.parse(readFileSync(builderPkgPath, 'utf8'));
  const builderCli = join(dirname(builderPkgPath), builderPkg.bin['electron-builder']);
  const args = dirOnly ? ['--win', '--dir'] : ['--win', 'nsis'];
  run(process.execPath, [builderCli, ...args], {
    cwd: join(root, 'desktop'),
    // 应用目录约 500 MB、文件数多；7za 的默认最高压缩会长时间占满资源，改用中等档，
    // 需要更小体积时可用 ELECTRON_BUILDER_COMPRESSION_LEVEL 覆盖。
    env: {
      ...process.env,
      CSC_IDENTITY_AUTO_DISCOVERY: 'false',
      ELECTRON_BUILDER_COMPRESSION_LEVEL: process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL ?? '5'
    }
  });
  const output = join(root, 'desktop', 'dist-package');
  if (dirOnly) {
    console.log(`未打包目录：${join(output, 'win-unpacked')}`);
    return;
  }
  const installers = readdirSync(output).filter(name => /Setup.*\.exe$/i.test(name));
  if (installers.length === 0) throw new Error(`没有找到生成的安装包：${output}`);
  for (const name of installers) console.log(`安装包：${join(output, name)}`);
}

function main() {
  let dirOnly = false;
  for (const arg of process.argv.slice(2)) {
    if (arg === '--dir') {
      dirOnly = true;
      continue;
    }
    throw new Error('用法：npm run package:app [-- --dir]');
  }
  if (process.platform !== 'win32') throw new Error('当前打包只支持 Windows。');
  const npmCli = findNpmCli();
  run(process.execPath, [npmCli, 'run', 'build']);
  stageHost(npmCli);
  runBuilder(dirOnly);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
