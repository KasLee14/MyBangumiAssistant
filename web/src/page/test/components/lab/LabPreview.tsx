/**
 * 实验室预览
 *
 * 职责：把示例载荷与边界状态装配成工具行交给视图容器。
 * 边界：只做状态装配，不解释载荷字段。
 */
import type { ReactNode } from 'react';

import { RESULT_SPECS } from '@bgm/contract';

import { toolFamilyOf, ToolResultView } from '../../../../components/views';
import type { ToolItemView, ToolResultView as ToolResultData } from '../../../../types/protocol';
import type { LabCase, LabView } from '../../types/lab';
import { isRecord } from '../../utils/labPayload';

/** 空结果：列表与资源清空、日历每天清空 */
function emptyOf(payload: unknown): unknown {
  if (!isRecord(payload)) return payload;
  if (Array.isArray(payload.data)) return { ...payload, data: [] };
  if (Array.isArray(payload.releases)) return { ...payload, releases: [] };
  if (Array.isArray(payload.days)) {
    const days = (payload.days as unknown[]).map(day =>
      isRecord(day) ? { ...day, subjects: [] } : day
    );
    return { ...payload, days };
  }
  return payload;
}

/** 把边界状态套到载荷上 */
function dataOf(payload: unknown, state: LabCase): unknown {
  if (state === 'empty') return emptyOf(payload);
  if (state === 'unknownKind')
    return isRecord(payload) ? { ...payload, kind: 'mystery_result' } : payload;
  return payload;
}

/** 组装一条工具行 */
function itemOf(view: LabView, payload: unknown, state: LabCase): ToolItemView {
  const result: ToolResultData =
    state === 'error'
      ? { blocks: [], isError: true, errorText: 'BGM_UPSTREAM：上游接口返回 502，请稍后重试。' }
      : { blocks: [], isError: false, data: dataOf(payload, state) };
  return {
    id: 1,
    version: 1,
    kind: 'tool',
    turn: 1,
    step: 1,
    callId: 'lab',
    name: state === 'unknownTool' ? 'render_mystery' : RESULT_SPECS[view.kind].tool,
    title: view.name,
    family: toolFamilyOf(view.kind),
    summary: '',
    state: 'ok',
    access: 'read',
    startedAt: 0,
    endedAt: 0,
    durationMs: 0,
    result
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
