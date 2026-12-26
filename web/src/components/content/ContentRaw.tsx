/**
 * 原始数据兜底
 *
 * 职责：显示一句说明与可折叠的原始数据。
 * 边界：不判断数据哪里不对，也不修复它。
 */
import { Disclosure } from '@noir/ui';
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
    <section className="viewBlock appCard" role="status">
      <p className="vSectionNote">{`「${kind}」没能渲染成视图，下面是原始数据。`}</p>
      <Disclosure className="vFold" label="原始数据">
        <pre className="toolText">{stringify(data)}</pre>
      </Disclosure>
    </section>
  );
}
