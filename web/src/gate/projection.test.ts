import { describe, expect, it } from 'vitest';
import { CASES } from './cases';
import { failuresOf } from './harness';

/**
 * 状态投影 6 条 / 12 条断言。
 *
 * 全部是纯函数：`streamReducer` / `mergeItems` / `projectTurns` / `summarizeProcess` /
 * `liveProcessTitle` / `settledProcessTitle`。这一层防的是「帧怎么变成界面状态」——
 * 渲染长什么样由契约那 48 条管，两边不重叠。
 */
const PROJECTION_CASES = CASES.filter(testCase => testCase.owner === 'scenario:session');

describe('状态投影（6 条）', () => {
  it('用例清单是 6 条', () => {
    expect(PROJECTION_CASES.length).toBe(6);
  });

  it('断言总数是 12 条', () => {
    const asserts = PROJECTION_CASES.reduce((sum, testCase) => sum + testCase.asserts.length, 0);
    expect(asserts).toBe(12);
  });

  for (const testCase of PROJECTION_CASES) {
    it(`${testCase.id}｜${testCase.title}`, async () => {
      const failures = await failuresOf(testCase);
      expect(failures, `这条用例有 ${failures.length} 条断言没过：\n${failures.join('\n')}`).toEqual([]);
    });
  }
});
