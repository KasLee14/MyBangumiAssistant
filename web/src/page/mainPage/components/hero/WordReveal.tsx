/**
 * 首屏标题逐词入场
 *
 * 职责：把标题按词拆开，逐词淡入并上移。
 * 边界：不接管换行与排版；减少动效时直接显示。
 */
import { type CSSProperties, type ReactNode } from 'react';

import './WordReveal.css';

/** 逐词错峰间隔 */
const STEP_MS = 40;

/** 逐词入场的标题 */
export function WordReveal({ text, className }: { text: string; className?: string }): ReactNode {
  const words = text.split(' ');
  const rootClass = className === undefined ? 'wordReveal' : `wordReveal ${className}`;

  return (
    <p className={rootClass}>
      {words.map((word, index) => {
        const style = { '--i': index, '--wordReveal-step': `${STEP_MS}ms` } as CSSProperties;
        return (
          <span key={`${word}-${index}`} className="wordRevealWord" style={style}>
            {word}
            {index < words.length - 1 ? '\u00A0' : ''}
          </span>
        );
      })}
    </p>
  );
}
