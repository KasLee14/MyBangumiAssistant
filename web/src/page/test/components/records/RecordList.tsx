/**
 * 测试记录列表
 *
 * 职责：按时间倒序列出记录，每项给条数、通过与失败数。
 * 边界：不取数、不执行；记录与当前选中由页面传入。
 */
import type { ReactNode } from 'react';

import type { VisualRecordSummaryView } from '../../../../types/protocol';
import { durationText, stampOf } from '../../utils/records';

/** 记录列表入参 */
export interface RecordListProps {
  /** 按时间倒序的记录 */
  readonly records: readonly VisualRecordSummaryView[];
  /** 当前选中的记录 ID */
  readonly current: string | null;
  /** 选中一份记录 */
  onSelect(id: string): void;
}

/** 记录列表 */
export function RecordList({ records, current, onSelect }: RecordListProps): ReactNode {
  return (
    <nav className="testRecordList" aria-label="测试记录">
      <p className="testRecordListHead">
        <span>{records.length}</span>份
      </p>
      {records.length === 0 ? (
        <p className="testRecordEmpty">还没有记录</p>
      ) : (
        records.map(item => (
          <button
            key={item.id}
            type="button"
            className="testRecordItem"
            data-active={item.id === current ? 'true' : undefined}
            onClick={() => onSelect(item.id)}
          >
            <span className="testRecordTime">{stampOf(item.at)}</span>
            <span className="testRecordMeta">
              <span>{`${item.total} 条`}</span>
              <span className="testRecordPass">{`${item.passed} 通过`}</span>
              {item.failed === 0 ? null : (
                <span className="testRecordFail">{`${item.failed} 失败`}</span>
              )}
              <span>{durationText(item.durationMs)}</span>
            </span>
          </button>
        ))
      )}
    </nav>
  );
}
