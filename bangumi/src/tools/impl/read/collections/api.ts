/**
 * get_user_collections 的上游 API 事实
 *
 * 职责：声明公开收藏端点的入参、出参示例与可回链页面。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const collectionsApi: ToolApiView = {
  origin: 'https://api.bgm.tv',
  auth: '匿名公开 · 仅公开收藏',
  variants: [
    {
      key: 'user',
      label: '公开收藏',
      method: 'GET',
      path: '/v0/users/{username}/collections',
      resultKind: 'user_collections',
      query: ['subject_type', 'type', 'limit', 'offset'],
      body: [],
      params: [
        {
          name: 'username',
          type: 'string',
          required: false,
          description: '公开用户名或数字 UID；省略时用本机本人账号，匿名模式不支持 "-"'
        },
        {
          name: 'subject_type',
          type: 'enum',
          required: false,
          description: '1 书籍 · 2 动画 · 3 音乐 · 4 游戏 · 6 三次元'
        },
        {
          name: 'collection_type',
          type: 'enum',
          required: false,
          description: '1 想看 · 2 看过 · 3 在看 · 4 搁置 · 5 抛弃'
        },
        { name: 'limit', type: 'integer', required: false, description: '每页条数 1–50，默认 20' },
        {
          name: 'offset',
          type: 'integer',
          required: false,
          description: '分页偏移量 0–10000，默认 0'
        }
      ],
      requestExample: `GET /v0/users/sai/collections?subject_type=2&type=3&limit=20&offset=0`,
      responseExample: `{
  "kind": "user_collections",
  "visibility": "public",
  "username": "sai",
  "data": [
    {
      "subjectId": 1424,
      "subject": {
        "id": 1424,
        "type": 2,
        "typeLabel": "动画",
        "name": "けいおん!",
        "nameCn": "轻音少女",
        "url": "https://bgm.tv/subject/1424"
      },
      "collectionStatus": 2,
      "collectionStatusLabel": "看过/读过/听过/玩过",
      "personalRating": 8,
      "personalTags": ["校园"],
      "comment": "…",
      "epStatus": 13,
      "volStatus": 0,
      "updatedAt": "2026-11-01T12:00:00.000Z"
    }
  ],
  "page": {
    "total": 300,
    "limit": 20,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": 1,
    "hasMore": true,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.user_collections.site, { username: 'sai' }),
      pageNote: '用户收藏页；subject_type 与 type 大致对应页面上的类型与状态 tab'
    }
  ]
};
