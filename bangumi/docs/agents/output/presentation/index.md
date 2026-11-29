# output/presentation：组件准备、发布与历史

> 覆盖 `bangumi/src/output/presentation/` ｜ 核对 2026-11-29

## 功能介绍

**模型怎么「用组件说话」**。三种工具形态：

- `read_component_index` / `read_component_spec`：发现与加载。已明确的合法组件名可直接激活固定 `render_<组件名>`；用途不明确时按索引发现与分页。
- `render_<组件名>`（12 个）：一次完成缓存准备、全部依赖复核与 `before` / 组件 / `after` 的**原子发布**。
- `prepare_<组件名>` + `present_component` / `present_text`：延期准备，先只读缓存得到 `resourceRef` 与块下标，再单独发布。

正文唯一事实来源是 `bangumi/presentation` 快照（`reply-assembler.ts`）；`presentation-store.ts` 管每轮最多 64 个准备组件；`presentation-contract.ts` 定义每个固定工具的**闭合参数**，请求声明与原始参数校验共用同一 schema。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/output/presentation/presentation-contract.ts` | 固定展示工具的参数契约、`PRESENTATION_SYSTEM_MARKER`、`PRESENTATION_TOOL_NAMES` | 改展示工具参数 |
| `bangumi/src/output/presentation/component-catalog.ts` | 组件目录：用途索引、加载状态、`ComponentKindCoverage` | 改组件发现 |
| `bangumi/src/output/presentation/component-tools.ts` | `read_component_index` / `read_component_spec` 定义 | 改加载工具 |
| `bangumi/src/output/presentation/component-selection.ts` | `COMPONENT_SELECTION_INSTRUCTION`：什么时候用组件、什么时候用原生文字 | 改选择提示词 |
| `bangumi/src/output/presentation/presentation-tools.ts` | `createPresentationTools`：12×2 个工具的实现 | 改发布逻辑 |
| `bangumi/src/output/presentation/presentation-store.ts` | 准备快照、成员与事实版本校验、64 个上限 | 改准备与复用 |
| `bangumi/src/output/presentation/presentation-arguments.ts` | 原始参数审计与一次确定性修复（EOF 闭合 / 尾逗号） | 改参数修复 |
| `bangumi/src/output/presentation/presentation-output.ts` | `shouldUsePresentation` 与展示流入口 | 判断本轮是否走展示协议 |
| `bangumi/src/output/presentation/reply-assembler.ts` | `PRESENTATION_ENTRY_TYPE`、稳定 `replyId`、完成前缀、`bangumi_presentation_source` 标记 | 改正文装配 |

## 规则

**1. 发布是原子的：任一阶段失败，本次操作一块都不发。**

- **规则**：`render_<组件名>` 内部完成准备、依赖复核与整段验证；重复成员、错误来源、事实变化或超限都**拒绝整次发布**，不自动删成员、不补字段、不发新网络读取。
- **为什么**：半发布会让正文出现「三张卡里两张是旧事实」的组合，用户无法判断哪张可信。
- **后果**：出现事实新旧混排的页面，且没有任何标记提示。

**2. 只组合本轮已核实的缓存。**

- **规则**：`resourceRef` 是单来源快捷形式，`sources` 是有序多来源选择，两者互斥；全部来源经过成员、事实版本、账户与 NSFW 范围校验。
- **为什么**：缓存引用不是永久有效，换账户或换轮次后同一引用可能指向另一批数据。
- **后果**：把上一轮的卡片贴到这一轮，内容属于另一个查询条件。

**3. `final` 只登记结束意图，不决定成功。**

- **规则**：`final` 只在整批工具调用完成且全部成功、所属回合仍有效时被 `finishTurn` 接受；失败、取消、length、空正文与未完成写入不能借 `final` 变成成功。
- **为什么**：让模型自述「我完成了」成为成功依据，等于取消宿主对轮次完成的判定权。
- **后果**：半成品正文被标记为完成，用户以为拿到了完整结果。

**4. 参数修复至多一次，且只做确定性修复。**

- **规则**：`presentation-arguments.ts` 只消费 Pi WeakMap 里的完整原始参数；严格扫描后至多一次 EOF 闭合或字符串外尾逗号修复，再走组件 schema 与业务 gate。重复键、残缺字符串、歧义、取消、中断一律拒绝。
- **为什么**：修得越多，越可能把模型的错误参数「修」成用户没要的内容。
- **后果**：静默补齐必填 ID 或删成员，等于替用户做了选择。

## 边界

不覆盖：内容块形状与容量（[content](../content/index.md)）、什么时候启用展示协议（[provider](../provider/index.md)）、模型历史里的展示归并（[model](../model/index.md)）、浏览器渲染（`web/src/**`）。
