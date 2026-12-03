# index：知识库入口

> 覆盖 `web/docs/agents/` ｜ 核对 2026-12-03

## 功能介绍

这是 `web/`（浏览器侧前端）知识库的**入口文件**。知识库只做两件事：**把 AI 送到该读的文件**、**统一开发风格**；它不是代码的事实源。

读法三步：在这里判断问题属于哪一层 / 哪一页 → 进该篇文档的索引定位到具体文件 → 打开源码交叉验证。

各层文档按「父级只描述当前层级、子级靠对子级的索引引导」组织；文档中的路径一律**仓库根相对**，以 `web/` 或 `bangumi/` 开头。改完代码要同步知识库，见本文档的「铁律」。

## 索引

### 顶层文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [components](components/index.md) | 跨页面共享组件层 | `web/docs/agents/components/index.md` | 改跨页面共享组件、工具结果视图、会话与过程区渲染、动效封装 |
| [utils](utils/index.md) | 通用工具函数层 | `web/docs/agents/utils/index.md` | 改宿主命令接口与事件流、命令候选表、轮次与过程派生、置顶存储 |
| [router](router/index.md) | 路由层 | `web/docs/agents/router/index.md` | 改路由装配、路由表、全局未命中页 |
| [store](store/index.md) | 全局状态层 | `web/docs/agents/store/index.md` | 改全局状态、reducer、selector、事件流订阅、流式节奏 |
| [styles](styles/index.md) | 通用样式与令牌层 | `web/docs/agents/styles/index.md` | 改令牌族、共享表面原语、工具结果视图样式、CSS 引入链 |
| [types](types/index.md) | 跨模块类型层 | `web/docs/agents/types/index.md` | 查跨端协议（帧、条目、工具结果载荷）与跨模块类型定义 |
| [constants](constants/index.md) | 跨页面常量层 | `web/docs/agents/constants/index.md` | 改路径常量、工具状态表、JS 侧动效令牌 |
| [tools](tools/index.md) | 构建期与检查期脚本 | `web/docs/agents/tools/index.md` | 改生成物脚本、排查生成器解析失败 |
| [checks](checks/index.md) | 检查能力全集 | `web/docs/agents/checks/index.md` | 查 `npm run check` 每一步查什么、报红怎么修、拦不住什么 |
| [code-style](code-style/index.md) | 代码风格约定层 | `web/docs/agents/code-style/index.md` | 写注释、查注释格式、判断某条注释该不该写 |

### 页面入口

**每页一个目录**，目录内含该页 docs 与页面内部的场景分担；页面层总览见 [page](page/index.md)，页面内部结构按该页的 `index.md` 读。

| 页面 | 含义 | 路径 | 场景 |
|---|---|---|---|
| 主界面 | 会话流 + 外壳 + 输入区 + 弹窗 | `web/docs/agents/page/mainPage/index.md` | 改主界面（会话流、侧栏、输入区、弹窗、首屏） |
| 卡片实验室 | 17 种结果种类的沙盒：选种类、改载荷、切边界状态（按种类预览，不按展示意图） | `web/docs/agents/page/lab/index.md` | 改实验室（种类表、示例载荷、字段表单、预览） |
| 工具管理 | 宿主注册工具的说明、参数与配置 | `web/docs/agents/page/tools/index.md` | 改工具管理页（列表、详情、参数投影） |
| Agent 配置 | 提示词分段与工具/API/产出/回链 | `web/docs/agents/page/agent/index.md` | 改配置页（提示词详情、工具总览、API 预览） |

**新增一个页面时**：建 `web/docs/agents/page/<页面>/` 目录并写该页 `index.md`，在 [router](router/index.md)（加路由）与 [constants](constants/index.md)（加地址常量）两处登记，并在本表补一行。

## 铁律

**1. 知识库不是事实源。**

- **规则**：知识库只用于定位；把知识库作为依据时，必须到真实源码中交叉验证。
- **为什么**：文档会滞后、会写错、会与源码不一致；它给的是路径与线索，不是结论。
- **后果**：拿过期描述当依据，会直接改错地方，而且错误会被「文档就是这么写的」掩盖，事后极难发现。

**2. 修改代码后一定同步更新知识库，不再先问。**

- **规则**：任何改动都在**同一次改动内**更新对应篇目——删除或重命名 `web/src/**` 下的文件、改路由表或路径常量、改 `npm run check` 的组成，以及改行为、改边界、改约束这些语义变化都算；不再先给方案等确认。只有「文档说 A、源码是 B」这种事实分歧，才停下来问用户。
- **为什么**：知识库一旦与源码脱节就不可信，比没有知识库更糟；破坏性改动留下的偏差最贵（读者按图索骥找不到文件），语义偏差最隐蔽（同名文件、说法已变），两类都只能靠同一次改动内的同步来消。
- **后果**：下一次对话按过期文档改错地方。`npm run check` 里的 `check:docs` 会把「引用了不存在的文件、断链」判成失败，但拦不住「文件还在、说法已变」。
