/**
 * browse 的上游 API 事实
 *
 * 职责：声明每日放送与分类浏览两种模式的端点、入参与出参示例。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const browseApi: ToolApiView = {
  origin: 'https://api.bgm.tv',
  auth: '匿名公开',
  variants: [
    {
      key: 'mode=calendar',
      label: '每日放送',
      method: 'GET',
      path: '/calendar',
      resultKind: 'calendar',
      query: [],
      body: [],
      params: [
        {
          name: 'weekday',
          type: 'integer',
          required: false,
          description: '星期几 1–7；宿主取回整周后在内存里过滤'
        },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '每天最多条数；宿主取回整周后截断'
        }
      ],
      requestExample: `GET /calendar`,
      responseExample: `{
  "kind": "calendar",
  "asOf": "2026-11-30T12:00:00.000Z",
  "season": "2026 年秋季",
  "airDateRange": { "min": "2026-10-01", "max": "2026-12-25" },
  "days": [
    {
      "weekday": { "id": 7, "cn": "星期日", "ja": "日曜日", "en": "Sun" },
      "total": 12,
      "returnedCount": 2,
      "truncated": true,
      "subjects": [
        {
          "id": 400602,
          "name": "…",
          "nameCn": "…",
          "score": 7.2,
          "url": "https://bgm.tv/subject/400602"
        }
      ]
    }
  ]
}`,
      pageUrl: renderSitePage(RESULT_SPECS.calendar.site, {}),
      pageNote: '整页对应；weekday 与 limit 是宿主侧过滤与截断，不是请求参数'
    },
    {
      key: 'mode=catalog',
      label: '分类浏览',
      method: 'GET',
      path: '/v0/subjects',
      resultKind: 'subject_browse',
      query: ['type', 'cat', 'series', 'platform', 'sort', 'year', 'month', 'limit', 'offset'],
      body: [],
      params: [
        {
          name: 'subject_type',
          type: 'enum',
          required: true,
          description: '1 书籍 · 2 动画 · 3 音乐 · 4 游戏 · 6 三次元'
        },
        {
          name: 'cat',
          type: 'integer',
          required: false,
          description:
            '分类：书籍 1001 漫画 / 1002 小说 / 1003 画集；动画 1 TV / 2 OVA / 3 剧场版 / 5 WEB'
        },
        { name: 'series', type: 'boolean', required: false, description: '仅书籍：只看系列主条目' },
        {
          name: 'platform',
          type: 'string',
          required: false,
          description: '仅游戏：平台，例如 PC / Switch / PS5'
        },
        {
          name: 'sort',
          type: 'enum',
          required: false,
          description: 'date 日期 · rank 排名（默认）'
        },
        { name: 'year', type: 'integer', required: false, description: '年份 1800–2200' },
        {
          name: 'month',
          type: 'integer',
          required: false,
          description: '月份 1–12；必须与 year 一起给'
        },
        { name: 'limit', type: 'integer', required: false, description: '每页条数 1–50，默认 20' },
        {
          name: 'offset',
          type: 'integer',
          required: false,
          description: '分页偏移量 0–10000，默认 0'
        }
      ],
      requestExample: `GET /v0/subjects?type=2&cat=1&sort=rank&year=2024&month=4&limit=20&offset=0`,
      responseExample: `{
  "kind": "subject_browse",
  "visibility": "public_sfw",
  "data": [
    {
      "id": 400602,
      "type": 2,
      "typeLabel": "动画",
      "name": "…",
      "nameCn": "…",
      "date": "2024-04-07",
      "score": 7.2,
      "rank": 456,
      "ratingCount": 2345,
      "image": "https://lain.bgm.tv/pic/cover/l/…jpg",
      "url": "https://bgm.tv/subject/400602"
    }
  ],
  "page": {
    "total": 1200,
    "limit": 20,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": 1,
    "hasMore": true,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.subject_browse.site, {
        typePath: 'anime',
        year: '2024'
      }),
      pageNote: '分类浏览页；type 1/2/3/4/6 对应 /book /anime /music /game /real'
    }
  ]
};
