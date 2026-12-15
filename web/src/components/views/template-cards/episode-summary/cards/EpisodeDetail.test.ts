/**
 * 单集详情投影断言
 *
 * 职责：断言单集详情载荷到单集摘要参数的集号、时长与简介投影。
 * 边界：只比参数对象，不渲染模板。
 */
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import type { Episode, ToolResultOf } from '@bgm/contract';

import type { EpisodeSummaryTemplateProps } from '../types';
import { EpisodeDetail } from './EpisodeDetail';

/** 构造一条单集数据 */
function episodeOf(overrides: Partial<Episode> = {}): Episode {
  return {
    id: 1024,
    subjectId: 892,
    episodeType: 0,
    episodeTypeLabel: '正片',
    sort: 2,
    ep: 2,
    name: 'Episode Title',
    nameCn: '单集中文',
    airDate: '2009-01-19',
    duration: '24m',
    durationSeconds: 1440,
    disc: 0,
    commentCount: 4,
    url: 'https://bgm.tv/ep/1024',
    description: '单集简介正文',
    descriptionTruncated: false,
    ...overrides
  };
}

/** 拼一份单集详情载荷 */
function payloadOf(data: Episode): ToolResultOf<'episode_details'> {
  return { kind: 'episode_details', data };
}

/** 取模板参数 */
function propsOf(data: Episode): EpisodeSummaryTemplateProps {
  return (EpisodeDetail({ data: payloadOf(data) }) as ReactElement<EpisodeSummaryTemplateProps>)
    .props;
}

describe('单集详情 → 单集摘要参数', () => {
  it('投影集号、元信息、简介与页脚引用', () => {
    const payload = payloadOf(
      episodeOf({ descriptionTruncated: true, descriptionTotalChars: 350 })
    );
    const props = (EpisodeDetail({ data: payload }) as ReactElement<EpisodeSummaryTemplateProps>)
      .props;

    expect(props.number).toBe('第 2 话');
    expect(props.name).toBe('Episode Title');
    expect(props.nameCn).toBe('单集中文');
    expect(props.url).toBe('https://bgm.tv/ep/1024');
    expect(props.meta).toStrictEqual(['正片', '2009.01.19', '24 分钟', '4 条评论']);
    expect(props.summary).toStrictEqual({
      text: '单集简介正文',
      note: '已截断（原文 350 字）'
    });
    expect(props.footer?.data).toBe(payload);
  });

  it('集号按 ep → sort → episodeTypeLabel 回退，0 集保留第 0 话', () => {
    expect(propsOf(episodeOf({ ep: 0, sort: 5 })).number).toBe('第 0 话');
    expect(propsOf(episodeOf({ ep: null, sort: 5.5 })).number).toBe('第 5.5 话');
    expect(propsOf(episodeOf({ ep: null, sort: null, episodeTypeLabel: 'SP' })).number).toBe('SP');
    expect(propsOf(episodeOf({ ep: null, sort: null, episodeTypeLabel: null })).number).toBeNull();
  });

  it('时长按秒数四舍五入至少 1 分钟，秒数无效回落原始 duration', () => {
    expect(propsOf(episodeOf({ durationSeconds: 20 })).meta[2]).toBe('1 分钟');
    expect(propsOf(episodeOf({ durationSeconds: 0, duration: '23m30s' })).meta[2]).toBe('23m30s');
    expect(propsOf(episodeOf({ durationSeconds: null, duration: '' })).meta[2]).toBeNull();
  });

  it('0 条评论显示 0 条评论，缺失评论数与空简介折成 null', () => {
    const zero = propsOf(
      episodeOf({ commentCount: 0, description: '', nameCn: '', airDate: null })
    );
    expect(zero.nameCn).toBe('');
    expect(zero.meta).toStrictEqual(['正片', null, '24 分钟', '0 条评论']);
    expect(zero.summary).toBeNull();

    const missing = propsOf(
      episodeOf({
        commentCount: null,
        description: '保留正文',
        descriptionTruncated: true
      })
    );
    expect(missing.meta[3]).toBeNull();
    expect(missing.summary).toStrictEqual({
      text: '保留正文',
      note: '已截断（原文 未知 字）'
    });
  });
});
