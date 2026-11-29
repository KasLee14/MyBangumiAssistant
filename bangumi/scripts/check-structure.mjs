/**
 * 结构断言：把宿主分层边界变成可执行检查
 *
 * 检查项：
 * 1. src 根只允许 main.ts 与 launcherMain.ts；
 * 2. tools/ 只能依赖 utils/bangumi、utils/contract 与自身；
 * 3. utils/ 任何域不得依赖 tools/（工具只由入口注入）；
 * 4. 外部只认 tools/index.ts，不得引用 tools/lib 与 tools/impl 内部；
 * 5. utils/web 只能依赖 utils/{bangumi,contract,error,text}、utils/agent/runtime 与自身；
 * 6. utils/agent 不得依赖 utils/launcher；
 * 7. utils/bangumi 不得依赖 agent、web、launcher 与工具面；
 * 8. utils/{error,text,contract} 不得依赖业务域；
 * 9. launcher/setup/isolation.ts 不得依赖 Pi（必须先于 Pi 加载执行）。
 *
 * 范围：只判定相对导入解析到 src 内的目标；包名导入的边界由
 * scripts/check-pi-imports.mjs 单独把关。
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const srcRoot = join(appRoot, 'src');
const failures = [];
const note = (message) => failures.push(message);

const ROOT_FILES = new Set(['main.ts', 'launcherMain.ts']);
const rootFiles = (await readdir(srcRoot, { withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name);
const unexpectedRoot = rootFiles.filter((name) => !ROOT_FILES.has(name));
if (unexpectedRoot.length) note(`src 根只应有 main.ts 与 launcherMain.ts，实际多出：${unexpectedRoot.join(', ')}`);

async function walk(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(path)));
    else if (entry.name.endsWith('.ts')) found.push(path);
  }
  return found;
}

/** 匹配 `from '…'`、`import '…'` 与 `import('…')`；`export … from` 由第一条覆盖。 */
const importPattern = /(?:from\s*|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;

const display = (target) => relative(srcRoot, target).split(sep).join('/');
const insideSrc = (target) => target === srcRoot || target.startsWith(`${srcRoot}${sep}`);

/** 目标文件属于哪个域：root / tools / utils/<name>。 */
function domainOf(target) {
  const parts = relative(srcRoot, target).split(sep);
  if (parts[0] === 'tools') return 'tools';
  if (parts[0] === 'utils' && parts.length > 1) return `utils/${parts[1]}`;
  return 'root';
}

const TOOLS_ALLOWED = new Set(['tools', 'utils/bangumi', 'utils/contract']);
const WEB_ALLOWED = new Set(['utils/web', 'utils/bangumi', 'utils/contract', 'utils/error', 'utils/text', 'utils/agent/runtime']);
const LEAF_DOMAINS = new Set(['utils/error', 'utils/text']);

const allFiles = await walk(srcRoot);
for (const path of allFiles) {
  const rel = display(path);
  const fromDomain = domainOf(path);
  const text = await readFile(path, 'utf8');
  for (const { 1: spec } of text.matchAll(importPattern)) {
    if (rel === 'utils/launcher/setup/isolation.ts' && spec.startsWith('@earendil-works/pi-')) {
      note('utils/launcher/setup/isolation.ts 依赖了 Pi，会在环境隔离之前加载上游缓存');
      continue;
    }
    if (!spec.startsWith('.')) continue;
    const target = resolve(dirname(path), spec);
    if (!insideSrc(target)) continue;
    const toDomain = domainOf(target);
    const targetName = display(target);
    const normalizedTarget = targetName.replace(/\.js$/, '.ts');

    // 工具面只能向下依赖数据域与跨域契约
    if (fromDomain === 'tools' && !TOOLS_ALLOWED.has(toDomain)) {
      note(`${rel}（工具面）依赖了 ${targetName}，只允许 utils/bangumi、utils/contract：${spec}`);
    }
    // 工具只由入口注入：底层任何域都不得反向依赖
    if (fromDomain.startsWith('utils/') && toDomain === 'tools') {
      note(`${rel} 反向依赖了工具面：${spec}（工具只能由 src/launcherMain.ts 注入）`);
    }
    // 工具面外部只认入口；域内文件互相引用私有子目录是允许的
    if (fromDomain !== 'tools' && toDomain === 'tools' && normalizedTarget !== 'tools/index.ts') {
      note(`${rel} 引用了工具面内部文件 ${targetName}，只允许经 tools/index.ts：${spec}`);
    }
    // Web 服务端只认数据域、契约、基础设施与运行时的公开面
    if (fromDomain === 'utils/web' && !WEB_ALLOWED.has(toDomain)) {
      note(`${rel} 依赖了 ${targetName}，只允许 utils/{bangumi,contract,error,text}、utils/agent/runtime 与 web 自身：${spec}`);
    }
    if (fromDomain === 'utils/agent' && toDomain === 'utils/launcher') {
      note(`${rel} 反向依赖 launcher：${spec}`);
    }
    if (fromDomain === 'utils/bangumi') {
      for (const forbidden of ['utils/agent', 'utils/web', 'utils/launcher', 'tools']) {
        if (toDomain === forbidden) note(`${rel}（数据域）依赖了 ${forbidden}/：${spec}`);
      }
    }
    if (LEAF_DOMAINS.has(fromDomain)) {
      for (const forbidden of ['utils/agent', 'utils/bangumi', 'utils/web', 'utils/launcher', 'tools']) {
        if (toDomain === forbidden) note(`${rel}（${fromDomain} 叶子）依赖了 ${targetName}：${spec}`);
      }
    }
    if (fromDomain === 'utils/contract') {
      for (const forbidden of ['utils/agent', 'utils/web', 'utils/launcher', 'tools']) {
        if (toDomain === forbidden) note(`${rel}（跨域契约）依赖了 ${targetName}，只能依赖数据域类型：${spec}`);
      }
    }
  }
}

if (failures.length) {
  console.error(`结构断言失败（${failures.length} 处）：`);
  for (const message of failures) console.error(`  ${message}`);
  process.exit(1);
}
console.log(`结构断言通过：${allFiles.length} 个源文件。`);
