/**
 * 回归页小组件
 *
 * 职责：状态点、逐条色条、连续比例条、检查类别图标与弹窗外壳。
 * 边界：纯展示，不取数、不执行。
 */
import { useEffect, type CSSProperties, type ReactNode } from 'react';

import type { RegressionCategory, RegressionStatus } from '@bgm/contract';

import { CATEGORY_TEXT, ratioOf, STATUS_TEXT, STATUS_TONE } from '../../utils/regression';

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

/** 逐条色条：模块头局部状态 */
export function Bars({ statuses }: { statuses: readonly RegressionStatus[] }): ReactNode {
  return (
    <span className="regBars">
      {statuses.map((status, index) => (
        <i key={index} data-status={STATUS_TONE[status]} title={STATUS_TEXT[status]} />
      ))}
    </span>
  );
}

/** 连续比例条：通过绿、失败红，其余留灰底 */
export function RatioStrip({ statuses }: { statuses: readonly RegressionStatus[] }): ReactNode {
  const total = statuses.length;
  const ok = statuses.filter(item => item === 'ok').length;
  const fail = statuses.filter(item => item === 'fail').length;
  const blocked = statuses.filter(item => item === 'blocked').length;
  const todo = total - ok - fail - blocked;
  const ratio = ratioOf(statuses);
  return (
    <div
      className="regRatio"
      role="img"
      data-empty={total === 0}
      aria-label={`通过 ${ok}，失败 ${fail}，阻塞 ${blocked}，未运行 ${todo}`}
      style={
        {
          '--reg-pass': ratio.pass,
          '--reg-fail': ratio.fail
        } as CSSProperties
      }
    >
      {total === 0 ? null : (
        <>
          <i data-tone="pass" />
          <i data-tone="error" />
        </>
      )}
    </div>
  );
}

/** 检查类别图标名 */
export type CheckIconName = 'assertion' | 'visual' | 'interaction' | 'go' | 'play' | 'retry';

/** 图标路径 */
const ICON_PATHS: Readonly<Record<CheckIconName, string>> = {
  assertion: 'M4 5l2 2 3-4M12 5h8M4 12l2 2 3-4M12 12h8M4 19l2 2 3-4M12 19h8',
  visual: 'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 0-6 0a3 3 0 1 0 6 0',
  interaction: 'M6 5l14 6-6 2 4 6-3 2-4-6-3 5Z M3 2l1 1M11 2l-1 2M2 10l2-1',
  go: 'M9 5l7 7-7 7',
  play: 'M6 4v16l13-8Z',
  retry: 'M4 11a8 8 0 1 1 2 7M4 5v6h6'
};

/** 线性图标 */
export function Mark({ name, size = 16 }: { name: CheckIconName; size?: number }): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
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
      if (document.querySelector('dialog[open]') !== null) return;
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
