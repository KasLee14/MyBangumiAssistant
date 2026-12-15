/**
 * 章节列表投影断言
 *
 * 职责：断言章节载荷到章节格参数的投影与类型分组回退。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { Episode, ToolResultOf } from '@bgm/contract';

import type { EpisodeGridTemplateProps } from '../types';
import { Episodes } from './Episodes';

/** 构造一条章节数据 */
function episodeOf(id: number, overrides: Partial<Episode> = {}): Episode {
  return {
    id,
    subjectId: 1424,
    episodeType: 0,
    episodeTypeLabel: '正片',
    sort: id,
    ep: id,
    name: `Episode ${id}`,
    nameCn: `第 ${id} 话中文`,
    airDate: '2009-04-02',
    duration: '24m',
    durationSeconds: 1440,
    disc: 0,
    commentCount: 10,
    url: `https://bgm.tv/ep/${id}`,
    ...overrides
  };
}

/** 拼一份章节列表载荷 */
function payloadOf(data: readonly Episode[]): ToolResultOf<'episodes'> {
  return {
    kind: 'episodes',
    subjectId: 1424,
    data: [...data],
    page: {
      total: data.length,
      limit: 100,
      offset: 0,
      returnedCount: data.length,
      nextOffset: null,
      hasMore: false,
      complete: true
    }
  };
}

/** 取模板参数 */
function propsOf(data: readonly Episode[]): EpisodeGridTemplateProps {
  return (Episodes({ data: payloadOf(data) }) as ReactElement<EpisodeGridTemplateProps>).props;
}

describe('章节列表 → 章节格参数', () => {
  it('七字段投影与分组标签回退枚举', () => {
    const props = propsOf([
      episodeOf(1, { episodeType: 0, episodeTypeLabel: '自定义标签' }),
      episodeOf(2, { episodeType: 1, episodeTypeLabel: '' }),
      episodeOf(3, { episodeType: 2, episodeTypeLabel: null, ep: null, sort: 5.5, url: null }),
      episodeOf(4, {
        id: null,
        episodeType: 99,
        episodeTypeLabel: null,
        ep: null,
        nameCn: '',
        sort: null
      })
    ]);
    expect(props.items).toStrictEqual([
      {
        id: 1,
        name: 'Episode 1',
        nameCn: '第 1 话中文',
        ep: 1,
        sort: 1,
        group: '自定义标签',
        url: 'https://bgm.tv/ep/1'
      },
      {
        id: 2,
        name: 'Episode 2',
        nameCn: '第 2 话中文',
        ep: 2,
        sort: 2,
        group: 'SP',
        url: 'https://bgm.tv/ep/2'
      },
      {
        id: 3,
        name: 'Episode 3',
        nameCn: '第 3 话中文',
        ep: null,
        sort: 5.5,
        group: 'OP',
        url: null
      },
      {
        id: null,
        name: 'Episode 4',
        nameCn: '',
        ep: null,
        sort: null,
        group: null,
        url: 'https://bgm.tv/ep/4'
      }
    ]);
  });

  it('0 集原样透传，空数组与页脚原样传递', () => {
    const zero = propsOf([episodeOf(0, { ep: 0, sort: 0 })]);
    expect(zero.items[0]?.ep).toBe(0);
    expect(zero.items[0]?.sort).toBe(0);

    const payload = payloadOf([]);
    const emptyView = Episodes({ data: payload }) as ReactElement<EpisodeGridTemplateProps>;
    expect(emptyView.props.items).toStrictEqual([]);
    expect(emptyView.props.footer?.data).toBe(payload);
  });
});
