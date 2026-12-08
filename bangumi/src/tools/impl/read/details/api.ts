/**
 * get_details 的上游 API 事实
 *
 * 职责：声明四种实体的详情端点、可选字段组与出参示例。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const detailsApi: ToolApiView = {
  origin: 'https://api.bgm.tv',
  auth: '匿名公开',
  variants: [
    {
      key: 'entity=subject',
      label: '作品详情',
      method: 'GET',
      path: '/v0/subjects/{id}',
      resultKind: 'subject_details',
      query: [],
      body: [],
      params: [
        { name: 'id', type: 'integer', required: true, description: 'Bangumi 作品 ID' },
        {
          name: 'include',
          type: 'enum[]',
          required: false,
          description: 'summary · infobox · tagStats · ratingDistribution；默认 summary'
        },
        {
          name: 'max_text_chars',
          type: 'integer',
          required: false,
          description: '简介最大字符数 100–10000，默认 1500'
        }
      ],
      requestExample: `GET /v0/subjects/1424`,
      responseExample: `{
  "kind": "subject_details",
  "included": ["summary", "infobox"],
  "data": {
    "id": 1424,
    "type": 2,
    "typeLabel": "动画",
    "name": "けいおん!",
    "nameCn": "轻音少女",
    "date": "2009-04-03",
    "platform": "TV",
    "score": 7.8,
    "rank": 123,
    "ratingCount": 12345,
    "totalEpisodes": 13,
    "image": "https://lain.bgm.tv/pic/cover/l/…jpg",
    "url": "https://bgm.tv/subject/1424",
    "series": false,
    "nsfw": false,
    "collectionStats": {
      "wish": 100,
      "collect": 2000,
      "doing": 50,
      "onHold": 30,
      "dropped": 20
    },
    "summary": "…",
    "infobox": [
      { "key": "中文名", "value": "轻音少女" }
    ]
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.subject_details.site, { data: { id: 1424 } }),
      pageNote: '详情页，一对一；URL 由宿主按 ID 生成'
    },
    {
      key: 'entity=person',
      label: '人物详情',
      method: 'GET',
      path: '/v0/persons/{id}',
      resultKind: 'person_details',
      query: [],
      body: [],
      params: [
        { name: 'id', type: 'integer', required: true, description: 'Bangumi 人物 ID' },
        {
          name: 'include',
          type: 'enum[]',
          required: false,
          description: 'summary · infobox；默认 summary'
        },
        {
          name: 'max_text_chars',
          type: 'integer',
          required: false,
          description: '简介最大字符数，默认 1500'
        }
      ],
      requestExample: `GET /v0/persons/13565`,
      responseExample: `{
  "kind": "person_details",
  "included": ["summary", "infobox"],
  "data": {
    "id": 13565,
    "name": "花澤香菜",
    "type": 1,
    "typeLabel": "个人",
    "career": ["seiyu"],
    "image": "https://lain.bgm.tv/pic/crt/l/…jpg",
    "url": "https://bgm.tv/person/13565",
    "bio": {
      "gender": "女",
      "bloodType": 1,
      "birthYear": 1989,
      "birthMonth": 2,
      "birthDay": 25
    },
    "stats": { "comments": 100, "collects": 5000 },
    "summary": "…",
    "infobox": [
      { "key": "出生地", "value": "日本" }
    ]
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.person_details.site, { data: { id: 13565 } }),
      pageNote: '详情页，一对一'
    },
    {
      key: 'entity=character',
      label: '角色详情',
      method: 'GET',
      path: '/v0/characters/{id}',
      resultKind: 'character_details',
      query: [],
      body: [],
      params: [
        { name: 'id', type: 'integer', required: true, description: 'Bangumi 角色 ID' },
        {
          name: 'include',
          type: 'enum[]',
          required: false,
          description: 'summary · infobox；默认 summary'
        },
        {
          name: 'max_text_chars',
          type: 'integer',
          required: false,
          description: '简介最大字符数，默认 1500'
        }
      ],
      requestExample: `GET /v0/characters/12345`,
      responseExample: `{
  "kind": "character_details",
  "included": ["summary"],
  "data": {
    "id": 12345,
    "name": "涼宮ハルヒ",
    "type": 1,
    "typeLabel": "角色",
    "image": "https://lain.bgm.tv/pic/crt/l/…jpg",
    "url": "https://bgm.tv/character/12345",
    "bio": {
      "gender": "女",
      "bloodType": 0,
      "birthYear": null,
      "birthMonth": null,
      "birthDay": null
    },
    "stats": { "comments": 80, "collects": 3000 },
    "summary": "…"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.character_details.site, { data: { id: 12345 } }),
      pageNote: '详情页，一对一'
    },
    {
      key: 'entity=episode',
      label: '单集详情',
      method: 'GET',
      path: '/v0/episodes/{id}',
      resultKind: 'episode_details',
      query: [],
      body: [],
      params: [
        { name: 'id', type: 'integer', required: true, description: 'Bangumi 章节 ID' },
        {
          name: 'include',
          type: 'enum[]',
          required: false,
          description: '只支持 summary（单集简介）或空数组'
        },
        {
          name: 'max_text_chars',
          type: 'integer',
          required: false,
          description: '简介最大字符数，默认 1500'
        }
      ],
      requestExample: `GET /v0/episodes/1024`,
      responseExample: `{
  "kind": "episode_details",
  "data": {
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
    "durationSeconds": 1440,
    "disc": 0,
    "commentCount": 12,
    "url": "https://bgm.tv/ep/1024",
    "description": "…"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.episode_details.site, { data: { id: 1024 } }),
      pageNote: '单集页，一对一'
    }
  ]
};
