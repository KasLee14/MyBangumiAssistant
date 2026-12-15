/**
 * manage_download 输入契约
 *
 * 职责：声明任务身份与允许的单个任务动作。
 * 边界：不提供添加任务或删除本地文件的参数。
 */
import * as z from 'zod';

export const schema = {
  action: z
    .enum(['pause', 'resume', 'retry', 'reveal', 'remove'])
    .describe('任务动作：pause 暂停，resume 继续，retry 重试，reveal 定位目录，remove 移出'),
  releaseId: z.string().min(1).max(120).describe('AniBT 资源 ID；只能来自资源查询结果或下载记录')
} as const;
