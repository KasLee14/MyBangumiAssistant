/**
 * 视图角标与评分
 *
 * 职责：渲染类型标签、排名标签、评分数字、评分条与五星。
 * 边界：只取单个数值或枚举，缺失时返回 null，不写占位符。
 */
import type { CSSProperties, ReactNode } from 'react';
import { scoreText, subjectTypeText } from '../format';

/** 类型标签入参 */
export interface TypeTagProps {
  /** 作品类型数字 */
  type: number | null | undefined;
  /** 上游给的类型名 */
  label?: string | null | undefined;
}

/** 类型文本入参 */
export interface TypeTextProps {
  /** 作品类型数字 */
  type: number | null | undefined;
  /** 上游给的类型名 */
  label?: string | null | undefined;
}

/** 排名标签入参 */
export interface RankTagProps {
  /** 站内排名 */
  value: number | null | undefined;
}

/** 评分数字入参 */
export interface ScoreChipProps {
  /** 全站评分 */
  value: number | null | undefined;
  /** 是否放大字号 */
  strong?: boolean | undefined;
}

/** 评分条入参 */
export interface ScoreBarProps {
  /** 全站评分 */
  value: number | null | undefined;
}

/** 五星入参 */
export interface StarsProps {
  /** 十分制个人评分 */
  value: number | null | undefined;
}

/** 五颗星的星符 */
const STAR_GLYPHS = '★★★★★';

/** 类型标签：完整文案，无类型时返回 null */
export function TypeTag({ type, label }: TypeTagProps): ReactNode {
  const text = label === null || label === undefined || label === '' ? subjectTypeText(type) : label;
  if (text === null || text === '') return null;
  const key = typeof type === 'number' && Number.isFinite(type) ? type : null;
  return <span className="vTypeTag" data-type={key ?? undefined}>{text}</span>;
}

/** 类型文本：无类型时返回 null */
export function TypeText({ type, label }: TypeTextProps): ReactNode {
  if (typeof type !== 'number' || !Number.isFinite(type)) return null;
  const text = label === null || label === undefined || label === '' ? subjectTypeText(type) : label;
  if (text === null || text === '') return null;
  return <span className="vTypeText">{text}</span>;
}

/** 排名标签：0 或负数为未上榜 */
export function RankTag({ value }: RankTagProps): ReactNode {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return (
    <span className="vRankTag">
      <span className="vRankTagLabel">Rank</span>
      <span className="vRankTagNum">{value}</span>
    </span>
  );
}

/** 评分数字：缺失时返回 null */
export function ScoreChip({ value, strong }: ScoreChipProps): ReactNode {
  const shown = scoreText(value);
  if (shown === null) return null;
  return <span className="vScore" data-strong={strong === true ? '1' : undefined}>{shown}</span>;
}

/** 评分条：宽度按十分制折算 */
export function ScoreBar({ value }: ScoreBarProps): ReactNode {
  const shown = scoreText(value);
  if (shown === null) return null;
  const ratio = Math.max(0, Math.min(1, Number(shown) / 10));
  return (
    <span className="vScoreBar" aria-hidden="true">
      <span style={{ '--barW': `${(ratio * 100).toFixed(1)}%` } as CSSProperties} />
    </span>
  );
}

/** 五星：十分制折成五颗星，半星为一档 */
export function Stars({ value }: StarsProps): ReactNode {
  const shown = scoreText(value);
  if (shown === null) return null;
  const ratio = Math.max(0, Math.min(1, Number(shown) / 10));
  const label = `${shown} 分`;
  return (
    <span className="vStars" role="img" aria-label={label} title={label}>
      <span className="vStarsRow" aria-hidden="true">{STAR_GLYPHS}</span>
      <span
        className="vStarsRow vStarsFill"
        aria-hidden="true"
        style={{ '--starsW': `${(ratio * 100).toFixed(1)}%` } as CSSProperties}
      >
        {STAR_GLYPHS}
      </span>
    </span>
  );
}
