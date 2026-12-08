#!/usr/bin/env node
/**
 * 评估用例的 CLI 入口：把所有带回放的用例跑一遍，任一失败即非零退出。
 *
 * 用法：node scripts/run-eval.mjs [用例 ID…]；需要先构建宿主产物（见 check:eval）。
 * 只跑 `tool` 用例：`turn` 用例要模型与真实上游，只能在浮窗里手动触发。
 */
import { BANGUMI_TOOLS } from '../dist/src/tools/index.js';
import { evalCatalog, runToolCase } from '../dist/src/utils/web/eval/index.js';

/** 单条执行的墙钟上限；回放用例应当毫秒级返回。 */
const TIMEOUT_MS = 15_000;

/** 命令行给出的用例 ID；空数组表示全部。 */
const only = process.argv.slice(2);

const options = { tools: BANGUMI_TOOLS, timeoutMs: TIMEOUT_MS, allowLive: false };
const cases = evalCatalog().cases.filter(
  item => item.mode === 'tool' && (only.length === 0 || only.includes(item.id))
);

if (cases.length === 0) {
  console.error(
    only.length === 0 ? '没有可执行的 tool 用例。' : `没有匹配的用例：${only.join('、')}。`
  );
  process.exit(1);
}

let failed = 0;
let skipped = 0;

for (const item of cases) {
  const result = await runToolCase(item, options);
  if (result.status === 'skipped') {
    skipped += 1;
    console.log(`SKIP ${result.caseId}  ${result.message ?? ''}`);
    continue;
  }
  const mark = result.status === 'pass' ? 'PASS' : 'FAIL';
  if (result.status !== 'pass') failed += 1;
  console.log(
    `${mark} ${result.caseId}  ${result.durationMs}ms${result.errorCode ? `  ${result.errorCode}` : ''}`
  );
  for (const check of result.checks) {
    if (check.ok) continue;
    console.log(`     ✗ ${check.label}：期望 ${check.expected}，实际 ${check.actual}`);
  }
  if (result.message !== undefined) console.log(`     ! ${result.message}`);
}

const total = cases.length - skipped;
console.log(
  `\n${total - failed}/${total} 通过${skipped > 0 ? `，${skipped} 条没有回放数据` : ''}。`
);
if (failed > 0) process.exitCode = 1;
