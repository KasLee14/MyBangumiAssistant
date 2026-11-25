/**
 * 动效令牌
 *
 * 职责：给出缓动、时长、位移与错峰间隔的 JS 值。
 * 边界：不定义 CSS 变量，变量在样式层。
 */

/** 出场与落位缓动 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** 进出对称缓动 */
export const EASE_IN_OUT = [0.4, 0, 0.2, 1] as const;

/** 明显弹性缓动 */
export const EASE_SPRING = [0.34, 1.9, 0.64, 1] as const;

/** 大面积收敛弹性缓动 */
export const EASE_SPRING_SOFT = [0.34, 1.22, 0.64, 1] as const;

/** 时长，单位秒 */
export const DURATION = {
  /** 即时反馈 100ms */
  instant: 0.1,
  /** 悬停与描边 150ms */
  fast: 0.15,
  /** 小面板开合 240ms */
  base: 0.24,
  /** 弹窗与区块进入 360ms */
  slow: 0.36,
  /** 滚动入场 460ms */
  reveal: 0.46,
  /** 首屏大块进入 450ms */
  slower: 0.45,
} as const;

/** 位移刻度，单位 px */
export const SHIFT = {
  /** 行与条目 8px */
  row: 8,
  /** 面板与弹窗 16px */
  panel: 16,
  /** 滚动入场 18px */
  reveal: 18,
} as const;

/** 逐项入场错峰间隔，单位秒 */
export const STAGGER = 0.055;
