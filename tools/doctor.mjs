#!/usr/bin/env node
/**
 * Windows 开发环境诊断
 *
 * 职责：只读检查进程/仓库/Electron 实际执行文件的完整性级别、外部运行时是否完整、userData 是否可写，
 *       给出中文结论与恢复方式；不修改 ACL、不下载、不启动应用。
 * 边界：只覆盖 Windows 桌面开发链路；非 Windows 打印说明后退出。
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  inspectRuntime,
  resolveElectronDistribution,
  runtimeDirFor,
  runtimeRoot
} from './electron-runtime.mjs';
import {
  describeIntegrity,
  integrityDetail,
  integrityOf,
  isLow,
  readIntegrity
} from './windows-integrity.mjs';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const dataDir = process.env.BGM_APP_DATA_DIR || join(repoRoot, 'runtime', 'desktop');

/** 诊断项统一格式：`[环境检查] 标签：值 状态 补充`。 */
function row(label, value, status, note) {
  const text = `[环境检查] ${label}：${value} ${status}`;
  console.log(note ? `${text}  ${note}` : text);
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}

function checkWritable(dir) {
  const probe = join(dir, `.doctor-write-${process.pid}`);
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(probe, 'ok', 'utf8');
    rmSync(probe, { force: true });
    return { ok: true };
  } catch (error) {
    try {
      rmSync(probe, { force: true });
    } catch {
      /* 探针没写成功时无需清理。 */
    }
    return { ok: false, error: error.message };
  }
}

async function main() {
  console.log('Bangumi 助手 · Windows 开发环境诊断（只读）\n');
  if (process.platform !== 'win32') {
    console.log('当前不是 Windows：完整性标签与外部 Electron 运行时机制不适用。');
    console.log('非 Windows 继续使用 node_modules/electron 自带的二进制，启动方式不变。');
    return 0;
  }

  let pkg;
  let pkgError;
  let declaredElectron;
  try {
    pkg = resolveElectronDistribution();
  } catch (error) {
    pkgError = error.message;
  }
  try {
    declaredElectron = JSON.parse(readFileSync(join(repoRoot, 'desktop', 'package.json'), 'utf8'))
      .devDependencies?.electron;
  } catch {
    /* 版本声明读不到时跳过这项提示。 */
  }

  const nodeModules = join(repoRoot, 'node_modules');
  const runtimeDir = pkg ? runtimeDirFor(pkg.version, pkg.platform, pkg.arch) : null;
  const runtimeBinary = pkg && runtimeDir ? join(runtimeDir, pkg.executableName) : null;

  const paths = [repoRoot, dataDir];
  if (existsSync(nodeModules)) paths.push(nodeModules);
  if (pkg && existsSync(pkg.distDir)) paths.push(pkg.distDir);
  if (runtimeDir && existsSync(runtimeDir)) paths.push(runtimeDir);
  if (runtimeBinary && existsSync(runtimeBinary)) paths.push(runtimeBinary);

  const integrity = await readIntegrity(paths);
  const processEntry = integrity.process;
  const rootEntry = integrityOf(integrity, repoRoot);
  const nodeEntry = integrityOf(integrity, nodeModules);
  const distEntry = pkg ? integrityOf(integrity, pkg.distDir) : null;
  const dataEntry = integrityOf(integrity, dataDir);
  const runtimeDirEntry = runtimeDir ? integrityOf(integrity, runtimeDir) : null;
  const runtimeBinaryEntry = runtimeBinary ? integrityOf(integrity, runtimeBinary) : null;

  let blocking = 0;
  let warning = 0;

  // 1. 当前进程
  const processLow = isLow(processEntry);
  if (processLow) {
    blocking++;
    row('当前进程完整性', describeIntegrity(processEntry), '✗', integrityDetail(processEntry));
  } else if (processEntry === null) {
    warning++;
    row('当前进程完整性', '未知', '⚠', integrity.error ?? '无法读取');
  } else {
    row('当前进程完整性', describeIntegrity(processEntry), '✓', integrityDetail(processEntry));
  }

  // 2. 仓库与继承
  if (isLow(rootEntry)) {
    warning++;
    const inherited = [nodeEntry, distEntry]
      .filter(entry => entry && isLow(entry))
      .map(entry => (entry.path === nodeModules ? 'node_modules' : 'electron/dist'));
    row(
      '仓库完整性',
      'Low',
      '⚠',
      inherited.length > 0
        ? `继承：${inherited.join('、')}（不影响外部运行时）`
        : '不影响外部运行时'
    );
  } else if (rootEntry === null) {
    warning++;
    row('仓库完整性', '未知', '⚠', integrity.error ?? '无法读取');
  } else {
    row('仓库完整性', describeIntegrity(rootEntry), '✓', integrityDetail(rootEntry));
  }
  if (!isLow(rootEntry) && (isLow(nodeEntry) || isLow(distEntry))) {
    warning++;
    row('继承产物', 'Low', '⚠', '仓库根已正常，但子目录仍继承 Low；重建依赖后会恢复');
  }

  // 3. Electron 依赖与外部运行时
  if (pkgError) {
    blocking++;
    row('Electron 依赖', '缺失', '✗', pkgError);
    row('外部运行时', '无法确定', '–', '先安装依赖');
  } else {
    row('Electron 依赖', pkg.version, '✓', pkg.packageDir);
    if (
      typeof declaredElectron === 'string' &&
      /^\d+\.\d+\.\d+/.test(declaredElectron) &&
      declaredElectron !== pkg.version
    ) {
      warning++;
      row(
        'Electron 版本声明',
        declaredElectron,
        '⚠',
        `node_modules 实际为 ${pkg.version}；先重新 npm install 再启动`
      );
    }
    const runtime = inspectRuntime(pkg);
    if (runtime.ok) {
      const totalBytes = runtime.marker?.totalBytes ?? 0;
      row(
        '外部运行时',
        '正常',
        '✓',
        `${runtime.dir}（${runtime.marker?.files?.length ?? 0} 个文件，${formatBytes(totalBytes)}）`
      );
    } else if (!existsSync(runtime.dir)) {
      warning++;
      row('外部运行时', '缺失', '⚠', `首次 npm run dev:app 会自动准备：${runtime.dir}`);
    } else {
      warning++;
      row(
        '外部运行时',
        '异常',
        '⚠',
        `${runtime.problems[0] ?? '未知问题'}（下次 dev:app 会自动重建）`
      );
    }

    if (runtimeBinaryEntry) {
      if (isLow(runtimeBinaryEntry) || isLow(runtimeDirEntry)) {
        blocking++;
        row(
          '实际执行文件完整性',
          'Low',
          '✗',
          `${runtimeBinary}（删除 ${runtimeDir} 后重试；仍为 Low 需换 BGM_ELECTRON_RUNTIME_DIR）`
        );
      } else {
        row('实际执行文件完整性', describeIntegrity(runtimeBinaryEntry), '✓', runtimeBinary);
      }
    } else {
      row('实际执行文件完整性', '未准备', '–', '首次 dev:app 会创建');
    }

    if (isLow(distEntry)) {
      row('依赖内 dist 目录', 'Low', '⚠', '仅作为下载源参考，开发启动不再执行它');
    }
  }

  // 4. userData 可写性
  const writable = checkWritable(dataDir);
  if (writable.ok) {
    const detail = dataEntry ? `（${describeIntegrity(dataEntry)}）` : '';
    row('userData 可写', '是', '✓', `${dataDir}${detail}`);
  } else {
    blocking++;
    row('userData 可写', '否', '✗', `${dataDir}：${writable.error}`);
  }

  // 5. Chromium 沙箱
  if (process.env.BGM_APP_SANDBOX === '0') {
    warning++;
    row('Chromium 沙箱', '已关闭', '⚠', 'BGM_APP_SANDBOX=0 仅限临时排障，长期应保持开启');
  } else {
    row('Chromium 沙箱', '开启', '✓', '默认值');
  }

  console.log('');
  if (blocking > 0) {
    console.log('结论：暂时不能正常启动 npm run dev:app；先处理上面标 ✗ 的项。');
    console.log(
      '如果「当前进程完整性」为 Low，请换普通终端或 Medium 完整性的工具会话；不要用 --no-sandbox 绕过。'
    );
  } else if (warning > 0) {
    console.log('结论：可以启动 npm run dev:app；标 ⚠ 的项不影响启动，或会在首次启动时自动恢复。');
  } else {
    console.log('结论：可以启动 npm run dev:app。');
  }
  console.log(
    `运行时根目录：${runtimeRoot()}${process.env.BGM_ELECTRON_RUNTIME_DIR ? '（BGM_ELECTRON_RUNTIME_DIR）' : ''}`
  );
  console.log('本命令只读，不修改 ACL 或完整性标签；管理员一次性修复的适用场景见 START.md。');
  return blocking > 0 ? 1 : 0;
}

main()
  .then(code => {
    process.exitCode = code;
  })
  .catch(error => {
    console.error(`诊断失败：${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
