# anibt：AniBT 只读资源

## 功能介绍

按 Bangumi 条目 ID 查 AniBT 的字幕组与最近资源。这是本地订阅的**唯一外部供源**：订阅只存 bgmId 与上次快照，刷新时才来这里取最新发布。

接口：`GET https://anibt.net/api/anime/groups?bgmId=`，公开、无需鉴权。应答里 `data.groups[]` 每组最多带**最近 30 条** `items`（`releaseId`、`title`、`size`、`magnet`、`episodeKey`、`resolution`、`subtitle`、`publishedAt`），每个字幕组另有 `totalReleases`、`publishedEpisodes`、`progressEpisodes`；`data.seriesNumberMap` 给出系列编号与本季集数的对照。种子地址不直接给，按 `https://anibt.net/api/torrent/{releaseId}.torrent` 拼，由 `fetchTorrent` 取回并校验 bencode 头。

三种终态在 `AnibtResources.state`：

- `ok`：有资源，`groups` 非空；
- `no_resources`：番剧已收录但当前无人发布（`groups` 为空）；
- `not_found`：AniBT 没收录该 bgmId（上游 404 `ANIME_NOT_FOUND`）。

其余非 2xx 与网络失败抛 `BangumiError`，由订阅层决定保留旧快照。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/anibt/client.ts` | `fetchAnimeResources(bgmId, signal)` 与 `fetchTorrent(releaseId, signal)`：代理、超时、404 语义、字段裁剪与 bencode 头校验 | 改请求、加筛选、换供源 |
| `bangumi/src/utils/anibt/series.ts` | `seriesMapOf` / `normalizeEpisodeNumber`：把本季集数换算成系列编号 | 改跨字幕组集数去重 |
| `bangumi/src/utils/anibt/types.ts` | `AnibtRelease`、`AnibtGroup`、`AnibtSeriesRange`、`AnibtResources` | 改应答形状 |
| `bangumi/src/utils/anibt/index.ts` | 域导出面 | 跨域引用 |

## 规范

**1. 只读、按 bgmId，不做标题匹配。**

- **规则**：请求参数只有 `bgmId`；不在这一层按番名搜索或猜测。
- **为什么**：AniBT 就是按 Bangumi 条目索引的，标题匹配会把不同季/不同译名混在一起；匹配错误在订阅里会变成「下载了另一部番」。

**2. 客户端保留每组最多 30 条，订阅卡片再裁到 3 条。**

- **规则**：`GROUP_ITEM_LIMIT = 30`，与上游上限一致；`downloads` 用完整候选集做自动筛选，订阅快照只在 `snapshotOf` 里裁到 3 条。
- **为什么**：展示只需要最近几条；自动下载必须看到完整候选，否则用户指定的字幕组会被展示裁剪误伤。

**3. 集数先按系列编号归一。**

- **规则**：`flattenCandidates` 用 `seriesNumberMap` 把本季集数（如 11）换成系列编号（如 59）；落在系列区间内的绝对集数原样保留。
- **为什么**：不同字幕组可能分别用本季编号与系列编号，不归一会把同一集当成两集。

**4. 限流按 30 次/分钟/IP 预算。**

- **规则**：调用方串行刷新、间隔 `REFRESH_GAP_MS`（订阅）或 `CHECK_GAP_MS`（自动检查），不并发打满。
- **为什么**：AniBT 对「季度番剧与单番剧字幕组」共用 30 次/分钟/IP；并发刷新会在第 30 次后开始吃 429。

## 边界

不覆盖：订阅存储与状态合并（[web](../web/index.md) 的 `subscriptions.ts`）；自动筛选与下载（[downloads](../downloads/index.md)）；工具声明（[tools](../../tools/index.md)）；限流与上游契约细节（AniBT 官方 wiki）。
