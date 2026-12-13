# utils：主界面逻辑

## 功能介绍

`web/src/page/mainPage/utils/` 是主界面**页面专有**的逻辑，与 `web/src/utils/`（跨页面通用工具，见 [../../../utils/index.md](../../../utils/index.md)）的分工是「谁消费它」：只被主界面消费的放这里。

六个文件都只输出**展示用文案、分档、顺序、坐标或投影**，且都被同一件事的多个入口共用：目录里没有请求、没有持久化，是纯函数。

## 索引

改时间分档或文案读第一行，改会话顺序读第二行，改浮标拖动与吸附读第三行，改过程胶囊的阶段文案读最后一行（见 [../index.md](../index.md) 的「按场景分流」）。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `relativeTime.ts` | `relativeTimeLabel(modified, now)` 与 `sessionDayGroup(modified, now)`：会话的相对时间文案与日历日分档（<1 分钟「刚刚」、<1 小时「N分钟」、<1 天「N小时」、<30 天「N天」、<365 天「N个月」，更久「N年」） | `web/src/page/mainPage/utils/relativeTime.ts` | 改时间分档或文案 |
| `orderSessions.ts` | `orderSessions(sessions)`：会话列表的唯一排序，`modified` 倒序、同刻按 `id` 兜底，返回新数组不改入参；侧栏与 `/sessions` 弹窗共用 | `web/src/page/mainPage/utils/orderSessions.ts` | 改会话行顺序 |
| `evalDrag.ts` | 转发共享浮标几何（`utils/dockGeometry.ts` 的 `clampDock` / `snapDock` / `defaultDock` / `panelPoint`），另保留 `sharesOf`（三段占比，总时长为 0 时全给 0） | `web/src/page/mainPage/utils/evalDrag.ts` | 改测试台专用的三段占比 |
| `downloadStatus.ts` | `downloadStatusLabel` / `recordStatusLabel` / `formatPercent` / `ruleSummary` / `latestRecordFor`：把下载记录与订阅规则压成一行文案；`recordStatusLabel` 按 `failureStage` 把失败分成「添加失败」与「下载出错」 | `web/src/page/mainPage/utils/downloadStatus.ts` | 改下载状态、进度或规则摘要 |
| `meLibrary.ts` | 主页投影：`titleOf` / `yearLabel` / `sizeLabel` / `subtitleLabel` / `episodeLabel` 出一行文案，`coverUrl` 把 Bangumi 封面升到 ≥400 像素（海报约 196 CSS px，2 倍屏要 400 才不糊；缓存与旧订阅里的 `/r/200/` 也由此兜住），`libraryTiles` / `subscriptionTiles` / `latestEpisodeOf` / `featuredRecordOf` 把收藏、订阅与记录合成海报，`filterReleases` / `groupByEpisode` / `matchesSubscription` / `toneOf` / `subscriptionSummary` 管资源归组与语气 | `web/src/page/mainPage/utils/meLibrary.ts` | 改海报状态行、封面尺寸、资源归组或订阅摘要 |
| `activity.ts` | 过程胶囊文案：`activityOf` 把「是否在途 / 是否停止 / 是否有已显示正文 / 是否有思考 / 本轮工具」映射成一句阶段文案与状态语气，工具名到中文进行时文案有一张表（查条目、读详情、取收藏、查短评等），未知工具退回「正在处理」；`detail` 表示有没有可展开的过程 | `web/src/page/mainPage/utils/activity.ts` | 改胶囊的阶段文案、工具映射或可展开判定 |

## 规则

- 资源版本排序的规则匹配与宿主 matcher 一致，统一字幕组空白、分辨率和字幕大小写，标题必须命中所有包含词且不含任一排除词。

### 单一真相源

**1. 展示文案只有一处判定。**

- **规则**：`relativeTimeLabel` / `sessionDayGroup` 同时服务侧栏常驻列表与 `/sessions` 弹窗；调用方只把结果放进对应元素（如 `<span className="appNavMeta">`），不在组件内重写判定或文案。
- **为什么**：同一件事的两个入口显示同一句话。抄成两份后，「刚刚」与「1 分钟」的界线迟早分叉。
- **后果**：用户在两个入口看到不同的时间档或说法，会据此以为其中一处是过期状态。

### 副作用位置

**2. 时刻由调用方取一次传进来。**

- **规则**：两个函数都接收 `now` 参数，自己不调 `Date.now()`；调用方在一屏内只取**一个**时刻，传给该屏所有行。
- **为什么**：相邻两行各取一次时刻，页面渲染耗时会把它们推进不同的时间档，「刚刚」与「1 分钟」会在同一屏里同时出现。
- **后果**：列表刷新时出现两行时间互相矛盾，且只在渲染慢的机器上偶发，很难复现。
