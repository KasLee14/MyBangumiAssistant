/**
 * 实验室类型
 *
 * 职责：复用共享预览条目形状，并定义实验室边界状态。
 * 边界：只放类型；示例载荷在共享预览目录。
 */
export type { PreviewView as LabView } from '../../../components/views/preview';

/** 边界状态：正常、空结果、失败、未登记种类、未登记工具 */
export type LabCase = 'default' | 'empty' | 'error' | 'unknownKind' | 'unknownTool';
