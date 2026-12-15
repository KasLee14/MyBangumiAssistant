/**
 * 视图排版零件
 *
 * 职责：渲染元信息行、区块、键值表、条形、分组与空态。
 * 边界：只做布局与拼接，不判断数据是否值得展示。
 */
import { Fragment, type CSSProperties, type ReactNode } from 'react';

/** 元信息行入参 */
export interface MetaRowProps {
  /** 已渲染的元信息片段 */
  parts: readonly ReactNode[];
}

/** 区块入参 */
export interface SectionProps {
  /** 区块标题 */
  title?: string | null | undefined;
  /** 区块底部说明 */
  note?: string | null | undefined;
  /** 区块内容 */
  children: ReactNode;
}

/** 键值表入参 */
export interface KvProps {
  /** 键与已渲染的值 */
  rows: readonly (readonly [string, ReactNode])[];
}

/** 条形入参 */
export interface BarProps {
  /** 占比，0–1 */
  ratio: number;
  /** 左侧标签 */
  label: string;
  /** 右侧数值 */
  value: string;
}

/** 分组入参 */
export interface GroupProps {
  /** 分组标题 */
  title: string;
  /** 分组计数 */
  count?: number | string | null | undefined;
  /** 分组说明 */
  note?: string | null | undefined;
  /** 分组内容 */
  children: ReactNode;
}

/** 空态入参 */
export interface EmptyProps {
  /** 主文案 */
  main: string;
  /** 场景化提示 */
  hint?: string | null | undefined;
}

/** 元信息行：片段之间用点分隔 */
export function MetaRow({ parts }: MetaRowProps): ReactNode {
  const items = parts.filter(part => part !== null && part !== undefined && part !== '');
  if (items.length === 0) return null;
  return (
    <span className="vMeta">
      {items.map((part, index) => (
        <Fragment key={index}>
          {index === 0 ? null : (
            <span className="vDot" aria-hidden="true">
              ·
            </span>
          )}
          <span>{part}</span>
        </Fragment>
      ))}
    </span>
  );
}

/** 区块：标题与说明都可省略 */
export function Section({ title, note, children }: SectionProps): ReactNode {
  return (
    <section className="vSection">
      {title === null || title === undefined ? null : <h4 className="vSectionTitle">{title}</h4>}
      {children}
      {note === null || note === undefined ? null : <p className="vSectionNote">{note}</p>}
    </section>
  );
}

/** 键值表：值缺失的行整行省略 */
export function Kv({ rows }: KvProps): ReactNode {
  const items = rows.filter(row => row[1] !== null && row[1] !== undefined && row[1] !== '');
  if (items.length === 0) return null;
  return (
    <dl className="vKv">
      {items.map((row, index) => (
        <div className="vKvRow" key={index}>
          <dt>{row[0]}</dt>
          <dd>{row[1]}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 条形：宽度按占比折算 */
export function Bar({ ratio, label, value }: BarProps): ReactNode {
  const safe = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
  return (
    <div className="vBarRow">
      <span className="vBarLabel">{label}</span>
      <span className="vBarTrack">
        <span
          className="vBarFill"
          style={{ '--barW': `${(safe * 100).toFixed(1)}%` } as CSSProperties}
        />
      </span>
      <span className="vBarValue">{value}</span>
    </div>
  );
}

/** 分组：标题带计数 */
export function Group({ title, count, note, children }: GroupProps): ReactNode {
  return (
    <section className="vGroup">
      <h5 className="vGroupTitle">
        {title}
        {count === null || count === undefined ? null : (
          <span className="vGroupCount">{count}</span>
        )}
      </h5>
      {note === null || note === undefined || note === '' ? null : (
        <p className="vGroupNote">{note}</p>
      )}
      {children}
    </section>
  );
}

/** 空态：主文案加可选提示 */
export function Empty({ main, hint }: EmptyProps): ReactNode {
  return (
    <p className="vEmpty">
      {main}
      {hint === null || hint === undefined || hint === '' ? null : <span>{hint}</span>}
    </p>
  );
}
