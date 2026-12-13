/**
 * 正式会话回归
 *
 * 职责：在隔离会话提交输入，逐轮核对工具参数、结果和页面。
 * 边界：不保存会话正文，不复用当前用户会话。
 */
import type { Page } from 'playwright-core';

import { API_PATHS, type ChatStateView, type ToolItemView, type ToolResultOf } from '@bgm/contract';

import type { InteractionStep } from './types.js';

/** 为本次浏览器单独创建会话，先于事件流绑定 */
export async function isolate(page: Page): Promise<() => Promise<void>> {
  let session = '';
  let binding: Promise<void> | undefined;
  let client = '';
  let endpoint = '';
  await page.route('**/api/submit', async route => {
    if (!session || route.request().headers()['x-bgm-session'] !== session) {
      await route.abort();
      return;
    }
    await route.continue();
  });
  await page.route('**/api/events?*', async route => {
    const url = new URL(route.request().url());
    const incoming = url.searchParams.get('clientId');
    if (!incoming || (client && incoming !== client)) {
      await route.abort();
      return;
    }
    client = incoming;
    endpoint = url.origin + API_PATHS.regressionSession;
    binding ??= (async () => {
      const res = await page.request.post(endpoint, {
        headers: { 'x-bgm-client': client },
        data: { close: false }
      });
      if (res.ok()) session = ((await res.json()) as { sessionId: string }).sessionId;
    })();
    await binding;
    if (session) await route.continue();
    else await route.abort();
  });
  return async () => {
    await binding;
    if (!session) return;
    const request = page.context().request;
    await page.close();
    const response = await request.post(endpoint, {
      headers: { 'x-bgm-client': client },
      data: { close: true }
    });
    if (!response.ok()) throw new Error('未能释放流程会话');
  };
}

/** 逐轮验证目标一致性 */
export function verifyTurn(
  goal: Extract<InteractionStep, { kind: 'turn' }>['goal'],
  tools: ToolItemView[],
  target: number
): string {
  const find = (name: string, kind: string) => {
    const item = tools.find(
      tool =>
        tool.name === name &&
        !tool.result?.isError &&
        (tool.result?.data as { kind?: string })?.kind === kind
    );
    if (!item) throw new Error('缺少成功结果 ' + name + ' / ' + kind);
    return {
      args: JSON.parse(item.argsText ?? '{}') as Record<string, unknown>,
      value: item.result!.data
    };
  };
  if (goal === 'follow') {
    const detail = find('get_details', 'subject_details');
    const cast = find('get_relations', 'subject_characters');
    const roles = cast.value as ToolResultOf<'subject_characters'>;
    if (
      !target ||
      detail.args.id !== target ||
      cast.args.source_id !== target ||
      roles.subjectId !== target ||
      !roles.data.length ||
      (detail.value as ToolResultOf<'subject_details'>).data.id !== target
    )
      throw new Error(
        '追问目标不一致，期望 ' +
          target +
          '，详情 ' +
          String(detail.args.id) +
          '，角色 ' +
          String(cast.args.source_id)
      );
    return '详情和角色均命中 ' + target;
  }
  if (goal === 'comments') {
    const result = find('get_subject_comments', 'subject_comments');
    const value = result.value as ToolResultOf<'subject_comments'>;
    if (
      result.args.subject_id !== 1424 ||
      value.subjectId !== 1424 ||
      !value.data.some(item => item.author.url)
    )
      throw new Error('评论来源或作者缺失');
    return '作品 1424 的公开评论';
  }
  if (goal === 'calendar') {
    const result = find('get_calendar', 'calendar');
    if (
      !(result.value as ToolResultOf<'calendar'>).days.some(
        day => day.weekday.id === 1 && day.subjects.length
      )
    )
      throw new Error('缺少周一放送');
    return '周一放送';
  }
  const result = find('search_subjects', 'subject_search');
  const rows = (result.value as ToolResultOf<'subject_search'>).data;
  if (goal === 'empty') {
    if (result.args.keyword !== 'zzzNoSuchBgm928310zzz' || rows.length)
      throw new Error('未按原关键词查询空结果');
    return '无命中';
  }
  if (!rows.some(row => row.id === 1424)) throw new Error('搜索未命中目标作品 1424');
  return '1424';
}

/** 一条流程内共享的目标 */
export class Journey {
  private target = 0;
  private turn = 0;
  async send(page: Page, step: Extract<InteractionStep, { kind: 'turn' }>): Promise<string> {
    const input = page.locator('#composer-input');
    if (!this.turn)
      await page
        .locator('.appNavRow[data-current=true] .appNavTitle')
        .filter({ hasText: '新对话' })
        .first()
        .waitFor({ state: 'attached', timeout: 10000 });
    await input.click();
    await page.keyboard.insertText(step.input);
    if ((await input.inputValue()) !== step.input) throw new Error('输入框未保留本轮消息');
    const [response] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === API_PATHS.submit),
      page.getByRole('button', { name: '发送', exact: true }).click()
    ]);
    if (!response.ok()) throw new Error('消息发送失败 ' + response.status());
    const headers = response.request().headers();
    const until = Date.now() + 180000;
    this.turn++;
    while (Date.now() < until) {
      const res = await page.request.get(new URL(page.url()).origin + API_PATHS.state, {
        headers: {
          'x-bgm-client': headers['x-bgm-client']!,
          'x-bgm-session': headers['x-bgm-session']!
        }
      });
      if (!res.ok()) throw new Error('读取会话失败');
      const state = (await res.json()) as ChatStateView;
      const items = state.items.filter(item => 'turn' in item && item.turn === this.turn);
      if (!state.busy && items.length) {
        const tools = items.filter((item): item is ToolItemView => item.kind === 'tool');
        const detail = verifyTurn(step.goal, tools, this.target);
        if (
          !items.some(
            item => item.kind === 'assistant' && item.content.some(block => block.text.trim())
          )
        )
          throw new Error('没有最终回答');
        if (step.goal === 'search') this.target = Number(detail);
        const selectors = {
          search: ['a[href="https://bgm.tv/subject/1424"]'],
          follow: ['.vDetailPanel', '.vCharGroup'],
          comments: ['.vCmtCardName'],
          calendar: ['.vCalCard'],
          empty: []
        };
        for (const selector of selectors[step.goal])
          await page
            .locator(selector + ':visible')
            .first()
            .waitFor({ timeout: 10000 });
        if (step.goal === 'comments') {
          const sources = tools.flatMap(tool => {
            const value = tool.result?.data as ToolResultOf<'subject_comments'> | undefined;
            return value?.kind === 'subject_comments' && value.subjectId === 1424 ? value.data : [];
          });
          const cards = page.locator('.vCmtCard:visible');
          for (const card of await cards.all()) {
            const href = await card.locator('.vCmtCardName').getAttribute('href');
            const text = await card.locator('.vCmtCardText').textContent();
            if (
              !sources.some(
                item => item.author.url === href && (item.comment || '（无正文）') === text
              )
            )
              throw new Error('评论与作者未匹配同一条工具结果');
          }
          const more = page.locator('.vCmtMore:visible').first();
          if (await more.isVisible()) {
            await more.click();
            await page
              .getByRole('button', { name: '收起', exact: true })
              .first()
              .waitFor({ timeout: 3000 });
          }
        }
        return detail;
      }
      await new Promise(resolve => setTimeout(resolve, 650));
    }
    throw new Error('对话等待超时');
  }
}
