/**
 * 参数表单
 *
 * 职责：按接口 schema 生成记录卡、字段行与类型控件。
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

/** 顶层参数块 */
type ParamBlock =
  | { readonly kind: 'facts'; readonly fields: readonly ParamField[] }
  | { readonly kind: 'object'; readonly field: ParamField }
  | { readonly kind: 'records'; readonly field: ParamField };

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

/** 卡头标题字段 */
function titleFieldOf(fields: readonly ParamField[]): ParamField | undefined {
  const preferred = fields.find(
    field =>
      (field.name === 'name' || field.name === 'title' || field.name === 'label') &&
      field.type.kind === 'string'
  );
  return preferred ?? fields.find(field => field.type.kind === 'string');
}

/** 卡头编号字段 */
function idFieldOf(fields: readonly ParamField[]): ParamField | undefined {
  return fields.find(field => field.name === 'id' && field.type.kind === 'number');
}

/** 卡头标签字段 */
function tagFieldOf(fields: readonly ParamField[]): ParamField | undefined {
  return fields.find(field => field.type.kind === 'enum');
}

/** 顶层字段分组 */
function blocksOf(fields: readonly ParamField[]): readonly ParamBlock[] {
  const blocks: ParamBlock[] = [];
  let facts: ParamField[] = [];
  for (const field of fields) {
    const isRecords = field.type.kind === 'array' && field.type.item?.kind === 'object';
    if (field.type.kind === 'object' || isRecords) {
      if (facts.length > 0) blocks.push({ kind: 'facts', fields: facts });
      facts = [];
      blocks.push({ kind: isRecords ? 'records' : 'object', field });
    } else {
      facts.push(field);
    }
  }
  if (facts.length > 0) blocks.push({ kind: 'facts', fields: facts });
  return blocks;
}

/** 字段控件 */
function ValueInput({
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
    const values = type.values ?? [];
    const current = values.find(item => String(item) === String(value));
    return (
      <select
        className="paramTag"
        aria-label={field.name}
        value={current === undefined ? '' : String(current)}
        onChange={event => {
          const picked = values.find(item => String(item) === event.target.value);
          if (picked !== undefined) onChange(picked);
          else onChange(null);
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
    const on = value === true;
    return (
      <button
        type="button"
        className="paramSwitch"
        role="switch"
        aria-checked={on}
        aria-label={field.name}
        data-unset={value === null || value === undefined ? 'true' : 'false'}
        onClick={() => {
          onChange(!on);
        }}
      >
        <i />
      </button>
    );
  }
  if (type.kind === 'number') {
    return (
      <input
        className="paramValue"
        data-mono="true"
        type="number"
        step="any"
        aria-label={field.name}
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
        className="paramValue paramArea"
        aria-label={field.name}
        placeholder="未设置"
        rows={3}
        value={text}
        onChange={event => {
          onChange(event.target.value);
        }}
      />
    );
  }
  const link = field.name.toLowerCase().includes('url') || /^https?:\/\//.test(text);
  return (
    <input
      className="paramValue"
      data-link={link ? 'true' : undefined}
      aria-label={field.name}
      placeholder="未设置"
      value={text}
      onChange={event => {
        onChange(event.target.value);
      }}
    />
  );
}

/** JSON 编辑块 */
function JsonArea({
  field,
  value,
  onChange
}: {
  field: ParamField;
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
    <div className="paramStack">
      <div className="paramStackHead">
        <span className="paramFactKey" title={field.name}>
          {field.name}
        </span>
        <span className="paramSecCount">JSON</span>
      </div>
      <textarea
        className="paramValue paramArea"
        aria-label={field.name}
        value={text}
        onChange={event => setText(event.target.value)}
        onBlur={apply}
        spellCheck={false}
      />
      {error === null ? null : <span className="paramError">{error}</span>}
    </div>
  );
}

/** 标量数组行 */
function ScalarListRow({
  item,
  index,
  value,
  onChange,
  onRemove
}: {
  item: ParamType;
  index: number;
  value: unknown;
  onChange(next: unknown): void;
  onRemove(): void;
}): ReactNode {
  return (
    <div className="paramListRow">
      <span className="paramListIdx">{String(index + 1).padStart(2, '0')}</span>
      <ValueInput
        field={{ name: `条目 ${index + 1}`, required: false, type: item }}
        value={value}
        onChange={onChange}
      />
      <button type="button" className="paramListDel" aria-label="删除条目" onClick={onRemove}>
        ×
      </button>
    </div>
  );
}

/** 一条记录卡 */
function RecordCard({
  fields,
  path,
  root,
  index,
  onChangeAt,
  onRemove
}: {
  fields: readonly ParamField[];
  path: ParamPath;
  root: unknown;
  index: number;
  onChangeAt(path: ParamPath, next: unknown): void;
  onRemove(): void;
}): ReactNode {
  const [open, setOpen] = useState(index === 0);
  const titleField = titleFieldOf(fields);
  const idField = idFieldOf(fields);
  const tagField = tagFieldOf(fields);
  const used = new Set<string>();
  if (titleField !== undefined) used.add(titleField.name);
  if (idField !== undefined) used.add(idField.name);
  if (tagField !== undefined) used.add(tagField.name);
  const rest = fields.filter(field => !used.has(field.name));
  const title = titleField === undefined ? '' : readAt(root, [...path, titleField.name]);
  const id = idField === undefined ? undefined : readAt(root, [...path, idField.name]);
  return (
    <article className="paramRec" data-open={open ? 'true' : 'false'}>
      <div className="paramRecHead">
        <span className="paramRecIdx">{String(index + 1).padStart(2, '0')}</span>
        {titleField === undefined ? (
          <span className="paramRecNameStatic">条目 {index + 1}</span>
        ) : (
          <input
            className="paramRecName"
            aria-label={titleField.name}
            placeholder="未命名"
            value={typeof title === 'string' ? title : ''}
            onChange={event => {
              onChangeAt([...path, titleField.name], event.target.value);
            }}
          />
        )}
        {tagField === undefined ? null : (
          <ValueInput
            field={tagField}
            value={readAt(root, [...path, tagField.name])}
            onChange={next => {
              onChangeAt([...path, tagField.name], next);
            }}
          />
        )}
        {idField === undefined ? null : (
          <input
            className="paramRecId"
            type="number"
            step="any"
            aria-label={idField.name}
            value={typeof id === 'number' ? String(id) : ''}
            onChange={event => {
              const text = event.target.value;
              onChangeAt([...path, idField.name], text === '' ? null : Number(text));
            }}
          />
        )}
        <button
          type="button"
          className="paramRecChev"
          aria-expanded={open}
          aria-label={open ? '收起该条' : '展开该条'}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? '▾' : '▸'}
        </button>
      </div>
      {open ? (
        <div className="paramRecBody">
          <ParamFacts fields={rest} path={path} root={root} onChangeAt={onChangeAt} />
          <div className="paramRecFoot">
            <button type="button" className="paramDel" onClick={onRemove}>
              删除该条
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** 数组字段块 */
function ArrayBlock({
  field,
  path,
  root,
  onChangeAt,
  top = false
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
  top?: boolean | undefined;
}): ReactNode {
  const item = field.type.item;
  const full = [...path, field.name];
  const current = readAt(root, full);
  const list: unknown[] = Array.isArray(current) ? (current as unknown[]) : [];
  if (item === undefined || item.kind === 'json') {
    return <JsonArea field={field} value={current} onChange={next => onChangeAt(full, next)} />;
  }
  const isRecords = item.kind === 'object';
  const head = (
    <div className={top ? 'paramSecHead' : 'paramStackHead'}>
      <span className={top ? 'paramSecName' : 'paramFactKey'}>{field.name}</span>
      <span className="paramSecCount">{isRecords ? `${list.length} 条` : String(list.length)}</span>
      <button
        type="button"
        className="paramAdd"
        onClick={() => {
          appendAt(full, list, item, onChangeAt);
        }}
      >
        + 添加
      </button>
    </div>
  );
  const rows = isRecords
    ? list.map((_entry, index) => (
        <RecordCard
          key={index}
          fields={item.fields ?? []}
          path={[...full, index]}
          root={root}
          index={index}
          onChangeAt={onChangeAt}
          onRemove={() => {
            const next = [...list];
            next.splice(index, 1);
            onChangeAt(full, next);
          }}
        />
      ))
    : list.map((entry, index) => (
        <ScalarListRow
          key={index}
          item={item}
          index={index}
          value={entry}
          onChange={next => {
            const updated = [...list];
            updated[index] = next;
            onChangeAt(full, updated);
          }}
          onRemove={() => {
            const updated = [...list];
            updated.splice(index, 1);
            onChangeAt(full, updated);
          }}
        />
      ));
  const body = (
    <>
      {list.length === 0 ? <p className="paramEmpty">还没有条目。</p> : null}
      {rows}
    </>
  );
  if (top) {
    return (
      <section className="paramRecSec">
        {head}
        {body}
      </section>
    );
  }
  return (
    <div className="paramStack">
      {head}
      <div className="paramNest">{body}</div>
    </div>
  );
}

/** 一个字段节点 */
function ParamNode({
  field,
  path,
  root,
  onChangeAt
}: {
  field: ParamField;
  path: ParamPath;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
}): ReactNode {
  const { name, type } = field;
  const fieldPath = [...path, name];
  if (type.kind === 'object') {
    return (
      <div className="paramStack">
        <div className="paramStackHead">
          <span className="paramFactKey" title={name}>
            {name}
          </span>
          <span className="paramSecCount">{type.fields?.length ?? 0} 项</span>
        </div>
        <div className="paramNest">
          <ParamFacts
            fields={type.fields ?? []}
            path={fieldPath}
            root={root}
            onChangeAt={onChangeAt}
          />
        </div>
      </div>
    );
  }
  if (type.kind === 'json') {
    return (
      <JsonArea
        field={field}
        value={readAt(root, fieldPath)}
        onChange={next => onChangeAt(fieldPath, next)}
      />
    );
  }
  if (type.kind === 'array') {
    return <ArrayBlock field={field} path={path} root={root} onChangeAt={onChangeAt} />;
  }
  return (
    <div className="paramFact">
      <span className="paramFactKey" title={name}>
        {name}
      </span>
      <ValueInput
        field={field}
        value={readAt(root, fieldPath)}
        onChange={next => onChangeAt(fieldPath, next)}
      />
    </div>
  );
}

/** 一组字段行 */
function ParamFacts({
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
    <div className="paramFacts">
      {fields.map(field => (
        <ParamNode key={field.name} field={field} path={path} root={root} onChangeAt={onChangeAt} />
      ))}
    </div>
  );
}

/** 顶层对象卡 */
function ObjectCard({
  field,
  root,
  onChangeAt
}: {
  field: ParamField;
  root: unknown;
  onChangeAt(path: ParamPath, next: unknown): void;
}): ReactNode {
  const fields = field.type.fields ?? [];
  return (
    <article className="paramObjCard">
      <div className="paramObjHead">
        <span className="paramObjName">{field.name}</span>
        <span className="paramSecCount">{fields.length} 项</span>
      </div>
      <div className="paramObjBody">
        <ParamFacts fields={fields} path={[field.name]} root={root} onChangeAt={onChangeAt} />
      </div>
    </article>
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
      {blocksOf(schema.fields).map(block => {
        if (block.kind === 'facts') {
          return (
            <ParamFacts
              key={block.fields[0]?.name ?? 'facts'}
              fields={block.fields}
              path={[]}
              root={value}
              onChangeAt={changeAt}
            />
          );
        }
        if (block.kind === 'object') {
          return (
            <ObjectCard
              key={block.field.name}
              field={block.field}
              root={value}
              onChangeAt={changeAt}
            />
          );
        }
        return (
          <ArrayBlock
            key={block.field.name}
            field={block.field}
            path={[]}
            root={value}
            onChangeAt={changeAt}
            top
          />
        );
      })}
      <RawJson label={rawLabel} hook={rawHook} value={value} onChange={onChange} />
      <button type="button" className="paramReset" onClick={onReset}>
        重置示例
      </button>
    </div>
  );
}
