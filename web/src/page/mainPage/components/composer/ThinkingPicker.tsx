/**
 * 思考强度入口
 *
 * 职责：显示当前思考级别并就地切换。
 * 边界：不维护级别清单，清单由宿主下发。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useActions, useAppSelector } from '../../../../store';
import type { ThinkingLevelName } from '../../../../types/protocol';

/** 思考强度入口 */
export function ThinkingPicker(): ReactNode {
  const actions = useActions();
  const thinking = useAppSelector(state => state.stream.thinking);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent): void => {
      if (anchor.current && event.target instanceof Node && !anchor.current.contains(event.target))
        setOpen(false);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 依赖即触发条件
  }, [thinking.current, thinking.supported]);

  const pick = async (level: ThinkingLevelName, label: string): Promise<void> => {
    setBusy(true);
    try {
      await actions.pickThinkingLevel(level, label);
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const noModel = thinking.available.length === 0;
  const unsupported = !noModel && !thinking.supported;
  const text = noModel
    ? '思考'
    : unsupported
      ? '思考 · 不支持'
      : `思考 · ${thinking.currentLabel || '未设置'}`;
  const title = noModel
    ? '尚未选择模型，无法设置思考强度'
    : unsupported
      ? '当前模型不支持思考'
      : `思考强度：${thinking.currentLabel}（${thinking.current}）；点选会保存为本机默认`;

  return (
    <div className="thinkingAnchor" ref={anchor}>
      <button
        type="button"
        className="thinkingTrigger"
        disabled={noModel || unsupported || busy}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={title}
        onClick={() => setOpen(value => !value)}
      >
        {text}
      </button>
      {open ? (
        <div className="appGlass thinkingMenu" role="listbox" aria-label="思考强度">
          <div className="menuMaterial" />
          <div className="menuViewport">
            <div className="menuLabel">思考强度</div>
            {thinking.available.map(option => (
              <button
                key={option.level}
                type="button"
                role="option"
                aria-selected={option.level === thinking.current}
                className={`menuItem${option.level === thinking.current ? ' selected' : ''}`}
                disabled={busy}
                onClick={() => void pick(option.level, option.label)}
              >
                <span>{option.label}</span>
                <span className="hint">{option.level}</span>
              </button>
            ))}
            <div className="menuSeparator" />
            <div className="menuLabel">选择会保存为本机默认，重启后保留</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
