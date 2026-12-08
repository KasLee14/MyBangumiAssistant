/**
 * 通用下拉
 *
 * 职责：触发器、选项面板与键盘选择。
 * 边界：不读 store，选项与选中值都由调用方传入。
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** 一个选项 */
export interface ComboOption {
  /** 选项值 */
  value: string;
  /** 主文本 */
  label: string;
  /** 右侧灰色小字 */
  meta?: string;
}

/** 下拉入参 */
export interface ComboProps {
  /** 选项列表 */
  options: ComboOption[];
  /** 当前值 */
  value: string;
  /** 标签 id */
  labelId: string;
  /** 选中回调 */
  onChange(value: string): void;
}

/** 通用下拉 */
export function Combo({ options, value, labelId, onChange }: ComboProps): ReactNode {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const pendingFocus = useRef<number | null>(null);
  const uid = useId();
  const menuId = `${uid}-menu`;
  const selectedIndex = options.findIndex(option => option.value === value);
  const current = options[selectedIndex];

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !openRef.current) return;
      event.stopImmediatePropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent): void => {
      if (root.current && event.target instanceof Node && !root.current.contains(event.target))
        setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const index = pendingFocus.current;
    pendingFocus.current = null;
    if (index !== null) items.current[index]?.focus();
  }, [open]);

  const openAt = (index: number): void => {
    pendingFocus.current = Math.max(0, Math.min(index, options.length - 1));
    setOpen(true);
  };

  const pick = (next: string): void => {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div className="dlgCombo" data-open={open} ref={root}>
      <button
        type="button"
        ref={trigger}
        className="dlgTrigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        aria-labelledby={labelId}
        onClick={() => setOpen(state => !state)}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          const fallback = event.key === 'ArrowDown' ? 0 : options.length - 1;
          const index = selectedIndex >= 0 ? selectedIndex : fallback;
          if (open) items.current[index]?.focus();
          else openAt(index);
        }}
      >
        {current ? current.label : value}
        <span className="dlgCaret" aria-hidden="true">
          ▾
        </span>
      </button>
      <div className="dlgMenu" id={menuId} role="listbox" aria-labelledby={labelId}>
        {options.map((option, index) => (
          <button
            key={option.value}
            type="button"
            role="option"
            className="dlgOption"
            aria-selected={option.value === value}
            ref={element => {
              items.current[index] = element;
            }}
            onClick={() => pick(option.value)}
            onKeyDown={event => {
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
              event.preventDefault();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              items.current[Math.max(0, Math.min(index + step, options.length - 1))]?.focus();
            }}
          >
            <span className="dlgOptionLabel">{option.label}</span>
            {option.meta === undefined ? null : (
              <span className="dlgOptionMeta">{option.meta}</span>
            )}
            {option.value === value ? <span aria-hidden="true">✓</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
