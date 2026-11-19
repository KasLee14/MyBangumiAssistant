#!/usr/bin/env node
/**
 * 架构方向检查：只看「谁引了谁」，不执行任何代码。
 *
 * 引用链是 `路由 → 页面 → 组件 → 工具`，四类文件各自不许反向伸手：
 *
 *   1. `components/**` 不许引 `router/**`（组件不该知道路由表）
 *   2. `utils/**` 不许引 `page/**`、`components/**`（工具是最底层）
 *   3. `page/<x>/**` 不许引 `page/<y>/**`（页面之间互不依赖）
 *   4. 顶层通用目录不许引 `page/**`（顶层的家是"跨页面通用"）
 *
 * `router/routes.tsx` 引页面是合法的——那正是引用链的正方向。
 *
 * 为什么不用 eslint 的 zone 规则：那要引一个插件，且报错信息不如这里能写清
 * 「谁引了谁、应该放哪」。这个脚本零依赖，输出直接可读。
 *
 * 用法（web/ 下）：node tools/check-imports.mjs
 * 退出码：有违规为 1。
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const SRC = resolve(import.meta.dirname, '..', 'src');
const TOP_LEVEL = new Set(['components', 'constants', 'store', 'styles', 'types', 'utils']);

/** 递归收集 .ts/.tsx。不跟 node_modules / dist（它们不在 src 下，这里只是防御）。 */
function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** `src/a/b.ts` → `a/b`，统一用 `/` 分隔。 */
function relOf(absolute) {
  return relative(SRC, absolute).split(sep).join('/');
}

/** 页面名：`page/lab/...` → `lab`。 */
function pageOf(rel) {
  return rel.split('/')[1] ?? '';
}

/** 只认相对路径的 import——前端源码没有用别名引内部模块。 */
const IMPORT_PATTERN = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/;

const failures = [];

for (const file of walk(SRC)) {
  const source = relOf(file);
  const sourceTop = source.split('/')[0] ?? '';
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);

  lines.forEach((line, index) => {
    const matched = IMPORT_PATTERN.exec(line);
    if (matched === null) return;
    const spec = matched[1];
    if (!spec.startsWith('.')) return;

    const target = relOf(resolve(dirname(file), spec));
    // 指向 src 之外（跨端共享协议等）不归这里管。
    if (target.startsWith('..')) return;

    const targetTop = target.split('/')[0] ?? '';
    const where = `${source}:${index + 1}`;

    if (sourceTop === 'components' && targetTop === 'router') {
      failures.push(`${where}  组件引路由  ${spec}`);
    } else if (sourceTop === 'utils' && (targetTop === 'page' || targetTop === 'components')) {
      failures.push(`${where}  工具引上层  ${spec}`);
    } else if (sourceTop === 'page' && targetTop === 'page' && pageOf(source) !== pageOf(target)) {
      failures.push(`${where}  页面互引  ${spec}（${pageOf(source)} → ${pageOf(target)}）`);
    } else if (TOP_LEVEL.has(sourceTop) && targetTop === 'page') {
      failures.push(`${where}  顶层引页面  ${spec}`);
    }
  });
}

if (failures.length > 0) {
  process.stderr.write(`架构方向检查未通过（${failures.length} 处）：\n`);
  for (const failure of failures) process.stderr.write(`  ${failure}\n`);
  process.stderr.write('\n引用链是：路由 → 页面 → 组件 → 工具。逆向引用要改掉，或把被引内容搬到叶子层。\n');
  process.exitCode = 1;
} else {
  process.stdout.write(`架构方向检查通过（${walk(SRC).length} 个文件）。\n`);
}
