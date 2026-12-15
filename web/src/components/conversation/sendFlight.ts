/**
 * 发送飞行动画
 *
 * 职责：用固定视觉层把用户消息从输入处直线送到正式气泡。
 * 边界：只做视觉；不阻塞发送、不改滚动与消息数据。
 */
import type { SendOrigin } from '../../utils/sendOrigin';

/** 飞行时长，与选定方案一致 */
const DURATION_MS = 290;

/** 起点缩放 */
const FROM_SCALE = 0.94;

/** 起点透明度 */
const FROM_OPACITY = 0.84;

/** 一次飞行 */
interface Flight {
  /** 本次发送序号 */
  id: number;
  /** 消息视觉副本 */
  ghost: HTMLElement;
  /** 当前绑定的正式节点 */
  target: HTMLElement;
  /** 最近一次有效目标矩形 */
  rect: DOMRect;
  /** 起点横坐标 */
  startX: number;
  /** 起点纵坐标 */
  startY: number;
  /** 已推进的动画时间 */
  elapsed: number;
  /** 上一帧时刻 */
  lastAt: number;
  /** 逐帧句柄 */
  frame: number;
  /** 正式气泡背景 */
  background: string;
}

/** 正在飞的动画 */
const flights = new Map<number, Flight>();

/** 减少动效偏好 */
function calm(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 克隆一个不参与布局的消息副本 */
function createGhost(node: HTMLElement): HTMLElement {
  const ghost = node.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('id');
  for (const item of ghost.querySelectorAll<HTMLElement>('[id]')) item.removeAttribute('id');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('sendGhost');
  ghost.style.position = 'fixed';
  ghost.style.top = '0';
  ghost.style.left = '0';
  ghost.style.margin = '0';
  ghost.style.width = `${node.offsetWidth}px`;
  ghost.style.height = `${node.offsetHeight}px`;
  ghost.style.transformOrigin = 'left center';
  ghost.style.pointerEvents = 'none';
  ghost.style.userSelect = 'none';
  ghost.style.zIndex = '54';
  ghost.style.willChange = 'transform, opacity';
  return ghost;
}

/** 结束一次飞行并还原正式气泡 */
function settle(id: number): void {
  const flight = flights.get(id);
  if (flight === undefined) return;
  flights.delete(id);
  if (flight.frame !== 0) cancelAnimationFrame(flight.frame);
  flight.ghost.remove();
  if (flight.target.isConnected) flight.target.style.opacity = '';
}

/** 逐帧推进 */
function advance(id: number, now: number): void {
  const flight = flights.get(id);
  if (flight === undefined) return;
  if (flight.target.isConnected) flight.rect = flight.target.getBoundingClientRect();
  const dt = Math.min(48, Math.max(0, now - flight.lastAt));
  flight.lastAt = now;
  flight.elapsed += dt;
  const ratio = Math.min(1, flight.elapsed / DURATION_MS);
  const progress = ratio * ratio * (3 - 2 * ratio);
  const scale = FROM_SCALE + (1 - FROM_SCALE) * progress;
  const opacity = FROM_OPACITY + (1 - FROM_OPACITY) * progress;
  const x = flight.startX + (flight.rect.left - flight.startX) * progress;
  const y = flight.startY + (flight.rect.top - flight.startY) * progress;
  const white = Math.round((1 - progress) * 100);
  flight.ghost.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  flight.ghost.style.opacity = `${opacity}`;
  flight.ghost.style.backgroundColor = `color-mix(in srgb, #fff ${white}%, ${flight.background})`;
  if (ratio >= 1) {
    settle(id);
    return;
  }
  flight.frame = requestAnimationFrame(next => advance(id, next));
}

/** 从输入处把消息送往气泡 */
export function startSendFlight(origin: SendOrigin, node: HTMLElement): void {
  if (calm()) return;
  if (flights.has(origin.id)) {
    retargetSendFlight(origin.id, node);
    return;
  }
  settle(origin.id);
  const style = getComputedStyle(node);
  const paddingLeft = Number.parseFloat(style.paddingLeft) || 0;
  const paddingTop = Number.parseFloat(style.paddingTop) || 0;
  const lineHeight = Number.parseFloat(style.lineHeight) || 24;
  const background = style.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#fff' : style.backgroundColor;
  const ghost = createGhost(node);
  const rect = node.getBoundingClientRect();
  const flight: Flight = {
    id: origin.id,
    ghost,
    target: node,
    rect,
    startX: origin.x - paddingLeft,
    startY: origin.y - paddingTop - lineHeight / 2,
    elapsed: 0,
    lastAt: performance.now(),
    frame: 0,
    background
  };
  flights.set(origin.id, flight);
  node.style.opacity = '0';
  ghost.style.transform = `translate3d(${flight.startX}px, ${flight.startY}px, 0) scale(${FROM_SCALE})`;
  ghost.style.opacity = `${FROM_OPACITY}`;
  ghost.style.backgroundColor = `color-mix(in srgb, #fff 100%, ${background})`;
  document.body.append(ghost);
  flight.frame = requestAnimationFrame(next => advance(origin.id, next));
}

/** 正式气泡接管同一次飞行的目标 */
export function retargetSendFlight(id: number, node: HTMLElement): void {
  const flight = flights.get(id);
  if (flight === undefined || flight.target === node) return;
  flight.target = node;
  flight.rect = node.getBoundingClientRect();
  node.style.opacity = '0';
}
