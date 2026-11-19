import type { GateCase } from './engine';
import { runCase } from './engine';
import { GATE_ENV } from './env';

/**
 * 把一条 `GateCase` 跑成「失败原因清单」。
 *
 * 三个 vitest 文件（契约 / 投影 / 实验室）都走这里，于是「页面怎么判失败」与「命令行怎么判
 * 失败」只有一份实现：同一个 `check`、同一份 `expect` 文案。测试里只剩两件事——定义 `it()`、
 * 断言这份清单为空。
 *
 * 为什么只返回清单、不返回 `pass / fail` 结论：结论就是「清单空不空」，再返回一个布尔值只会让
 * 测试多写一条与它等价的断言（`expect(outcome).toBe('pass')`）——那种断言永远不会独立地红，
 * 属 `web/docs/testing.md` 里的白给型。
 *
 * 用 `fast = true`：页面上的 140ms / 160ms 停顿是为了让人**看见**过程，命令行不需要。
 */
export async function failuresOf(testCase: GateCase): Promise<readonly string[]> {
  const failures: string[] = [];
  await runCase(testCase, GATE_ENV, event => {
    if (event.phase !== 'assert' || event.status !== 'fail') return;
    const assertion = testCase.asserts.find(item => item.label === event.label);
    const expected = assertion === undefined ? '' : `（预期：${assertion.expect}）`;
    failures.push(`${event.label}：${event.detail}${expected}`);
  }, true);
  return failures;
}
