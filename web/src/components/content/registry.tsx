/**
 * 内容块注册表
 *
 * 职责：把 kind 映射到组件，并给出中文名与判定。
 * 边界：不做载荷校验与降级。
 */
import type { ReactNode } from 'react';
import type { ContentKind } from '../../types/content';
import type { MessageBlock } from '../../types/protocol';
import { CONTENT_META } from './meta';
import { Callout } from './impl/Callout';
import { CompareTable } from './impl/CompareTable';
import { DataTable } from './impl/DataTable';
import { Gallery } from './impl/Gallery';
import { InfoBox } from './impl/InfoBox';
import { LinkList } from './impl/LinkList';
import { ProgressView } from './impl/ProgressView';
import { QuoteBlock } from './impl/QuoteBlock';
import { StatsCard } from './impl/StatsCard';
import { SubjectCards } from './impl/SubjectCards';
import { TagCloud } from './impl/TagCloud';
import { Timeline } from './impl/Timeline';

/** 协议块类型转发 */
export type { ContentBlockView, MessageBlock } from '../../types/protocol';

/** 某 kind 的协议块成员 */
export type ContentBlockOf<K extends ContentKind> = Extract<MessageBlock, { type: K }>;

/** base 条目类型 */
export type BaseTranscriptKind =
  | 'header' | 'user' | 'assistant' | 'notice' | 'error'
  | 'reasoning' | 'tool' | 'turn' | 'confirmation';

/** base 条目清单 */
export const BASE_KINDS = [
  'header', 'user', 'assistant', 'notice', 'error', 'reasoning', 'tool', 'turn', 'confirmation',
] as const satisfies readonly BaseTranscriptKind[];

/** base 条目集合 */
const BASE_KIND_SET: ReadonlySet<string> = new Set<string>(BASE_KINDS);

/** 判断是否为 base 条目 */
export function isBaseTranscriptKind(value: unknown): value is BaseTranscriptKind {
  return typeof value === 'string' && BASE_KIND_SET.has(value);
}

/** 一个 kind 的渲染入口 */
export interface ContentRenderer<K extends ContentKind> {
  /** 渲染函数 */
  readonly render: (block: ContentBlockOf<K>) => ReactNode;
}

/** 注册表本体 */
export const CONTENT_RENDERERS = {
  SubjectCards: { render: block => <SubjectCards view={block.props} /> },
  StatsCard: { render: block => <StatsCard view={block.props} /> },
  ProgressView: { render: block => <ProgressView view={block.props} /> },
  InfoBox: { render: block => <InfoBox view={block.props} /> },
  DataTable: { render: block => <DataTable view={block.props} /> },
  Timeline: { render: block => <Timeline view={block.props} /> },
  TagCloud: { render: block => <TagCloud view={block.props} /> },
  Gallery: { render: block => <Gallery view={block.props} /> },
  CompareTable: { render: block => <CompareTable view={block.props} /> },
  QuoteBlock: { render: block => <QuoteBlock view={block.props} /> },
  Callout: { render: block => <Callout view={block.props} /> },
  LinkList: { render: block => <LinkList view={block.props} /> },
} satisfies { [K in ContentKind]: ContentRenderer<K> };

/** kind 的中文名 */
export const CONTENT_TITLES = Object.fromEntries(
  (Object.keys(CONTENT_META) as ContentKind[]).map(kind => [kind, CONTENT_META[kind].title]),
) as Record<ContentKind, string>;

/** kind 清单 */
export const CONTENT_KINDS: readonly ContentKind[] = Object.keys(CONTENT_RENDERERS) as ContentKind[];

/** 内容 kind 集合 */
const KIND_SET: ReadonlySet<string> = new Set<string>(CONTENT_KINDS);

/** 判断是否为内容 kind */
export function isContentKind(value: unknown): value is ContentKind {
  return typeof value === 'string' && KIND_SET.has(value);
}

/** 按 type 取渲染器 */
function rendererOf(type: ContentKind): ContentRenderer<ContentKind> {
  return CONTENT_RENDERERS[type] as ContentRenderer<ContentKind>;
}

/** 取某个 type 的渲染函数 */
export function contentRenderer(type: unknown): ((block: ContentBlockOf<ContentKind>) => ReactNode) | undefined {
  return isContentKind(type) ? rendererOf(type).render : undefined;
}
