/**
 * 回归页小组件
 *
 * 职责：状态徽标、状态点、逐条色条与弹窗外壳。
 * 边界：纯展示，不取数、不执行。
 */
import { useEffect, type ReactNode } from 'react';

import type { RegressionCategory, RegressionStatus } from '@bgm/contract';

import { CATEGORY_TEXT, STATUS_TEXT, STATUS_TONE } from '../../utils/regression';

/** 状态徽标 */
export function StatusPill({ status }: { status: RegressionStatus }): ReactNode {
  return (
    <span className="regPill" data-status={STATUS_TONE[status]}>
      {STATUS_TEXT[status]}
    </span>
  );
}

/** 状态点 */
export function StatusDot({ status }: { status: RegressionStatus }): ReactNode {
  return <i className="testRecordDot" data-status={STATUS_TONE[status]} />;
}

/** 逐条色条 */
export function Bars({ statuses }: { statuses: readonly RegressionStatus[] }): ReactNode {
  return (
    <span className="regBars">
      {statuses.map((status, index) => (
        <i key={index} data-status={STATUS_TONE[status]} title={STATUS_TEXT[status]} />
      ))}
    </span>
  );
}

/** 品类名 */
export function categoryText(category: RegressionCategory): string {
  return CATEGORY_TEXT[category];
}

/** 弹窗外壳属性 */
interface SheetProps {
  /** 标题 */
  title: string;
  /** 标题上方的小字 */
  meta: string;
  /** 右上角关闭 */
  onClose: () => void;
  /** 内容 */
  children: ReactNode;
  /** 底栏；省略则不显示 */
  footer?: ReactNode;
  /** 窄版 */
  narrow?: boolean;
}

/** 弹窗外壳：遮罩、标题行、滚动体与底栏 */
export function Sheet({
  title,
  meta,
  onClose,
  children,
  footer,
  narrow = false
}: SheetProps): ReactNode {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div
      className="testDialogOverlay regOverlay"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <article
        className="regSheet"
        data-narrow={narrow}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="regSheetHead">
          <div className="regSheetHeading">
            <p className="regKicker">{meta}</p>
            <h2>{title}</h2>
          </div>
          <button type="button" className="paramBtn" onClick={onClose}>
            关闭
          </button>
        </header>
        <div className="regSheetBody">{children}</div>
        {footer === undefined ? null : <footer className="regSheetFoot">{footer}</footer>}
      </article>
    </div>
  );
}
