# queries：查询工具的上游与页面

## 功能介绍

11 个查询工具与 9 个本机工具把 Bangumi、AniBT、AGE 与本机订阅/下载器的数据取回宿主，投影成裁剪后的 JSON 交给模型。本文只回答三件事：每个工具取什么、请求哪个接口、能否回链到对应站点的页面。

工具声明与参数在 [工具面](index.md)，字段投影在 [bangumi](../utils/bangumi/index.md)、[anibt](../utils/anibt/index.md) 与 [age](../utils/age/index.md)。Bangumi 查询工具走 JSON API；`get_releases` 按 bgmId 走 AniBT 并复用共享资源服务；`resolve_age` 走 AGE 页面解析；本机工具统一调用与 Web 共用的业务服务。页面 URL 只是给模型与用户的回链。

同一份事实也供工具页的 API 视图：各工具目录的 `api.ts` 声明端点、入参、出参与 `resultKind`，经 `launcher/tool-catalog.ts` 投影后由前端直接渲染，浏览器不写第二份。页面地址不写死在 `api.ts`：运行态回链与文档态样例的模板都在 `packages/contract/src/results.ts` 的 `RESULT_SPECS.site`，`api.ts` 只给样例参数（如 `{ subjectId: 1424 }`）。

请求源有四个：

- `https://api.bgm.tv` 的 v0 接口：`search_subjects`、`search_persons`、`search_characters`、`get_calendar`、`browse_subjects`、`get_details`、`get_relations`、`get_user_collections`。
- `https://next.bgm.tv` 的 p1 接口：`get_subject_comments` 专用。
- `https://anibt.net` 的公开 JSON 接口：`get_releases`、`get_subscriptions`（`refresh=true`）、`manage_subscription`（`add`）、规则预览/保存/检查与下载任务服务共用，按 bgmId 查字幕组与最近资源。
- `https://www.agedm.io` 的搜索页与详情页：`resolve_age` 专用，复用 `utils/age` 的匹配、解析与外跳校验。

## 索引

| 工具 | 取什么 | 上游 | 页面 |
|---|---|---|---|
| `search_subjects` | 关键词搜作品，可叠加类型/标签/评分/排名/日期 | `v0/search/subjects`（POST） | 搜索结果页，不是单条详情页 |
| `search_persons` | 关键词搜现实人物与公司 | `v0/search/persons`（POST） | 人物搜索结果页 |
| `search_characters` | 关键词搜虚构角色 | `v0/search/characters`（POST） | 角色搜索结果页 |
| `get_releases` | 按作品 ID 查 AniBT 资源版本 | `anibt /api/anime/groups?bgmId=`（GET，JSON，共享资源服务） | AniBT 站点 |
| `get_calendar` | 当季每日放送表 | `calendar` | `/calendar` |
| `browse_subjects` | 按类型/年月/排行浏览作品 | `v0/subjects` | `/<类型>/browser` |
| `get_details` | 单个实体的详细资料 | `v0/{subjects,persons,characters,episodes}/{id}` | 详情页，一对一 |
| `get_relations` | 作品/人物的关联列表 | `v0/subjects/{id}/{subjects,characters,persons}`、`v0/episodes`、`v0/persons/{id}/{subjects,characters}` | 详情页的关联 tab |
| `get_subject_comments` | 作品公开吐槽 | `p1/subjects/{id}/comments` | `/subject/{id}/comments` |
| `get_user_collections` | 用户的公开收藏 | `v0/users/{username}/collections` | `/user/{username}/collections` |
| `resolve_age` | 按作品查 AGE 播放目标或候选 | AGE 搜索页与详情页 | AGE 站点 |
| `get_subscriptions` | 本机订阅与最新资源快照 | 本机 `bgm-subscriptions.json`；`refresh=true` 只刷新 AniBT 快照 | 无站内页；订阅卡片在「我的 Bangumi」 |
| `manage_subscription` | 加/删本机订阅 | 只写本机文件；`add` 时拉一次 `GET /api/anime/groups?bgmId=` | 无站内页；订阅卡片在「我的 Bangumi」 |
| `get_subscription_options` | 规则可选项 | 共享资源服务 | 无站内页 |
| `preview_subscription` | 规则命中预览 | 共享下载服务只读预览 | 无站内页 |
| `update_subscription_rule` | 保存规则并检查 | 共享下载服务写本机规则 | 无站内页 |
| `check_subscription` | 立即检查订阅 | 共享下载服务，可能提交 qB 任务 | 无站内页 |
| `get_downloads` | 下载任务与连接状态 | 共享下载服务 | 无站内页 |
| `manage_download` | 暂停/继续/重试/定位/移出 | 共享下载服务；移出不删文件 | 无站内页 |
| `test_download_connection` | 测试 qB 连接 | 共享下载服务 | 无站内页 |

本机订阅不是 Bangumi 数据：`get_subscriptions` 的 `refresh` 只刷新快照，不触发自动下载；`check_subscription` 才可能按规则提交任务。资源条目带 `releaseId` 与 `magnet`，种子地址由 `https://anibt.net/api/torrent/{releaseId}.torrent` 拼出；`state` 区分 `ok` / `no_resources` / `not_found` / `failed`，失败时保留旧快照。

“提示词”一节给两样：**模型可见说明**（工具声明里的原文）与一句**会触发它的用户话术**。

## get_releases

**取什么**：按 Bangumi 条目 ID 查询 AniBT 的字幕组与资源版本，返回作品展示信息、集数筛选后的版本、字幕组/分辨率/语言/字幕类型、大小、磁力、偏好标记与分页口径。只保留最近 30 条/字幕组，未订阅作品也能查；不读订阅快照，不提交下载。

**提示词**：

> 模型可见说明：按 Bangumi 条目 ID 查询 AniBT 可获取的动画资源版本（字幕组、分辨率、字幕语言与类型、大小、发布时间）；只读，不提交下载。先确认 bgmId，再用结果里的 releaseId 引用具体版本。
>
> 触发示例：「星海列车第 7 集有哪些下载资源」「帮我找 1080p 简中的版本」。

**请求**（`bangumi/src/tools/impl/read/releases/execute.ts` → 共享资源服务）：

```http
GET https://anibt.net/api/anime/groups?bgmId=3141
```

`episode` 是硬筛选；`groupName`/`resolution`/`language`/`subtitle` 是偏好排序，不排除其他版本。`state` 区分事件：`not_found` 未收录、`no_resources` 已收录无发布、`no_match` 本集无资源、`ok` 有结果。正文用 `[[show:releases|bgm=3141&ids=release-1,release-2]]` 引用；同一作品多次筛选用本次结果的 `ids` 区分。模型没有直接添加下载任务的工具，下载由用户在卡片上点具体版本提交。

## resolve_age

**取什么**：按作品信息查询 AGE 在线播放，返回候选或宿主校验过的播放页/详情页地址。`auto` 自动匹配，`search` 只列候选，`select` 解析选定 AGE 条目；不查字幕组资源。请求与解析在 `bangumi/src/utils/age/`。

## search

**取什么**：按关键词在作品、现实人物/公司、虚构角色三个域里搜索，返回裁剪后的条目摘要（ID、中日文名、类型、评分、排名、封面、标签、url）与分页信息；subject 搜索另给 `typeCounts`（按 `typeLabel` 聚合的条数）。

**提示词**：

> 模型可见说明：按关键词搜索 Bangumi 作品（subject）、现实人物/公司（person）或虚构角色（character）。匿名公开模式不包含 NSFW（R18）条目。
>
> 触发示例：「帮我找找《轻音少女》」「搜一下声优花泽香菜」「找角色凉宫春日」。

**请求**（`bangumi/src/tools/impl/read/search/execute.ts`）：

```http
POST https://api.bgm.tv/v0/search/subjects?limit=20&offset=0
{ "keyword": "轻音", "sort": "match", "filter": { "nsfw": false, "type": [2], "tag": ["..."], "rating": [">=8"] } }

POST https://api.bgm.tv/v0/search/persons?limit=20&offset=0
{ "keyword": "花泽香菜", "filter": { "career": ["seiyu"] } }

POST https://api.bgm.tv/v0/search/characters?limit=20&offset=0
{ "keyword": "凉宫春日", "filter": { "nsfw": false } }
```

- `target=subject` 可带类型、标签、评分/人数/排名区间与放送日期区间；`person` 可带职业；`character` 只有关键词。
- `keyword` 在 subject 下可为空，用于纯条件筛选；person/character 必填。
- `total` 上游是估计值，宿主标成 `estimated`。

**页面**：一次请求是一页搜索结果，不对应单条详情。**只有「关键词 + 类型 + 默认排序 + 第一页」能落到一个准确的 URL**；带筛选、换排序、翻页，或 `limit` 与站内每页条数不一致时，页面没有对应参数，只能给一个丢了条件的近似搜索页。

| 请求形态 | 能否对应 | URL |
|---|---|---|
| subject，keyword + 可选 type，`sort=match`，无 filter，`offset=0` | 能 | `https://bgm.tv/subject_search/<关键词>?cat=<1\|2\|3\|4\|6\|all>` |
| subject，带 `tags`/`meta_tags`/`rating*`/`rank*`/`air_date*` | 不能 | 页面没有这些筛选 |
| subject，`sort=heat`/`rank`/`score` | 不能 | 页面没有排序参数 |
| subject，`keyword` 为空（纯条件筛选） | 不能 | URL 缺关键词段 |
| subject，`offset≠0` | 部分 | 可换 `page=`，但需 `limit` 与站内每页条数一致 |
| person，keyword，无 `career` | 能 | `https://bgm.tv/mono_search/<关键词>?cat=prsn` |
| person，带 `career` | 不能 | 页面没有职业筛选 |
| character，keyword | 能 | `https://bgm.tv/mono_search/<关键词>?cat=crt` |

站内搜索只提供类型与关键词两维（关键词支持引号精确匹配、减号排除），没有评分、排名、标签、日期这些筛选项。

带筛选的 subject 请求也没有更合适的替代：站内唯一有筛选能力的页面是 `/<类型>/browser`，它的维度（分类、标签、年份、平台、排序）与 API 的 `filter`（评分、人数、排名、日期区间、`meta_tags`）只部分重叠。因此 search 请求到 URL 不是单值映射：有的请求没有对应页，有的只有一个丢了条件的近似页。

## browse

**取什么**：不靠关键词的发现。`calendar` 取当季每日放送表；`catalog` 按类型、分类、系列、平台、年月、排行浏览条目列表。

**提示词**：

> 模型可见说明：无关键词发现 Bangumi 条目：mode="calendar" 查看当季每日放送表；mode="catalog" 按作品类型、分类、年月、平台和排行浏览列表。
>
> 触发示例：「这季有什么新番」「2024 年评分最高的动画」「按分类看看漫画」。

**请求**（`bangumi/src/tools/impl/read/browse/execute.ts`）：

```http
GET https://api.bgm.tv/calendar

GET https://api.bgm.tv/v0/subjects?type=2&cat=1&sort=rank&year=2024&month=4&limit=20&offset=0
```

- `calendar` 的 `weekday` 与 `limit` **不是请求参数**：宿主一次取回整周，再按星期过滤、按每天条数截断。
- `catalog` 必须给 `subject_type`；`month` 必须与 `year` 一起给。

**页面**：能，整页对应。

- 每日放送：`https://bgm.tv/calendar`。
- 分类浏览：`https://bgm.tv/anime/browser?sort=rank&year=2024`；书籍、音乐、游戏、三次元分别是 `/book/browser`、`/music/browser`、`/game/browser`、`/real/browser`。
- API 的 `type=1/2/3/4/6` 与这套路径一一对应。

## get_details

**取什么**：按实体类型和明确 ID 读详细资料。作品可带简介、infobox、标签统计、评分分布；人物与角色可带简介、infobox；单集只能带简介。

**提示词**：

> 模型可见说明：按实体类型和明确 ID 读取详细资料：支持作品（subject）、人物/公司（person）、角色（character）与单章节（episode）。
>
> 触发示例：「条目 1424 的详细资料」「这个声优的生平」「第 3 集讲了什么」。

**请求**（`bangumi/src/tools/impl/read/details/execute.ts`）：

```http
GET https://api.bgm.tv/v0/subjects/1424
GET https://api.bgm.tv/v0/persons/13565
GET https://api.bgm.tv/v0/characters/12345
GET https://api.bgm.tv/v0/episodes/1024
```

**页面**：能，一对一。条目自身的 `url` 由宿主投影（`bangumi/src/utils/bangumi/entities.ts`）；工具页与「在 Bangumi 打开」的地址由 `RESULT_SPECS` 的模板生成。

- 作品：`https://bgm.tv/subject/1424`
- 人物：`https://bgm.tv/person/13565`
- 角色：`https://bgm.tv/character/12345`
- 单集：`https://bgm.tv/ep/1024`

## get_relations

**取什么**：沿作品查关联作品、角色与声优、制作人员、章节列表；沿人物查参与作品、配音/出演角色。

**提示词**：

> 模型可见说明：沿作品或人物查询关联列表。source_type="subject" 时 kind 可选 relations(关联作品)/characters(角色与声优)/persons(制作人员Staff)/episodes(章节列表)；source_type="person" 时 kind 可选 subjects(参与制作作品)/characters(配音/出演角色)。
>
> 触发示例：「这部动画的续集有哪些」「制作人员是谁」「这个角色是谁配的」「这个声优配过哪些角色」。

**请求**（`bangumi/src/tools/impl/read/relations/execute.ts`）：

```http
GET https://api.bgm.tv/v0/subjects/1424/subjects
GET https://api.bgm.tv/v0/subjects/1424/characters
GET https://api.bgm.tv/v0/subjects/1424/persons
GET https://api.bgm.tv/v0/episodes?subject_id=1424&type=0&limit=30&offset=0
GET https://api.bgm.tv/v0/persons/13565/subjects
GET https://api.bgm.tv/v0/persons/13565/characters
```

- 前三个 subject 关联接口**不带分页参数**：宿主全量取回，在内存里按 `filter_role` 过滤后再切片。
- `filter_role` 是宿主自造的参数，页面上没有同名筛选。

**页面**：能，对应详情页的关联 tab。

- `https://bgm.tv/subject/1424/relations`
- `https://bgm.tv/subject/1424/characters`
- `https://bgm.tv/subject/1424/persons`
- `https://bgm.tv/subject/1424/episodes`
- `https://bgm.tv/person/13565/works`（参与作品）
- `https://bgm.tv/person/13565/works/voice`（配音角色）

## get_subject_comments

**取什么**：作品下的公开用户吐槽/短评，清洗 BBCode、截断单条长度，附带作者（昵称、头像、主页）、评分、收藏状态、时间。

**提示词**：

> 模型可见说明：获取 Bangumi 作品的公开用户吐槽/短评（来自 next.bgm.tv/p1 社区接口，已清洗 BBCode，用于了解大众评价与口碑）。
>
> 触发示例：「这部动画口碑怎么样」「大家怎么评价」「看看短评」。

**请求**（`bangumi/src/tools/impl/read/comments/execute.ts`）：

```http
GET https://next.bgm.tv/p1/subjects/1424/comments?limit=10&offset=0
```

**页面**：能，一对一：`https://bgm.tv/subject/1424/comments`。但数据源与页面不是同一套接口：p1 是新社区接口，页面是旧站渲染。

**展示**：正文标记 `[[show:comments|subject=1424&ids=…]]` 按评论 id 挑，最多 3 条；不写 `ids` 时取前 3 条。

## get_user_collections

**取什么**：指定公开用户名（或数字 UID）的作品收藏列表，含收藏状态、个人评分、个人标签、短评、看到第几集/第几卷、更新时间。`username` 省略时读本机本人账号；`query` 按中文名或原名跨页筛选，`matchedTotal` 给出命中总数。

**提示词**：

> 模型可见说明：公开收藏，默认本人。推荐用 preferences，批量核对用 ids，名称用 query，动画 subject_type=2。
>
> 触发示例：「看看我的在看」「收藏里那部叫星海列车的」「看看 sai 的动画收藏」「TA 的满分作品」。

**请求**（`bangumi/src/tools/impl/read/collections/execute.ts`）：

```http
GET https://api.bgm.tv/v0/users/sai/collections?subject_type=2&type=3&limit=20&offset=0
```

- `type`：1 想看 / 2 看过 / 3 在看 / 4 搁置 / 5 抛弃。
- 匿名模式拒绝 `username="-"`，只接受字母、数字、下划线或数字 UID。
- 省略 `username` 而本机未绑定时返回 `INVALID_INPUT` 并引导到「我的 Bangumi」或设置里填写；`query`、`preferences`、`ids` 互斥，共享按账号、类型和状态隔离的内存索引。每客户端最多四组，保留五分钟，`refresh=true` 可重建。每页 50 条，已知总量按总量扫描，未知总量最多扫描 1,000 条。提前结束或重复页会标记覆盖不全，不缓存残缺快照。普通分页直接查询。
- 本人个性化推荐时，search_subjects 和 browse_subjects 传 exclude_collected=true，按类型复用全状态索引，保留未收藏与想看，后者记入 recommendation.wishIds。覆盖不全只保留已确认想看的条目。过滤后总量未知，续页沿用原始偏移。普通搜索、浏览和重看不启用过滤。
- `collections/preferences.ts` 统计有效评分、高低分标签与在看样本。偏好结果只返回代表作。`ids` 接受 1–50 个作品 ID，按输入顺序去重。`coverage` 标记扫描范围和时间，`unmatchedIds` 只表示该范围未命中。

**页面**：能，对应 `https://bgm.tv/user/sai/collections`。`subject_type` 与 `type` 大致对应页面上的类型与状态 tab。

## 页面映射的可信度

**1. 代码直接生成**（可当作事实）。

`subject`、`person`、`character`、`ep`、`comments` 的 URL 由 `bangumi/src/utils/bangumi/entities.ts` 与 `relations/execute.ts` 拼出，形如 `https://bgm.tv/<类型>/<id>`。

**2. 外部链接样例已证实形式**。

`/calendar`、`/anime/browser?sort=rank&page=N`、`/subject_search/<关键词>?cat=<类型>`、`/mono_search/<关键词>?cat=prsn|crt&page=N`、`/person/{id}/works[/voice]` 都能在公开讨论、用户脚本或站内链接里找到实际样例。

**3. 推断，尚未逐项实测**。

`subject_search` 的 `page` 参数与每页条数、`mono_search` 的 `cat=all` 语义，按同类列表页与样例推断。`bgm.tv` 在本机不可直连，所有页面结论来自公开链接与脚本，没有实机打开逐条比对结果。

**4. 站内惯例但未核实**。

`/user/{username}/collections`、`/subject/{id}/...` 子 tab 的规范路径，未经在线核对。改这些之前先打开页面确认。

即使 URL 形式对上，结果集也不保证一致：`v0/search/subjects` 走 Meilisearch，`sort` 与 `filter` 是它的能力；站内搜索是旧站实现，两者排序与召回不同。

## 边界

不覆盖：参数 schema（各工具 `schema.ts`）；字段裁剪与错误码（[bangumi](../utils/bangumi/index.md)）；工具结果的展示（展示意图、取数与视图组件，见 [工具面](index.md) 与 web 的 components 文档）；系统提示词里的路由文案（[prompt](../prompt/index.md)）。
