# benchmark：离线评测与版本对照

> 覆盖 `bangumi/src/benchmark/` 与 `bangumi/benchmarks/` ｜ 核对 2026-11-29

## 功能介绍

用**真实模型 + 真实 Pi/MCP 工具循环**跑固定用例，评估调度、结果、上下文与耗时。默认 `fixture` 模式：只把 Bangumi 上游换为请求驱动的固定数据，生产 MCP 校验、分页、筛选、缓存、引用与组件展开照常执行（模型请求仍联网、仍消耗额度）。

数据全部为合成资料，**不代表真实网站条目事实**；预期集合与规则只供评分程序使用，不会发给模型。套件：

| 文件 | 内容 |
|---|---|
| `bangumi/benchmarks/component-tools-cases.json` | 组件工具用例 |
| `bangumi/benchmarks/presentation-cases.json` | 展示发布用例 |

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/benchmark/cli.ts` | `bench:list` / `bench:run` / `bench:compare` 的入口（241 行） | 改命令行 |
| `bangumi/src/benchmark/worker.ts` | 单用例执行器（395 行）：按 `runtimeRoot` 用 `import.meta.resolve` 动态加载 Pi，目的是评测任意版本 | 改用例执行 |
| `bangumi/src/benchmark/fixtures.ts` | 固定数据夹具（`fixtureDefinition` / `FixtureRouter`） | 加夹具 |
| `bangumi/src/benchmark/fixture-server.ts` | 夹具 MCP 服务（stdio） | 改夹具服务 |
| `bangumi/src/benchmark/schema.ts` | `BENCHMARK_SCHEMA`、`Rule`（subjects / text / component / component_text / sequence） | 加规则类型 |
| `bangumi/src/benchmark/scoring.ts` | 评分（`Grade`、`selectedSubjects`） | 改评分 |
| `bangumi/src/benchmark/metrics.ts` | 指标（请求、工具、字节、组件） | 加指标 |
| `bangumi/src/benchmark/report.ts` | 报告与产物（`SuiteResult`、`protocolHash`） | 改报告 |
| `bangumi/src/benchmark/history.ts` | 历史正文出现次数与表述（`HistoryTextOccurrence`） | 改历史指标 |

## 用法

在 `bangumi/` 下执行：

```powershell
npm run bench:list
npm run bench:run -- --offline
npm run bench:run -- --model PROVIDER/MODEL --thinking off --suite core --repeats 3
npm run bench:run -- --model PROVIDER/MODEL --case facts-basic,resource-card --repeats 3
npm run bench:run -- --model PROVIDER/MODEL --suite core --repeats 3 --control-root E:\Project\BangumiAgent-baseline
```

- 模型从应用数据目录的 `pi/auth.json` 只读加载；`--agent-dir` 可指定其它配置目录。每个用例独立目录，禁止登录交互。
- `--offline` 只跑 `facts-basic` 的脚本模型 smoke：真实宿主、stdio MCP、固定上游、评分与产物链路都执行，但**不是模型能力证据**。
- `--timeout-ms` / `--max-model-requests` / `--max-tools` 调整预算；预算耗尽保存为 `not_run` / `budget_exceeded`，未完成不能算低成本优化。
- `--recovery enabled|disabled` 显式控制恢复。
- `--control-root` 为两个待测 checkout 分别构建，动态加载各自的宿主、扩展、客户端、MCP 服务、传输与组件校验器，无需切换工作区。

## 规则

**1. 证据层不可互相替代。**

- **规则**：离线故障脚本、真实模型 + 固定本地上游、真实 Bangumi 网络、浏览器显示是四层证据，各自只证明自己那一层。
- **为什么**：`--offline` 通过只证明链路能跑通；它不证明模型会正确选组件。
- **后果**：拿离线通过当「功能完成」，上线后组件选择仍然错。

**2. 改 benchmark 的入口是 build:bench。**

- **规则**：`bench:*` 三个命令都先跑 `build:bench`（`tsc` + 复制策略 Skills），再执行 `dist/src/benchmark/cli.js`。
- **为什么**：benchmark 读产物；不构建就跑的是旧执行器。
- **后果**：改了评分规则却看不到分数变化。

**3. `worker.ts` 的动态导入不受静态门禁检查。**

- **规则**：它按 `runtimeRoot` 用 `import.meta.resolve` 加载 Pi，不走 `bangumi/src/pi/` 代入面；`check-pi-imports.mjs` 只查静态导入。
- **为什么**：评测任意版本 Pi 是它的目的，走代入面就只能测本仓版本。
- **后果**：改 `worker.ts` 的 Pi 导入时没有门禁兜底，只能靠人读与实跑。

## 边界

不覆盖：真实 Bangumi 账户写入（用 `bangumi/benchmarks/` 的离线脚本，不要用真实账户试）；前端渲染回归（前端只有 `npm run typecheck`）。
