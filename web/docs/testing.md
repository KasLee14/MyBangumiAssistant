# 前端测试规范

这份文档管两件事：**测试写在哪、跑哪个命令**，以及**什么样的测试算坏测试**。
需求与决策的历史记录在 `artifacts/gate-build-spec.md`（临时文档，不入库）；这里只写长期有效的那部分。

## 一、这套东西在哪

| 东西 | 位置 |
|---|---|
| 用例数据（页面与命令行共用一份） | `web/src/gate/cases.ts` |
| 执行内核（跑一条用例 → 事件流） | `web/src/gate/engine.ts` |
| 渲染与挂载（静态渲染 / jsdom 真实挂载） | `web/src/gate/env.ts` |
| 把用例跑成「失败清单」（三个 vitest 文件共用） | `web/src/gate/harness.ts` |
| 组件契约 48 + 信封 3 | `web/src/gate/content.test.ts`（jsdom） |
| 状态投影 6 | `web/src/gate/projection.test.ts`（node） |
| 实验室 reducer 6 | `web/src/gate/lab.test.ts`（node） |
| 实验室交互 4 | `web/src/gate/lab.interaction.test.tsx`（jsdom） |
| 构建产物 2 | `web/tools/verify-dist.mjs`（不是 vitest 文件：它读 `bangumi/dist/web/assets`） |
| 宿主集成 2 | `web/src/gate/host.test.ts`（真起宿主，需先 `bangumi` 的 `tsc`） |
| 测试页 | `/gate`（懒加载路由）：左选对象、右跑用例；组件类给「四种输入并排」的四宫格，投影类给「跑前 / 跑后」两屏真实会话 |

**用例总数 71**，其中**页面能跑 62 条**（48 契约 + 2 信封 + 6 投影 + 6 实验室 reducer）。
剩下 9 条要 DOM / 文件系统 / 进程（信封第三条 + 交互 4 + 产物 2 + 宿主 2），只能走命令行。

**信封第三条（组件渲染期抛错）为什么不在页面上跑**：它要真实挂载一个「故意抛错」的组件。在一个
正在运行的 React 页面里做这件事会把 React 的恢复流程打乱——实测表现是这条用例的 promise 不再
落地（页面本身不崩）。所以它在 `content.test.ts` 里跑（jsdom），页面上显示为「命令行」并给出
理由。**页面上假装能跑、点了没反应，比诚实标注更糟。**

命令：

| 命令 | 什么时候用 | 实测耗时 |
|---|---|---|
| `npm run check:quick` | 改动落手后的第一道（lint + 类型 + 架构方向 + 生成物） | 约 7s |
| `npm run check` | 提交前（`check:quick` + `test`）。husky 的 pre-commit 跑的就是它 | 约 11s |
| `npm run check:full` | 交付前 / skill `frontend-gate`（`check` + `build` + `verify:dist` + `test:host`） | 约 40s |

`check:full` 比规格里估的 22s 慢，慢在 `test:host`：它要真起宿主，模块图（`bangumi/dist` +
`pi` 的产物）加载约 15s。`vitest.config.ts` 已经把这两个目录设为 external 交给 node 直接加载，
再压缩下去就得拆宿主的依赖图了，不值得。
`test:host` 会真起宿主，所以要先有 `bangumi/dist/src`（`cd bangumi && npx tsc`，`check:full` 里的
`build` 已经包含）。没构建时它给的是「找不到模块」，不是「测试失败」——先看这一句。

## 二、断言规矩

1. **一条断言只回答一个问题。** 「有兜底块」与「兜底块里有一句人话」是两条，不合并成「看起来对」。
2. **只用语义断言，不用快照。** 断「用户能看到什么」（文案、兜底与否、条目数、顺序），不断
   DOM 结构、类名拼接结果或整段 HTML 的字面量。样式重构不该让测试红。
3. **`label` / `expect` / `actual` 写中文，`id` 写英文。** 中文是给人读的（测试页、失败输出），
   英文 `id` 是给报告与后续对表用的。
4. **期望值写死在断言里，不要从被测对象上现取。** `expect(payload.tone).toBe(payload.tone)` 是
   白给型坏测试的典型写法——它永远绿，也永远没抓住过 bug。
5. **写一条断言时先问：什么改动会让它红？** 答不出来就说明它没在守任何承诺。
6. **失败信息要能定位。** `expect(actual, '预期：…')` 里的中文应当能让没读过这段代码的人判断
   「是期望写错了，还是代码坏了」。

## 三、坏测试三型

这三型都不写进 reviewer 的抽查项——它们由这份文档和 code review 直接拦。评审时看到近似形态，
按「阻断」处理。

### 1. 白给型：断言永远为真

**长相**：把被测代码的输出同时当成预期；断 `truthy` / `not.toThrow` 就收工；断「数组存在」。

```ts
// 坏：渲染出什么都没关系，只要不抛
expect(() => renderBlock(block)).not.toThrow();

// 坏：预期来自被测对象本身
expect(result.payload).toEqual(payloadOf(card, draft));
```

**为什么不抓 bug**：它对任何输入都绿，包括「组件退化成空壳」「载荷整块丢了」这两种真实故障。
**改法**：把预期写成一个**具体的、人写的**事实（`toContain('已写入 3 项修改')`、`toBe(1)`、
`toEqual(['tool','assistant'])`）。

### 2. 影子型：在测试里重写一份实现

**长相**：测试里再实现一遍业务规则（自己写一个 `merge`、自己拼一份「正确文案」），然后拿两边比。

```ts
// 坏：测试里手写一份投影规则，实现改了它也一起「对」
const expected = items.reduce((acc, item) => { … }, []);
expect(projectTurns(items)).toEqual(expected);
```

**为什么不抓 bug**：两份实现一起漂移时永远一致；而真正的 bug 恰恰是「两份理解不一致」。
**改法**：只把**输入**（一帧、一批条目、一份草稿）和**用户可见的结果**写进测试；中间过程交给
被测函数，不另写一份。

### 3. 脆型：绑死实现细节，或者宽到不挑错

**长相**（两种极端，同一条根因：断言的粒度选错了）：

- **过窄**：断整段 HTML 字符串、断 CSS 类名拼接、断组件内部 state、断调用次数。
- **过宽**：一条断言里塞「五个字段都对」，失败时只告诉你「不相等」。

```ts
// 坏（过窄）：改一个 class 名就红，但界面完全正常
expect(html).toBe('<div class="contentBlock contentCallout" data-tone="success">…</div>');

// 坏（过宽）：五件事一条断言，红了不知道是哪件
expect(state).toEqual({ … 一大坨 … });
```

**为什么不抓 bug**：前者把重构变成本不该有的返工，于是没人敢改样式；后者失败信息不指向具体
承诺，读的人还得自己二分。
**改法**：断最小可判定的语义单元——「含关键文案」「不含 `contentFallback`」「条目数是 1」
「过程条目在正文之前」，每条单独一行。

## 四、加一条用例的步骤

1. 想清它在守哪一句承诺（`intent` 用一句人话写出来，失败时它就是答案）；
2. 判断它需不需要 DOM / 文件系统 / 进程：不需要就进 `src/gate/cases.ts`（页面也能跑）；
   要可视化就再给 `conversation`（跑前的条目）与 `build` 返回的 `conversation`（跑后的条目），
   页面上会自动排出「跑前 / 跑后」两屏——**它们不参与断言**，只是把断言读的那个状态画出来；
3. 需要 DOM 的进 `*.interaction.test.tsx`（文件头 `// @vitest-environment jsdom`）；
4. 需要读产物或起进程的单独放（`tools/verify-dist.mjs` / `host.test.ts`）；
5. 跑 `npm run check`，再跑 `npm run check:full`。
