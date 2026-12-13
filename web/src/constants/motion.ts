/**
 * 动效令牌
 *
 * 职责：给出缓动、时长、位移与错峰间隔的 JS 值。
 * 边界：不定义 CSS 变量，变量在样式层。
 */

/** 出场与落位缓动 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** 明显弹性缓动 */
export const EASE_SPRING = [0.34, 1.9, 0.64, 1] as const;

/** 常规自然减速 */
export const EASE_NATURAL = [0.21, 0.86, 0.28, 1] as const;

/** 轻微弹性 */
export const EASE_GENTLE = [0.23, 1.18, 0.36, 1] as const;

/** 布局连续变化 */
export const EASE_LAYOUT = [0.32, 0, 0.18, 1] as const;

/** 侧栏展开收起 */
export const EASE_DRAWER = [0.3, 0.04, 0.16, 1] as const;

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
  /** 按压反馈 100ms */
  press: 0.1,
  /** 悬停颜色 180ms */
  hover: 0.18,
  /** 图标变化 200ms */
  icon: 0.2,
  /** 普通内容入场 220ms */
  enter: 0.22,
  /** 弹窗进退场 240ms */
  modal: 0.24,
  /** 侧栏收起展开 285ms */
  drawer: 0.285,
  /** 高度开合 290ms */
  expand: 0.29,
  /** 消息发送 330ms */
  send: 0.33,
  /** 会话排序 360ms */
  sort: 0.36
} as const;

/** 位移刻度，单位 px */
export const SHIFT = {
  /** 行与条目 8px */
  row: 8,
  /** 面板与弹窗 16px */
  panel: 16,
  /** 滚动入场 18px */
  reveal: 18
} as const;

/** 逐项入场错峰间隔，单位秒 */
export const STAGGER = 0.055;
