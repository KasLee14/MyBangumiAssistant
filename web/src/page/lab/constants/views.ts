/**
 * 实验室条目表
 *
 * 职责：复用共享预览条目，并列出边界状态选项。
 * 边界：只读常量；条目与示例载荷在共享预览目录。
 */
import type { LabCase } from '../types';
import { PREVIEW_VIEWS } from '../../../components/views/preview';

/** 边界状态选项 */
export const LAB_CASES: readonly { key: LabCase; label: string }[] = [
  { key: 'default', label: '正常' },
  { key: 'empty', label: '空结果' },
  { key: 'error', label: '调用失败' },
  { key: 'unknownKind', label: '未登记种类' },
  { key: 'unknownTool', label: '未登记工具' },
];

/** 十七种可预览结果，按视图单元顺序 */
export const LAB_VIEWS = PREVIEW_VIEWS;
