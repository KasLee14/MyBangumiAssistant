/**
 * 助手正文渲染入口
 *
 * 职责：按顺序渲染文本块，非文本块交给分发器跳过。
 * 边界：不提供外层容器与光标，由调用方给。
 */
import { memo, type ReactNode } from 'react';

import type { MessageBlock } from '../../types/protocol';
import { BlockReveal } from '../motion/BlockReveal';
import { ContentBlock } from './ContentBlock';

/** 单个块的槽位 */
interface BlockSlotProps {
  /** 块数据 */
  block: MessageBlock;
  /** 是否挂入场动画 */
  animate: boolean;
}

/** 单个块的槽位 */
const BlockSlot = memo(function BlockSlot({ block, animate }: BlockSlotProps): ReactNode {
  const rendered = <ContentBlock block={block} />;
  if (!animate || block.type !== 'text') return rendered;
  return <BlockReveal container="#app-stage-scroll">{rendered}</BlockReveal>;
});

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
  blocks,
  streaming = false,
  animate = true
}: MessageBlocksProps): ReactNode {
  return (
    <>
      {blocks.map((block, index) => (
        <BlockSlot key={index} block={block} animate={animate && !streaming} />
      ))}
    </>
  );
});
