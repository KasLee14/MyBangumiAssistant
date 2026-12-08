/**
 * get_relations 的上游 API 事实
 *
 * 职责：声明作品与人物六类关联列表的端点、入参与出参示例。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const relationsApi: ToolApiView = {
  origin: 'https://api.bgm.tv',
  auth: '匿名公开',
  variants: [
    {
      key: 'subject · relations',
      label: '关联作品',
      method: 'GET',
      path: '/v0/subjects/{id}/subjects',
      resultKind: 'subject_relations',
      query: [],
      body: [],
      params: [
        { name: 'source_id', type: 'integer', required: true, description: '作品 ID' },
        {
          name: 'filter_role',
          type: 'string',
          required: false,
          description: '按关系过滤，例如「续集」；宿主在内存里过滤'
        },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '每页条数 1–100，默认 30；宿主本地切片'
        },
        { name: 'offset', type: 'integer', required: false, description: '分页偏移量，默认 0' }
      ],
      requestExample: `GET /v0/subjects/1424/subjects`,
      responseExample: `{
  "kind": "subject_relations",
  "subjectId": 1424,
  "data": [
    {
      "id": 1425,
      "type": 2,
      "typeLabel": "动画",
      "name": "けいおん!!",
      "nameCn": "轻音少女 第二季",
      "relation": "续集",
      "url": "https://bgm.tv/subject/1425"
    }
  ],
  "page": {
    "total": 1,
    "limit": 30,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.subject_relations.site, { subjectId: 1424 }),
      pageNote: '详情页的关联 tab；filter_role 在页面上没有同名参数'
    },
    {
      key: 'subject · characters',
      label: '角色与声优',
      method: 'GET',
      path: '/v0/subjects/{id}/characters',
      resultKind: 'subject_characters',
      query: [],
      body: [],
      params: [
        { name: 'source_id', type: 'integer', required: true, description: '作品 ID' },
        {
          name: 'filter_role',
          type: 'string',
          required: false,
          description: '按角色定位过滤，例如「主角」；宿主在内存里过滤'
        },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '每页条数 1–100，默认 30；宿主本地切片'
        },
        { name: 'offset', type: 'integer', required: false, description: '分页偏移量，默认 0' }
      ],
      requestExample: `GET /v0/subjects/1424/characters`,
      responseExample: `{
  "kind": "subject_characters",
  "subjectId": 1424,
  "data": [
    {
      "id": 12345,
      "name": "平沢唯",
      "type": 1,
      "relation": "主角",
      "image": "https://lain.bgm.tv/pic/crt/l/…jpg",
      "actors": [
        {
          "id": 13565,
          "name": "豊崎愛生",
          "type": 1,
          "typeLabel": "个人",
          "career": ["seiyu"],
          "url": "https://bgm.tv/person/13565"
        }
      ],
      "url": "https://bgm.tv/character/12345"
    }
  ],
  "page": {
    "total": 1,
    "limit": 30,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.subject_characters.site, { subjectId: 1424 }),
      pageNote: '详情页的角色 tab'
    },
    {
      key: 'subject · persons',
      label: '制作人员',
      method: 'GET',
      path: '/v0/subjects/{id}/persons',
      resultKind: 'subject_persons',
      query: [],
      body: [],
      params: [
        { name: 'source_id', type: 'integer', required: true, description: '作品 ID' },
        {
          name: 'filter_role',
          type: 'string',
          required: false,
          description: '按职位过滤，例如「导演」「动画制作」；宿主在内存里过滤'
        },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '每页条数 1–100，默认 30；宿主本地切片'
        },
        { name: 'offset', type: 'integer', required: false, description: '分页偏移量，默认 0' }
      ],
      requestExample: `GET /v0/subjects/1424/persons`,
      responseExample: `{
  "kind": "subject_persons",
  "subjectId": 1424,
  "data": [
    {
      "id": 1234,
      "name": "山田尚子",
      "type": 1,
      "typeLabel": "个人",
      "career": ["director"],
      "relation": "导演",
      "image": "https://lain.bgm.tv/pic/crt/l/…jpg",
      "url": "https://bgm.tv/person/1234",
      "eps": "全 13 话"
    }
  ],
  "page": {
    "total": 1,
    "limit": 30,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.subject_persons.site, { subjectId: 1424 }),
      pageNote: '详情页的制作人员 tab'
    },
    {
      key: 'subject · episodes',
      label: '章节列表',
      method: 'GET',
      path: '/v0/episodes',
      resultKind: 'episodes',
      query: ['subject_id', 'type', 'limit', 'offset'],
      body: [],
      params: [
        {
          name: 'source_id',
          type: 'integer',
          required: true,
          description: '作品 ID，作为 subject_id 传给上游'
        },
        {
          name: 'episode_type',
          type: 'enum',
          required: false,
          description: '0 正片 · 1 SP · 2 OP · 3 ED · 4 预告 · 5 MAD · 6 其他'
        },
        { name: 'limit', type: 'integer', required: false, description: '每页条数 1–100，默认 30' },
        { name: 'offset', type: 'integer', required: false, description: '分页偏移量，默认 0' }
      ],
      requestExample: `GET /v0/episodes?subject_id=1424&type=0&limit=30&offset=0`,
      responseExample: `{
  "kind": "episodes",
  "subjectId": 1424,
  "data": [
    {
      "id": 1024,
      "subjectId": 1424,
      "episodeType": 0,
      "episodeTypeLabel": "正片",
      "sort": 1,
      "ep": 1,
      "name": "…",
      "nameCn": "…",
      "airDate": "2009-04-03",
      "duration": "24m",
      "commentCount": 12,
      "url": "https://bgm.tv/ep/1024"
    }
  ],
  "page": {
    "total": 13,
    "limit": 30,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.episodes.site, { subjectId: 1424 }),
      pageNote: '详情页的章节 tab；episode_type 对应页面上的章节类型筛选'
    },
    {
      key: 'person · subjects',
      label: '参与作品',
      method: 'GET',
      path: '/v0/persons/{id}/subjects',
      resultKind: 'person_subjects',
      query: [],
      body: [],
      params: [
        { name: 'source_id', type: 'integer', required: true, description: '人物 ID' },
        {
          name: 'subject_type',
          type: 'enum',
          required: false,
          description: '按作品类型过滤 1/2/3/4/6'
        },
        {
          name: 'filter_role',
          type: 'string',
          required: false,
          description: '按职位过滤，例如「导演」；宿主在内存里过滤'
        },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '每页条数 1–100，默认 30；宿主本地切片'
        },
        { name: 'offset', type: 'integer', required: false, description: '分页偏移量，默认 0' }
      ],
      requestExample: `GET /v0/persons/13565/subjects`,
      responseExample: `{
  "kind": "person_subjects",
  "personId": 13565,
  "data": [
    {
      "id": 1424,
      "type": 2,
      "typeLabel": "动画",
      "name": "けいおん!",
      "nameCn": "轻音少女",
      "staff": "配音",
      "url": "https://bgm.tv/subject/1424"
    }
  ],
  "page": {
    "total": 1,
    "limit": 30,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.person_subjects.site, { personId: 13565 }),
      pageNote: '参与作品页'
    },
    {
      key: 'person · characters',
      label: '配音角色',
      method: 'GET',
      path: '/v0/persons/{id}/characters',
      resultKind: 'person_characters',
      query: [],
      body: [],
      params: [
        { name: 'source_id', type: 'integer', required: true, description: '人物 ID' },
        {
          name: 'subject_type',
          type: 'enum',
          required: false,
          description: '按作品类型过滤 1/2/3/4/6'
        },
        {
          name: 'filter_role',
          type: 'string',
          required: false,
          description: '按职位过滤；宿主在内存里过滤'
        },
        {
          name: 'limit',
          type: 'integer',
          required: false,
          description: '每页条数 1–100，默认 30；宿主本地切片'
        },
        { name: 'offset', type: 'integer', required: false, description: '分页偏移量，默认 0' }
      ],
      requestExample: `GET /v0/persons/13565/characters`,
      responseExample: `{
  "kind": "person_characters",
  "personId": 13565,
  "data": [
    {
      "character": {
        "id": 12345,
        "name": "平沢唯",
        "type": 1,
        "image": "https://lain.bgm.tv/pic/crt/l/…jpg",
        "url": "https://bgm.tv/character/12345"
      },
      "subject": {
        "id": 1424,
        "type": 2,
        "typeLabel": "动画",
        "name": "けいおん!",
        "nameCn": "轻音少女",
        "url": "https://bgm.tv/subject/1424"
      },
      "staff": "主演"
    }
  ],
  "page": {
    "total": 1,
    "limit": 30,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": false,
    "totalKind": "exact"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.person_characters.site, { personId: 13565 }),
      pageNote: '配音角色页'
    }
  ]
};
