/**
 * search 的上游 API 事实
 *
 * 职责：声明三种 target 的端点、入参、出参示例与可回链页面。
 * 边界：只描述上游，不含注册、执行与投影。
 */
import type { ToolApiView } from '@bgm/contract';
import { renderSitePage, RESULT_SPECS } from '@bgm/contract';

export const searchApi: ToolApiView = {
  origin: 'https://api.bgm.tv',
  auth: '匿名公开 · filter.nsfw=false',
  variants: [
    {
      key: 'target=subject',
      label: '作品搜索',
      method: 'POST',
      path: '/v0/search/subjects',
      resultKind: 'subject_search',
      query: ['limit', 'offset'],
      body: ['keyword', 'sort', 'filter'],
      params: [
        {
          name: 'keyword',
          type: 'string',
          required: true,
          description: '关键词；可为空，做纯条件筛选'
        },
        {
          name: 'subject_type',
          type: 'enum',
          required: false,
          description: '1 书籍 · 2 动画 · 3 音乐 · 4 游戏 · 6 三次元'
        },
        {
          name: 'sort',
          type: 'enum',
          required: false,
          description: 'match 相关度（默认）· heat 热度 · rank 排名 · score 评分'
        },
        {
          name: 'tags',
          type: 'string[]',
          required: false,
          description: '用户标签，最多 10 个，同时满足'
        },
        {
          name: 'meta_tags',
          type: 'string[]',
          required: false,
          description: '公共元标签，支持 -标签 排除'
        },
        { name: 'rating_min', type: 'number', required: false, description: '评分下限 0–10' },
        { name: 'rating_max', type: 'number', required: false, description: '评分上限 0–10' },
        { name: 'rating_count_min', type: 'integer', required: false, description: '评分人数下限' },
        { name: 'rating_count_max', type: 'integer', required: false, description: '评分人数上限' },
        { name: 'rank_min', type: 'integer', required: false, description: '站内排名下限，≥1' },
        { name: 'rank_max', type: 'integer', required: false, description: '站内排名上限' },
        {
          name: 'air_date_min',
          type: 'string',
          required: false,
          description: '放送/发售起始日期 YYYY-MM-DD'
        },
        {
          name: 'air_date_max',
          type: 'string',
          required: false,
          description: '放送/发售截止日期 YYYY-MM-DD'
        },
        { name: 'limit', type: 'integer', required: false, description: '每页条数 1–50，默认 20' },
        {
          name: 'offset',
          type: 'integer',
          required: false,
          description: '分页偏移量 0–10000，默认 0'
        }
      ],
      requestExample: `POST /v0/search/subjects?limit=20&offset=0

{
  "keyword": "轻音",
  "sort": "match",
  "filter": {
    "nsfw": false,
    "type": [2],
    "tag": ["校园", "音乐"],
    "rating": [">=8"],
    "air_date": [">=2009-01-01", "<=2009-12-31"]
  }
}`,
      responseExample: `{
  "kind": "subject_search",
  "visibility": "public_sfw",
  "data": [
    {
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
      "tags": ["校园", "音乐", "京都动画"],
      "url": "https://bgm.tv/subject/1424"
    }
  ],
  "page": {
    "total": 1000,
    "limit": 20,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": 1,
    "hasMore": true,
    "complete": false,
    "totalKind": "estimated"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.subject_search.site, { sourceQuery: '轻音', cat: '2' }),
      pageNote: '搜索结果页；cat 1/2/3/4/6 对应书籍/动画/音乐/游戏/三次元',
      note: '带 tags、rating、rank、air_date 或换排序时，站内没有准确对应页——只能给丢了条件的近似搜索页。'
    },
    {
      key: 'target=person',
      label: '人物搜索',
      method: 'POST',
      path: '/v0/search/persons',
      resultKind: 'person_search',
      query: ['limit', 'offset'],
      body: ['keyword', 'filter.career'],
      params: [
        { name: 'keyword', type: 'string', required: true, description: '非空关键词' },
        {
          name: 'career',
          type: 'enum[]',
          required: false,
          description: 'producer · mangaka · artist · seiyu · writer · illustrator · actor'
        },
        { name: 'limit', type: 'integer', required: false, description: '每页条数 1–50，默认 20' },
        {
          name: 'offset',
          type: 'integer',
          required: false,
          description: '分页偏移量 0–10000，默认 0'
        }
      ],
      requestExample: `POST /v0/search/persons?limit=20&offset=0

{
  "keyword": "花泽香菜",
  "filter": { "career": ["seiyu"] }
}`,
      responseExample: `{
  "kind": "person_search",
  "data": [
    {
      "id": 13565,
      "name": "花澤香菜",
      "type": 1,
      "typeLabel": "个人",
      "career": ["seiyu"],
      "image": "https://lain.bgm.tv/pic/crt/l/…jpg",
      "url": "https://bgm.tv/person/13565"
    }
  ],
  "page": {
    "total": 1,
    "limit": 20,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": true,
    "totalKind": "estimated"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.person_search.site, { sourceQuery: '花泽香菜' }),
      pageNote: 'cat=prsn；翻页用 page=N；career 在页面上没有对应参数'
    },
    {
      key: 'target=character',
      label: '角色搜索',
      method: 'POST',
      path: '/v0/search/characters',
      resultKind: 'character_search',
      query: ['limit', 'offset'],
      body: ['keyword', 'filter.nsfw'],
      params: [
        { name: 'keyword', type: 'string', required: true, description: '非空关键词' },
        { name: 'limit', type: 'integer', required: false, description: '每页条数 1–50，默认 20' },
        {
          name: 'offset',
          type: 'integer',
          required: false,
          description: '分页偏移量 0–10000，默认 0'
        }
      ],
      requestExample: `POST /v0/search/characters?limit=20&offset=0

{
  "keyword": "凉宫春日",
  "filter": { "nsfw": false }
}`,
      responseExample: `{
  "kind": "character_search",
  "visibility": "public_sfw",
  "data": [
    {
      "id": 12345,
      "name": "涼宮ハルヒ",
      "type": 1,
      "typeLabel": "角色",
      "image": "https://lain.bgm.tv/pic/crt/l/…jpg",
      "url": "https://bgm.tv/character/12345"
    }
  ],
  "page": {
    "total": 1,
    "limit": 20,
    "offset": 0,
    "returnedCount": 1,
    "nextOffset": null,
    "hasMore": false,
    "complete": true,
    "totalKind": "estimated"
  }
}`,
      pageUrl: renderSitePage(RESULT_SPECS.character_search.site, { sourceQuery: '凉宫春日' }),
      pageNote: 'cat=crt；翻页用 page=N'
    }
  ]
};
