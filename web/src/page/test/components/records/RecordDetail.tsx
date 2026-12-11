/**
 * 测试记录分组详情
 *
 * 职责：列出某个模板或组件下的用例结论，点一行开用例弹窗。
 * 边界：不取数、不执行；记录与分组由页面传入。
 */
import type { ReactNode } from 'react';

import type {
  VisualCaseView,
  VisualRecordGroupView,
  VisualRecordView
} from '../../../../types/protocol';
import { durationText, stampOf, stateTextOf } from '../../utils/records';

/** 分组详情入参 */
export interface RecordDetailProps {
  /** 所属记录 */
  readonly record: VisualRecordView;
  /** 当前分组 */
  readonly group: VisualRecordGroupView;
  /** 用例清单里还能找到这条用例吗 */
  readonly findCase: (caseId: string) => VisualCaseView | undefined;
  /** 回到记录总览 */
  onBack(): void;
  /** 打开某条用例的详情 */
  onOpen(caseId: string): void;
}

/** 分组详情 */
export function RecordDetail({
  record,
  group,
  findCase,
  onBack,
  onOpen
}: RecordDetailProps): ReactNode {
  const items = record.cases.filter(item => (item.template ?? item.component) === group.key);
  return (
    <div className="testRecordBody">
      <header className="testRecordCrumbs">
        <button type="button" className="testRecordBack" onClick={onBack}>
          ← 全部记录
        </button>
        <span>/</span>
        <span>{stampOf(record.summary.at)}</span>
        <span>/</span>
        <b>{group.key}</b>
        <span className="testRecordCrumbFacts">
          {`${group.total} 条 · ${group.passed} 通过 ${group.failed} 失败`}
        </span>
      </header>
      <div className="testRecordRows">
        {items.map(item => (
          <div className="testRecordRow" key={item.caseId}>
            <span className="testRecordDot" data-status={item.passed ? 'pass' : 'error'} />
            <span className="testRecordRowTitle">{item.title}</span>
            <span className="testRecordRowGroup">{item.group}</span>
            <span className="testRecordRowState" data-bad={item.passed ? undefined : 'true'}>
              {stateTextOf(item)}
            </span>
            <span className="testRecordRowMs">{durationText(item.run.durationMs)}</span>
            <button
              type="button"
              className="testRecordRowOpen"
              disabled={findCase(item.caseId) === undefined}
              title={findCase(item.caseId) === undefined ? '这条用例已不在清单里' : undefined}
              onClick={() => onOpen(item.caseId)}
            >
              详情
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
