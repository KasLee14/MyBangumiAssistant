/**
 * 侧栏动效
 *
 * 职责：会话选中背景飞行与置顶归档的布局过渡。
 * 边界：只动临时节点与临时样式，不改列表数据。
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** 会话行的选择器 */
const ROW_SELECTOR = '.appNavItem[data-sid]';
/** 分组标题的选择器 */
const GROUP_SELECTOR = '.appSidebarGroup[data-group]';
/** 承载行的滚动面板 */
const PANEL_SELECTOR = '.appSidebarScroll, .archiveList';

/** 一段布局快照 */
interface LayoutEntry {
  /** 行元素 */
  el: HTMLElement;
  /** 面板内的布局位置，不受动画位移影响 */
  top: number;
  /** 元素当次矩形 */
  rect: DOMRect;
  /** 所在面板 */
  panel: HTMLElement;
  /** 行文字 */
  text: string;
}

/** 点击过的旧选中位置 */
export interface SelectionOrigin {
  /** 会话 id */
  id: string;
  /** 行矩形 */
  box: DOMRect;
  /** 所在面板 */
  panel: HTMLElement;
}

/** 减少动效偏好 */
function calm(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 收集当前布局 */
function collectLayout(container: HTMLElement): Map<string, LayoutEntry> {
  const map = new Map<string, LayoutEntry>();
  const nodes = container.querySelectorAll<HTMLElement>(`${ROW_SELECTOR}, ${GROUP_SELECTOR}`);
  for (const el of nodes) {
    const panel = el.closest<HTMLElement>(PANEL_SELECTOR);
    if (panel === null) continue;
    const key = el.dataset.sid ?? `group:${el.dataset.group ?? el.textContent ?? ''}`;
    map.set(key, {
      el,
      top: el.offsetTop,
      rect: el.getBoundingClientRect(),
      panel,
      text: el.querySelector('.appNavTitle')?.textContent ?? el.textContent ?? ''
    });
  }
  return map;
}

/** 在侧栏里放一枚飞行副本 */
function ghost(container: HTMLElement, from: DOMRect, text: string): HTMLElement {
  const base = container.getBoundingClientRect();
  const node = document.createElement('div');
  node.className = 'navFlight';
  node.setAttribute('aria-hidden', 'true');
  node.textContent = text;
  node.style.top = `${from.top - base.top}px`;
  node.style.left = `${from.left - base.left}px`;
  node.style.width = `${from.width}px`;
  node.style.height = `${from.height}px`;
  container.append(node);

  const animation = node.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translateX(24px) scale(.98)' }
    ],
    { duration: 210, easing: 'cubic-bezier(.3,0,.4,1)', fill: 'forwards' }
  );
  animation.onfinish = () => {
    node.remove();
  };
  return node;
}

/** 置顶与归档的布局过渡 */
export function useSortFlip(options: {
  /** 侧栏容器 */
  container: RefObject<HTMLElement | null>;
  /** 本帧要强调的会话 */
  movingId: string | null;
  /** 列表结构版本：只有它变化才重排 */
  version: string;
}): void {
  const previous = useRef<Map<string, LayoutEntry> | null>(null);
  const active = useRef<Animation[]>([]);
  const flights = useRef<HTMLElement[]>([]);
  const cleanups = useRef<number[]>([]);
  const scrollPositions = useRef(new Map<HTMLElement, number>());
  const moving = useRef<string | null>(options.movingId);
  moving.current = options.movingId;

  useLayoutEffect(() => {
    const container = options.container.current;
    if (container === null) return;
    const panels = container.querySelectorAll<HTMLElement>(PANEL_SELECTOR);
    const remember = (event: Event): void => {
      const panel = event.currentTarget;
      if (panel instanceof HTMLElement) scrollPositions.current.set(panel, panel.scrollTop);
    };
    for (const panel of panels) {
      scrollPositions.current.set(panel, panel.scrollTop);
      panel.addEventListener('scroll', remember);
    }
    return () => {
      for (const panel of panels) panel.removeEventListener('scroll', remember);
    };
  }, [options.container]);

  /** 动画被中断时也要把临时标记收回 */
  useEffect(
    () => () => {
      for (const timer of cleanups.current) window.clearTimeout(timer);
      cleanups.current = [];
      for (const node of flights.current) node.remove();
      for (const node of previous.current?.values() ?? []) {
        delete node.el.dataset.sorting;
        delete node.el.dataset.moving;
      }
    },
    []
  );

  useLayoutEffect(() => {
    const container = options.container.current;
    if (container === null) return;
    const before = previous.current;
    if (before === null) {
      previous.current = collectLayout(container);
      return;
    }
    for (const old of before.values()) {
      const box = old.panel.getBoundingClientRect();
      const transform =
        old.el.isConnected && old.el.hasAttribute('data-sorting')
          ? getComputedStyle(old.el).transform
          : 'none';
      const shift = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
      const previousScroll = scrollPositions.current.get(old.panel) ?? old.panel.scrollTop;
      old.rect.y = box.top + old.top + shift - previousScroll;
      old.top += shift + old.panel.scrollTop - previousScroll;
      delete old.el.dataset.sorting;
      delete old.el.dataset.moving;
    }

    for (const animation of active.current) animation.cancel();
    active.current = [];
    for (const timer of cleanups.current) window.clearTimeout(timer);
    cleanups.current = [];
    for (const node of flights.current) node.remove();
    flights.current = [];
    const current = collectLayout(container);
    previous.current = current;
    if (calm() || container.inert) return;

    /** 延迟收回临时标记，防动画被中断后残留 */
    const schedule = (el: HTMLElement, ms: number): void => {
      cleanups.current.push(
        window.setTimeout(() => {
          delete el.dataset.sorting;
          delete el.dataset.moving;
        }, ms)
      );
    };

    /** 起一段位移动画 */
    const tween = (el: HTMLElement, dy: number, moving: boolean): void => {
      el.dataset.sorting = '';
      if (moving) el.dataset.moving = '';
      schedule(el, 420);
      const animation = el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
        duration: 315,
        easing: 'cubic-bezier(.28,.06,.16,1)'
      });
      active.current.push(animation);
      animation.onfinish = () => {
        delete el.dataset.sorting;
        delete el.dataset.moving;
      };
    };

    for (const [key, entry] of current) {
      const old = before.get(key);
      if (old === undefined) {
        entry.el.dataset.sorting = '';
        schedule(entry.el, 320);
        const animation = entry.el.animate(
          [
            { opacity: 0, transform: 'translateY(-5px)' },
            { opacity: 1, transform: 'none' }
          ],
          { duration: 230, delay: 45, fill: 'backwards', easing: 'cubic-bezier(.21,.86,.28,1)' }
        );
        active.current.push(animation);
        animation.onfinish = () => {
          delete entry.el.dataset.sorting;
        };
        continue;
      }
      if (old.panel !== entry.panel) {
        entry.el.dataset.sorting = '';
        schedule(entry.el, 320);
        const area = old.panel.getBoundingClientRect();
        if (area.height > 0 && old.rect.bottom > area.top && old.rect.top < area.bottom) {
          flights.current.push(ghost(container, old.rect, old.text));
        }
        const done = entry.el.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 220,
          delay: 60,
          easing: 'cubic-bezier(.21,.86,.28,1)',
          fill: 'backwards'
        });
        active.current.push(done);
        done.onfinish = () => {
          delete entry.el.dataset.sorting;
        };
        continue;
      }
      const dy = old.top - entry.top;
      if (Math.abs(dy) < 1) continue;
      const isMoving =
        entry.el.dataset.sid !== undefined && entry.el.dataset.sid === moving.current;
      tween(entry.el, dy, isMoving);
      if (isMoving) {
        const row = entry.el.querySelector<HTMLElement>('.appNavRow');
        if (row !== null) {
          const currentRow = row.dataset.current === 'true';
          const lift = row.animate(
            [
              { backgroundColor: '#ffeff1' },
              { backgroundColor: '#ffeff1', offset: 0.62 },
              { backgroundColor: currentRow ? '#fbe8ea' : 'rgba(0, 0, 0, 0)' }
            ],
            { duration: 370, easing: 'ease-out' }
          );
          active.current.push(lift);
        }
      }
    }
  }, [options.container, options.version]);
}

/** 会话选中背景的连续移动 */
export function useSelectionFlight(options: {
  /** 侧栏容器 */
  container: RefObject<HTMLElement | null>;
  /** 当前选中 id */
  currentId: string | null;
  /** 点击时的旧位置 */
  origin: RefObject<SelectionOrigin | null>;
}): void {
  const flight = useRef<{ marker: HTMLElement; animation: Animation; panel: HTMLElement } | null>(
    null
  );
  const fallback = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(fallback.current);
      const active = flight.current;
      if (active === null) return;
      active.marker.remove();
      delete active.panel.dataset.selecting;
      flight.current = null;
    },
    []
  );

  useLayoutEffect(() => {
    const container = options.container.current;
    const from = options.origin.current;
    options.origin.current = null;
    const active = flight.current;
    if (active !== null) {
      window.clearTimeout(fallback.current);
      active.animation.cancel();
      active.marker.remove();
      delete active.panel.dataset.selecting;
      flight.current = null;
    }
    if (container === null || from === null || options.currentId === null || calm()) return;
    if (from.id === options.currentId) return;
    const row = container.querySelector<HTMLElement>(
      `.appNavItem[data-sid="${CSS.escape(options.currentId)}"] .appNavRow`
    );
    const panel = row?.closest<HTMLElement>(PANEL_SELECTOR);
    if (row === null || panel === null || panel !== from.panel) return;
    row.scrollIntoView({ block: 'nearest' });
    const to = row.getBoundingClientRect();
    const area = panel.getBoundingClientRect();
    if (
      from.box.bottom <= area.top ||
      from.box.top >= area.bottom ||
      to.bottom <= area.top ||
      to.top >= area.bottom
    )
      return;

    const marker = document.createElement('div');
    marker.className = 'selectionFlight';
    marker.setAttribute('aria-hidden', 'true');
    Object.assign(marker.style, {
      top: `${to.top - area.top + panel.scrollTop}px`,
      left: `${to.left - area.left + panel.scrollLeft}px`,
      width: `${to.width}px`
    });
    panel.dataset.selecting = '';
    panel.append(marker);
    const animation = marker.animate(
      [{ transform: `translateY(${from.box.top - to.top}px)` }, { transform: 'none' }],
      {
        duration: Math.min(205, 130 + Math.abs(from.box.top - to.top) * 0.18),
        easing: 'cubic-bezier(.2,.7,.24,1)'
      }
    );
    flight.current = { marker, animation, panel };
    const duration = Math.min(205, 130 + Math.abs(from.box.top - to.top) * 0.18);
    const finish = (): void => {
      if (flight.current?.animation !== animation) return;
      window.clearTimeout(fallback.current);
      marker.remove();
      delete panel.dataset.selecting;
      flight.current = null;
    };
    animation.onfinish = finish;
    window.clearTimeout(fallback.current);
    fallback.current = window.setTimeout(finish, duration + 90);
  }, [options.container, options.currentId, options.origin]);
}
