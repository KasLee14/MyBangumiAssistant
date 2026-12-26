# downloads：订阅下载编排

## 功能介绍

把 AniBT 资源筛选、三层去重、qBittorrent 提交、下载记录与自动检查串成一条链路。**手动下载**按 `bgmId + releaseId` 从可信的 AniBT 应答里解析资源；**自动追番**按订阅规则筛选、一集只选一个版本，并按设置定时检查。

资源查询与展示分离：AniBT 每个字幕组最多返回最近 30 条，`flattenCandidates` 使用**完整候选集**做匹配；订阅卡片只保留最近 3 条快照。`seriesNumberMap` 把本季集数换算成系列编号，跨字幕组同一集才能去重。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/downloads/config.ts` | 订阅快照、下载规则/配置规整、`baseSubscriptionItem` | 改订阅字段兼容或快照裁剪 |
| `bangumi/src/utils/downloads/matcher.ts` | `parseEpisode` / `flattenCandidates` / `matchesRule` / `planDownloads` / `previewReleases` / `optionsOf` | 改集数识别、筛选、范围与预览 |
| `bangumi/src/utils/downloads/dedupe.ts` | 磁力与种子 Info Hash、Base32 归一、`hashSetOf` | 改种子级去重 |
| `bangumi/src/utils/downloads/ignored.ts` | `bgm-download-ignored.json` 读写：`ignoreRelease` / `ignoredIdsOf` / `clearIgnored`；上限 500 条按加入时间淘汰 | 改已移出资源的记录或自动检查的跳过范围 |
| `bangumi/src/utils/downloads/records.ts` | `bgm-download-records.json` 读写与按 `releaseId` 覆盖、删除；带 `image` / `resolution` / `size` / `failureStage` | 改记录格式或上限 |
| `bangumi/src/utils/downloads/library.ts` | `LocalLibrary` 扫描当前下载目录并缓存文件标识，按任务、一级目录和散集标题归组，播放、打开所在文件夹与删除前复查真实路径、文件身份和任务状态 | 改本地资源扫描、排序与删除 |
| `bangumi/src/utils/downloads/videos.ts` | `localVideos` 按已完成记录的任务名定位单文件或同名合集，校验下载根、真实路径和文件类型，忽略链接、空文件与相邻任务，按数字自然排序 | 改可播放格式、文件标识或目录边界 |
| `bangumi/src/utils/downloads/reveal.ts` | 在系统文件管理器里定位保存目录；只打开已存在目录 | 改打开目录的方式 |
| `bangumi/src/utils/downloads/scheduler.ts` | 启动检查与定时检查，关闭时清理定时器 | 改检查节奏 |
| `bangumi/src/utils/downloads/service.ts` | `DownloadsService`：订阅新增/改规则/立即检查/手动刷新/单条检查/**未订阅的手动下载**/**资源列表**/**暂停/继续/重试/移出/定位目录**/进度同步/调度 | 改整条下载链路 |
| `bangumi/src/utils/downloads/types.ts` | 候选、qB 网关、订阅存储注入与计划形状 | 改内部依赖 |
| `bangumi/src/utils/downloads/index.ts` | 域出口 | 跨域引用 |

## 规范

**1. 三层去重，缺一不可。**

- **规则**：资源级按 `releaseId`（失败记录允许重试）、种子级按 Info Hash（记录与 qB 任务都要查）、剧集级按 `bgmId + 标准化集数`；同一 `releaseId` 的并发提交共用一个在飞 Promise。
- **为什么**：只按 releaseId 会重复提交另一字幕组的同集；只按 hash 会漏掉“还没建任务”的并发窗口。

**2. 自动下载一集只选一个版本，指定字幕组不切换。**

- **规则**：先按字幕组、分辨率、字幕类型、关键词过滤，再按范围与基线过滤；同一集取发布时间最新的候选。规则指定了字幕组时，该组没更新就等待。
- **为什么**：自动追番的目标是稳定补齐，不是把同一集的所有版本都下下来。

**3. 三种范围各有基线语义。**

- **规则**：`future` 首次把当前资源 ID 与时间写进基线，不下载存量；`latest` 首次只下最新一集，之后按基线追新；`from` 首次下载当前可获取范围内 `startEpisode` 之后的资源。旧订阅没有 `download` 字段一律按仅订阅处理。
- **为什么**：升级不能替用户把历史队列一次性灌满。

**4. 未成功提交不能记为已下载。**

- **规则**：只有 qB 返回确认（或超时后按 hash 查到任务）才写成功记录；失败写 `failed` 记录，下一次检查可重试。qB 不可用时保留订阅与旧快照，只写 `lastError`。
- **为什么**：失败被当成已下载会永久漏集。

**5. 取消订阅只停检查。**

- **规则**：删除订阅不调用 qB 删除任务，也不动本地文件；调度器只读当前订阅，删掉后自然不再检查。
- **为什么**：下载任务与完成文件归 qB 和用户管理。

**6. 手动下载不要求先订阅。**

- **规则**：`addManual` 收 `bgmId + releaseId` 加一个可选的展示名与封面；没有订阅时用临时目标提交，记录里落 `title/image/resolution/size`，保存目录仍按下载根目录 + 番名生成。
- **为什么**：订阅是「持续追更」的承诺，不该成为「现在就想下这一集」的前置条件。

**7. 任务控制以 qB 返回为准。**

- **规则**：暂停 / 继续先调 qB，再按 qB 的 `list()` 结果回写状态；重试先看 qB 里是否已有该 hash 的任务（有就继续，没有就重新提交）；qB 里找不到的任务标记 `failed` 且 `failureStage='task'`。`paused` 也纳入每轮同步，外部恢复能被动看到。
- **为什么**：只在本地改状态会让界面与下载器脱节，用户以为暂停了其实还在下。

**8. 移出先删任务再删记录，移出的资源不再自动加回。**

- **规则**：移出时按 hash 调 qB 删除任务，是否连带删除文件由调用方传入（弹窗里的「同时删除本地文件」勾选项，未完成默认勾选、已完成默认不勾）；qB 不可达时仍删本机记录并回一句提示；随后删记录、把 `releaseId` 写进 `bgm-download-ignored.json`。自动检查规划时跳过已移出的资源；删除订阅时清掉该订阅的移出记录。
- **为什么**：只删记录会让 qB 任务在后台继续跑，界面以为停了；不记忽略，开启自动下载的订阅下一轮就把同一集加回来。
- **后果**：忽略表按 500 条上限淘汰；手动重新下载不受忽略表限制。

**9. 本地资源只对当前下载目录生效。**

最多扫描 10 层子目录、30000 个条目，跳过链接、临时文件、空文件及已知未完成的任务。最多一次删除同组 500 个已确认的视频，逐个检查并删除，保留目录和非视频文件。移出最后一个视频对应的下载任务时向 qB 传 `deleteFiles=false`，不让下载器再次删除其他文件。

## 边界

不覆盖：qB HTTP 细节（[qbittorrent](../qbittorrent/index.md)）；订阅文件读写与 HTTP 命令（[web](../web/index.md)）；前端海报墙与进度条（`web/src/page/mainPage/`）；自动启动 qB、云盘转存与系统通知。
