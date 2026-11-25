/**
 * 命令候选条目
 *
 * 职责：定义本地命令与后端命令共用的一条候选。
 * 边界：不含命令清单，清单来自本地表与目录。
 */
/** 命令候选 */
export interface CommandHint {
  /** 原样提交的文本 */
  value: string;
  /** 候选主文案 */
  label: string;
  /** 候选副文案 */
  hint: string;
  /** 浏览器侧动作 */
  action?: 'help' | 'details' | 'exit' | 'model' | 'sessions' | 'new';
}
