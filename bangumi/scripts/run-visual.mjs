#!/usr/bin/env node
/**
 * 视觉回归的 CLI 入口：跑用例、比对基线、重建基线。
 *
 * 用法：node scripts/run-visual.mjs <test|reference|approve> [选项] [用例 ID…]
 * 需要宿主已经在跑（`npm run dev` 或 `npm run web`）；先构建宿主产物（见 check:visual）。
 */
import { chromiumNote } from '../dist/src/utils/web/browser.js';
import {
  approveLatest,
  pickCases,
  runVisualCases,
  VISUAL_TIMEOUT_MS
} from '../dist/src/utils/web/visual/index.js';

/** 可用子命令。 */
const MODES = ['test', 'reference', 'approve'];

/** 默认被测地址：宿主自己服务的构建产物端口。 */
const DEFAULT_ORIGIN = 'http://127.0.0.1:8787';

const argv = process.argv.slice(2);
const mode = MODES.includes(argv[0]) ? argv.shift() : 'test';

let origin = DEFAULT_ORIGIN;
let token = process.env.BGM_VISUAL_TOKEN;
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
    console.log(`用法：node scripts/run-visual.mjs <test|reference|approve> [--origin <地址>] [--token <令牌>] [用例 ID…]

  test       跑一遍并与基线比对，有不一致时非零退出
  reference  跑一遍并把结果全部写成基线（首次建基线）
  approve    不重跑，用最近一次执行的结果重建基线

  --origin    被测页面地址，默认 ${DEFAULT_ORIGIN}（Vite 开发服务器可用 5173）
  --token     宿主访问令牌，即启动日志里 token= 后面那串；也可用 BGM_VISUAL_TOKEN
`);
    process.exit(0);
  }
  ids.push(arg);
}

/** 跑之前先探一次：连不上或没带令牌时，立刻给一句能行动的提示，别等截图超时。 */
async function probeOrigin() {
  const response = await fetch(`${origin}/api/visual/cases`, {
    headers: token === undefined ? {} : { 'x-bgm-token': token }
  }).catch(() => null);
  if (response === null) {
    console.error(`连不上 ${origin}：先启动宿主（npm run dev），或用 --origin 指定端口。`);
    process.exit(1);
  }
  await response.arrayBuffer();
  if (response.status === 401) {
    console.error(
      '宿主要求访问令牌：把启动日志里 token= 后面那串传给 --token，或设 BGM_VISUAL_TOKEN。'
    );
    process.exit(1);
  }
}

if (mode === 'approve') {
  const defs = pickCases(ids);
  let failed = 0;
  for (const def of defs) {
    const result = approveLatest(def.id, { allowMismatch: false });
    if (!result.ok) failed += 1;
    console.log(
      `${result.ok ? 'OK  ' : 'FAIL'} ${def.id}${result.message === undefined ? '' : `  ${result.message}`}`
    );
  }
  process.exitCode = failed === 0 ? 0 : 1;
} else {
  const defs = pickCases(ids);
  await probeOrigin();
  const phase = mode === 'reference' ? 'reference' : 'test';
  console.log(
    `${chromiumNote()}\n被测地址：${origin}${phase === 'reference' ? '（重建基线）' : ''}`
  );
  const runs = await runVisualCases(defs, {
    origin,
    timeoutMs: VISUAL_TIMEOUT_MS,
    reset: true,
    phase,
    ...(token === undefined ? {} : { token })
  });
  let failed = 0;
  runs.forEach((run, index) => {
    const def = defs[index];
    const expectedMismatch = def?.expect === 'mismatch';
    const built = mode === 'reference' && (run.status === 'missing' || run.status === 'changed');
    const ok =
      expectedMismatch && mode !== 'reference'
        ? run.status === 'changed'
        : run.status === 'pass' || built;
    if (!ok) failed += 1;
    const mark = mode === 'reference' ? (ok ? 'BASE' : 'FAIL') : ok ? 'PASS' : 'FAIL';
    console.log(
      `${mark} ${run.caseId}  ${run.status}  ${run.durationMs}ms${run.message === undefined ? '' : `  ${run.message}`}`
    );
    if (
      mode === 'reference' &&
      def?.shot !== 'none' &&
      (run.status === 'missing' || run.status === 'changed')
    ) {
      const result = approveLatest(run.caseId, { allowMismatch: true });
      console.log(`     ${result.ok ? '已写入基线' : `基线未写入：${result.message ?? ''}`}`);
    }
  });
  console.log(`\n${runs.length - failed}/${runs.length} 通过。`);
  if (failed > 0 && mode !== 'reference') process.exitCode = 1;
}
