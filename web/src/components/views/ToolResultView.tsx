/**
 * 工具结果视图容器
 *
 * 职责：按结果状态选择错误、空态、视图或文本回落。
 * 边界：不解释载荷字段，字段降级交给视图组件。
 */
import type { ReactNode } from 'react';

import type { ToolResultKind } from '@bgm/contract';

import type { ToolItemView } from '../../types/protocol';
import { ContentErrorBoundary } from '../content';
import { Empty } from './parts/Meta';
import { TOOL_VIEWS } from './registry';

/** 空结果的分工具提示 */
const EMPTY_HINT: Readonly<Record<string, string>> = {
  search_subjects: '换个关键词，或者改成按分类浏览。',
  search_persons: '换个关键词再试一次。',
  search_characters: '换个关键词再试一次。',
  get_calendar: '这一档还没有放送数据。',
  browse_subjects: '放宽评分下限，或者换一年再看。',
  get_details: '这一条没有取到数据，换一条再试。',
  get_relations: '这部作品还没有登记关联条目。',
  get_subject_comments: '这部作品还没有评论。',
  get_user_collections: '这个用户没有公开收藏。',
  search_releases: '换个关键词，或者用中文译名、日文原名再试一次。'
};

/** 已告警过的结果键 */
const warned = new Set<string>();

/** 判断是否为普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 取结果种类 */
function kindOf(data: unknown): string | null {
  if (!isRecord(data)) return null;
  const kind = data.kind;
  return typeof kind === 'string' && kind !== '' ? kind : null;
}

/** 判断结果是否为空 */
function isEmpty(data: Record<string, unknown>): boolean {
  const inner = data.data;
  if (Array.isArray(inner)) return inner.length === 0;
  const releases = data.releases;
  if (Array.isArray(releases)) return releases.length === 0;
  const days = data.days;
  if (!Array.isArray(days)) return false;
  return days.every(
    day => isRecord(day) && Array.isArray(day.subjects) && day.subjects.length === 0
  );
}

/** 取视图组件，未登记返回 undefined */
function viewOf(kind: string): ((props: { data: unknown }) => ReactNode) | undefined {
  return TOOL_VIEWS[kind as ToolResultKind] as unknown as
    ((props: { data: unknown }) => ReactNode) | undefined;
}

/** 判为未登记时的一次性告警 */
function warnUnknown(tool: string, kind: string | null): void {
  const key = `${tool}:${kind ?? '?'}`;
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(
    `[views] 工具「${tool}」的结果种类「${kind ?? '未知'}」没有登记视图，已回落为文本。`
  );
}

/** 未登记时的原始文本 */
function fallbackText(item: ToolItemView, data: unknown): string {
  const text = item.result?.text;
  if (text !== undefined && text.trim() !== '') return text;
  return typeof data === 'undefined' ? '' : JSON.stringify(data, null, 2);
}

/** 工具显示名：优先中文标题，未知工具退回原始名 */
function toolLabel(item: ToolItemView): string {
  if (item.title !== '') return item.title;
  return item.name !== '' ? item.name : '工具调用';
}

/** 工具结果视图容器 */
export function ToolResultView({ item }: { item: ToolItemView }): ReactNode {
  const result = item.result;
  if (result === undefined) return null;
  if (result.isError === true) {
    return (
      <div className="toolError" role="status">
        {`${toolLabel(item)}调用失败：${result.errorText ?? '未返回原因。'}`}
      </div>
    );
  }
  const data = result.data;
  const kind = kindOf(data);
  const view = kind === null ? undefined : viewOf(kind);
  if (view === undefined) {
    if (data === undefined) return null;
    warnUnknown(item.name, kind);
    return <pre className="toolText">{fallbackText(item, data)}</pre>;
  }
  if (isRecord(data) && isEmpty(data)) {
    return <Empty main="没有结果。" hint={EMPTY_HINT[item.name] ?? null} />;
  }
  const View = view;
  return (
    <div className="viewBlock appCard">
      <ContentErrorBoundary kind={kind ?? '未知'} data={data}>
        <View data={data} />
      </ContentErrorBoundary>
    </div>
  );
}
