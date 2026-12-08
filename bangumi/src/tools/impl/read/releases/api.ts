/**
 * search_releases 的上游 API 事实
 *
 * 职责：声明蜜柑搜索端点、入参与可回链页面。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const releasesApi: ToolApiView = {
  origin: 'https://mikanani.me',
  auth: '匿名公开 · 不登录、不写任何站内数据',
  variants: [
    {
      key: 'search',
      label: '关键词搜索',
      method: 'GET',
      path: '/Home/Search',
      resultKind: 'releases',
      query: ['searchstr'],
      body: [],
      params: [
        { name: 'query', type: 'string', required: true, description: '搜索关键词' },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '返回资源条数 1–50，默认 20'
        }
      ],
      requestExample: `GET /Home/Search?searchstr=%E8%91%AC%E9%80%81%E7%9A%84%E8%8A%99%E8%8E%89%E8%8E%B2`,
      responseExample: `{
  "kind": "releases",
  "query": "葬送的芙莉莲",
  "bangumis": [
    { "id": "3141", "title": "葬送的芙莉莲", "coverUrl": "/images/Bangumi/…jpg", "hasUpdate": true }
  ],
  "releases": [
    {
      "id": "8e4e8471b226e311",
      "title": "【喵萌奶茶屋】[葬送的芙莉莲 / Sousou no Frieren][29-38][BDRip][1080p][简日双语]",
      "subgroup": "喵萌奶茶屋",
      "size": "1.2GB",
      "pubDate": "2026-12-05 22:10",
      "torrentUrl": "/Download/20261205/…torrent",
      "episodeUrl": "https://mikanani.me/Home/Episode/8e4e8471b226e311"
    }
  ],
  "page": { "total": null, "limit": 20, "offset": 0, "returnedCount": 20, "nextOffset": null, "hasMore": false, "complete": true, "totalKind": "unknown" }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.releases.site, { sourceQuery: '葬送的芙莉莲' }),
      pageNote: '蜜柑搜索页没有分页参数，一次返回全部匹配资源；工具侧只取前 limit 条',
      note: '搜索按资源标题匹配；用 Bangumi 的 name_cn 搜不到时再试 name 或罗马音。'
    }
  ]
};
