/**
 * 组件工作台预览
 *
 * 职责：在聊天流外壳里渲染当前结果的组件预览。
 * 边界：只读载荷与边界状态，不取数、不发送。
 */
import type { ReactNode } from 'react';

import { LAB_CASES } from '../constants/labViews';
import type { LabCase, LabView } from '../types/lab';
import { LabPreview } from './lab/LabPreview';
import { LabStream } from './LabStream';

/** 组件工作台预览入参 */
export interface LabWorkbenchProps {
  /** 当前条目 */
  readonly view: LabView;
  /** 当前载荷 */
  readonly payload: unknown;
  /** 边界状态 */
  readonly state: LabCase;
}

/** 组件工作台预览 */
export function LabWorkbench({ view, payload, state }: LabWorkbenchProps): ReactNode {
  const stateLabel = LAB_CASES.find(option => option.key === state)?.label ?? '正常';
  return (
    <LabStream title={view.name} id={view.kind} note={stateLabel} hook="lab">
      <LabPreview view={view} payload={payload} state={state} />
    </LabStream>
  );
}
