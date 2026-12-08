/**
 * 输入卡指针辉光
 *
 * 职责：按指针到边缘的距离与角度点亮描边和外发光。
 * 边界：只写 CSS 变量；圆角与底色由消费方决定。
 */
import { useCallback, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';

import './PointerGlow.css';

/** 外发光起始的边缘距离 */
const EDGE_SENSITIVITY = 30;

/** 描边起始的边缘距离 */
const COLOR_SENSITIVITY = 50;

/** 入参 */
export interface PointerGlowProps {
  /** 子内容 */
  children: ReactNode;
  /** 附加类名 */
  className?: string;
  /** 外发光半径 px */
  glowRadius?: number;
  /** 整体光强 0-1 */
  intensity?: number;
  /** 锥形张开角度 */
  coneSpread?: number;
  /** 内部填充强度 0-1 */
  fillOpacity?: number;
}

/** 跟随指针的卡片辉光容器 */
export function PointerGlow({
  children,
  className,
  glowRadius = 40,
  intensity = 1,
  coneSpread = 25,
  fillOpacity = 0.5
}: PointerGlowProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null);

  const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const card = ref.current;
    if (card === null) return;

    const rect = card.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const kx = dx === 0 ? Infinity : rect.width / 2 / Math.abs(dx);
    const ky = dy === 0 ? Infinity : rect.height / 2 / Math.abs(dy);
    const edge = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
    const rawAngle = dx === 0 && dy === 0 ? 0 : (Math.atan2(dy, dx) * 180) / Math.PI + 90;

    card.style.setProperty('--edge-proximity', `${(edge * 100).toFixed(3)}`);
    card.style.setProperty(
      '--cursor-angle',
      `${(rawAngle < 0 ? rawAngle + 360 : rawAngle).toFixed(3)}deg`
    );
  }, []);

  const style = {
    '--glow-padding': `${glowRadius}px`,
    '--cone-spread': coneSpread,
    '--fill-opacity': fillOpacity,
    '--glow-intensity': intensity,
    '--edge-sensitivity': EDGE_SENSITIVITY,
    '--color-sensitivity': COLOR_SENSITIVITY
  } as CSSProperties;

  const rootClass = className === undefined ? 'pointerGlow' : `pointerGlow ${className}`;

  return (
    <div ref={ref} onPointerMove={onPointerMove} className={rootClass} style={style}>
      <span className="pointerGlowEdge" />
      <div className="pointerGlowInner">{children}</div>
    </div>
  );
}
