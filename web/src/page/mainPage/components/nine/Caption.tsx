/**
 * 表格题目编辑
 *
 * 职责：提供原地编辑、保存、取消与删除控件。
 * 边界：仅提交用户操作，不读写草稿。
 */
import { InlineEdit } from '@noir/ui';
import { type ReactNode } from 'react';

/** 绘制表格编辑图标 */
export function Icon({ name }: { name: 'pencil' | 'add' | 'trash' | 'save' }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'pencil' ? (
        <path d="m15 5 4 4M4 20l4.7-1.1L21 6.6a1.8 1.8 0 0 0 0-2.5L19.9 3a1.8 1.8 0 0 0-2.5 0L5 15.3Z" />
      ) : name === 'save' ? (
        <path d="m4 12 5 5L20 6" />
      ) : name === 'trash' ? (
        <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
      ) : (
        <path d="M5 12h14M12 5v14" />
      )}
    </svg>
  );
}

/** 原地修改标题或小标题 */
export function Caption({
  value,
  field,
  editable,
  editing,
  start,
  save,
  cancel,
  remove,
  disabled
}: {
  value: string;
  field: string;
  editable: boolean;
  editing: boolean;
  start: () => void;
  save: (text: string) => void;
  cancel: () => void;
  remove: (() => void) | undefined;
  disabled: boolean;
}): ReactNode {
  if (!editable) return <strong>{value}</strong>;
  return (
    <InlineEdit
      label={field}
      value={value}
      maxLength={field === '标题' ? 32 : 14}
      editing={editing}
      disabled={disabled}
      onEditingChange={next => {
        if (next) start();
        else cancel();
      }}
      onCommit={save}
      {...(remove ? { onRemove: remove, removeLabel: '删除' + field.replace('的小标题', '') } : {})}
    />
  );
}
