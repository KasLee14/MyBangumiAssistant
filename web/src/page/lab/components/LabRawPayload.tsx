/**
 * 原始载荷编辑
 *
 * 职责：整段编辑载荷 JSON，语法错误时保留上一份可用载荷。
 * 边界：不做结构校验，字段级降级交给视图。
 */
import { useEffect, useState, type ReactNode } from 'react';

/** 原始编辑入参 */
export interface LabRawPayloadProps {
  /** 当前载荷 */
  readonly payload: unknown;
  /** 载荷变化回调 */
  onChange(next: unknown): void;
  /** 重置为示例 */
  onReset(): void;
}

/** 原始载荷编辑 */
export function LabRawPayload({ payload, onChange, onReset }: LabRawPayloadProps): ReactNode {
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
      setError('JSON 语法有误：预览仍用上一份载荷。');
    }
  };
  return (
    <div className="labField">
      <span className="labFieldName">原始载荷</span>
      <textarea
        className="labFieldArea labRawArea"
        data-lab-raw=""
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
