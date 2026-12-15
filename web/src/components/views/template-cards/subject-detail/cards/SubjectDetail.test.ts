/**
 * 作品详情投影断言
 *
 * 职责：断言作品详情载荷到详情面板参数的投影、资料行顺序与优先级。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { SubjectDetails, ToolResultOf } from '@bgm/contract';

import type { SubjectDetailTemplateProps } from '../types';
import { SubjectDetail } from './SubjectDetail';

/** 构造一条齐全的作品详情 */
function detailsOf(overrides: Partial<SubjectDetails> = {}): SubjectDetails {
  return {
    id: 1424,
    type: 2,
    typeLabel: '动画',
    name: 'けいおん！',
    nameCn: '轻音少女',
    date: '2009-04-02',
    platform: 'TV',
    score: 8.3,
    rank: 101,
    ratingCount: 31569,
    totalEpisodes: 14,
    totalVolumes: 0,
    image: 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg',
    url: 'https://bgm.tv/subject/1424',
    series: false,
    nsfw: false,
    collectionStats: { wish: 10, collect: 20, doing: 5, onHold: 2, dropped: 1 },
    summary: '轻音部日常简介',
    summaryTruncated: true,
    summaryTotalChars: 800,
    infobox: [
      { key: '中文名', value: 'infobox 中文名' },
      { key: '话数', value: '99' },
      { key: '放送开始', value: '2009年4月2日' },
      { key: '原作', value: 'かきふらい' },
      { key: '导演', value: '山田尚子' },
      { key: '动画制作', value: '京都动画' },
      { key: '官方网站', value: 'http://www.tbs.co.jp/anime/k-on/' },
      { key: '多余键', value: '不应出现' }
    ],
    ratingDistribution: { '10': 5, '9': 3 },
    ...overrides
  };
}

/** 拼一份作品详情载荷 */
function payloadOf(data: SubjectDetails): ToolResultOf<'subject_details'> {
  return {
    kind: 'subject_details',
    included: ['summary', 'infobox', 'ratingDistribution'],
    data
  };
}

/** 取模板参数 */
function propsOf(data: SubjectDetails): SubjectDetailTemplateProps {
  return (SubjectDetail({ data: payloadOf(data) }) as ReactElement<SubjectDetailTemplateProps>)
    .props;
}

describe('作品详情 → 详情面板参数', () => {
  it('投影主栏与侧栏七个固定资料键，话数与放送开始优先顶层字段', () => {
    const payload = payloadOf(detailsOf());
    const props = (SubjectDetail({ data: payload }) as ReactElement<SubjectDetailTemplateProps>)
      .props;

    expect(props.media).toStrictEqual({
      src: 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg',
      name: 'けいおん！'
    });
    expect(props.name).toBe('けいおん！');
    expect(props.url).toBe('https://bgm.tv/subject/1424');
    expect(props.facts).toStrictEqual({
      tag: { type: 2, label: '动画' },
      meta: ['2009.04.02', '14 话']
    });
    expect(props.score).toStrictEqual({ value: 8.3, count: 31569, rank: 101 });
    expect(props.sections).toStrictEqual([
      {
        kind: 'summary',
        text: '轻音部日常简介',
        note: '已截断（原文 800 字）',
        emptyText: '暂无简介'
      },
      { kind: 'bars', distribution: { '10': 5, '9': 3 } }
    ]);
    expect(props.aside).toStrictEqual([
      {
        kind: 'kv',
        rows: [
          ['中文名', '轻音少女'],
          ['话数', '14 话'],
          ['放送开始', '2009.04.02'],
          ['原作', 'かきふらい'],
          ['导演', '山田尚子'],
          ['动画制作', '京都动画'],
          ['官方网站', 'http://www.tbs.co.jp/anime/k-on/']
        ]
      },
      {
        kind: 'collect',
        stats: { wish: 10, collect: 20, doing: 5, onHold: 2, dropped: 1 }
      }
    ]);
    expect(props.footer?.data).toBe(payload);
  });

  it('0 话与空日期回落 infobox，简介缺失与未知字数按规定投影', () => {
    const details = detailsOf({
      nameCn: '',
      date: null,
      totalEpisodes: 0,
      summary: null,
      summaryTruncated: true,
      collectionStats: null,
      ratingDistribution: null,
      score: 0,
      rank: 0
    });
    delete details.summaryTotalChars;
    const props = propsOf(details);

    expect(props.facts.meta).toStrictEqual([null, null]);
    expect(props.score).toStrictEqual({ value: 0, count: 31569, rank: 0 });
    expect(props.sections).toStrictEqual([
      {
        kind: 'summary',
        text: '',
        note: '已截断（原文 未知 字）',
        emptyText: '暂无简介'
      },
      { kind: 'bars', distribution: null }
    ]);
    expect(props.aside).toStrictEqual([
      {
        kind: 'kv',
        rows: [
          ['中文名', null],
          ['话数', '99'],
          ['放送开始', '2009年4月2日'],
          ['原作', 'かきふらい'],
          ['导演', '山田尚子'],
          ['动画制作', '京都动画'],
          ['官方网站', 'http://www.tbs.co.jp/anime/k-on/']
        ]
      },
      { kind: 'collect', stats: null }
    ]);
  });

  it('未截断且 infobox 缺失时资料行全为 null，不抛错', () => {
    const details = detailsOf({
      nameCn: null,
      date: null,
      totalEpisodes: null,
      summaryTruncated: false
    });
    delete details.infobox;
    const props = propsOf(details);
    expect(props.sections[0]).toStrictEqual({
      kind: 'summary',
      text: '轻音部日常简介',
      note: null,
      emptyText: '暂无简介'
    });
    expect(props.aside?.[0]).toStrictEqual({
      kind: 'kv',
      rows: [
        ['中文名', null],
        ['话数', null],
        ['放送开始', null],
        ['原作', null],
        ['导演', null],
        ['动画制作', null],
        ['官方网站', null]
      ]
    });
  });
});
