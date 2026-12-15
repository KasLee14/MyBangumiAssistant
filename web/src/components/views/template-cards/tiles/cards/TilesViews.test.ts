/**
 * 头像砖视图投影断言
 *
 * 职责：断言人物与角色搜索载荷到头像砖参数的投影与回退一致。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { CharacterSummary, PersonSummary, ToolResultKind, ToolResultOf } from '@bgm/contract';

import type { TilesTemplateProps } from '../types';
import { CharacterSearch } from './CharacterSearch';
import { PersonSearch } from './PersonSearch';

/** 分页元信息 */
function pageOf(count: number) {
  return {
    total: count,
    limit: 8,
    offset: 0,
    returnedCount: count,
    nextOffset: null,
    hasMore: false,
    complete: true
  };
}

/** 构造人物摘要 */
function personOf(id: number, overrides: Partial<PersonSummary> = {}): PersonSummary {
  return {
    id,
    name: `人物 ${id}`,
    type: 1,
    typeLabel: '个人',
    career: ['seiyu', 'artist'],
    image: `https://lain.bgm.tv/pic/crt/l/${id}.jpg`,
    url: `https://bgm.tv/person/${id}`,
    ...overrides
  };
}

/** 构造角色摘要 */
function characterOf(id: number, overrides: Partial<CharacterSummary> = {}): CharacterSummary {
  return {
    id,
    name: `角色 ${id}`,
    type: 1,
    typeLabel: '角色',
    image: `https://lain.bgm.tv/pic/crt/l/${id}.jpg`,
    url: `https://bgm.tv/character/${id}`,
    ...overrides
  };
}

/** 调一次视图，取模板参数 */
function propsOf<K extends ToolResultKind>(
  view: (props: { data: ToolResultOf<K> }) => unknown,
  data: ToolResultOf<K>
): TilesTemplateProps {
  return (view({ data }) as ReactElement<TilesTemplateProps>).props;
}

describe('头像砖视图入口', () => {
  it.each([
    {
      name: '人物搜索',
      make: (empty: boolean) => {
        const withoutImage = personOf(2, { career: [], type: 2, url: null });
        delete withoutImage.image;
        const withoutCareer = personOf(3, { id: null, type: 99 });
        delete withoutCareer.career;
        const data = empty ? [] : [personOf(1), withoutImage, withoutCareer];
        const payload: ToolResultOf<'person_search'> = {
          kind: 'person_search',
          data,
          page: pageOf(data.length)
        };
        return {
          payload,
          props: propsOf(PersonSearch, payload),
          expected: [
            {
              id: 1,
              name: '人物 1',
              image: 'https://lain.bgm.tv/pic/crt/l/1.jpg',
              url: 'https://bgm.tv/person/1',
              meta: '声优 · 艺术家'
            },
            {
              id: 2,
              name: '人物 2',
              image: undefined,
              url: null,
              meta: '公司'
            },
            {
              id: null,
              name: '人物 3',
              image: 'https://lain.bgm.tv/pic/crt/l/3.jpg',
              url: 'https://bgm.tv/person/3',
              meta: null
            }
          ]
        };
      }
    },
    {
      name: '角色搜索',
      make: (empty: boolean) => {
        const withoutImage = characterOf(2, { typeLabel: '', type: 2, url: null });
        delete withoutImage.image;
        const data = empty
          ? []
          : [characterOf(1), withoutImage, characterOf(3, { id: null, typeLabel: null, type: 99 })];
        const payload: ToolResultOf<'character_search'> = {
          kind: 'character_search',
          visibility: 'public_sfw',
          data,
          page: pageOf(data.length)
        };
        return {
          payload,
          props: propsOf(CharacterSearch, payload),
          expected: [
            {
              id: 1,
              name: '角色 1',
              image: 'https://lain.bgm.tv/pic/crt/l/1.jpg',
              url: 'https://bgm.tv/character/1',
              meta: '角色'
            },
            {
              id: 2,
              name: '角色 2',
              image: undefined,
              url: null,
              meta: '机体'
            },
            {
              id: null,
              name: '角色 3',
              image: 'https://lain.bgm.tv/pic/crt/l/3.jpg',
              url: 'https://bgm.tv/character/3',
              meta: null
            }
          ]
        };
      }
    }
  ])('$name：投影条目、空数组透传与页脚引用', ({ make }) => {
    const filled = make(false);
    expect(filled.props.items).toStrictEqual(filled.expected);
    expect(filled.props.footer?.data).toBe(filled.payload);

    const empty = make(true);
    expect(empty.props.items).toStrictEqual([]);
    expect(empty.props.footer?.data).toBe(empty.payload);
  });

  it('人物搜索：未知职业枚举原样保留，空职业串被过滤', () => {
    const payload: ToolResultOf<'person_search'> = {
      kind: 'person_search',
      data: [personOf(9, { career: ['', 'actor', 'custom_role'] })],
      page: pageOf(1)
    };
    const props = propsOf(PersonSearch, payload);
    expect(props.items[0]?.meta).toBe('演员 · custom_role');
  });

  it('角色搜索：非空 typeLabel 优先于数字类型枚举', () => {
    const payload: ToolResultOf<'character_search'> = {
      kind: 'character_search',
      visibility: 'public_sfw',
      data: [characterOf(9, { type: 1, typeLabel: '自定义类型' })],
      page: pageOf(1)
    };
    const props = propsOf(CharacterSearch, payload);
    expect(props.items[0]?.meta).toBe('自定义类型');
  });
});
