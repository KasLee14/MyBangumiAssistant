#!/usr/bin/env node
/**
 * 交互回归的 CLI 入口：跑点击、地址与新标签页断言。
 *
 * 用法：node scripts/run-interaction.mjs [--origin <地址>] [--token <令牌>] [用例 ID…]
 * 需要宿主已经在跑；先构建宿主产物。
 */
import { chromiumNote } from '../dist/src/utils/web/browser.js';
import { INTERACTION_CASES, runInteractionCases } from '../dist/src/utils/web/interaction/index.js';

/** 默认被测地址：宿主自己服务的构建产物端口。 */
const DEFAULT_ORIGIN = 'http://127.0.0.1:8787';

const argv = process.argv.slice(2);
let origin = DEFAULT_ORIGIN;
let token = process.env.BGM_INTERACTION_TOKEN ?? process.env.BGM_VISUAL_TOKEN;
const ids = [];
for (let index = 0; index < argv.length; index += 1) {
  const arg = argv[index];
  if (arg === '--origin') {
    origin = argv[++index] ?? DEFAULT_ORIGIN;
    continue;
  }
  if (arg === '--token') {
    token = argv[++index];
    continue;
  }
  if (arg === '--help' || arg === '-h') {
    console.log(`用法：node scripts/run-interaction.mjs [--origin <地址>] [--token <令牌>] [用例 ID…]

  --origin  被测页面地址，默认 ${DEFAULT_ORIGIN}（Vite 开发服务器可用 5173）
  --token   宿主访问令牌；也可用 BGM_INTERACTION_TOKEN / BGM_VISUAL_TOKEN
`);
    process.exit(0);
  }
  ids.push(arg);
}

const selected =
  ids.length === 0
    ? INTERACTION_CASES.filter(item => !item.mode)
    : INTERACTION_CASES.filter(item => ids.includes(item.id));
if (!selected.length || ids.some(id => !selected.some(item => item.id === id))) {
  console.error(`没有匹配的用例：${ids.join(', ')}`);
  process.exit(1);
}

console.log(chromiumNote());
console.log(`被测地址：${origin}`);

const results = await runInteractionCases(
  { origin, timeoutMs: 30_000, ...(token === undefined ? {} : { token }) },
  selected
);

let failed = 0;
for (const result of results) {
  if (result.ok) {
    console.log(`PASS ${result.id}  ${result.ms}ms`);
    continue;
  }
  failed += 1;
  console.log(`FAIL ${result.id}  ${result.ms}ms  ${result.message ?? ''}`);
  for (const step of result.steps) {
    if (!step.ok) console.log(`  - ${step.label}：${step.detail}`);
  }
}
console.log(`\n${results.length - failed}/${results.length} 通过。`);
process.exit(failed === 0 ? 0 : 1);
