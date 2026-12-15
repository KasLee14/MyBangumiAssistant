/**
 * AGE 外跳实现
 *
 * 职责：Web 用同步等待页承接异步跳转，Electron 交给现有外链守卫。
 * 边界：不打开任意地址；地址校验由控制器在调用前完成。
 */
import type { AgeOpener } from './ageResolve';

/** 等待页内容：只有提示文案，不提供任何跳转能力 */
const WAITING_HTML =
  '<!doctype html><html><head><meta charset="utf-8"><title>正在查找 AGE 播放页</title></head><body><p>正在查找 AGE 播放页…</p></body></html>';

/** 是否运行在 Electron 桌面壳 */
function isDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'bgmDesktop' in window && (window as Window & { bgmDesktop?: unknown }).bgmDesktop !== undefined
  );
}

/** 创建两端共用的外部打开器 */
export function createAgeOpener(): AgeOpener {
  return {
    prepare(): ReturnType<AgeOpener['prepare']> {
      if (isDesktop() || typeof window === 'undefined') return null;
      let created: Window | null;
      try {
        created = window.open('', '_blank');
      } catch {
        return null;
      }
      if (created === null) return null;
      try {
        created.opener = null;
      } catch {
        /* 某些浏览器禁止改写 opener */
      }
      try {
        created.document.open();
        created.document.write(WAITING_HTML);
        created.document.close();
      } catch {
        /* 保留空白页作为等待页 */
      }
      const target = created;
      return {
        get closed() {
          return target.closed;
        },
        navigate(url: string) {
          target.location.replace(url);
        },
        close() {
          if (!target.closed) target.close();
        }
      };
    },
    open(url: string): boolean {
      if (typeof window === 'undefined') return false;
      try {
        const opened = window.open(url, '_blank', 'noopener,noreferrer');
        if (isDesktop()) return true;
        return opened !== null;
      } catch {
        return false;
      }
    }
  };
}
