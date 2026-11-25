/**
 * 原始数据兜底
 *
 * 职责：显示一句说明与可折叠的原始数据。
 * 边界：不判断数据哪里不对，也不修复它。
 */
import type { ReactNode } from 'react';

/** 序列化原始数据 */
function stringify(raw: unknown): string {
  try {
    return JSON.stringify(raw, null, 2) ?? String(raw);
  } catch {
    return '[这段数据无法序列化]';
  }
}

/** 原始数据兜底视图 */
export function ContentRaw({ kind, data }: { kind: string; data: unknown }): ReactNode {
  return (
    <section className="contentBlock contentFallback" role="status">
      <p className="contentFallbackLine">
        <span className="contentFallbackMark" aria-hidden="true">△</span>
        <span className="contentFallbackText">{`内容条目「${kind}」的数据不完整，无法展示。`}</span>
      </p>
      <details className="contentFallbackRaw">
        <summary>原始数据</summary>
        <pre className="contentFallbackPre">{stringify(data)}</pre>
      </details>
    </section>
  );
}
