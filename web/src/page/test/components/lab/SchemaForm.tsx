/**
 * 参数表单
 *
 * 职责：按接口 schema 生成配置项行、数组卡与底部动作条。
 * 边界：不读组件实现，不维护字段词表。
 */
import { useEffect, useState, type ReactNode } from 'react';

import type { ParamField, ParamSchema, ParamType } from '../../types/paramSchema';
import { isRecord } from '../../utils/labPayload';

/** 路径：对象键与数组下标 */
type ParamPath = readonly (string | number)[];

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

/** 写回路径上的值 */
function updateAt(root: unknown, path: ParamPath, next: unknown): unknown {
  if (path.length === 0) return next;
  const [head, ...rest] = path;
  if (head === undefined) return next;
  if (typeof head === 'number') {
    const list: unknown[] = Array.isArray(root) ? [...(root as unknown[])] : [];
    list[head] = updateAt(list[head], rest, next);
    return list;
  }
  const record = isRecord(root) ? { ...root } : {};
  record[head] = updateAt(record[head], rest, next);
  return record;
}

/** 删除路径上的键 */
function removeAt(root: unknown, path: ParamPath): unknown {
  const head = path[0];
  if (head === undefined) return root;
  const rest = path.slice(1);
  if (typeof head === 'number') {
    if (!Array.isArray(root)) return root;
    const list: unknown[] = [...(root as unknown[])];
    if (rest.length === 0) list.splice(head, 1);
    else list[head] = removeAt(list[head], rest);
    return list;
  }
  if (!isRecord(root)) return root;
  const record = { ...root };
  if (rest.length === 0) delete record[head];
  else record[head] = removeAt(record[head], rest);
  return record;
}

/** 读路径上的值 */
function readAt(root: unknown, path: ParamPath): unknown {
  let current = root;
  for (const part of path) {
    if (typeof part === 'number') {
      if (!Array.isArray(current)) return undefined;
      current = current[part];
    } else {
      if (!isRecord(current)) return undefined;
      current = current[part];
    }
  }
  return current;
}

/** 路径上的键是否存在 */
function hasAt(root: unknown, path: ParamPath): boolean {
  const head = path[path.length - 1];
  if (path.length === 0 || head === undefined || typeof head === 'number') return true;
  const parent = readAt(root, path.slice(0, -1));
  return isRecord(parent) && Object.prototype.hasOwnProperty.call(parent, head);
}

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

/** 追加一条默认条目 */
function appendAt(
  path: ParamPath,
  list: readonly unknown[],
  item: ParamType,
  onChangeAt: (path: ParamPath, next: unknown) => void
): void {
  onChangeAt(path, [...list, defaultValue(item)]);
}

/** 标量控件 */
function ValueControl({
  field,
  value,
  disabled,
  onChange
}: {
  field: ParamField;
  value: unknown;
  disabled: boolean;
  onChange(next: unknown): void;
}): ReactNode {
  const type = field.type;
  if (type.kind === 'enum') {
    const values = type.values ?? [];
    const current = values.find(item => String(item) === String(value));
    return (
      <select
        className="paramInput"
        aria-label={field.name}
        disabled={disabled}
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
        aria-label={field.name}
        disabled={disabled}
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
        aria-label={field.name}
        disabled={disabled}
        placeholder="未设置"
        value={typeof value === 'number' ? String(value) : ''}
        onChange={event => {
          const text = event.target.value;
          onChange(text === '' ? null : Number(text));
        }}
      />
    );
  }
  const text = typeof value === 'string' ? value : '';
  if (text.length > 60) {
    return (
      <textarea
        className="paramInput paramArea"
        aria-label={field.name}
        disabled={disabled}
        placeholder="未设置"
        rows={3}
        value={text}
        onChange={event => {
          onChange(event.target.value);
        }}
      />
    );
  }
  return (
    <input
      className="paramInput"
      aria-label={field.name}
      disabled={disabled}
      placeholder="未设置"
      value={text}
      onChange={event => {
        onChange(event.target.value);
      }}
    />
  );
}

/** JSON 编辑框 */
function JsonArea({
  field,
  value,
  disabled,
  onChange
}: {
  field: ParamField;
  value: unknown;
  disabled: boolean;
  onChange(next: unknown): void;
}): ReactNode {
  const serialized = JSON.stringify(value, null, 1) ?? 'null';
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
    <>
      <textarea
        className="paramInput paramArea"
        aria-label={field.name}
        disabled={disabled}
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={apply}
        spellCheck={false}
      />
      {error === null ? null : <span className="paramError">{error}</span>}
    </>
  );
}

/** 可选字段的开关 */
function PresenceCheck({
  label,
  present,
  onChange
}: {
  label: string;
  present: boolean;
  onChange(next: boolean): void;
}): ReactNode {
  return (
    <input
      type="checkbox"
      className="paramCheck"
      aria-label={`${label} 是否传入`}
      checked={present}
      onChange={event => {
        onChange(event.target.checked);
      }}
    />
  );
}

/** 一条数组记录 */
function ItemCard({
  fields,
  index,
  path,
  root,
  onChangeAt,
  onRemoveAt,
  onRemove
}: {
  fields: readonly ParamField[];
  index: number;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  onRemoveAt(path: ParamPath): void;
  onRemove(): void;
}): ReactNode {
  return (
    <article className="paramItem">
      <div className="paramItemHead">
        <span className="paramItemNo">第 {index + 1} 项</span>
        <button type="button" className="paramRemove" onClick={onRemove}>
          删除
        </button>
      </div>
      <div className="paramGrid">
        {fields.map(field => (
          <FieldCell
            key={field.name}
            field={field}
            path={path}
            root={root}
            onChangeAt={onChangeAt}
            onRemoveAt={onRemoveAt}
          />
        ))}
      </div>
    </article>
  );
}

/** 数组编辑区 */
function ArrayEditor({
  field,
  path,
  root,
  onChangeAt,
  onRemoveAt,
  disabled
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  onRemoveAt(path: ParamPath): void;
  disabled: boolean;
}): ReactNode {
  const item = field.type.item;
  const current = readAt(root, path);
  const list: unknown[] = Array.isArray(current) ? (current as unknown[]) : [];
  if (item === undefined || item.kind === 'json') {
    return (
      <JsonArea
        field={field}
        value={current}
        disabled={disabled}
        onChange={next => {
          onChangeAt(path, next);
        }}
      />
    );
  }
  const add = (
    <button
      type="button"
      className="paramAdd"
      disabled={disabled}
      onClick={() => {
        appendAt(path, list, item, onChangeAt);
      }}
    >
      + 添加一项
    </button>
  );
  if (item.kind === 'object') {
    const fields = item.fields ?? [];
    return (
      <>
        {list.length === 0 ? <p className="paramEmpty">还没有条目。</p> : null}
        {list.map((_entry, index) => (
          <ItemCard
            key={index}
            fields={fields}
            index={index}
            path={[...path, index]}
            root={root}
            onChangeAt={onChangeAt}
            onRemoveAt={onRemoveAt}
            onRemove={() => {
              const next = [...list];
              next.splice(index, 1);
              onChangeAt(path, next);
            }}
          />
        ))}
        {add}
      </>
    );
  }
  return (
    <>
      {list.length === 0 ? <p className="paramEmpty">还没有条目。</p> : null}
      {list.map((entry, index) => (
        <div className="paramListRow" key={index}>
          <ValueControl
            field={{ name: `条目 ${index + 1}`, required: false, type: item }}
            value={entry}
            disabled={disabled}
            onChange={next => {
              const updated = [...list];
              updated[index] = next;
              onChangeAt(path, updated);
            }}
          />
          <button
            type="button"
            className="paramRemove"
            aria-label="删除条目"
            onClick={() => {
              const updated = [...list];
              updated.splice(index, 1);
              onChangeAt(path, updated);
            }}
          >
            删除
          </button>
        </div>
      ))}
      {add}
    </>
  );
}

/** 对象编辑区 */
function ObjectBox({
  field,
  path,
  root,
  onChangeAt,
  onRemoveAt
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  onRemoveAt(path: ParamPath): void;
}): ReactNode {
  return (
    <div className="paramBox">
      <div className="paramGrid">
        {(field.type.fields ?? []).map(child => (
          <FieldCell
            key={child.name}
            field={child}
            path={path}
            root={root}
            onChangeAt={onChangeAt}
            onRemoveAt={onRemoveAt}
          />
        ))}
      </div>
    </div>
  );
}

/** 字段控件：按类型选表单 */
function FieldBody({
  field,
  path,
  root,
  onChangeAt,
  onRemoveAt,
  disabled
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  onRemoveAt(path: ParamPath): void;
  disabled: boolean;
}): ReactNode {
  if (field.type.kind === 'object') {
    return (
      <ObjectBox
        field={field}
        path={path}
        root={root}
        onChangeAt={onChangeAt}
        onRemoveAt={onRemoveAt}
      />
    );
  }
  if (field.type.kind === 'array') {
    return (
      <ArrayEditor
        field={field}
        path={path}
        root={root}
        onChangeAt={onChangeAt}
        onRemoveAt={onRemoveAt}
        disabled={disabled}
      />
    );
  }
  if (field.type.kind === 'json') {
    return (
      <JsonArea
        field={field}
        value={readAt(root, path)}
        disabled={disabled}
        onChange={next => {
          onChangeAt(path, next);
        }}
      />
    );
  }
  return (
    <ValueControl
      field={field}
      value={readAt(root, path)}
      disabled={disabled}
      onChange={next => {
        onChangeAt(path, next);
      }}
    />
  );
}

/** 网格里的一个字段 */
function FieldCell({
  field,
  path,
  root,
  onChangeAt,
  onRemoveAt
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  onRemoveAt(path: ParamPath): void;
}): ReactNode {
  const full = [...path, field.name];
  const present = field.required ? true : hasAt(root, full);
  const complex = field.type.kind === 'object' || field.type.kind === 'array';
  const wide = complex || /url|href|link|image|cover|avatar|icon/i.test(field.name);
  return (
    <div className="paramField" data-span={wide ? '2' : '1'}>
      <span className="paramLabel">
        {field.name}
        {field.required ? (
          <em className="paramReq">必填</em>
        ) : (
          <PresenceCheck
            label={field.name}
            present={present}
            onChange={next => {
              if (next) onChangeAt(full, defaultValue(field.type));
              else onRemoveAt(full);
            }}
          />
        )}
      </span>
      <FieldBody
        field={field}
        path={full}
        root={root}
        onChangeAt={onChangeAt}
        onRemoveAt={onRemoveAt}
        disabled={!present}
      />
    </div>
  );
}

/** 顶层的一个参数 */
function ParamRow({
  field,
  path,
  root,
  onChangeAt,
  onRemoveAt
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  onRemoveAt(path: ParamPath): void;
}): ReactNode {
  const full = [...path, field.name];
  const present = field.required ? true : hasAt(root, full);
  const list = readAt(root, full);
  return (
    <div className="param" data-off={present ? 'false' : 'true'}>
      <div className="paramHead">
        <span className="paramName">{field.name}</span>
        {field.required ? (
          <span className="paramReq">必填</span>
        ) : (
          <PresenceCheck
            label={field.name}
            present={present}
            onChange={next => {
              if (next) onChangeAt(full, defaultValue(field.type));
              else onRemoveAt(full);
            }}
          />
        )}
        {field.type.kind === 'array' && Array.isArray(list) ? (
          <span className="paramNote">{list.length} 条</span>
        ) : null}
      </div>
      <FieldBody
        field={field}
        path={full}
        root={root}
        onChangeAt={onChangeAt}
        onRemoveAt={onRemoveAt}
        disabled={!present}
      />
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
        <button type="button" className="paramBtn paramBtnAuto" onClick={apply}>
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
  const changeAt = (path: ParamPath, next: unknown): void => {
    onChange(updateAt(value, path, next));
  };
  const removePath = (path: ParamPath): void => {
    onChange(removeAt(value, path));
  };
  return (
    <div className="paramShell">
      <div className="paramForm">
        {leading}
        {rawOpen ? (
          <RawEditor label={rawLabel} hook={rawHook} value={value} onChange={onChange} />
        ) : (
          schema.fields.map(field => (
            <ParamRow
              key={field.name}
              field={field}
              path={[]}
              root={value}
              onChangeAt={changeAt}
              onRemoveAt={removePath}
            />
          ))
        )}
      </div>
      <div className="paramFoot">
        <button type="button" className="paramBtn" onClick={onReset}>
          重置示例
        </button>
        <button
          type="button"
          className="paramBtn"
          data-lab-raw-toggle={rawHook ? '' : undefined}
          aria-pressed={rawOpen}
          onClick={() => {
            setRawOpen(!rawOpen);
          }}
        >
          {rawLabel}
        </button>
      </div>
    </div>
  );
}
