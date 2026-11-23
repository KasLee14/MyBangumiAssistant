import type { ContentBlockView, TranscriptItemView } from '../types/protocol';

/**
 * 测试台的执行内核。
 *
 * 为什么不用 `node:test` 的 API：它的产出是一段 TAP 文本，页面读不了。这里把「一条用例怎么跑」
 * 抽成纯函数 + 事件回调：页面接一次，`vitest` 接一次，两边跑的是**同一份用例数据**，不会出现
 * 「页面里 62 条、命令行 71 条」这种两套清单（差的 9 条是页面挂不了的，见 `GateCase.pageRunnable`
 * 与 `web/docs/testing.md`）。
 *
 * 渲染能力由消费者注入（`GateEnv.renderBlock`）：页面用 `react-dom/server` 的字符串渲染，
 * vitest 用同一个函数。断言只读渲染结果，所以两端共用同一批断言。
 */

/** 用例挂在「组件」还是「业务场景」上。左侧导航就是这两棵树。 */
export type GateGroup = 'component' | 'scenario';

export interface GateEnv {
  /** 把一个内容块渲染成 HTML（静态渲染，不需要 DOM）。 */
  renderBlock: (block: ContentBlockView) => string;
  /**
   * 把内容块挂到真实 DOM 上再读回 HTML。
   *
   * 存在的理由只有一条：**错误边界在静态渲染下不生效**（`renderToStaticMarkup` 里子组件抛错
   * 会直接冒到调用方，`getDerivedStateFromError` 不会被调用），信封第三条用例要验「组件抛错
   * 时出现兜底块」，只能走这条真实挂载的路径。页面与 jsdom 测试共用同一份实现（`gate/env.ts`）。
   */
  mountBlock: (block: ContentBlockView) => Promise<string>;
}

export interface GateContext {
  /** 渲染出来的 HTML；场景类用例可能为空串。 */
  html: string;
  /** 场景类用例算出的中间结果，断言从这里取值。 */
  facts: Readonly<Record<string, unknown>>;
  /** 中列要说明「这一跑到底喂了什么」。 */
  note: string;
  /**
   * 这一跑**之后**该在会话视图里渲染的条目（只有 `scenario:session` 用）。
   *
   * 它是「演示用的可视化」，不参与任何断言：断言只读 `html` 与 `facts`。与 `GateCase.conversation`
   * 成对——那个是跑之前的输入，页面上点一次「运行」，中列就从前一帧切到后一帧。
   */
  conversation?: readonly TranscriptItemView[];
}

export interface GateAssert {
  id: string;
  /** 页面上显示的一句话；人读得懂才算合格。 */
  label: string;
  /** 预期写成人话，失败时与 `actual` 并排看。 */
  expect: string;
  check: (context: GateContext) => { pass: boolean; actual: string };
}

/** 左侧导航的一项：一个组件，或一个业务场景。 */
export interface GateOwner {
  group: GateGroup;
  /** 唯一键，形如 `component:Callout` / `scenario:envelope`。 */
  id: string;
  name: string;
  /** 副标题：组件是 kind，场景是它踩的那一层。 */
  kindName: string;
}

export interface GateCase {
  id: string;
  /** 归属的 `GateOwner.id`。 */
  owner: string;
  title: string;
  /** 这条在守什么承诺；失败时它就是「你坏了什么」的答案。 */
  intent: string;
  /** 中间预览用；场景类用例没有可视化载荷，省略。 */
  preview?: ContentBlockView;
  /**
   * 跑**之前**的会话视图（只有 `scenario:session` 写）。
   *
   * 页面上它先于运行出现，跑完被 `GateContext.conversation` 覆盖。两帧并排就是这个场景的
   * 全部内容：**同一批条目在 reducer 前后各长什么样**。同样不参与断言。
   */
  conversation?: readonly TranscriptItemView[];
  /**
   * 页面上能不能跑，省略为能。
   *
   * 只有一种情况会写 false：**错误边界那条**。它要真实挂载一个「故意抛错」的组件，而在一个
   * 正在运行的 React 页面里做这件事会把 React 的恢复流程打乱（实测：页面本身没崩，但这条用例
   * 的 promise 不再落地）。所以它只在 jsdom 里跑（`content.test.ts`），页面显示为「命令行」并
   * 给出理由——页面上假装能跑、点了没反应，比诚实标注更糟。
   */
  pageRunnable?: boolean;
  /** 页面跳过它的原因，只在 `pageRunnable: false` 时写。 */
  pageSkipReason?: string;
  /** 构造上下文。需要真实 DOM 的用例（信封第三条）返回 Promise。 */
  build: (env: GateEnv) => GateContext | Promise<GateContext>;
  asserts: readonly GateAssert[];
}

export type GateStatus = 'run' | 'pass' | 'fail';

export interface GateEvent {
  seq: number;
  phase: 'case' | 'step' | 'assert' | 'end';
  label: string;
  status: GateStatus;
  detail: string;
  ms: number;
}

/** `fast` 用于批量运行：去掉为「看得见」而留的停顿，只保留真实耗时。 */
const pause = (ms: number, fast: boolean): Promise<void> => (fast
  ? Promise.resolve()
  // 用全局 `setTimeout` 而不是 `window.setTimeout`：同一个内核在 node 里（vitest）也要能跑。
  : new Promise(resolve => { setTimeout(resolve, ms); }));

/**
 * 跑一条用例，边跑边发事件。
 *
 * 单条运行时保留真实停顿（每次断言 160ms）：中间那一栏要能看见「正在跑」，而不是一口气
 * 刷出五行结果——那样人只能看到结论，看不到过程。
 */
export async function runCase(
  testCase: GateCase,
  env: GateEnv,
  emit: (event: GateEvent) => void,
  fast = false,
  /**
   * 拿到这一跑的上下文。
   *
   * 页面用它把「跑前 / 跑后」两帧会话视图并排显示出来；测试（`harness.ts`）不传它，因为测试
   * 只需要失败清单。给它而不是塞进事件流：事件流的形状是给人看的进度条，混入整份上下文会让
   * `GateEvent` 变成一个什么都装的容器。
   */
  onContext?: (context: GateContext) => void,
): Promise<'pass' | 'fail'> {
  let seq = 0;
  const push = (event: Omit<GateEvent, 'seq'>): void => {
    seq += 1;
    emit({ seq, ...event });
  };

  push({ phase: 'case', status: 'run', label: `开始：${testCase.title}`, detail: testCase.intent, ms: 0 });
  await pause(140, fast);

  const preparedAt = performance.now();
  const context = await testCase.build(env);
  onContext?.(context);
  push({
    phase: 'step',
    status: 'run',
    label: '准备输入',
    detail: context.note,
    ms: Math.round(performance.now() - preparedAt),
  });
  await pause(120, fast);

  let failed = false;
  for (const assertion of testCase.asserts) {
    push({ phase: 'assert', status: 'run', label: assertion.label, detail: `预期：${assertion.expect}`, ms: 0 });
    await pause(160, fast);

    const startedAt = performance.now();
    const outcome = assertion.check(context);
    const ms = Math.round(performance.now() - startedAt);
    if (!outcome.pass) failed = true;
    push({
      phase: 'assert',
      status: outcome.pass ? 'pass' : 'fail',
      label: assertion.label,
      detail: outcome.actual,
      ms,
    });
    await pause(90, fast);
  }

  push({
    phase: 'end',
    status: failed ? 'fail' : 'pass',
    label: failed ? '失败' : '通过',
    detail: `${testCase.asserts.length} 条断言`,
    ms: 0,
  });

  return failed ? 'fail' : 'pass';
}

/** 批量跑一组用例；`fast` 模式下就是「一次跑完全部，不演戏」。 */
export async function runCases(
  cases: readonly GateCase[],
  env: GateEnv,
  emit: (event: GateEvent) => void,
  fast = true,
): Promise<'pass' | 'fail'> {
  let failed = false;
  for (const testCase of cases) {
    const outcome = await runCase(testCase, env, emit, fast);
    if (outcome === 'fail') failed = true;
  }
  return failed ? 'fail' : 'pass';
}
