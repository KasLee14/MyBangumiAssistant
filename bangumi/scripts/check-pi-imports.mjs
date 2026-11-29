import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Pi 导入门禁。
 *
 * 历史：宿主曾在 `src/pi/` 收束「借用 Pi 实现」的符号，该目录已删除——唯一在用的
 * `lazyStream` 是 `pi-ai` 的顶层公开导出，直接在 `agent/runtime/provider.ts` 导入；
 * `installSessionOverrides` 已并入 `agent/runtime/session.ts`。
 *
 * 现只剩一条规则：禁止 `pi-ai/api/*` 与 `pi-ai/utils/*` 子路径的运行时导入。
 * `pi-ai` 的 package.json 用通配声明这些路径，任何 `dist` 内部文件都对外可达、
 * 没有稳定性承诺；宿主当前没有此类导入，将来确需使用时先在这里登记例外。
 *
 * 不拦：
 * - `import type`：编译期擦除，不产生运行时依赖。
 * - 动态 `await import()`：`benchmark/worker.ts` 用 `import.meta.resolve` 按
 *   `runtimeRoot` 加载任意版本 Pi，改成静态绑定会破坏这种隔离。
 */
const SUBPATH_PATTERN = /^@earendil-works\/pi-[a-z-]+\/(?:api|utils)\//;
// `(?!\bfrom\b)` 是必须的：没有它，惰性量词会跨过中间那条
// `from './x.js'` 一路吞到下一个 Pi 导入，把行号算到无关的位置。
const IMPORT_PATTERN = /import\s+(?!type\b)((?:(?!\bfrom\b)[\s\S])*?)\s+from\s+['"](@earendil-works\/pi-[^'"]+)['"]/g;

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const sourceRoot = join(appRoot, 'src');

async function sourceFiles(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await sourceFiles(path));
    else if (entry.name.endsWith('.ts')) found.push(path);
  }
  return found;
}

const violations = [];
const files = await sourceFiles(sourceRoot);
for (const path of files) {
  const text = await readFile(path, 'utf8');
  const where = relative(appRoot, path).split(sep).join('/');
  for (const match of text.matchAll(IMPORT_PATTERN)) {
    const specifier = match[2];
    if (!SUBPATH_PATTERN.test(specifier)) continue;
    const line = text.slice(0, match.index).split('\n').length;
    violations.push(`${where}:${line} 子路径导入 ${specifier}`);
  }
}

if (violations.length) {
  console.error(`Pi 子路径导入越界（${violations.length} 处）：这些路径没有稳定性承诺，需先登记例外。`);
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}
console.log(`Pi 导入检查通过：${files.length} 个源文件，没有 pi-ai/api 或 pi-ai/utils 子路径导入。`);
