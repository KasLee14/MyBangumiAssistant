# index：知识库入口

## 功能介绍

这是 `web/`（浏览器侧前端）知识库的**入口文件**。知识库只做两件事：**把 AI 送到该读的文件**、**统一开发风格**；它不是代码的事实源。

读法三步：在这里判断问题属于哪一层 / 哪一页 → 进该篇文档的索引定位到具体文件 → 打开源码交叉验证。

各层文档按「父级只描述当前层级、子级靠对子级的索引引导」组织；文档中的路径一律**仓库根相对**，以 `web/` 或 `bangumi/` 开头。

界面面向桌面浏览器与 Electron。桌面窗口最小尺寸为 960 × 640，布局按工作区与卡片可用空间调整。侧栏默认展开，各页面共享用户的手动收放状态。

## 共享组件

通用控件从 `@noir/ui` 导入，动效从 `@noir/ui/motion` 导入。入口 `web/src/main.tsx` 统一加载样式。根目录的 `noir-ui-0.1.2.tgz` 是随仓库分发的本地依赖。更新时从 noir-UI 仓库运行 `npm pack`，替换发布包并在本仓库根更新 Web 依赖和锁文件。业务状态、设置跨屏过渡、会话命令候选及发送逻辑留在应用内。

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
| [tools](tools/index.md) | 构建期与检查期脚本 | `web/docs/agents/tools/index.md` | 改检查脚本、排查注释检查失败 |
| [checks](checks/index.md) | 检查能力全集 | `web/docs/agents/checks/index.md` | 查 `npm run check` 每一步查什么、报红怎么修、拦不住什么 |
| [code-style](code-style/index.md) | 代码风格约定层 | `web/docs/agents/code-style/index.md` | 写注释、查注释格式、判断某条注释该不该写 |

### 页面入口

**每页一个目录**，目录内含该页 docs 与页面内部的场景分担；页面层总览见 [page](page/index.md)，页面内部结构按该页的 `index.md` 读。

| 页面 | 含义 | 路径 | 场景 |
|---|---|---|---|
| 主界面 | 会话流 + 外壳 + 输入区 + 弹窗 | `web/docs/agents/page/mainPage/index.md` | 改主界面（会话流、侧栏、输入区、弹窗、首屏） |
| 测试页 | 功能预览和回归测试，含场景详情和批次报告 | `web/docs/agents/page/test/index.md` | 改测试页（模板、组件、回归、用例弹窗、执行器契约） |
| 工具管理 | 宿主注册工具的说明、参数与配置 | `web/docs/agents/page/tools/index.md` | 改工具管理页（列表、详情、参数投影） |
| Agent 配置 | 提示词分段与工具/API/产出/回链 | `web/docs/agents/page/agent/index.md` | 改配置页（提示词详情、工具总览、API 预览） |

**新增一个页面时**：建 `web/docs/agents/page/<页面>/` 目录并写该页 `index.md`，在 [router](router/index.md)（加路由）与 [constants](constants/index.md)（加地址常量）两处登记，并在本表补一行。

## 使用与维护

先按索引定位，再核对源码、配置和测试。同步范围和分歧处理见[子包协作约束](../../AGENTS.md#知识库维护)。新增篇目时更新父级索引，删除或移动文件时核对引用。
