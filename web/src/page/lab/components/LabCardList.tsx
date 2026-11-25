/**
 * 实验室卡片列表
 *
 * 职责：列出全部 kind 并标出当前选中项。
 * 边界：不读数据，卡片与选中项由 props 传入。
 */
import type { ReactNode } from 'react';
import type { ContentKind } from '../../../types/content';
import type { LabCard } from '../../../types/lab';

/** 卡片列表 */
export function LabCardList({ cards, current, onSelect }: {
  /** 卡片元数据列表 */
  cards: readonly LabCard[];
  /** 当前选中的 kind */
  current: ContentKind;
  /** 选中一张卡 */
  onSelect: (kind: ContentKind) => void;
}): ReactNode {
  return (
    <aside className="labSide" aria-label="卡片列表">
      <div className="labSideHead">
        <span className="labSideTitle">卡片</span>
        <span className="labSideCount">{cards.length}</span>
      </div>
      <nav className="labList" aria-label="卡片导航">
        {cards.map(card => (
          <button
            key={card.kind}
            type="button"
            className="labCardRow"
            data-current={card.kind === current}
            aria-current={card.kind === current}
            onClick={() => { onSelect(card.kind); }}
          >
            <span>
              <span className="labCardName">{card.name}</span>
              <span className="labCardKind">{card.kind}</span>
            </span>
          </button>
        ))}
      </nav>
    </aside>
  );
}
