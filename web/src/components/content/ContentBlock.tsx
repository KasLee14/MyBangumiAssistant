/**
 * 内容块分发
 *
 * 职责：渲染文本块；历史遗留的卡片块跳过并告警一次。
 * 边界：不做载荷降级，正文文本交给 Markdown。
 */
import { memo, type ReactNode } from 'react';

import { warnUnknownBlockType } from '@bgm/contract';

import type { MessageBlock } from '../../types/protocol';
import { Markdown } from './markdown';

/** 按块类型分发；非文本块不占位 */
export const ContentBlock = memo(function ContentBlock({
  block
}: {
  block: MessageBlock;
}): ReactNode {
  if (block.type === 'text') {
    return typeof block.text === 'string' ? <Markdown text={block.text} /> : null;
  }
  warnUnknownBlockType(String(block.type));
  return null;
});
