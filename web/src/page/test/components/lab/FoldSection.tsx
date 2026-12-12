/**
 * 折叠分区
 *
 * 职责：给参数行与用例分组提供同一套标题、箭头与折叠体。
 * 边界：不决定内容与状态，展开与否由调用方持有。
 */
import type { ReactNode } from 'react';

/** 折叠分区入参 */
export interface FoldSectionProps {
  /** 标题 */
  readonly title: string;
  /** 标题后附带的内容 */
  readonly lead?: ReactNode | undefined;
  /** 右侧动作或计数 */
  readonly actions?: ReactNode | undefined;
  /** 是否展开 */
  readonly open: boolean;
  /** 标题是否可点击；不可点时只显示文字 */
  readonly interactive?: boolean | undefined;
  /** 切换展开状态 */
  onToggle(): void;
  /** 展开后的内容 */
  readonly children: ReactNode;
}

/** 折叠分区 */
export function FoldSection({
  title,
  lead,
  actions,
  open,
  interactive = true,
  onToggle,
  children
}: FoldSectionProps): ReactNode {
  return (
    <>
      <div className="foldHead">
        {interactive ? (
          <button type="button" className="foldTitle" aria-expanded={open} onClick={onToggle}>
            {title}
          </button>
        ) : (
          <span className="foldTitle foldTitleIdle">{title}</span>
        )}
        {lead}
        {actions === undefined ? null : <span className="foldActions">{actions}</span>}
      </div>
      <div className="foldBody" hidden={!open}>
        {children}
      </div>
    </>
  );
}
