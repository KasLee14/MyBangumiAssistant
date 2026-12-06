# mikan：蜜柑搜索数据域

> 覆盖 `bangumi/src/utils/mikan/` ｜ 核对 2026-12-06

## 功能介绍

蜜柑计划（Mikan Project）的只读搜索：`client.ts` 发 HTTP 并处理代理与超时，`parse.ts` 从搜索结果页抽出番剧卡片与资源行，`types.ts` 是载荷形状。只做搜索，不登录、不下载、不读写站内数据。

它与 [bangumi](../bangumi/index.md) 的区别是数据形态：Bangumi 域走 JSON API，这一域抓 HTML 页面，因此解析器依赖页面结构。站点改版时 `client.ts` 在「既没有结果也没有表格」的情况下抛 `INVALID_RESPONSE`，不静默返回空。

## 读法

1. 改超时、UA 或错误文案 → `client.ts`。
2. 站点改版导致解析为空 → `parse.ts` 的选择器。
3. 改返回给模型的字段 → `types.ts` 与 `parse.ts`，再同步 `@bgm/contract` 的 `MikanReleaseItem` / `MikanBangumiItem`。
4. 工具面只从 `index.ts` 取能力，不直接引用内部文件。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/mikan/index.ts` | 域入口：`searchMikan`、`parseSearchHtml` 与三个类型 | 工具面引用 |
| `bangumi/src/utils/mikan/client.ts` | HTTP：固定浏览器 UA、15s 超时、复用 `AutoProxyManager`，失败映射成 `BangumiError` | 改超时、UA、错误文案 |
| `bangumi/src/utils/mikan/parse.ts` | HTML 解析：`tr.js-search-results-row` 取资源行，`ul.an-ul` 取番剧卡片，含实体解码与绝对地址补全 | 站点改版时改选择器 |
| `bangumi/src/utils/mikan/types.ts` | `MikanBangumi` / `MikanRelease` / `MikanSearchResult` | 加字段 |

## 规范

**1. 只读、不登录、不写站内数据。**

- **规则**：不附带 Cookie，不调用任何提交类端点；搜索词只走 `searchstr` 查询参数。
- **为什么**：产品口径是匿名公开只读，带上登录态后，工具就从「查资源」变成账户通道。

**2. 解析失败要显式报错，不返回空结果。**

- **规则**：页面结构不符时抛 `INVALID_RESPONSE`，附带「需要更新选择器」的提示。
- **为什么**：空结果与页面改版在模型侧看起来一样，都会让用户以为真的没有资源。

**3. 返回体里没有磁力链接。**

- **规则**：只给 `torrentUrl`（.torrent 下载地址）与 `episodeUrl`（详情页），解析阶段不提取 magnet。
- **为什么**：桌面端只负责搜索，磁力进模型正文会变成一段无人使用的长字符串，也有版权观感问题。

## 边界

不覆盖：工具声明与载荷裁剪（[tools](../../tools/index.md)）；系统提示词路由（[prompt](../../prompt/index.md)）；前端视图（`web/src/components/views/impl/ReleaseList/`）。
