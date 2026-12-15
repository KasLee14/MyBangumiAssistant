/**
 * 资料行渲染
 *
 * 职责：把资料键与原始值渲染成键值表，裸地址成链。
 * 边界：只转换值与排版，不筛选展示哪些行。
 */
import type { ReactNode } from 'react';

import type { InfoboxItem } from '@bgm/contract';

import { Kv } from './Meta';
import { TextLink } from './TextLink';

/** 资料值转节点 */
function kvValue(value: InfoboxItem['value'] | null): ReactNode {
  if (value === null) return null;
  if (typeof value === 'string') return value === '' ? null : <TextLink text={value} />;
  if (value.length === 0) return null;
  return value.map((pair, index) => (
    <span className="vIbPair" key={index}>
      {pair.k === undefined || pair.k === '' ? null : `${pair.k}：`}
      {pair.v === '' ? null : <TextLink text={pair.v} />}
    </span>
  ));
}

/** 资料行入参 */
export interface KvRowsProps {
  /** 键与原始值 */
  rows: readonly (readonly [string, InfoboxItem['value'] | null])[];
}

/** 资料行：值为空的整行省略 */
export function KvRows({ rows }: KvRowsProps): ReactNode {
  return <Kv rows={rows.map(row => [row[0], kvValue(row[1])] as const)} />;
}
