/**
 * 内容块预览
 *
 * 职责：走真实分发链路渲染当前载荷。
 * 边界：不做载荷组装，组装失败只显示原因。
 */
import type { ReactNode } from 'react';
import { ContentBlock, type ContentBlockView } from '../../../components/content';
import { ContentErrorBoundary } from '../../../components/content/ContentErrorBoundary';
import type { ContentKind } from '../../../types/content';

/** 预览区 */
export function LabPreview({ kind, payload, problem }: {
  /** 内容块类型 */
  kind: ContentKind;
  /** 已组装的载荷 */
  payload: unknown;
  /** 组装失败的原因 */
  problem: string | null;
}): ReactNode {
  if (problem !== null) {
    return <div className="labProblem" role="status">{`还不能预览：${problem}`}</div>;
  }
  return (
    <ContentErrorBoundary kind={kind} data={payload}>
      <ContentBlock block={{ type: kind, pending: false, props: payload } as ContentBlockView} />
    </ContentErrorBoundary>
  );
}
