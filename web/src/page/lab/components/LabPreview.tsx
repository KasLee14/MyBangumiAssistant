/**
 * 实验室预览
 *
 * 职责：把示例载荷与边界状态装配成工具行交给视图容器。
 * 边界：只做状态装配，不改写载荷字段。
 */
import type { ReactNode } from 'react';
import type { ToolFamily } from '@bgm/contract';
import type { ToolItemView, ToolResultView as ToolResultData } from '../../../types/protocol';
import type { LabCase, LabView } from '../types';
import { ToolResultView } from '../../../components/views/ToolResultView';
import { isRecord } from '../utils/payload';

/** 工具名到过程区图标族 */
const FAMILY: Readonly<Record<LabView['tool'], ToolFamily>> = {
  search: 'search',
  browse: 'calendar',
  get_details: 'detail',
  get_relations: 'list',
  get_subject_comments: 'tools',
  get_user_collections: 'list',
};

/** 空结果：列表清空、日历每天清空 */
function emptyOf(payload: unknown): unknown {
  if (!isRecord(payload)) return payload;
  if (Array.isArray(payload.data)) return { ...payload, data: [] };
  if (Array.isArray(payload.days)) {
    const days = payload.days.map(day => (isRecord(day) ? { ...day, subjects: [] } : day));
    return { ...payload, days };
  }
  return payload;
}

/** 把边界状态套到载荷上 */
function dataOf(payload: unknown, state: LabCase): unknown {
  if (state === 'empty') return emptyOf(payload);
  if (state === 'unknownKind') return isRecord(payload) ? { ...payload, kind: 'mystery_result' } : payload;
  return payload;
}

/** 组装一条工具行 */
function itemOf(view: LabView, payload: unknown, state: LabCase): ToolItemView {
  const result: ToolResultData = state === 'error'
    ? { blocks: [], isError: true, errorText: 'BGM_UPSTREAM：上游接口返回 502，请稍后重试。' }
    : { blocks: [], isError: false, data: dataOf(payload, state) };
  return {
    id: 1,
    version: 1,
    kind: 'tool',
    turn: 1,
    step: 1,
    callId: 'lab',
    name: state === 'unknownTool' ? 'render_mystery' : view.tool,
    title: view.name,
    family: FAMILY[view.tool],
    summary: '',
    state: 'ok',
    access: 'read',
    startedAt: 0,
    endedAt: 0,
    durationMs: 0,
    result,
  };
}

/** 预览入参 */
export interface LabPreviewProps {
  /** 当前条目 */
  readonly view: LabView;
  /** 当前载荷 */
  readonly payload: unknown;
  /** 边界状态 */
  readonly state: LabCase;
}

/** 实验室预览 */
export function LabPreview({ view, payload, state }: LabPreviewProps): ReactNode {
  return <ToolResultView item={itemOf(view, payload, state)} />;
}
