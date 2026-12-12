/**
 * 参数表单
 *
 * 职责：按接口 schema 平铺字段，标量与复杂值各给控件。
 * 边界：不读业务组件，不决定示例值。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { ParamField, ParamSchema, ParamType } from '../../types/paramSchema';
import { isRecord } from '../../utils/labPayload';
import { FoldSection } from './FoldSection';
import { LabIcon } from './LabIcon';

/** 模板参数表单入参 */
export interface SchemaFormProps {
  /** 接口 schema */
  readonly schema: ParamSchema;
  /** 当前参数 */
  readonly value: unknown;
  /** 参数变化回调 */
  onChange(next: unknown): void;
  /** 重置为示例 */
  onReset(): void;
  /** 原始值标题 */
  readonly rawLabel?: string | undefined;
  /** 是否挂执行器原始值钩子 */
  readonly rawHook?: boolean | undefined;
  /** 表单上方的附加内容 */
  readonly leading?: ReactNode | undefined;
}

/** 草稿解析结果 */
type ParsedDraft =
  { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: string };

/** 类型的默认值 */
function defaultValue(type: ParamType): unknown {
  switch (type.kind) {
    case 'enum':
      return type.values?.[0] ?? '';
    case 'string':
      return '';
    case 'number':
      return 0;
    case 'boolean':
      return false;
    case 'array':
      return [];
    case 'json':
      return null;
    case 'object': {
      const next: Record<string, unknown> = {};
      for (const field of type.fields ?? []) {
        if (field.required) next[field.name] = defaultValue(field.type);
      }
      return next;
    }
  }
}

/** 是否用 JSON 框编辑 */
function isStructured(type: ParamType): boolean {
  return type.kind === 'object' || type.kind === 'array' || type.kind === 'json';
}

/** JSON 框的形状提示 */
function shapeLabel(type: ParamType): string {
  if (type.kind === 'object') return '对象 · JSON';
  if (type.kind === 'array') return '数组 · JSON';
  return 'JSON';
}

/** 序列化成两空格缩进 */
function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? 'null';
}

/** 解析 JSON 并核对顶层形状 */
function parseDraft(text: string, type: ParamType): ParsedDraft {
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, error: 'JSON 格式有误，预览保留上次有效值' };
  }
  if (value === null && (type.nullable === true || type.kind === 'json'))
    return { ok: true, value };
  if (type.kind === 'array') {
    return Array.isArray(value)
      ? { ok: true, value }
      : { ok: false, error: '这里是数组，请填 [ ]，预览保留上次有效值' };
  }
  if (type.kind === 'object') {
    return isRecord(value)
      ? { ok: true, value }
      : { ok: false, error: '这里是对象，请填 { }，预览保留上次有效值' };
  }
  return { ok: true, value };
}

/** JSON 框行数：按内容自适应，夹在 5 到 16 行 */
function rowCount(text: string): number {
  return Math.min(16, Math.max(5, text.split('\n').length));
}

/** 单个字段的编辑入参 */
interface FieldProps {
  /** 字段定义 */
  readonly field: ParamField;
  /** 当前值 */
  readonly value: unknown;
  /** 写回值或移除键 */
  onChange(next: unknown): void;
}

/** 标量控件 */
function ScalarControl({ field, value, onChange }: FieldProps): ReactNode {
  const { name, type } = field;
  if (type.kind === 'enum') {
    const values = type.values ?? [];
    const current = values.find(item => String(item) === String(value));
    return (
      <select
        className="paramInput"
        aria-label={name}
        value={current === undefined ? '' : String(current)}
        onChange={event => {
          const picked = values.find(item => String(item) === event.target.value);
          onChange(picked ?? null);
        }}
      >
        {field.required && !type.nullable ? null : <option value="">未设置</option>}
        {values.map(item => (
          <option key={String(item)} value={String(item)}>
            {String(item)}
          </option>
        ))}
      </select>
    );
  }
  if (type.kind === 'boolean') {
    return (
      <select
        className="paramInput"
        aria-label={name}
        value={typeof value === 'boolean' ? String(value) : ''}
        onChange={event => {
          onChange(event.target.value === '' ? null : event.target.value === 'true');
        }}
      >
        {field.required && !type.nullable ? null : <option value="">未设置</option>}
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    );
  }
  if (type.kind === 'number') {
    return (
      <input
        className="paramInput paramMono"
        type="number"
        step="any"
        aria-label={name}
        placeholder="未设置"
        value={typeof value === 'number' ? String(value) : ''}
        onChange={event => {
          const text = event.target.value;
          onChange(text === '' ? null : Number(text));
        }}
      />
    );
  }
  return (
    <input
      className="paramInput"
      aria-label={name}
      placeholder="未设置"
      value={typeof value === 'string' ? value : ''}
      onChange={event => {
        onChange(event.target.value);
      }}
    />
  );
}

/** JSON 草稿、校验与格式化 */
function useJsonDraft(type: ParamType, value: unknown, onChange: (next: unknown) => void) {
  const [text, setText] = useState(() => pretty(value));
  const [error, setError] = useState<string | null>(null);
  const emitted = useRef<unknown>(value);
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    setText(pretty(value));
    setError(null);
  }, [value]);
  const sync = (next: unknown): void => {
    emitted.current = next;
    setText(pretty(next));
    setError(null);
  };
  const apply = (next: string): void => {
    setText(next);
    const parsed = parseDraft(next, type);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    emitted.current = parsed.value;
    onChange(parsed.value);
  };
  const format = (): void => {
    apply(pretty(value));
  };
  return { text, error, apply, format, sync };
}

/** 单个字段行：折叠、可选开关与控件 */
function Field({ field, value, onChange }: FieldProps): ReactNode {
  const { name, type, required } = field;
  const present = required || value !== undefined;
  const [open, setOpen] = useState(false);
  const [stash, setStash] = useState<unknown>(undefined);
  const draft = useJsonDraft(type, value, onChange);
  const structured = isStructured(type);
  const enable = (next: boolean): void => {
    if (!next) {
      setStash(value);
      onChange(undefined);
      return;
    }
    const restored = stash ?? defaultValue(type);
    draft.sync(restored);
    setOpen(true);
    onChange(restored);
  };
  return (
    <div className="paramField">
      <FoldSection
        title={name}
        lead={
          <>
            {required ? (
              <b className="paramReq" title="必填">
                *
              </b>
            ) : null}
            {structured ? <small className="paramHint">{shapeLabel(type)}</small> : null}
          </>
        }
        actions={
          <>
            {structured && present ? (
              <button type="button" className="paramFormat" onClick={draft.format}>
                格式化
              </button>
            ) : null}
            {required ? null : (
              <input
                type="checkbox"
                className="paramCheck"
                aria-label={`${name} 是否传入`}
                checked={present}
                onChange={event => {
                  enable(event.target.checked);
                }}
              />
            )}
          </>
        }
        open={present && open}
        interactive={present}
        onToggle={() => {
          setOpen(!open);
        }}
      >
        {structured ? (
          <div className="paramJson">
            <textarea
              className="paramInput paramArea"
              aria-label={name}
              aria-invalid={draft.error !== null}
              aria-describedby={draft.error === null ? undefined : `${name}-error`}
              rows={rowCount(draft.text)}
              value={draft.text}
              onChange={event => {
                draft.apply(event.target.value);
              }}
              spellCheck={false}
            />
            {draft.error === null ? null : (
              <span className="paramError" role="alert" id={`${name}-error`}>
                {draft.error}
              </span>
            )}
          </div>
        ) : (
          <div className="paramValue">
            <ScalarControl field={field} value={value} onChange={onChange} />
          </div>
        )}
      </FoldSection>
    </div>
  );
}

/** 一组字段的编辑入参 */
interface FieldsProps {
  /** 字段定义 */
  readonly fields: readonly ParamField[];
  /** 当前对象 */
  value: unknown;
  /** 写回修改后的对象 */
  onChange(next: unknown): void;
}

/** 按顺序平铺字段，可选键取消时从对象移除 */
function Fields({ fields, value, onChange }: FieldsProps): ReactNode {
  const record = isRecord(value) ? value : {};
  return (
    <div className="paramFields">
      {fields.map(field => (
        <Field
          key={field.name}
          field={field}
          value={record[field.name]}
          onChange={next => {
            const updated = { ...record };
            if (next === undefined) delete updated[field.name];
            else updated[field.name] = next;
            onChange(updated);
          }}
        />
      ))}
    </div>
  );
}

/** 原始参数编辑 */
function RawEditor({
  label,
  hook,
  value,
  onChange
}: {
  label: string;
  hook: boolean;
  value: unknown;
  onChange(next: unknown): void;
}): ReactNode {
  const serialized = JSON.stringify(value, null, 2) ?? 'null';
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
      setError('JSON 语法有误');
    }
  };
  return (
    <div className="paramRaw">
      <textarea
        className="paramInput paramArea paramRawArea"
        data-lab-raw={hook ? '' : undefined}
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={apply}
        spellCheck={false}
        aria-label={label}
      />
      {error === null ? null : <span className="paramError">{error}</span>}
      <div className="paramRawActions">
        <button type="button" className="paramBtn paramAccent" onClick={apply}>
          应用
        </button>
      </div>
    </div>
  );
}

/** 模板参数表单 */
export function SchemaForm({
  schema,
  value,
  onChange,
  onReset,
  rawLabel = '原始参数',
  rawHook = false,
  leading
}: SchemaFormProps): ReactNode {
  const [rawOpen, setRawOpen] = useState(false);
  const [revision, resetForm] = useState(0);
  return (
    <div className="paramShell">
      {leading === undefined ? null : <div className="paramLeading">{leading}</div>}
      <div className="paramForm" key={revision} hidden={rawOpen}>
        <Fields fields={schema.fields} value={value} onChange={onChange} />
      </div>
      <div className="paramForm" key={`raw-${revision}`} hidden={!rawOpen}>
        <RawEditor label={rawLabel} hook={rawHook} value={value} onChange={onChange} />
      </div>
      <div className="paramFoot">
        <button
          type="button"
          className="paramBtn"
          onClick={() => {
            resetForm(n => n + 1);
            onReset();
          }}
        >
          <LabIcon name="reset" />
          重置示例
        </button>
        <button
          type="button"
          className="paramBtn paramAccent"
          data-lab-raw-toggle={rawHook ? '' : undefined}
          aria-pressed={rawOpen}
          onClick={() => {
            setRawOpen(!rawOpen);
          }}
        >
          <LabIcon name={rawOpen ? 'tuning' : 'code'} />
          {rawOpen ? '返回表单' : rawLabel}
        </button>
      </div>
    </div>
  );
}
