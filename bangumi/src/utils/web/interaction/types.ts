/**
 * 交互回归类型
 *
 * 职责：定义一条交互用例、动作与结果的形状。
 * 边界：描述输入、目标和步骤，不含执行逻辑。
 */

import type { MediaAction } from './media.js';

/** 一条交互用例里的动作。 */
export type InteractionStep =
  | { readonly kind: 'media'; readonly action: MediaAction; readonly label: string }
  | {
      readonly kind: 'journey';
      readonly label: string;
      readonly action:
        | 'form-custom'
        | 'form-presets'
        | 'queue'
        | 'rule'
        | 'chat'
        | 'tools'
        | 'tools-retry'
        | 'agent'
        | 'sample-retry'
        | 'sample-reset'
        | 'release';
    }
  | {
      readonly kind: 'link';
      readonly selector: string;
      readonly label: string;
      readonly href: string | null;
    }
  | {
      readonly kind: 'component';
      readonly label: string;
      readonly variant?: 'four' | 'five' | 'fallback' | 'empty' | 'error';
    }
  | { readonly kind: 'comment'; readonly label: string; readonly expanded: boolean }
  | {
      readonly kind: 'press';
      readonly label: string;
      readonly selector: string;
      readonly key: string;
    }
  | {
      readonly kind: 'turn';
      readonly label: string;
      readonly input: string;
      readonly goal: 'search' | 'follow' | 'comments' | 'empty' | 'calendar';
    }
  | {
      readonly kind: 'openResult';
      readonly label: string;
      readonly selector: string;
      readonly path: string;
    }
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
  /** 独立页面对象 */
  readonly page?: string;
  /** 所属模板 id */
  readonly template: string;
  /** 数据路径 */
  mode?: 'mock' | 'replay' | 'live' | 'flow';
  /** 对应的业务要求 */
  rule?: string;
  /** 中文标题 */
  readonly label: string;
  /** 可选浏览器宽度 */
  readonly width?: number;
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
  /** 关键步骤截图 */
  image?: string;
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
