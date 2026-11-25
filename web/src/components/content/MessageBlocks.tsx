/**
 * 助手正文渲染入口
 *
 * 职责：按顺序渲染文本块与内容块，并做块级比较。
 * 边界：不提供外层容器与光标，由调用方给。
 */
import { memo, type ReactNode } from 'react';
import type { MessageBlock } from '../../types/protocol';
import { DURATION, SHIFT } from '../../constants/motion';
import { AnimatedContent } from '../motion/vendor/AnimatedContent';
import { ContentBlock } from './index';
import { Markdown } from './markdown';

/** 单个块的槽位 */
interface BlockSlotProps {
  /** 块数据 */
  block: MessageBlock;
  /** 是否挂入场动画 */
  animate: boolean;
}

/** 块级比较，跳过无关重渲染 */
function sameSlot(prev: BlockSlotProps, next: BlockSlotProps): boolean {
  const before = prev.block;
  const after = next.block;
  if (before === after) return prev.animate === next.animate;
  if (before.type === 'text' || after.type === 'text') return false;
  return before.type === after.type
    && before.pending === true
    && after.pending === true
    && prev.animate === next.animate;
}

/** 单个块的槽位 */
const BlockSlot = memo(function BlockSlot({ block, animate }: BlockSlotProps): ReactNode {
  if (block.type === 'text') return <Markdown text={block.text} />;
  const rendered = <ContentBlock block={block} />;
  if (!animate) return rendered;
  return (
    <AnimatedContent
      container="#app-stage-scroll"
      distance={SHIFT.reveal}
      duration={DURATION.reveal}
      ease="power2.out"
      threshold={0.05}
    >
      {rendered}
    </AnimatedContent>
  );
}, sameSlot);

/** 渲染入口入参 */
export interface MessageBlocksProps {
  /** 块序列 */
  blocks: MessageBlock[];
  /** 流式期：不挂入场动画 */
  streaming?: boolean;
  /** 是否挂内容块入场动画 */
  animate?: boolean;
}

/** 助手正文渲染入口 */
export const MessageBlocks = memo(function MessageBlocks({
  blocks, streaming = false, animate = true,
}: MessageBlocksProps): ReactNode {
  return (
    <>
      {blocks.map((block, index) => (
        <BlockSlot key={index} block={block} animate={animate && !streaming} />
      ))}
    </>
  );
});
