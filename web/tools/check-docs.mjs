#!/usr/bin/env node
/**
 * 知识库一致性检查（门禁），只查能机械判定的三件事：
 * 1. 每篇开头的「> 覆盖 `…`」行存在，且覆盖目标在磁盘上；
 * 2. 文档里引用的 `web/…`、`bangumi/src/…` 路径存在；
 * 3. Markdown 相对链接可达。
 *
 * 不查「文档说的话对不对」——语义变化脚本判不出来，那部分只能靠读的人。
 * 豁免：标题含「不要去找的旧路径」的段落、`web/dist` 与 `web/node_modules`、含 `<占位符>` 的路径。
 * 用法：node tools/check-docs.mjs；退出码 1 表示有不一致。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');
const DOCS = join(ROOT, 'web', 'docs', 'agents');

/** 这些前缀的 token 才当成「路径」检查；其余文字里的斜杠不追。 */
const PATH_PREFIXES = [
  'web/src/',
  'web/tools/',
  'web/docs/',
  'web/AGENTS.md',
  'web/package.json',
  'web/index.html',
  'web/vite.config.ts',
  'web/tsconfig.json',
  'web/eslint.config.js',
  'bangumi/src/',
  'packages/contract/src/'
];

/** 允许不存在的路径前缀：构建产物与依赖目录。 */
const ALLOWED_MISSING = [
  'web/dist',
  'web/node_modules',
  'packages/contract/dist',
  'packages/contract/node_modules'
];

/** 这段标题下的表格记录的是已删除的路径，整段豁免。 */
const EXEMPT_HEADING = '不要去找的旧路径';

const failures = [];

function fail(message) {
  failures.push(message);
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

/** 去掉路径尾随的标点（中文句号、逗号、顿号等）。 */
function trimToken(token) {
  return token.replace(/[.,，。、；：;:]+$/, '');
}

function isPathToken(token) {
  if (token.includes('<') || token.includes('>')) return false;
  if (ALLOWED_MISSING.some(prefix => token === prefix || token.startsWith(`${prefix}/`)))
    return false;
  return PATH_PREFIXES.some(prefix => token === prefix || token.startsWith(prefix));
}

const files = walk(DOCS);
const relOf = file =>
  file
    .slice(ROOT.length + 1)
    .split('\\')
    .join('/');

for (const file of files) {
  const rel = relOf(file);
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);

  // 1) 覆盖行是格式契约：缺了说明这篇没声明自己管哪儿。
  const cover = lines.find(line => line.startsWith('> 覆盖 `'));
  if (cover === undefined) {
    fail(`${rel}  缺少「> 覆盖 \`…\`」行`);
  } else {
    const matched = /^> 覆盖 `([^`]+)`/.exec(cover);
    const target = matched?.[1];
    if (target === undefined) fail(`${rel}  覆盖行格式不对：${cover}`);
    else if (!existsSync(join(ROOT, trimToken(target)))) fail(`${rel}  覆盖目标不存在：${target}`);
  }

  let exempt = false;
  lines.forEach((line, index) => {
    if (/^#{1,3} /.test(line)) {
      exempt = line.includes(EXEMPT_HEADING);
      return;
    }
    if (exempt) return;

    // 2) 路径引用
    for (const matched of line.matchAll(
      /(?<![A-Za-z0-9_\-./])(?:web|bangumi)\/[A-Za-z0-9_\-./@#]+/g
    )) {
      const token = trimToken(matched[0]);
      if (!isPathToken(token)) continue;
      if (!existsSync(join(ROOT, token))) fail(`${rel}:${index + 1}  引用的 ${token} 不存在`);
    }

    // 3) 相对链接
    for (const matched of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = matched[1];
      if (target.startsWith('http') || target.startsWith('#') || target.includes('<')) continue;
      const local = target.split('#')[0];
      if (local === '') continue;
      if (!existsSync(resolve(dirname(file), local)))
        fail(`${rel}:${index + 1}  链接不可达：${target}`);
    }
  });
}

if (failures.length > 0) {
  process.stderr.write(`文档与源码不一致（${failures.length} 处）：\n`);
  for (const failure of failures) process.stderr.write(`  ${failure}\n`);
  process.stderr.write(
    '\n指向不存在的文件或断链会让下一个读者按图索骥地找空。改文档，或把该路径挪进「不要去找的旧路径」表。\n'
  );
  process.exitCode = 1;
} else {
  process.stdout.write(`文档与源码一致（${files.length} 篇）。\n`);
}
