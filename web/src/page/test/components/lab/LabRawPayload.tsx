/**
 * 原始值编辑
 *
 * 职责：整段编辑值 JSON，语法错误时保留上一份可用值。
 * 边界：不做结构校验，字段级降级交给视图。
 */
import { useEffect, useState, type ReactNode } from 'react';

/** 原始编辑入参 */
export interface LabRawPayloadProps {
  /** 当前值 */
  readonly payload: unknown;
  /** 值变化回调 */
  onChange(next: unknown): void;
  /** 重置为示例 */
  onReset(): void;
  /** 字段标题 */
  readonly label?: string | undefined;
  /** 是否挂执行器钩子 */
  readonly showHook?: boolean | undefined;
}

/** 原始值编辑 */
export function LabRawPayload({
  payload,
  onChange,
  onReset,
  label = '原始载荷',
  showHook = true
}: LabRawPayloadProps): ReactNode {
  const serialized = JSON.stringify(payload, null, 2) ?? 'null';
  const [text, setText] = useState(serialized);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setText(serialized);
    setError(null);
  }, [serialized]);
  const apply = (): void => {
    try {
      onChange(JSON.parse(text) as unknown);
      setError(null);
    } catch {
      setError('JSON 语法有误：预览仍用上一份内容。');
    }
  };
  return (
    <div className="labField">
      <span className="labFieldName">{label}</span>
      <textarea
        className="labFieldArea labRawArea"
        data-lab-raw={showHook ? '' : undefined}
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={apply}
        spellCheck={false}
      />
      {error === null ? null : <span className="labFieldError">{error}</span>}
      <div className="labRawActions">
        <button type="button" className="labGhost" onClick={apply}>
          应用
        </button>
        <button type="button" className="labGhost" onClick={onReset}>
          重置示例
        </button>
      </div>
    </div>
  );
}
