/**
 * 详情面板模板类型
 *
 * 职责：定义详情头部、区块与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */
import type { InfoboxItem } from '@bgm/contract';

import type { ViewFooter } from '../../parts/SiteLink';

/** 详情封面入参 */
export interface DetailMedia {
  /** 封面地址 */
  src?: string | undefined;
  /** 实体名称 */
  name: string;
}

/** 详情事实行 */
export interface DetailFacts {
  /** 类型标签 */
  tag?: { type: number | null; label?: string | null | undefined } | null | undefined;
  /** 元信息文本 */
  meta: readonly (string | null)[];
}

/** 详情评分 */
export interface DetailScore {
  /** 全站评分 */
  value: number | null;
  /** 评分人数 */
  count: number | null;
  /** 站内排名 */
  rank: number | null;
}

/** 收藏构成 */
export interface DetailCollectStats {
  /** 想看人数 */
  wish: number | null;
  /** 看过人数 */
  collect: number | null;
  /** 在看人数 */
  doing: number | null;
  /** 搁置人数 */
  onHold: number | null;
  /** 抛弃人数 */
  dropped: number | null;
}

/** 详情区块 */
export type DetailSection =
  | { kind: 'summary'; text: string; note?: string | null; emptyText?: string }
  | { kind: 'bars'; distribution: Record<string, number> | null | undefined }
  | {
      kind: 'kv';
      rows: readonly (readonly [string, InfoboxItem['value'] | null])[];
      title?: string;
    }
  | { kind: 'collect'; stats: DetailCollectStats | null };

/** 详情面板模板入参 */
export interface SubjectDetailTemplateProps {
  /** 封面 */
  media: DetailMedia;
  /** 实体名称 */
  name: string;
  /** 详情链接 */
  url: string | null;
  /** 事实行 */
  facts: DetailFacts;
  /** 评分块 */
  score: DetailScore;
  /** 主栏区块 */
  sections: readonly DetailSection[];
  /** 侧栏区块 */
  aside?: readonly DetailSection[] | undefined;
  /** 底部站点外链 */
  footer?: ViewFooter | undefined;
}
