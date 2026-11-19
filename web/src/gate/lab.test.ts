import { describe, expect, it } from 'vitest';
import { CASES } from './cases';
import { failuresOf } from './harness';

/**
 * 卡片实验室的 reducer 6 条（纯函数）。
 *
 * 交互那 4 条在 `lab.interaction.test.tsx`（要 jsdom）：这里只验「草稿 ⇄ 载荷」这条纯逻辑，
 * 因为它是本页唯一容易错、也唯一能脱离 DOM 验的部分。
 */
const LAB_CASES = CASES.filter(testCase => testCase.owner === 'scenario:lab');

describe('卡片实验室 reducer（6 条）', () => {
  it('用例清单是 6 条', () => {
    expect(LAB_CASES.length).toBe(6);
  });

  for (const testCase of LAB_CASES) {
    it(`${testCase.id}｜${testCase.title}`, async () => {
      const failures = await failuresOf(testCase);
      expect(failures, `这条用例有 ${failures.length} 条断言没过：\n${failures.join('\n')}`).toEqual([]);
    });
  }
});
