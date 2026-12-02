/**
 * 视觉对比视图
 *
 * 职责：在基准图、本次截图与差异图之间切换，并给出缺图提示。
 * 边界：不取数据、不判定；地址与当前视图都由调用方给。
 */
import type { ReactNode } from 'react';

/** 对比模式 */
export type CompareMode = 'baseline' | 'actual' | 'diff';

/** 三个模式的按钮文案 */
const MODES: readonly { key: CompareMode; label: string }[] = [
  { key: 'baseline', label: '基准图' },
  { key: 'actual', label: '本次截图' },
  { key: 'diff', label: '差异图' },
];

/** 对比视图入参 */
export interface VisualCompareProps {
  /** 当前模式 */
  readonly mode: CompareMode;
  /** 切换模式 */
  onMode(next: CompareMode): void;
  /** 三个模式对应的图片地址；缺图时为 null */
  readonly sources: Readonly<Record<CompareMode, string | null>>;
  /** 本次截图的实际尺寸文案 */
  readonly caption: string;
}

/** 视觉对比视图 */
export function VisualCompare({ mode, onMode, sources, caption }: VisualCompareProps): ReactNode {
  const src = sources[mode];
  return (
    <div className="labVisualCompare">
      <div className="labVisualCompareBar">
        {MODES.map(item => (
          <button
            key={item.key}
            type="button"
            className="labVisualTab"
            data-on={item.key === mode ? 'true' : 'false'}
            disabled={sources[item.key] === null}
            onClick={() => { onMode(item.key); }}
          >
            {item.label}
          </button>
        ))}
        <span className="labSpacer" />
        <span className="labVisualCaption">{caption}</span>
      </div>
      <div className="labVisualCanvas">
        {src === null
          ? <p className="labVisualEmpty">这个模式还没有图：先执行一次，或批准成基线。</p>
          : <img className="labVisualImage" src={src} alt={MODES.find(item => item.key === mode)?.label ?? ''} />}
      </div>
    </div>
  );
}
