#!/usr/bin/env node
/**
 * 构建产物断言：读 `bangumi/dist/web/assets`，验证两件构建成功看不出来的事。
 *
 * 1. **主包体积上限**：防止有人把大依赖顺手 import 进首屏（本项目真实发生过：
 *    测试页静态 import 时，`react-dom/server` 让主包从 703 KB 涨到 899 KB）。
 * 2. **懒加载没有退化**：`/gate` 必须是独立 chunk，且主包字符串里不含测试页的中文标记。
 *    构建成功不代表懒加载生效——改回静态 import 一样能构建成功，体积悄悄回去。
 *
 * 前提：先 `npm run build`（`check:full` 里就是这个顺序）。
 * 用法：node tools/verify-dist.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ASSETS = resolve(import.meta.dirname, '..', '..', 'bangumi', 'dist', 'web', 'assets');

/** 主包体积上限（字节）。当前约 700 KB，留 100 KB 余量。 */
const MAIN_LIMIT = 800 * 1024;
/** 测试页独有的中文标记：只可能出现在 gate 的 chunk 里。 */
const GATE_MARK = '测试台';

const problems = [];

let files;
try {
  files = readdirSync(ASSETS).filter(name => name.endsWith('.js'));
} catch {
  process.stderr.write(`找不到 ${ASSETS}；先跑 npm run build。\n`);
  process.exit(1);
}

const scripts = files.map(name => ({ name, size: statSync(join(ASSETS, name)).size, text: readFileSync(join(ASSETS, name), 'utf8') }));
const main = scripts.find(script => /^index-/.test(script.name));

if (main === undefined) {
  problems.push(`没有找到主入口 chunk（assets 下没有 index-*.js）`);
} else {
  if (main.size > MAIN_LIMIT) {
    problems.push(`主包 ${main.name} 体积 ${(main.size / 1024).toFixed(0)} KB，超过上限 ${MAIN_LIMIT / 1024} KB`);
  }
  if (main.text.includes(GATE_MARK)) {
    problems.push(`主包 ${main.name} 里出现了测试页标记「${GATE_MARK}」：/gate 退回了静态 import`);
  }
}

const gateChunk = scripts.find(script => script !== main && script.text.includes(GATE_MARK));
if (gateChunk === undefined) {
  problems.push(`没有找到不含测试页标记的独立 gate chunk：懒加载可能没有生效`);
}

if (problems.length > 0) {
  process.stderr.write('产物断言未通过：\n');
  for (const problem of problems) process.stderr.write(`  ${problem}\n`);
  process.exitCode = 1;
} else {
  const size = main === undefined ? 0 : Math.round(main.size / 1024);
  process.stdout.write(`产物断言通过：主包 ${main?.name ?? '?'} ${size} KB（上限 ${MAIN_LIMIT / 1024} KB）；gate chunk ${gateChunk?.name ?? '?'}。\n`);
}
