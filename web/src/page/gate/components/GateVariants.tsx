import type { ReactNode } from 'react';
import { ContentBlock } from '../../../components/content';
import { variantsOf } from '../../../gate/cases';
import type { GateStatus } from '../../../gate/engine';
import { statusLabel } from '../constants/labels';

/**
 * 四宫格：一个 kind 的四种输入并排。
 *
 * **为什么并排而不是逐个点开**：这四种输入守的是四件不同的事（能渲染 / 空也能成块 / 缺必填只
 * 局部降级 / 类型错才整块兜底），差异只有放在一起看才成立。分四次点开，人得靠记忆比对。
 *
 * 四格与 48 条契约用例**共用同一份载荷派生**（`variantsOf` → `cases.ts` 里的
 * `legalPayload` / `emptyPayload` / …），所以「格子里看到的」与「断言跑的那份」永远是同一个
 * 对象——不存在第二份实现。
 *
 * 每格右上角是这条用例的状态：点「跑这条」就跑对应的那一条，红绿直接标在格子上。
 */
export function GateVariants({ kind, results, onRun }: {
  kind: string;
  results: Readonly<Record<string, GateStatus>>;
  /** 跑指定的用例（按用例 id）；页面上就是「跑这一格」。 */
  onRun(caseId: string): void;
}): ReactNode {
  return (
    <div className="gateVariants">
      {variantsOf(kind).map(variant => {
        const caseId = `component:${kind}/${variant.key}`;
        const status = results[caseId];
        return (
          <section className="gateVariant" key={variant.key} data-status={status ?? 'idle'} aria-label={variant.label}>
            <div className="gateVariantHead">
              <span className="gateVariantLabel">{variant.label}</span>
              <span className="gateBadge" data-status={status ?? 'idle'}>{statusLabel(status)}</span>
              <button type="button" className="gateGhost gateVariantRun" onClick={() => { onRun(caseId); }}>
                跑这条
              </button>
            </div>
            <p className="gateVariantNote">{variant.note}</p>
            {/* 真实分发器（`ContentBlock` 自带错误边界）：类型错那一格看到的就是会话里的兜底块。 */}
            <div className="gateVariantBody">
              <ContentBlock block={variant.block} />
            </div>
          </section>
        );
      })}
    </div>
  );
}
