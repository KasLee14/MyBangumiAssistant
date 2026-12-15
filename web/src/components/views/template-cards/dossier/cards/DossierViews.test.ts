/**
 * 档案视图投影断言
 *
 * 职责：断言人物与角色详情载荷到档案参数的投影、资料上限与去重。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { CharacterDetails, PersonDetails, ToolResultKind, ToolResultOf } from '@bgm/contract';

import type { DossierTemplateProps } from '../types';
import { CharacterDetail } from './CharacterDetail';
import { PersonDetail } from './PersonDetail';

/** 构造人物详情 */
function personOf(overrides: Partial<PersonDetails> = {}): PersonDetails {
  return {
    id: 13565,
    name: '麻倉もも',
    type: 1,
    typeLabel: '个人',
    career: ['artist', 'seiyu'],
    image: 'https://lain.bgm.tv/pic/crt/l/1.jpg',
    url: 'https://bgm.tv/person/13565',
    bio: { gender: 'female', bloodType: null, birthYear: 1994, birthMonth: 6, birthDay: 25 },
    stats: { comments: 39, collects: 181 },
    summary: '人物简介',
    summaryTruncated: false,
    infobox: [
      { key: '简体中文名', value: '麻仓桃' },
      { key: '性别', value: '女（资料）' }
    ],
    ...overrides
  };
}

/** 构造角色详情 */
function characterOf(overrides: Partial<CharacterDetails> = {}): CharacterDetails {
  return {
    id: 12345,
    name: '沖田総司',
    type: 1,
    typeLabel: '角色',
    image: 'https://lain.bgm.tv/pic/crt/l/2.jpg',
    url: 'https://bgm.tv/character/12345',
    bio: { gender: 'male', bloodType: null, birthYear: 1842, birthMonth: null, birthDay: 8 },
    stats: { comments: 8, collects: 58 },
    summary: '角色简介',
    summaryTruncated: false,
    infobox: [
      { key: '简体中文名', value: '冲田总司' },
      { key: '性别', value: '男（资料）' }
    ],
    ...overrides
  };
}

/** 取模板参数 */
function propsOf<K extends ToolResultKind>(
  view: (props: { data: ToolResultOf<K> }) => unknown,
  data: ToolResultOf<K>
): DossierTemplateProps {
  return (view({ data }) as ReactElement<DossierTemplateProps>).props;
}

describe('档案视图入口', () => {
  it.each([
    {
      name: '人物详情',
      run: () => {
        const payload: ToolResultOf<'person_details'> = {
          kind: 'person_details',
          included: ['summary', 'infobox'],
          data: personOf()
        };
        return {
          payload,
          props: propsOf(PersonDetail, payload),
          expectedName: '麻倉もも',
          expectedImage: 'https://lain.bgm.tv/pic/crt/l/1.jpg',
          expectedUrl: 'https://bgm.tv/person/13565',
          expectedCollects: '181 人收藏',
          expectedFacts: { lead: '艺术家 · 声优', kind: '个人' },
          expectedRows: [
            ['简体中文名', '麻仓桃'],
            ['性别', '女（资料）'],
            ['生日', '1994 / 6 / 25']
          ],
          expectedSummary: { text: '人物简介', note: null }
        };
      }
    },
    {
      name: '角色详情',
      run: () => {
        const payload: ToolResultOf<'character_details'> = {
          kind: 'character_details',
          included: ['summary', 'infobox'],
          data: characterOf()
        };
        return {
          payload,
          props: propsOf(CharacterDetail, payload),
          expectedName: '沖田総司',
          expectedImage: 'https://lain.bgm.tv/pic/crt/l/2.jpg',
          expectedUrl: 'https://bgm.tv/character/12345',
          expectedCollects: '58 人收藏',
          expectedFacts: { lead: '角色', kind: null },
          expectedRows: [
            ['简体中文名', '冲田总司'],
            ['性别', '男（资料）'],
            ['生日', '1842 / 8']
          ],
          expectedSummary: { text: '角色简介', note: null }
        };
      }
    }
  ])('$name：共用资料去重、事实行与页脚引用', ({ run }) => {
    const out = run();
    expect(out.props.name).toBe(out.expectedName);
    expect(out.props.image).toBe(out.expectedImage);
    expect(out.props.url).toBe(out.expectedUrl);
    expect(out.props.collects).toBe(out.expectedCollects);
    expect(out.props.facts).toStrictEqual(out.expectedFacts);
    expect(out.props.rows).toStrictEqual(out.expectedRows);
    expect(out.props.summary).toStrictEqual(out.expectedSummary);
    expect(out.props.footer?.data).toBe(out.payload);
  });

  it('infobox 超过 10 条截断，bio 全缺不追加空行，stats 缺失折成 null', () => {
    const infobox = Array.from({ length: 12 }, (_, idx) => ({
      key: `字段 ${idx + 1}`,
      value: `值 ${idx + 1}`
    }));
    const payload: ToolResultOf<'person_details'> = {
      kind: 'person_details',
      included: [],
      data: personOf({
        career: [],
        type: 99,
        stats: null,
        summary: '',
        bio: { gender: null, bloodType: null, birthYear: null, birthMonth: null, birthDay: null },
        infobox
      })
    };
    const props = propsOf(PersonDetail, payload);
    expect(props.collects).toBeNull();
    expect(props.facts).toStrictEqual({ lead: null, kind: null });
    expect(props.rows).toHaveLength(10);
    expect(props.rows[9]).toStrictEqual(['字段 10', '值 10']);
    expect(props.summary).toBeNull();
  });

  it('人物无职业时只出类型事实，角色类型标签优先于枚举', () => {
    const person = propsOf(PersonDetail, {
      kind: 'person_details',
      included: [],
      data: personOf({ career: [], type: 2, typeLabel: '公司' })
    });
    expect(person.facts).toStrictEqual({ lead: null, kind: '公司' });

    const character = propsOf(CharacterDetail, {
      kind: 'character_details',
      included: [],
      data: characterOf({ type: 2, typeLabel: '自定义类型' })
    });
    expect(character.facts).toStrictEqual({ lead: '自定义类型', kind: null });
  });

  it('收藏数为 null 时兜底 0 人收藏，截断简介带总字数或未知，角色 typeLabel 缺省回退枚举', () => {
    const personProps = propsOf(PersonDetail, {
      kind: 'person_details',
      included: ['summary'],
      data: personOf({
        stats: { comments: 0, collects: null },
        summary: '长简介',
        summaryTruncated: true
      })
    });
    expect(personProps.collects).toBe('0 人收藏');
    expect(personProps.summary).toStrictEqual({
      text: '长简介',
      note: '已截断（原文 未知 字）'
    });

    const charProps = propsOf(CharacterDetail, {
      kind: 'character_details',
      included: ['summary'],
      data: characterOf({
        type: 2,
        typeLabel: null,
        summary: '角色长简介',
        summaryTruncated: true,
        summaryTotalChars: 420
      })
    });
    expect(charProps.facts).toStrictEqual({ lead: '机体', kind: null });
    expect(charProps.summary).toStrictEqual({
      text: '角色长简介',
      note: '已截断（原文 420 字）'
    });
  });
});
