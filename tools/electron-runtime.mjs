/**
 * Windows 外部 Electron 运行时
 *
 * 职责：把开发用的完整 Electron dist 放到仓库外（默认 `%LOCALAPPDATA%\\bgm-assistant-v2\\electron`），
 *       按 electron 依赖的版本、平台、架构分目录，首次自动下载/解压、之后校验清单直接复用。
 * 边界：只服务 Windows 开发启动；不改 `node_modules/electron`、不写打包配置、不使用硬链接。
 *       非 Windows 调用返回 `skipped`，由 dev.mjs 继续走原来的 electron 包路径。
 */
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { describeIntegrity, integrityOf, isLow, readIntegrity } from './windows-integrity.mjs';

/** 本文件的上一级就是仓库根；不依赖调用方传路径。 */
const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));

/** 运行时清单文件名；写在每个版本目录内，用来识别「完整解压过」的运行时。 */
export const MARKER_NAME = '.bgm-runtime.json';
/** 清单格式版本；字段含义变化时递增，旧清单会被判为需要重建。 */
export const RUNTIME_SCHEMA = 1;
/** electron 运行时里缺了就不能启动的文件（相对运行时根目录，统一用 `/`）。 */
const REQUIRED_FILES = [
  'electron.exe',
  'version',
  'resources/default_app.asar',
  'resources.pak',
  'icudtl.dat',
  'locales/en-US.pak'
];
/** 解压结果至少要有这么多文件，避免把只解了一半的目录当成完整运行时。 */
const MIN_FILES = 50;
/** 准备锁的有效期：超过这个时间还留着，视为上次进程异常退出。 */
const LOCK_STALE_MS = 5 * 60 * 1000;

/** 当前 Electron 依赖的安装信息；`electron` 没装时给出可执行的中文提示。 */
export function resolveElectronDistribution() {
  const desktopRequire = createRequire(join(repoRoot, 'desktop', 'package.json'));
  let packagePath;
  try {
    packagePath = desktopRequire.resolve('electron/package.json');
  } catch {
    throw new Error(
      '未安装 Electron 依赖（desktop/package.json 的 electron）；请先在仓库根执行 npm install 或 npm run setup。'
    );
  }
  const packageDir = dirname(packagePath);
  const pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
  const pathFile = join(packageDir, 'path.txt');
  const executableName = existsSync(pathFile)
    ? readFileSync(pathFile, 'utf8').trim() || 'electron.exe'
    : 'electron.exe';
  return {
    packageDir,
    version: pkg.version,
    platform: process.platform,
    arch: process.arch,
    executableName,
    distDir: join(packageDir, 'dist'),
    checksumsPath: join(packageDir, 'checksums.json')
  };
}

/** 外部运行时的根目录；可用 BGM_ELECTRON_RUNTIME_DIR 改到别的正常完整性目录。 */
export function runtimeRoot() {
  const override = process.env.BGM_ELECTRON_RUNTIME_DIR;
  if (override && override.trim()) return resolve(override.trim());
  const localAppData = process.env.LOCALAPPDATA?.trim() || join(homedir(), 'AppData', 'Local');
  return join(localAppData, 'bgm-assistant-v2', 'electron');
}

/** 某个版本/平台/架构的运行时目录：`<root>/<version>/<platform>-<arch>`。 */
export function runtimeDirFor(version, platform = process.platform, arch = process.arch) {
  return join(runtimeRoot(), version, `${platform}-${arch}`);
}

/** `child` 是否位于 `parent` 内；用于拒绝把运行时放进仓库。 */
function isInside(parent, child) {
  const rel = relative(resolve(parent), resolve(child));
  if (rel === '') return true;
  if (isAbsolute(rel)) return false;
  return rel !== '..' && !rel.startsWith(`..${sep}`);
}

/** 递归列文件（相对路径统一 `/`、按路径排序），用于生成与校验清单。 */
function manifestOf(dir) {
  const files = [];
  const walk = current => {
    for (const item of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, item.name);
      if (item.isDirectory()) walk(full);
      else if (item.isFile()) {
        files.push({
          path: relative(dir, full).replaceAll('\\', '/'),
          size: statSync(full).size
        });
      }
    }
  };
  walk(dir);
  files.sort((left, right) => left.path.localeCompare(right.path));
  return files;
}

function markerPath(dir) {
  return join(dir, MARKER_NAME);
}

function readMarker(dir) {
  try {
    return JSON.parse(readFileSync(markerPath(dir), 'utf8'));
  } catch {
    return null;
  }
}

function readVersionFile(dir) {
  try {
    return readFileSync(join(dir, 'version'), 'utf8').trim().replace(/^v/, '');
  } catch {
    return null;
  }
}

/** 外部运行时的结构检查结果；只做文件系统检查，不读完整性标签。 */
export function inspectRuntime(pkg = resolveElectronDistribution()) {
  const dir = runtimeDirFor(pkg.version, pkg.platform, pkg.arch);
  const result = {
    dir,
    binary: join(dir, pkg.executableName),
    version: pkg.version,
    platform: pkg.platform,
    arch: pkg.arch,
    marker: null,
    problems: [],
    ok: false
  };
  if (!existsSync(dir)) {
    result.problems.push('目录不存在');
    return result;
  }
  const marker = readMarker(dir);
  if (marker === null) {
    result.problems.push(`缺少或无法解析 ${MARKER_NAME}`);
    return result;
  }
  result.marker = marker;
  if (marker.schema !== RUNTIME_SCHEMA) result.problems.push('清单格式版本不匹配');
  if (marker.version !== pkg.version)
    result.problems.push(`清单版本 ${marker.version} 与依赖 ${pkg.version} 不一致`);
  if (marker.platform !== pkg.platform) result.problems.push('清单平台与当前平台不一致');
  if (marker.arch !== pkg.arch) result.problems.push('清单架构与当前架构不一致');
  const executable = marker.executable || pkg.executableName;
  result.binary = join(dir, executable);
  if (!existsSync(result.binary)) result.problems.push(`缺少 ${executable}`);
  const versionFile = readVersionFile(dir);
  if (versionFile === null) result.problems.push('缺少 version 文件');
  else if (versionFile !== pkg.version)
    result.problems.push(`version 文件为 ${versionFile}，与依赖 ${pkg.version} 不一致`);
  if (!Array.isArray(marker.files) || marker.files.length < MIN_FILES) {
    result.problems.push(`运行文件清单过短（${marker.files?.length ?? 0} 个文件）`);
  } else {
    let missing = 0;
    for (const file of marker.files) {
      try {
        if (statSync(join(dir, file.path)).size !== file.size) missing++;
      } catch {
        missing++;
      }
      if (missing > 0) break;
    }
    if (missing > 0) result.problems.push('运行文件缺失或被截断');
  }
  for (const required of REQUIRED_FILES) {
    if (!existsSync(join(dir, required))) result.problems.push(`缺少 ${required}`);
  }
  result.ok = result.problems.length === 0;
  return result;
}

/** 判断运行时目录与可执行文件的完整性；`unknown` 表示当前环境读不到标签。 */
function integrityState(runtime, integrity) {
  if (!integrity || integrity.source === 'none') {
    return { status: 'unknown', note: integrity?.error ?? '未读取完整性标签' };
  }
  const dirEntry = integrityOf(integrity, runtime.dir);
  const exeEntry = integrityOf(integrity, runtime.binary);
  if (isLow(dirEntry) || isLow(exeEntry)) {
    return {
      status: 'low',
      note: `目录 ${describeIntegrity(dirEntry)}，electron.exe ${describeIntegrity(exeEntry)}`
    };
  }
  if (!dirEntry && !exeEntry) return { status: 'unknown', note: '路径不在读取结果里' };
  return { status: 'ok', note: '' };
}

function sleep(ms) {
  return new Promise(accept => setTimeout(accept, ms));
}

/** 清理一个目录；被占用时给出明确错误，不假装成功。 */
function removeTree(path) {
  if (!existsSync(path)) return;
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (error) {
    throw new Error(`无法清理 ${path}：${error.message}`);
  }
}

/**
 * 准备锁：同一版本只允许一个进程解压。
 *
 * 另一个进程正在准备时最多等 120 秒；锁文件超过 5 分钟视为上次崩溃遗留，直接接管。
 */
async function acquireLock(versionDir) {
  const lockPath = join(versionDir, '.prepare.lock');
  const deadline = Date.now() + 120_000;
  for (;;) {
    try {
      const fd = openSync(lockPath, 'wx');
      writeSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() }));
      closeSync(fd);
      return () => rmSync(lockPath, { force: true });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let stale = false;
      try {
        stale = Date.now() - statSync(lockPath).mtimeMs > LOCK_STALE_MS;
      } catch {
        continue;
      }
      if (stale) {
        rmSync(lockPath, { force: true });
        continue;
      }
      if (Date.now() > deadline) {
        throw new Error('另一个进程正在准备 Electron 外部运行时，等待超过 120 秒；请稍后重试。');
      }
      await sleep(300);
    }
  }
}

/** 用 Electron 官方的 @electron/get 下载（带 SHASUMS256 校验），再用官方解压器展开。 */
async function downloadAndExtract(pkg, targetDir) {
  const electronRequire = createRequire(join(pkg.packageDir, 'package.json'));
  let downloadArtifact;
  let extract;
  try {
    const getEntry = electronRequire.resolve('@electron/get');
    const extractEntry = electronRequire.resolve('@electron-internal/extract-zip');
    ({ downloadArtifact } = await import(pathToFileURL(getEntry).href));
    ({ extract } = await import(pathToFileURL(extractEntry).href));
  } catch (error) {
    throw new Error(
      `缺少 Electron 官方下载/解压模块（${error.message}）；请重新执行 npm install 或 npm run setup。`
    );
  }
  if (!existsSync(pkg.checksumsPath)) {
    throw new Error(`electron 包缺少校验文件 ${pkg.checksumsPath}；请重新执行 npm install。`);
  }
  const checksums = JSON.parse(readFileSync(pkg.checksumsPath, 'utf8'));
  let zip;
  try {
    zip = await downloadArtifact({
      version: pkg.version,
      artifactName: 'electron',
      platform: pkg.platform,
      arch: pkg.arch,
      checksums
    });
  } catch (error) {
    throw new Error(
      `下载 Electron ${pkg.version} 失败：${error.message}；可设置 ELECTRON_MIRROR 后重试 npm run setup。`
    );
  }
  try {
    await extract(zip, { dir: targetDir });
  } catch (error) {
    throw new Error(`解压 Electron 运行文件失败：${error.message}`);
  }
}

/** 解压后、写清单前检查结构与版本，避免把半成品标记为可用。 */
function verifyStaged(dir, pkg, manifest) {
  const versionFile = readVersionFile(dir);
  if (versionFile !== pkg.version) {
    throw new Error(
      `解压出的 Electron 版本是 ${versionFile ?? '未知'}，与依赖 ${pkg.version} 不一致。`
    );
  }
  if (manifest.length < MIN_FILES) {
    throw new Error(`解压结果只有 ${manifest.length} 个文件，明显不完整。`);
  }
  const names = new Set(manifest.map(file => file.path));
  for (const required of REQUIRED_FILES) {
    if (!names.has(required)) throw new Error(`解压结果缺少 ${required}。`);
  }
}

function writeMarker(dir, pkg, manifest) {
  const totalBytes = manifest.reduce((sum, file) => sum + file.size, 0);
  const marker = {
    schema: RUNTIME_SCHEMA,
    version: pkg.version,
    platform: pkg.platform,
    arch: pkg.arch,
    executable: pkg.executableName,
    preparedAt: new Date().toISOString(),
    source: `electron@${pkg.version} official zip`,
    files: manifest,
    totalBytes
  };
  const temporary = join(dir, `${MARKER_NAME}.tmp`);
  writeFileSync(temporary, `${JSON.stringify(marker, null, 2)}\n`, 'utf8');
  renameSync(temporary, markerPath(dir));
}

/**
 * 准备并返回可执行的 Electron 外部运行时。
 *
 * 复用顺序：结构校验（清单/版本/文件大小）→ 完整性标签校验；任何一步不合格就重建。
 * 首次或版本升级时会下载/解压一次，之后只做校验。重建在临时目录完成，成功后才整体换名，
 * 中断不会留下「看起来可用」的半个运行时。
 */
export async function prepareElectronRuntime(options = {}) {
  if (process.platform !== 'win32') {
    return {
      skipped: true,
      reason: '非 Windows 平台继续使用 node_modules/electron 自带的二进制。',
      prepared: false,
      reused: false
    };
  }
  const log = options.log ?? (() => {});
  const extraPaths = (options.extraPaths ?? []).filter(
    path => typeof path === 'string' && path.length > 0
  );
  const force = options.force === true;
  const pkg = resolveElectronDistribution();
  const dir = runtimeDirFor(pkg.version, pkg.platform, pkg.arch);
  if (isInside(repoRoot, dir)) {
    throw new Error(
      `外部 Electron 运行时不能放在仓库内（当前为 ${dir}）；请改用 BGM_ELECTRON_RUNTIME_DIR 指向仓库外的正常目录。`
    );
  }
  const versionDir = dirname(dir);
  mkdirSync(versionDir, { recursive: true });

  const initial = await readIntegrity([dir, join(dir, pkg.executableName), ...extraPaths]);
  if (initial.process?.level === 'low') {
    throw new Error(
      '[环境检查] 当前进程完整性为 Low；Electron 会继承更低级别，通常会在 ready 之前以 0x80000003 退出。请从普通终端或 Medium 完整性的工具会话启动 npm run dev:app，不要用 --no-sandbox 长期绕过。'
    );
  }

  const firstLook = inspectRuntime(pkg);
  if (!force && firstLook.ok) {
    const state = integrityState(firstLook, initial);
    if (state.status === 'ok') {
      return {
        ...firstLook,
        integrity: initial,
        integrityStatus: state.status,
        integrityNote: state.note,
        prepared: false,
        reused: true
      };
    }
    if (state.status === 'unknown') {
      return {
        ...firstLook,
        integrity: initial,
        integrityStatus: state.status,
        integrityNote: state.note,
        prepared: false,
        reused: true
      };
    }
    log(`外部运行时完整性为 Low（${state.note}），将重建。`);
  }

  const release = await acquireLock(versionDir);
  try {
    // 拿到锁后重新看一眼：可能另一个进程刚准备完。
    if (!force) {
      const secondLook = inspectRuntime(pkg);
      if (secondLook.ok) {
        const integrity = await readIntegrity([secondLook.dir, secondLook.binary, ...extraPaths]);
        const state = integrityState(secondLook, integrity);
        if (state.status === 'ok' || state.status === 'unknown') {
          return {
            ...secondLook,
            integrity,
            integrityStatus: state.status,
            integrityNote: state.note,
            prepared: false,
            reused: true
          };
        }
      }
    }

    // 同一版本目录下的半成品与已废弃目录都是上次中断的遗留，拿锁后可以安全清掉。
    for (const item of readdirSync(versionDir)) {
      if (item.startsWith('.staging-') || item.startsWith('.trash-')) {
        removeTree(join(versionDir, item));
      }
    }
    // 再把旧目录挪开而不是直接删：解压失败时还能把上一次的运行时放回去。
    let trash;
    if (existsSync(dir)) {
      trash = join(versionDir, `.trash-${process.pid}-${Date.now().toString(36)}`);
      renameSync(dir, trash);
    }

    const staging = join(versionDir, `.staging-${process.pid}-${Date.now().toString(36)}`);
    mkdirSync(staging, { recursive: true });
    log(`正在准备 Electron ${pkg.version}（${pkg.platform}-${pkg.arch}）的外部运行时…`);
    try {
      await downloadAndExtract(pkg, staging);
      const manifest = manifestOf(staging);
      verifyStaged(staging, pkg, manifest);
      writeMarker(staging, pkg, manifest);
      const integrity = await readIntegrity([
        staging,
        join(staging, pkg.executableName),
        ...extraPaths
      ]);
      const state = integrityState(
        { dir: staging, binary: join(staging, pkg.executableName) },
        integrity
      );
      if (state.status === 'low') {
        throw new Error(
          `[环境检查] 外部运行时继承了 Low 完整性标签（${state.note}）。这通常说明 %LOCALAPPDATA% 或 BGM_ELECTRON_RUNTIME_DIR 指向的目录被沙箱工具标记；请改用正常目录后重试。`
        );
      }
      renameSync(staging, dir);
      // 换名后按最终路径再读一次：清单里的路径键必须与 dev.mjs / doctor 看到的实际路径一致。
      const finalIntegrity = await readIntegrity([
        dir,
        join(dir, pkg.executableName),
        ...extraPaths
      ]);
      const finalState = integrityState(
        { dir, binary: join(dir, pkg.executableName) },
        finalIntegrity
      );
      if (finalState.status === 'low') {
        removeTree(dir);
        throw new Error(
          `[环境检查] 外部运行时继承了 Low 完整性标签（${finalState.note}）。这通常说明 %LOCALAPPDATA% 或 BGM_ELECTRON_RUNTIME_DIR 指向的目录被沙箱工具标记；请改用正常目录后重试。`
        );
      }
      log(`Electron 外部运行时已就绪：${dir}`);
      if (trash) removeTree(trash);
      return {
        ok: true,
        dir,
        binary: join(dir, pkg.executableName),
        version: pkg.version,
        platform: pkg.platform,
        arch: pkg.arch,
        marker: readMarker(dir),
        integrity: finalIntegrity,
        integrityStatus: finalState.status,
        integrityNote: finalState.note,
        prepared: true,
        reused: false
      };
    } catch (error) {
      removeTree(staging);
      // 新运行时没有成功就位时，把上一次的目录放回去；下次启动会再次尝试修复。
      if (trash && !existsSync(dir)) {
        try {
          renameSync(trash, dir);
        } catch {
          /* 放不回去就留着 .trash-*，下次准备时统一清理。 */
        }
      }
      throw error;
    }
  } finally {
    release();
  }
}
