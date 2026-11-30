/**
 * 引用块
 *
 * 职责：渲染保留换行与空白的引用或日志文本。
 * 边界：不做截断，溢出交给外层滚动。
 */
import type { ReactNode } from 'react';
import { ContentRaw } from '../../ContentRaw';
import { isRecord, readFlag, readMaybeText, readText, reading } from '../../payload';

/** 入参 */
export interface QuoteBlockProps {
  /** 区块标题（例：接口原始响应） */
  title?: string | undefined;
  /** 正文，保留换行与空白（例：{"subject_id":1424}） */
  text: string;
  /** 是否等宽呈现（例：true） */
  mono: boolean;
}

/** 引用块 */
export function QuoteBlock({ view }: { view: QuoteBlockProps }): ReactNode {
  if (!isRecord(view)) return <ContentRaw kind="QuoteBlock" data={view} />;

  const r = reading('QuoteBlock');
  const text = readText(r, view.text, 'text');
  const mono = readFlag(r, view.mono, 'mono', false);
  const title = readMaybeText(r, view.title, 'title');

  return (
    <figure className="contentBlock contentQuote" aria-label={title === undefined || title === '' ? '引用' : title}>
      {title === undefined || title === '' ? null : (
        <figcaption className="contentQuoteTitle">{title}</figcaption>
      )}
      {mono ? <pre className="contentQuoteBody contentQuoteMono">{text}</pre> : <div className="contentQuoteBody">{text}</div>}
    </figure>
  );
}
