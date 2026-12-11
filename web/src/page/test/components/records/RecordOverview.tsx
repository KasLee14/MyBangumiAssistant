/**
 * 测试记录总览
 *
 * 职责：给一份记录的头与按模板、组件分的小计，点小计进该组。
 * 边界：不取数、不执行；记录由页面传入。
 */
import type { ReactNode } from 'react';

import { TEMPLATE_PREVIEWS } from '../../../../components/views';
import type {
  VisualRecordCaseView,
  VisualRecordGroupView,
  VisualRecordView
} from '../../../../types/protocol';
import { durationText, stampOf } from '../../utils/records';

/** 分组显示名：模板用模板表里的中文名 */
function groupNameOf(group: VisualRecordGroupView): string {
  if (group.kind === 'component') return group.key;
  return TEMPLATE_PREVIEWS.find(item => item.id === group.key)?.name ?? group.key;
}

/** 按分组键挑出该组的用例 */
function casesOf(record: VisualRecordView, key: string): VisualRecordCaseView[] {
  return record.cases.filter(item => (item.template ?? item.component) === key);
}

/** 记录总览入参 */
export interface RecordOverviewProps {
  /** 要摊开的记录 */
  readonly record: VisualRecordView;
  /** 打开某个模板或组件 */
  onOpenGroup(key: string): void;
}

/** 记录总览 */
export function RecordOverview({ record, onOpenGroup }: RecordOverviewProps): ReactNode {
  const { summary } = record;
  return (
    <div className="testRecordBody">
      <header className="testRecordHead">
        <h3>{stampOf(summary.at)}</h3>
        <div className="testRecordFacts">
          <span>
            共 <b>{summary.total}</b> 条
          </span>
          <span>
            耗时 <b>{durationText(summary.durationMs)}</b>
          </span>
        </div>
        <span className="testSpacer" />
        <span className="testBadge" data-status={summary.failed === 0 ? 'pass' : 'error'}>
          {summary.failed === 0 ? '全部达标' : `${summary.failed} 条没达标`}
        </span>
      </header>
      {summary.groups.map(group => (
        <button
          key={group.key}
          type="button"
          className="testRecordGroup"
          data-bad={group.failed === 0 ? undefined : 'true'}
          onClick={() => onOpenGroup(group.key)}
        >
          <span className="testRecordGroupName">
            <strong>{groupNameOf(group)}</strong>
            <span>{group.kind === 'template' ? `模板 · ${group.key}` : '组件用例'}</span>
          </span>
          <span className="testRecordBars" aria-hidden="true">
            {casesOf(record, group.key).map(item => (
              <i key={item.caseId} data-bad={item.passed ? undefined : 'true'} />
            ))}
          </span>
          <span className="testRecordGroupCounts">
            <span>{`${group.total} 条`}</span>
            {group.failed === 0 ? (
              <span>全部通过</span>
            ) : (
              <span className="testRecordFail">{`${group.failed} 失败`}</span>
            )}
          </span>
          <span className="testRecordGo">{`查看 ${group.total} 条 →`}</span>
        </button>
      ))}
    </div>
  );
}
