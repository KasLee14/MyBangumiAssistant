/**
 * 交互回归视图
 *
 * 职责：把内部用例与结果收敛成跨端可用的形状。
 * 边界：只做映射，不执行、不点击。
 */
import type {
  InteractionCaseView,
  InteractionCatalogView,
  InteractionRunView
} from '@bgm/contract';

import { INTERACTION_CASES } from './cases.js';
import type { InteractionCaseResult } from './types.js';

/** 取某个模板的交互用例清单。 */
export function interactionCatalog(template: string): InteractionCatalogView {
  const cases: InteractionCaseView[] = INTERACTION_CASES.filter(
    item => item.template === template
  ).map(item => ({
    id: item.id,
    template: item.template,
    label: item.label,
    note: item.note,
    steps: item.steps.map(step => step.label)
  }));
  return { cases };
}

/** 把内部结果转成公开结果。 */
export function toInteractionRun(result: InteractionCaseResult): InteractionRunView {
  return {
    caseId: result.id,
    ok: result.ok,
    ms: result.ms,
    steps: result.steps.map(step => ({
      label: step.label,
      ok: step.ok,
      detail: step.detail,
      ms: step.ms
    })),
    ...(result.message === undefined ? {} : { message: result.message })
  };
}
