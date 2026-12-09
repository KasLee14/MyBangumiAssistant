/**
 * 参数表单
 *
 * 职责：按接口 schema 生成顶层字段卡、控件与折叠条目。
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

/** 路径文本 */
function pathText(path: ParamPath): string {
  let text = '';
  for (const part of path) {
    if (typeof part === 'number') text += `[${part}]`;
    else text = text === '' ? part : `${text}.${part}`;
  }
  return text;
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

/** 复杂字段占两列 */
function spanOf(type: ParamType): number {
  return type.kind === 'object' || type.kind === 'array' ? 2 : 1;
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

/** JSON 编辑 */
function JsonInput({
  label,
  bare,
  value,
  onChange
}: {
  label: string;
  bare: boolean;
  value: unknown;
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
    <div className="paramField">
      {bare ? null : (
        <div className="paramFieldHead">
          <span className="paramLabel paramLabelRaw">{label}</span>
        </div>
      )}
      <textarea
        className="paramInput paramTextarea"
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={apply}
        spellCheck={false}
      />
      {error === null ? null : <span className="paramError">{error}</span>}
    </div>
  );
}

/** 枚举选择 */
function EnumInput({
  value,
  type,
  required,
  onChange
}: {
  value: unknown;
  type: ParamType;
  required: boolean;
  onChange(next: unknown): void;
}): ReactNode {
  const values = type.values ?? [];
  const current = values.find(item => String(item) === String(value));
  return (
    <select
      className="paramInput"
      value={current === undefined ? '' : String(current)}
      onChange={event => {
        const picked = values.find(item => String(item) === event.target.value);
        if (picked !== undefined) onChange(picked);
        else onChange(null);
      }}
    >
      {required && !type.nullable ? null : <option value="">未设置</option>}
      {values.map(item => (
        <option key={String(item)} value={String(item)}>
          {String(item)}
        </option>
      ))}
    </select>
  );
}

/** 标量控件 */
function ScalarInput({
  field,
  value,
  onChange
}: {
  field: ParamField;
  value: unknown;
  onChange(next: unknown): void;
}): ReactNode {
  const type = field.type;
  if (type.kind === 'enum') {
    return <EnumInput value={value} type={type} required={field.required} onChange={onChange} />;
  }
  if (type.kind === 'boolean') {
    return (
      <select
        className="paramInput"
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
        className="paramInput"
        type="number"
        step="any"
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
        className="paramInput paramTextarea"
        value={text}
        rows={3}
        onChange={event => {
          onChange(event.target.value);
        }}
      />
    );
  }
  return (
    <input
      className="paramInput"
      value={text}
      onChange={event => {
        onChange(event.target.value);
      }}
    />
  );
}

/** 标量字段 */
function ScalarField({
  field,
  path,
  root,
  onChangeAt,
  bare
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  bare: boolean;
}): ReactNode {
  const input = (
    <ScalarInput
      field={field}
      value={readAt(root, path)}
      onChange={next => {
        onChangeAt(path, next);
      }}
    />
  );
  if (bare) return input;
  return (
    <div className="paramField">
      <div className="paramFieldHead">
        <span className="paramLabel paramLabelRaw">{field.name}</span>
      </div>
      {input}
    </div>
  );
}

/** 对象或数组的字段网格 */
function SchemaFields({
  fields,
  path,
  root,
  onChangeAt
}: {
  fields: readonly ParamField[];
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
}): ReactNode {
  return (
    <div className="paramGrid">
      {fields.map(field => (
        <div className="paramCell" data-span={spanOf(field.type)} key={field.name}>
          <SchemaNode
            field={field}
            path={[...path, field.name]}
            root={root}
            onChangeAt={onChangeAt}
          />
        </div>
      ))}
    </div>
  );
}

/** 对象字段 */
function ObjectField({
  field,
  path,
  root,
  onChangeAt,
  bare
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  bare: boolean;
}): ReactNode {
  if (bare) {
    return (
      <SchemaFields
        fields={field.type.fields ?? []}
        path={path}
        root={root}
        onChangeAt={onChangeAt}
      />
    );
  }
  return (
    <div className="paramObject">
      <div className="paramObjectHead">
        <span className="paramLabel paramLabelRaw">{field.name}</span>
      </div>
      <SchemaFields
        fields={field.type.fields ?? []}
        path={path}
        root={root}
        onChangeAt={onChangeAt}
      />
    </div>
  );
}

/** 可折叠条目 */
function SchemaItem({
  open,
  title,
  children
}: {
  open: boolean;
  title: string;
  children: ReactNode;
}): ReactNode {
  const [expanded, setExpanded] = useState(open);
  return (
    <details
      className="paramItem"
      open={expanded}
      onToggle={event => {
        setExpanded(event.currentTarget.open);
      }}
    >
      <summary className="paramItemHead">
        <span className="paramItemTitle paramLabelRaw">{title}</span>
        <span className="paramChevron">›</span>
      </summary>
      <div className="paramItemBody">{children}</div>
    </details>
  );
}

/** 对象数组 */
function ObjectArrayField({
  field,
  path,
  root,
  onChangeAt,
  bare
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  bare: boolean;
}): ReactNode {
  const type = field.type;
  const item = type.item;
  if (item?.kind !== 'object') return null;
  const list = Array.isArray(readAt(root, path)) ? (readAt(root, path) as unknown[]) : [];
  return (
    <div className="paramArray paramItemList">
      {bare ? null : (
        <div className="paramArrayHead">
          <span className="paramLabel paramLabelRaw">{field.name}</span>
          <span className="paramCount">{list.length}</span>
          <button
            type="button"
            className="paramAdd"
            onClick={() => {
              appendAt(path, list, item, onChangeAt);
            }}
          >
            + 添加
          </button>
        </div>
      )}
      {list.length === 0 ? <p className="paramEmpty">还没有条目。</p> : null}
      {list.map((_entry, index) => (
        <SchemaItem key={index} open={index === 0} title={pathText([...path, index])}>
          <SchemaFields
            fields={item.fields ?? []}
            path={[...path, index]}
            root={root}
            onChangeAt={onChangeAt}
          />
          <div className="paramItemFoot">
            <span className="paramItemId">{`第 ${index + 1} 项`}</span>
            <button
              type="button"
              className="paramRemove"
              onClick={() => {
                const next = [...list];
                next.splice(index, 1);
                onChangeAt(path, next);
              }}
            >
              删除
            </button>
          </div>
        </SchemaItem>
      ))}
    </div>
  );
}

/** 标量数组 */
function ScalarArrayField({
  field,
  path,
  root,
  onChangeAt,
  bare
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  bare: boolean;
}): ReactNode {
  const type = field.type;
  const item = type.item;
  if (item === undefined) return null;
  const list = Array.isArray(readAt(root, path)) ? (readAt(root, path) as unknown[]) : [];
  return (
    <div className="paramArray">
      {bare ? null : (
        <div className="paramArrayHead">
          <span className="paramLabel paramLabelRaw">{field.name}</span>
          <span className="paramCount">{list.length}</span>
          <button
            type="button"
            className="paramAdd"
            onClick={() => {
              appendAt(path, list, item, onChangeAt);
            }}
          >
            + 添加
          </button>
        </div>
      )}
      {list.length === 0 ? <p className="paramEmpty">还没有条目。</p> : null}
      {list.map((entry, index) => (
        <div className="schemaRow" key={index}>
          <div className="paramField">
            <div className="paramFieldHead">
              <span className="paramLabel paramLabelRaw">{`${field.name}[${index}]`}</span>
            </div>
            <ScalarInput
              field={{ name: field.name, required: false, type: item }}
              value={entry}
              onChange={next => {
                const updated = [...list];
                updated[index] = next;
                onChangeAt(path, updated);
              }}
            />
          </div>
          <button
            type="button"
            className="paramRemove"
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
    </div>
  );
}

/** 数组字段 */
function ArrayField({
  field,
  path,
  root,
  onChangeAt,
  bare
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  bare: boolean;
}): ReactNode {
  const item = field.type.item;
  if (item === undefined || item.kind === 'json') {
    return (
      <JsonInput
        label={field.name}
        bare={bare}
        value={readAt(root, path)}
        onChange={next => {
          onChangeAt(path, next);
        }}
      />
    );
  }
  if (item.kind === 'object') {
    return (
      <ObjectArrayField field={field} path={path} root={root} onChangeAt={onChangeAt} bare={bare} />
    );
  }
  return (
    <ScalarArrayField field={field} path={path} root={root} onChangeAt={onChangeAt} bare={bare} />
  );
}

/** 按 schema 选择节点 */
function SchemaNode({
  field,
  path,
  root,
  onChangeAt,
  bare = false
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  bare?: boolean;
}): ReactNode {
  switch (field.type.kind) {
    case 'object':
      return (
        <ObjectField field={field} path={path} root={root} onChangeAt={onChangeAt} bare={bare} />
      );
    case 'array':
      return (
        <ArrayField field={field} path={path} root={root} onChangeAt={onChangeAt} bare={bare} />
      );
    case 'json':
      return (
        <JsonInput
          label={field.name}
          bare={bare}
          value={readAt(root, path)}
          onChange={next => {
            onChangeAt(path, next);
          }}
        />
      );
    default:
      return (
        <ScalarField field={field} path={path} root={root} onChangeAt={onChangeAt} bare={bare} />
      );
  }
}

/** 数组动作：条数与添加 */
function ArrayActions({ count, onAdd }: { count: number; onAdd(): void }): ReactNode {
  return (
    <span className="paramArrayActions">
      <span className="paramCount">{count}</span>
      <button type="button" className="paramAdd" onClick={onAdd}>
        + 添加
      </button>
    </span>
  );
}

/** 顶层字段卡 */
function ParamCard({
  field,
  root,
  onChangeAt
}: {
  field: ParamField;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
}): ReactNode {
  const path: ParamPath = [field.name];
  const item = field.type.item;
  const isList = field.type.kind === 'array' && item !== undefined && item.kind !== 'json';
  const current = readAt(root, path);
  const list = isList && Array.isArray(current) ? (current as unknown[]) : [];
  return (
    <section className="paramCard appCard">
      <div className="paramCardHead">
        <span className="paramCardName">{field.name}</span>
        {isList ? (
          <ArrayActions
            count={list.length}
            onAdd={() => {
              if (item === undefined) return;
              appendAt(path, list, item, onChangeAt);
            }}
          />
        ) : null}
      </div>
      <div className="paramCardBody">
        <SchemaNode field={field} path={path} root={root} onChangeAt={onChangeAt} bare />
      </div>
    </section>
  );
}

/** 原始参数 */
function RawJson({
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
  const [open, setOpen] = useState(false);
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
  if (!open) {
    return (
      <button
        type="button"
        className="paramRawOpen"
        data-lab-raw-toggle={hook ? '' : undefined}
        onClick={() => {
          setOpen(true);
        }}
      >
        <span>{label}</span>
        <span className="paramRawHint">展开</span>
      </button>
    );
  }
  return (
    <div className="paramRaw">
      <div className="paramRawHead">
        <span>{label}</span>
        <button
          type="button"
          className="paramRawClose"
          onClick={() => {
            setOpen(false);
          }}
        >
          收起
        </button>
      </div>
      <textarea
        className="paramRawArea"
        data-lab-raw={hook ? '' : undefined}
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={apply}
        spellCheck={false}
      />
      {error === null ? null : <span className="paramError">{error}</span>}
      <div className="paramRawActions">
        <button type="button" className="paramGhost" onClick={apply}>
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
  rawHook = false
}: SchemaFormProps): ReactNode {
  const changeAt = (path: ParamPath, next: unknown): void => {
    onChange(updateAt(value, path, next));
  };
  return (
    <div className="paramForm">
      <div className="paramCards">
        {schema.fields.map(field => (
          <ParamCard key={field.name} field={field} root={value} onChangeAt={changeAt} />
        ))}
      </div>
      <RawJson label={rawLabel} hook={rawHook} value={value} onChange={onChange} />
      <button type="button" className="paramReset" onClick={onReset}>
        重置示例
      </button>
    </div>
  );
}
