/**
 * 回放数据
 *
 * 职责：用例依赖的合成上游响应，让工具执行不依赖网络。
 * 边界：只读数据；匹配与回放逻辑在 runner；数据为合成样本，不代表真实条目事实。
 */

/** 一条回放路由：路径前缀 + 状态码 + 正文。 */
export interface FixtureRoute {
  /** 上游路径；带子路径的请求按最长前缀匹配 */
  path: string;
  /** HTTP 状态码；缺省 200 */
  status?: number;
  /** JSON 正文 */
  body: unknown;
}

/** 一个作品摘要的原始形态：字段名与 Bangumi v0 一致 */
function subject(id: number, name: string, nameCn: string): Record<string, unknown> {
  return {
    id,
    type: 2,
    name,
    name_cn: nameCn,
    date: '2009-04-03',
    platform: 'TV',
    images: { large: `https://lain.bgm.tv/pic/cover/l/${id}.jpg` },
    rating: { score: 8.2, rank: 128, total: 12480 },
    tags: [
      { name: '音乐', count: 1820 },
      { name: '日常', count: 1640 }
    ],
    eps: 13,
    volumes: 0
  };
}

/** 合成上游响应：用例里的 `fixture` 引用这里的键 */
export const FIXTURES: Readonly<Record<string, readonly FixtureRoute[]>> = {
  'search-subject': [
    {
      path: '/v0/search/subjects',
      body: { data: [subject(1424, 'けいおん!', '轻音少女')], total: 1 }
    }
  ],
  'search-empty': [{ path: '/v0/search/subjects', body: { data: [], total: 0 } }],
  'browse-calendar': [
    {
      path: '/calendar',
      body: [
        {
          weekday: { id: 1, cn: '星期一', ja: '月曜日', en: 'Monday' },
          items: [subject(1424, 'けいおん!', '轻音少女'), subject(876, 'CLANNAD', '团子大家族')]
        }
      ]
    }
  ],
  'browse-empty': [{ path: '/v0/subjects', body: { data: [], total: 0 } }],
  'details-subject': [
    {
      path: '/v0/subjects/1424',
      body: {
        ...subject(1424, 'けいおん!', '轻音少女'),
        summary: '樱丘高中轻音部的日常。',
        collection: { wish: 1220, collect: 48210, doing: 3140, on_hold: 820, dropped: 410 },
        infobox: [{ key: '动画制作', value: '京都动画' }],
        series: false,
        nsfw: false
      }
    }
  ],
  'details-episode': [
    {
      path: '/v0/episodes/1',
      body: {
        id: 1,
        type: 0,
        name: '轻音部！',
        name_cn: '轻音部！',
        sort: 1,
        ep: 1,
        airdate: '2009-04-03',
        duration: '24m',
        subject_id: 1424,
        comment: 12
      }
    }
  ],
  'details-404': [
    {
      path: '/v0/subjects/99999999',
      status: 404,
      body: { title: 'Not Found', description: '资源不存在。' }
    }
  ],
  'relations-subjects': [
    {
      path: '/v0/subjects/1424/subjects',
      body: [{ ...subject(876, 'CLANNAD', '团子大家族'), relation: '续集' }]
    }
  ],
  'relations-characters': [
    {
      path: '/v0/subjects/1424/characters',
      body: [
        {
          id: 1,
          type: 1,
          name: '平泽唯',
          relation: '主角',
          images: { large: 'https://lain.bgm.tv/pic/crt/l/1.jpg' },
          actors: [
            {
              id: 1,
              type: 1,
              name: '丰崎爱生',
              images: { large: 'https://lain.bgm.tv/pic/crt/l/2.jpg' }
            }
          ]
        }
      ]
    }
  ],
  'comments-ok': [
    {
      path: '/p1/subjects/1424/comments',
      body: {
        data: [
          {
            id: 1,
            user: { id: 1, username: 'sai', nickname: 'Sai' },
            rate: 9,
            type: 2,
            comment: '分镜与配乐都很稳。',
            updatedAt: '2026-01-02T03:04:05Z'
          }
        ],
        total: 1
      }
    }
  ],
  'comments-empty': [{ path: '/p1/subjects/1424/comments', body: { data: [], total: 0 } }],
  'collections-ok': [
    {
      path: '/v0/users/sai/collections',
      body: {
        data: [
          {
            subject_id: 1424,
            type: 2,
            rate: 9,
            ep_status: 13,
            vol_status: 0,
            updated_at: '2026-01-02T03:04:05Z',
            comment: '喜欢的作品。',
            tags: ['音乐'],
            subject: subject(1424, 'けいおん!', '轻音少女')
          }
        ],
        total: 1
      }
    }
  ],
  'collections-empty': [{ path: '/v0/users/sai/collections', body: { data: [], total: 0 } }],
  'anibt-releases': [
    {
      path: '/v0/subjects/1424',
      body: subject(1424, 'けいおん!', '轻音少女')
    }
  ]
};
