/**
 * get_subject_comments 的上游 API 事实
 *
 * 职责：声明 p1 评论端点的入参、出参示例与可回链页面。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const commentsApi: ToolApiView = {
  origin: 'https://next.bgm.tv',
  auth: '匿名公开',
  variants: [
    {
      key: 'subject',
      label: '作品评论',
      method: 'GET',
      path: '/p1/subjects/{id}/comments',
      resultKind: 'subject_comments',
      query: ['limit', 'offset'],
      body: [],
      params: [
        { name: 'subject_id', type: 'integer', required: true, description: 'Bangumi 作品 ID' },
        { name: 'limit', type: 'integer', required: false, description: '每页条数 1–20，默认 10' },
        { name: 'offset', type: 'integer', required: false, description: '分页偏移量，默认 0' },
        {
          name: 'max_comment_chars',
          type: 'integer',
          required: false,
          description: '单条评论最大字符数 50–2000，默认 400'
        }
      ],
      requestExample: `GET /p1/subjects/1424/comments?limit=10&offset=0`,
      responseExample: `{
  "kind": "subject_comments",
  "source": "next.bgm.tv/p1",
  "subjectId": 1424,
  "data": [
    {
      "id": 1001,
      "subjectId": 1424,
      "author": {
        "id": 1,
        "username": "sai",
        "nickname": "Sai",
        "avatar": "https://lain.bgm.tv/pic/user/l/000/00/00/1.jpg",
        "url": "https://bgm.tv/user/sai"
      },
      "rating": 8,
      "collectionStatus": 2,
      "collectionStatusLabel": "看过/读过/听过/玩过",
      "updatedAt": "2026-11-01T12:00:00.000Z",
      "comment": "…",
      "url": "https://bgm.tv/subject/1424/comments"
    }
  ],
  "page": {
    "total": 200,
    "limit": 10,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": 1,
    "hasMore": true,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.subject_comments.site, { subjectId: 1424 }),
      pageNote: '一对一；数据源是 p1 社区接口，页面是旧站渲染'
    }
  ]
};
