import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { ContentBlock } from '../components/content';
import type { ContentBlockView } from '../types/protocol';
import type { GateEnv } from './engine';

/**
 * 两个渲染实现，页面与 vitest **共用这一份**。
 *
 * 早先的写法是「页面注入一个、测试各写一个」，理由是 `engine.ts` 不该知道 React。代价是
 * 同一件事（怎么把一个块渲染成 HTML）有两份实现，改一处忘了另一处时，页面绿而命令行红
 * ——那种分歧比多一个 import 严重得多。现在只有这里知道 React，`engine.ts` 仍然只认
 * 「(block) => html」这个形状。
 */

/** 静态渲染：不需要 DOM，node 环境与浏览器都能跑。 */
export function renderBlock(block: ContentBlockView): string {
  return renderToStaticMarkup(createElement(ContentBlock, { block }));
}

/**
 * 挂到真实 DOM 再读回 HTML，用于验错误边界（信封第三条）。
 *
 * **只在 jsdom 里用**（`content.test.ts`）。测试页不跑这条用例：在一个运行中的 React 页面里
 * 渲染「故意抛错」的组件会把 React 的恢复流程打乱（实测：页面不崩，但这条用例的 promise 不再
 * 落地），所以该用例标了 `pageRunnable: false`，见 `GateCase` 的注释。
 *
 * 三个细节都是实测出来的：
 *
 * 1. **`flushSync` + 吞掉重抛**：同步刷新里 React 19 会把「已被边界接住」的异常**再抛给
 *    `flushSync` 的调用方**，但兜底块此时已经提交了。不吞的话这条用例永远走不到断言。
 *    （不用 `flushSync` 的写法试过：并发渲染下 React 会「改走整根同步渲染」并把这个错误上报成
 *    未捕获异常，兜底块反而读不到。）
 * 2. **读之前等一拍**：兜底块的提交不保证在 `flushSync` 返回前完成（jsdom 里实测一次
 *    `setTimeout 0` 就够），所以轮询到有内容为止，最多 100×5ms。
 * 3. **`onCaughtError` / `onUncaughtError` 传空函数**：这条用例就是要让它抛错，React 默认会把
 *    错误打到 `console.error`，不静默的话控制台会为一条预期内的失败刷两屏红字。
 */
export async function mountBlock(block: ContentBlockView): Promise<string> {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host, { onCaughtError: () => {}, onUncaughtError: () => {} });
  try {
    flushSync(() => { root.render(createElement(ContentBlock, { block })); });
  } catch {
    // 见上第 1 条：兜底块已经渲染好了，这个重抛不影响结论。
  }
  for (let tick = 0; tick < 100 && host.innerHTML === ''; tick += 1) {
    await new Promise<void>(resolve => { setTimeout(resolve, 5); });
  }
  const html = host.innerHTML;
  host.remove();
  /*
   * 故意不 `root.unmount()`：这条路径上对 root 同步卸载会撞进 React 的「正在渲染」判定并让整棵
   * 应用树失效（详见上第 2 条，浏览器里实测）。代价是每次调用漏一个空 root/纤程树——它只被
   * jsdom 用例调用、一次跑一两次，交给 GC 完全可以接受；**若将来页面也要挂载，先解决卸载问题**。
   */
  void root;
  return html;
}

export const GATE_ENV: GateEnv = { renderBlock, mountBlock };
