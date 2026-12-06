# anibt：AniBT 只读资源

> 覆盖 `bangumi/src/utils/anibt/` ｜ 核对 2026-12-06

## 功能介绍

按 Bangumi 条目 ID 查 AniBT 的字幕组与最近资源。这是本地订阅的**唯一外部供源**：订阅只存 bgmId 与上次快照，刷新时才来这里取最新发布。

接口就一个：`GET https://anibt.net/api/anime/groups?bgmId=`，公开、无需鉴权。应答里 `data.groups[]` 每组带最近 3 条 `items`（`releaseId`、`title`、`size`、`magnet`、`episodeKey`、`resolution`、`subtitle`、`publishedAt`）；种子地址不直接给，按 `https://anibt.net/api/torrent/{releaseId}.torrent` 拼。

三种终态在 `AnibtResources.state`：

- `ok`：有资源，`groups` 非空；
- `no_resources`：番剧已收录但当前无人发布（`groups` 为空）；
- `not_found`：AniBT 没收录该 bgmId（上游 404 `ANIME_NOT_FOUND`）。

其余非 2xx 与网络失败抛 `BangumiError`，由订阅层决定保留旧快照。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/anibt/client.ts` | `fetchAnimeResources(bgmId, signal)`：代理、超时、404 语义与字段裁剪 | 改请求、加筛选、换供源 |
| `bangumi/src/utils/anibt/types.ts` | `AnibtRelease`、`AnibtGroup`、`AnibtResources` | 改应答形状 |
| `bangumi/src/utils/anibt/index.ts` | 域导出面 | 跨域引用 |

## 规范

**1. 只读、按 bgmId，不做标题匹配。**

- **规则**：请求参数只有 `bgmId`；不在这一层按番名搜索或猜测。
- **为什么**：AniBT 就是按 Bangumi 条目索引的，标题匹配会把不同季/不同译名混在一起；匹配错误在订阅里会变成「下载了另一部番」。

**2. 资源条数在客户端裁到每组 3 条。**

- **规则**：`GROUP_ITEM_LIMIT = 3`，订阅层再按发布时间合并取前 3。
- **为什么**：订阅卡片只展示最近几条；把每组 30 条全带回来会让订阅文件与前端载荷无谓膨胀。

**3. 限流按 30 次/分钟/IP 预算。**

- **规则**：调用方串行刷新、间隔 `REFRESH_GAP_MS`，不并发打满。
- **为什么**：AniBT 对「季度番剧与单番剧字幕组」共用 30 次/分钟/IP；并发刷新会在第 30 次后开始吃 429。

## 边界

不覆盖：订阅存储与状态合并（[web](web/index.md) 的 `subscriptions.ts`）；工具声明（[tools](../../tools/index.md)）；限流与上游契约细节（AniBT 官方 wiki）。
