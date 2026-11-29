/**
 * 内容块分发
 *
 * 职责：按 type 渲染 12 种内容块，未知类型丢弃告警。
 * 边界：不做载荷降级，降级在各组件里。
 */
import { memo, type ReactNode } from 'react';
import { warnUnknownBlockType } from '../../../../bangumi/src/utils/web/message-blocks';
import { ContentErrorBoundary } from './ContentErrorBoundary';
import { ContentSkeleton } from './ContentSkeleton';
import { contentRenderer, type ContentBlockView } from './registry';

/** 内容块联合类型 */
export type { ContentBlockView } from './registry';

/** 按块类型分发渲染 */
export const ContentBlock = memo(function ContentBlock({ block }: { block: ContentBlockView }): ReactNode {
  const render = contentRenderer(block.type);
  if (render === undefined) {
    warnUnknownBlockType(block.type);
    return null;
  }

  return (
    <ContentErrorBoundary kind={block.type} data={block.props}>
      {block.pending === true ? <ContentSkeleton /> : render(block)}
    </ContentErrorBoundary>
  );
});
