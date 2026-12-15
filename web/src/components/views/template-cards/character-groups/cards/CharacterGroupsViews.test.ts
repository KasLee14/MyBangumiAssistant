/**
 * 角色分组视图投影断言
 *
 * 职责：断言作品角色与声优作品载荷到角色分组参数的投影差异。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type {
  PersonCharacter,
  SubjectCharacter,
  ToolResultKind,
  ToolResultOf
} from '@bgm/contract';

import type { CharacterGroupsTemplateProps } from '../types';
import { PersonCharacters } from './PersonCharacters';
import { SubjectCharacters } from './SubjectCharacters';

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

/** 构造作品关联角色 */
function subjectCharOf(id: number, overrides: Partial<SubjectCharacter> = {}): SubjectCharacter {
  return {
    id,
    name: `角色 ${id}`,
    type: 1,
    relation: '主角',
    image: `https://lain.bgm.tv/pic/crt/l/${id}.jpg`,
    url: `https://bgm.tv/character/${id}`,
    actors: [
      {
        id: 100 + id,
        name: `声优 ${id}`,
        type: 1,
        typeLabel: '个人',
        url: `https://bgm.tv/person/${100 + id}`
      }
    ],
    ...overrides
  };
}

/** 构造声优配音角色 */
function personCharOf(id: number, overrides: Partial<PersonCharacter> = {}): PersonCharacter {
  return {
    character: {
      id,
      name: `角色 ${id}`,
      type: 1,
      image: `https://lain.bgm.tv/pic/crt/l/${id}.jpg`,
      url: `https://bgm.tv/character/${id}`
    },
    subject: {
      id: 500 + id,
      type: 2,
      typeLabel: '动画',
      name: `原名 ${id}`,
      nameCn: `中文 ${id}`,
      url: `https://bgm.tv/subject/${500 + id}`
    },
    staff: '主角',
    ...overrides
  };
}

/** 调一次视图，取模板参数 */
function propsOf<K extends ToolResultKind>(
  view: (props: { data: ToolResultOf<K> }) => unknown,
  data: ToolResultOf<K>
): CharacterGroupsTemplateProps {
  return (view({ data }) as ReactElement<CharacterGroupsTemplateProps>).props;
}

describe('角色分组视图入口', () => {
  it.each([
    {
      name: '角色与声优',
      make: (empty: boolean) => {
        const withoutImage = subjectCharOf(2, {
          id: null,
          relation: null,
          url: null,
          actors: []
        });
        delete withoutImage.image;
        const data = empty
          ? []
          : [
              subjectCharOf(1, {
                actors: [
                  { id: 101, name: '声优 A', type: 1, typeLabel: null, url: null },
                  { id: 102, name: '', type: 1, typeLabel: null, url: null },
                  { id: 103, name: '声优 B', type: 1, typeLabel: null, url: null }
                ]
              }),
              withoutImage
            ];
        const payload: ToolResultOf<'subject_characters'> = {
          kind: 'subject_characters',
          subjectId: 10,
          data,
          page: pageOf(data.length)
        };
        const props = propsOf(SubjectCharacters, payload);
        return {
          payload,
          props,
          expectedItems: [
            {
              id: 1,
              name: '角色 1',
              image: 'https://lain.bgm.tv/pic/crt/l/1.jpg',
              url: 'https://bgm.tv/character/1',
              group: '主角',
              note: { kind: 'text', text: 'CV 声优 A / 声优 B' }
            },
            {
              id: null,
              name: '角色 2',
              image: undefined,
              url: null,
              group: null,
              note: null
            }
          ],
          expectedMinor: ['闲角', '其他']
        };
      }
    },
    {
      name: '配音角色',
      make: (empty: boolean) => {
        const data = empty
          ? []
          : [
              personCharOf(1),
              personCharOf(2, {
                character: { id: null, name: '角色 2', type: 1, url: null },
                subject: {
                  id: 502,
                  type: 1,
                  typeLabel: null,
                  name: '原名 2',
                  nameCn: '',
                  url: null
                },
                staff: null
              })
            ];
        const payload: ToolResultOf<'person_characters'> = {
          kind: 'person_characters',
          personId: 20,
          data,
          page: pageOf(data.length)
        };
        const props = propsOf(PersonCharacters, payload);
        return {
          payload,
          props,
          expectedItems: [
            {
              id: 1,
              name: '角色 1',
              image: 'https://lain.bgm.tv/pic/crt/l/1.jpg',
              url: 'https://bgm.tv/character/1',
              group: '主角',
              note: {
                kind: 'work',
                title: '中文 1',
                url: 'https://bgm.tv/subject/501',
                type: 2,
                typeLabel: '动画'
              }
            },
            {
              id: null,
              name: '角色 2',
              image: undefined,
              url: null,
              group: null,
              note: {
                kind: 'work',
                title: '原名 2',
                url: null,
                type: 1,
                typeLabel: null
              }
            }
          ],
          expectedMinor: undefined
        };
      }
    }
  ])('$name：条目投影、分组规则与页脚引用', ({ make }) => {
    const filled = make(false);
    expect(filled.props.items).toStrictEqual(filled.expectedItems);
    expect(filled.props.order).toStrictEqual(['主角', '配角', '闲角']);
    expect(filled.props.fallbackGroup).toBe('其他');
    expect(filled.props.minorGroups).toStrictEqual(filled.expectedMinor);
    expect(filled.props.footer?.data).toBe(filled.payload);

    const empty = make(true);
    expect(empty.props.items).toStrictEqual([]);
    expect(empty.props.footer?.data).toBe(empty.payload);
  });

  it('配音角色：作品中文名为 null 时回退原名', () => {
    const payload: ToolResultOf<'person_characters'> = {
      kind: 'person_characters',
      personId: 20,
      data: [
        personCharOf(3, {
          subject: {
            id: 503,
            type: 2,
            typeLabel: '动画',
            name: 'Original Title',
            nameCn: null,
            url: 'https://bgm.tv/subject/503'
          }
        })
      ],
      page: pageOf(1)
    };
    const props = propsOf(PersonCharacters, payload);
    expect(props.items[0]?.note).toStrictEqual({
      kind: 'work',
      title: 'Original Title',
      url: 'https://bgm.tv/subject/503',
      type: 2,
      typeLabel: '动画'
    });
  });
});
