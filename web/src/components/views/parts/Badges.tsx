/**
 * 视图角标与评分
 *
 * 职责：渲染类型角标、类型文本、排名、评分数字与评分条。
 * 边界：只取单个数值或枚举，缺失时返回 null，不写占位符。
 */
import type { CSSProperties, ReactNode } from 'react';
import { scoreText, subjectTypeText } from '../format';

/** 作品类型简称 */
const SUBJECT_SHORT: Record<number, string> = { 1: '书', 2: '动', 3: '音', 4: '游', 6: '三' };

/** 类型角标入参 */
export interface TypeBadgeProps {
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

/** 排名角标入参 */
export interface RankChipProps {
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

/** 类型角标：无类型时返回 null */
export function TypeBadge({ type, label }: TypeBadgeProps): ReactNode {
  if (typeof type !== 'number' || !Number.isFinite(type)) return null;
  const title = label === null || label === undefined || label === '' ? subjectTypeText(type) ?? '' : label;
  return (
    <span className="vTypeBadge" data-type={type} title={title}>
      {SUBJECT_SHORT[type] ?? '?'}
    </span>
  );
}

/** 类型文本：无类型时返回 null */
export function TypeText({ type, label }: TypeTextProps): ReactNode {
  if (typeof type !== 'number' || !Number.isFinite(type)) return null;
  const text = label === null || label === undefined || label === '' ? subjectTypeText(type) : label;
  if (text === null || text === '') return null;
  return <span className="vTypeText">{text}</span>;
}

/** 排名角标：0 或负数为未上榜 */
export function RankChip({ value }: RankChipProps): ReactNode {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return <span className="vRank">{`#${value}`}</span>;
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
