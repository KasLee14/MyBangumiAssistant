/**
 * 步骤投影
 *
 * 职责：把一轮的条目压成「输入 → 思考 → 工具 → 回答」的步骤序列。
 * 边界：只读条目与轮次号；不重算耗时，不渲染。
 */
import type { EvalStepView, MessageBlock, TranscriptItemView } from '@bgm/contract';

/**
 * 摘要：取首行并截断。
 *
 * 弹窗里一行放不下长文本，这里只给「看得出这一步在做什么」的量；要看全文去主界面。
 */
function firstLine(text: string, limit: number): string {
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+/gu, ' ').trim();
    if (line) return line.length > limit ? `${line.slice(0, limit)}…` : line;
  }
  return '';
}

/** 内容块里的正文 */
function textOf(blocks: readonly MessageBlock[]): string {
  return blocks.map(block => block.text).join('');
}

/**
 * 把一轮条目压成步骤序列。
 *
 * 输入步骤由调用方给出：`user` 条目不带轮次号，按条目找不到它属于哪一轮。
 * 宿主自身的过程提示（压缩、重试）标成「宿主」，不要和模型思考混在一起。
 */
export function stepsOf(
  items: readonly TranscriptItemView[],
  turn: number,
  input: string
): EvalStepView[] {
  const steps: EvalStepView[] = [
    { kind: 'input', title: '用户输入', summary: firstLine(input, 60), ms: 0, state: 'ok' }
  ];
  for (const item of items) {
    if (!('turn' in item) || item.turn !== turn) continue;
    if (item.kind === 'reasoning') {
      steps.push({
        kind: 'reasoning',
        title: item.source === 'host' ? '宿主' : '思考',
        summary: firstLine(item.text, 60),
        ms: Math.max(0, item.endedAt - item.startedAt),
        state: 'ok'
      });
      continue;
    }
    if (item.kind === 'tool') {
      steps.push({
        kind: 'tool',
        title: item.title,
        summary: item.summary,
        ms: item.durationMs,
        state: item.state === 'error' ? 'error' : 'ok'
      });
      continue;
    }
    if (item.kind === 'assistant') {
      const timing = item.timing;
      steps.push({
        kind: 'answer',
        title: '回答',
        summary: firstLine(textOf(item.content), 60),
        ms: timing === undefined ? 0 : Math.max(0, timing.completedTime - timing.stepStartTime),
        state: 'ok'
      });
    }
  }
  return steps;
}
