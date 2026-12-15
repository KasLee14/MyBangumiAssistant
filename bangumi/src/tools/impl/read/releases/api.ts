/**
 * get_releases 的上游 API 事实
 *
 * 职责：声明 AniBT 资源端点、入参与可回链页面。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const releasesApi: ToolApiView = {
  origin: 'https://anibt.net',
  auth: '匿名公开 · 不登录、不写任何站内数据',
  variants: [
    {
      key: 'bgm',
      label: '按作品查资源',
      method: 'GET',
      path: '/api/anime/groups',
      resultKind: 'releases',
      query: ['bgmId'],
      body: [],
      params: [
        { name: 'bgmId', type: 'integer', required: true, description: 'Bangumi 条目 ID' },
        {
          name: 'episode',
          type: 'integer',
          required: false,
          description: '只返回指定集数'
        },
        {
          name: 'groupName',
          type: 'string',
          required: false,
          description: '优先字幕组；不排除其他版本'
        },
        {
          name: 'resolution',
          type: 'string',
          required: false,
          description: '优先分辨率；不排除其他版本'
        },
        {
          name: 'language',
          type: 'string',
          required: false,
          description: '优先字幕语言；不排除其他版本'
        },
        {
          name: 'subtitle',
          type: 'enum',
          required: false,
          description: '优先字幕类型 EXTERNAL/INTERNAL/EMBEDDED/NONE'
        },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '返回版本数 1–100，默认 30'
        }
      ],
      requestExample: `GET /api/anime/groups?bgmId=3141`,
      responseExample: `{
  "kind": "releases",
  "bgmId": 3141,
  "title": "葬送的芙莉莲",
  "name": "葬送のフリーレン",
  "nameCn": "葬送的芙莉莲",
  "image": null,
  "year": 2023,
  "state": "ok",
  "episode": 7,
  "releases": [
    {
      "releaseId": "r7-1080-chs",
      "title": "[星野] 葬送的芙莉莲 第 07 集 [1080p][简中][MKV]",
      "episode": "7",
      "episodeNumber": 7,
      "size": 713031680,
      "magnet": "magnet:?xt=urn:btih:…",
      "groupName": "星野",
      "resolution": "1080p",
      "subtitle": "INTERNAL",
      "language": "简中",
      "format": "MKV",
      "preferred": true,
      "publishedAt": 1790000000000
    }
  ],
  "groups": [{ "name": "星野", "slug": "hoshino", "count": 30 }],
  "resolutions": ["1080p"],
  "subtitles": ["INTERNAL"],
  "languages": ["简中"],
  "episodeRange": { "earliest": 1, "latest": 28 },
  "availableCount": 120,
  "versionCount": 4,
  "matchedCount": 2,
  "preferred": { "groupName": null, "resolution": "1080p", "language": "简中", "subtitle": null },
  "page": { "total": 4, "limit": 30, "offset": 0, "returnedCount": 4, "nextOffset": null, "hasMore": false, "complete": true, "totalKind": "exact" },
  "fetchedAt": 1790000000000
}`,
      pageUrl: renderSitePage(RESULT_SPECS.releases.site, { bgmId: 3141 }),
      pageNote: '资源按 Bangumi 条目 ID 查 AniBT；名称只用于展示，不再用关键词搜资源。',
      note: '每个字幕组只返回最近 30 条；无磁力链接的版本仍可下载，但卡片不显示复制动作。'
    }
  ]
};
