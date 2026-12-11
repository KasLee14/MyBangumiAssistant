/**
 * 交互回归类型
 *
 * 职责：定义一条交互用例、动作与结果的形状。
 * 边界：只描述点击、地址与元素可见性，不含页面实现。
 */

/** 一条交互用例里的动作。 */
export type InteractionStep =
  | {
      readonly kind: 'click';
      readonly selector: string;
      readonly nth?: number;
      readonly label: string;
    }
  | { readonly kind: 'url'; readonly contains: string; readonly label: string }
  | { readonly kind: 'visible'; readonly selector: string; readonly label: string }
  | {
      readonly kind: 'popup';
      readonly selector: string;
      readonly nth?: number;
      readonly urlContains: string;
      readonly label: string;
    };

/** 一条交互用例。 */
export interface InteractionCase {
  /** 稳定标识 */
  readonly id: string;
  /** 所属模板 id */
  readonly template: string;
  /** 中文标题 */
  readonly label: string;
  /** 起始路径，例如 `/test?tab=template&template=tiles` */
  readonly path: string;
  /** 依次执行的动作 */
  readonly steps: readonly InteractionStep[];
  /** 用例说明 */
  readonly note: string;
}

/** 一个动作的结果。 */
export interface InteractionStepResult {
  /** 动作说明 */
  readonly label: string;
  /** 是否通过 */
  readonly ok: boolean;
  /** 实际结果或失败原因 */
  readonly detail: string;
  /** 耗时 */
  readonly ms: number;
}

/** 一条交互用例的结果。 */
export interface InteractionCaseResult {
  /** 用例 ID */
  readonly id: string;
  /** 是否全部动作通过 */
  readonly ok: boolean;
  /** 总耗时 */
  readonly ms: number;
  /** 逐动作结果 */
  readonly steps: readonly InteractionStepResult[];
  /** 失败说明 */
  readonly message?: string;
}

/** 一次交互执行的选项。 */
export interface InteractionRunOptions {
  /** 页面地址，例如 http://127.0.0.1:5173 */
  readonly origin: string;
  /** 宿主访问令牌；带 Cookie 才能打开受保护的测试页 */
  readonly token?: string;
  /** 单条用例上限 */
  readonly timeoutMs: number;
}
