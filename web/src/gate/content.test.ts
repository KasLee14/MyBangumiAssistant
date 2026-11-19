// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { CASES } from './cases';
import { failuresOf } from './harness';

/**
 * 组件契约 48 条 + 信封 3 条。
 *
 * **为什么整个文件跑在 jsdom 下**：48 条契约用 `renderToStaticMarkup`，本身不需要 DOM；
 * 但信封第三条（组件渲染期抛错 → 出现兜底块）必须真实挂载——错误边界在服务端渲染下不生效，
 * 异常会直接冒到调用方。为一条用例把文件切到 jsdom 的代价，比把它拆成两个文件、
 * 让「48 + 3」分散在读代码的人要跳两次要小。
 *
 * 断言本身仍然只有一份：`CASES` 里那批断言，页面点一下跑的是它们，这里跑的还是它们。
 */
const CONTENT_CASES = CASES.filter(testCase => (
  testCase.owner.startsWith('component:') || testCase.owner === 'scenario:envelope'
));

describe('内容块契约与信封（48 + 3）', () => {
  it('用例清单是 48 条契约 + 3 条信封', () => {
    const contract = CONTENT_CASES.filter(testCase => testCase.owner.startsWith('component:')).length;
    const envelope = CONTENT_CASES.filter(testCase => testCase.owner === 'scenario:envelope').length;
    expect({ contract, envelope }).toEqual({ contract: 48, envelope: 3 });
  });

  for (const testCase of CONTENT_CASES) {
    it(`${testCase.id}｜${testCase.title}`, async () => {
      const failures = await failuresOf(testCase);
      expect(failures, `这条用例有 ${failures.length} 条断言没过：\n${failures.join('\n')}`).toEqual([]);
    });
  }
});
