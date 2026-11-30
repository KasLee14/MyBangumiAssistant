/**
 * 内容块分发
 *
 * 职责：按 type 渲染 11 种内容块，未知类型显示原始数据。
 * 边界：不做载荷降级，降级在各组件里。
 */
import { warnUnknownBlockType } from '@bgm/contract';
import { memo, type ReactNode } from 'react';
import { ContentErrorBoundary } from './ContentErrorBoundary';
import { ContentRaw } from './ContentRaw';
import { ContentSkeleton } from './ContentSkeleton';
import { contentRenderer, type ContentBlockView } from './registry';

/** 内容块联合类型 */
export type { ContentBlockView } from './registry';

/** 按块类型分发渲染 */
export const ContentBlock = memo(function ContentBlock({ block }: { block: ContentBlockView }): ReactNode {
  const render = contentRenderer(block.type);
  if (render === undefined) {
    warnUnknownBlockType(block.type);
    return <ContentRaw kind={String(block.type)} data={block.props} />;
  }

  return (
    <ContentErrorBoundary kind={block.type} data={block.props}>
      {block.pending === true ? <ContentSkeleton /> : render(block)}
    </ContentErrorBoundary>
  );
});
