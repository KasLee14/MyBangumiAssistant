/**
 * 用例定义类型
 *
 * 职责：宿主侧用例与断言的形状，供契约用例与提示词用例共用。
 * 边界：只放类型；中文名、数据与投影在 cases 与 prompts。
 */
import type { EvalCaseView, EvalCheckView } from '@bgm/contract';

/** 断言定义：用例里只写类型与期望值，中文名在投影时补。 */
export type EvalCheckDef = Omit<EvalCheckView, 'label'>;

/** 用例定义：与公开视图同形，只把断言里的 label 换成可省略。 */
export interface EvalCaseDef extends Omit<EvalCaseView, 'checks'> {
  /** 断言清单 */
  checks: readonly EvalCheckDef[];
}
