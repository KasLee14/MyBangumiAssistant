/**
 * 对象字段表单
 *
 * 职责：按值类型渲染文本、数字、布尔与 JSON 控件并回写对象。
 * 边界：只改当前对象，不判断视图能否渲染。
 */
import { useEffect, useState, type ReactNode } from 'react';

import { isRecord } from '../../utils/labPayload';

/** 表单入参 */
export interface LabPayloadFormProps {
  /** 当前对象值 */
  readonly payload: unknown;
  /** 值变化回调 */
  onChange(next: unknown): void;
}

/** 单个控件的入参 */
interface ControlProps {
  /** 字段名 */
  readonly name: string;
  /** 当前值 */
  readonly value: unknown;
  /** 值变化回调 */
  onChange(next: unknown): void;
}

/** 文本控件 */
function TextField({ name, value, onChange }: ControlProps): ReactNode {
  const text = typeof value === 'string' ? value : '';
  return (
    <label className="labField">
      <span className="labFieldName">{name}</span>
      <input
        className="labFieldInput"
        value={text}
        onChange={event => {
          onChange(event.target.value);
        }}
      />
    </label>
  );
}

/** 数字控件 */
function NumberField({ name, value, onChange }: ControlProps): ReactNode {
  const text = typeof value === 'number' ? String(value) : '';
  return (
    <label className="labField">
      <span className="labFieldName">{name}</span>
      <input
        className="labFieldInput"
        type="number"
        step="any"
        value={text}
        onChange={event => {
          const raw = event.target.value;
          const next = raw === '' ? null : Number(raw);
          onChange(Number.isFinite(next) ? next : null);
        }}
      />
    </label>
  );
}

/** 布尔控件 */
function FlagField({ name, value, onChange }: ControlProps): ReactNode {
  return (
    <label className="labField">
      <span className="labFieldName">{name}</span>
      <select
        className="labFieldSelect"
        value={String(value)}
        onChange={event => {
          onChange(event.target.value === 'true');
        }}
      >
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    </label>
  );
}

/** JSON 控件 */
function JsonField({ name, value, onChange }: ControlProps): ReactNode {
  const serialized = JSON.stringify(value, null, 1) ?? 'null';
  const [text, setText] = useState(serialized);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setText(serialized);
    setError(null);
  }, [serialized]);
  const apply = (): void => {
    try {
      onChange(text.trim() === '' ? null : (JSON.parse(text) as unknown));
      setError(null);
    } catch {
      setError('JSON 语法有误');
    }
  };
  return (
    <label className="labField">
      <span className="labFieldName">{name}</span>
      <textarea
        className="labFieldArea"
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={apply}
        spellCheck={false}
      />
      {error === null ? null : <span className="labFieldError">{error}</span>}
    </label>
  );
}

/** 对象数组控件 */
function ListField({
  name,
  value,
  onChange
}: {
  name: string;
  value: readonly unknown[];
  onChange(next: unknown[]): void;
}): ReactNode {
  return (
    <div className="labField">
      <div className="labFieldHead">
        <span className="labFieldName">{name}</span>
        <span className="labFieldHint">{`${value.length} 项`}</span>
      </div>
      <div className="labGroup">
        {value.length === 0 ? <p className="labGroupEmpty">这个数组是空的。</p> : null}
        {value.map((item, index) => (
          <div className="labItem" key={index}>
            <div className="labItemHead">
              <span>{`第 ${index + 1} 项`}</span>
              <button
                type="button"
                className="labDelete"
                onClick={() => onChange(value.filter((_, at) => at !== index))}
              >
                删除
              </button>
            </div>
            <ItemFields
              value={item}
              onChange={next =>
                onChange(value.map((current, at) => (at === index ? next : current)))
              }
            />
          </div>
        ))}
        <button type="button" className="labAdd" onClick={() => onChange([...value, {}])}>
          添加一项
        </button>
      </div>
    </div>
  );
}

/** 一个对象下的字段 */
function ItemFields({
  value,
  onChange
}: {
  value: unknown;
  onChange(next: unknown): void;
}): ReactNode {
  if (!isRecord(value)) return <JsonField name="值" value={value} onChange={onChange} />;
  return (
    <div className="labItemGrid">
      {Object.entries(value).map(([key, field]) => (
        <FieldBlock
          key={key}
          name={key}
          value={field}
          onChange={next => onChange({ ...value, [key]: next })}
        />
      ))}
    </div>
  );
}

/** 按值类型选择控件 */
function FieldBlock({ name, value, onChange }: ControlProps): ReactNode {
  if (typeof value === 'number')
    return <NumberField name={name} value={value} onChange={onChange} />;
  if (typeof value === 'boolean')
    return <FlagField name={name} value={value} onChange={onChange} />;
  if (Array.isArray(value) && value.every(item => isRecord(item))) {
    return <ListField name={name} value={value} onChange={onChange} />;
  }
  if (isRecord(value)) {
    return (
      <div className="labField">
        <div className="labFieldHead">
          <span className="labFieldName">{name}</span>
          <span className="labFieldHint">{`${Object.keys(value).length} 个字段`}</span>
        </div>
        <div className="labGroup">
          <ItemFields value={value} onChange={onChange} />
        </div>
      </div>
    );
  }
  if (typeof value === 'string' || value === null || value === undefined) {
    return <TextField name={name} value={value} onChange={onChange} />;
  }
  return <JsonField name={name} value={value} onChange={onChange} />;
}

/** 载荷字段表单 */
export function LabPayloadForm({ payload, onChange }: LabPayloadFormProps): ReactNode {
  if (!isRecord(payload)) return <JsonField name="载荷" value={payload} onChange={onChange} />;
  return (
    <div>
      {Object.entries(payload).map(([key, value]) => (
        <FieldBlock
          key={key}
          name={key}
          value={value}
          onChange={next => onChange({ ...payload, [key]: next })}
        />
      ))}
    </div>
  );
}
