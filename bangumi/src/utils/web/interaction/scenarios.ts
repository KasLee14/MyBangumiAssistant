/**
 * 场景断言
 *
 * 职责：比较真实响应、回放输入和页面行为。
 * 边界：只在测试浏览器读取公开结果。
 */
import type { Page } from 'playwright-core';

import {
  API_PATHS,
  COMMENT_SHOW_LIMIT,
  REGRESSION_INPUTS,
  type ToolResultKind,
  type ToolResultOf
} from '@bgm/contract';

import { DOM } from '../dom.js';
import type { InteractionStep } from './types.js';

/** 各业务结果必须出现的结构 */
const selectors: Record<ToolResultKind, string> = {
  subject_search: '.vCard,.vRowCard',
  subject_browse: '.vCard,.vRowCard',
  subject_relations: '.vCard,.vRowCard',
  person_subjects: '.vCard,.vRowCard',
  subject_comments: '.vCmtCard',
  subject_details: '.vDetailPanel',
  person_details: '.vDossierCols',
  character_details: '.vDossierCols',
  episode_details: '.vEpSumLine',
  subject_characters: '.vCharGroup',
  person_characters: '.vCharGroup',
  subject_persons: '.vStaffLine',
  episodes: '.vEpBlock',
  calendar: '.vCalCard',
  releases: '.vRelRow',
  user_collections: '.vCollRow',
  person_search: '.vTile',
  character_search: '.vTile'
};

/** 对比业务响应中的实体链接，允许按组重排 */
function entityUrls(
  payload: { [K in ToolResultKind]: ToolResultOf<K> }[ToolResultKind]
): (string | null)[] {
  switch (payload.kind) {
    case 'subject_comments':
      return [];
    case 'user_collections':
      return payload.data.map(item => item.subject.url);
    case 'person_characters':
      return payload.data.map(item => item.character.url);
    case 'releases':
      return [];
    case 'calendar': {
      const focused = payload.days.find(day => day.weekday.id === payload.focus?.weekday);
      return (focused ? [focused] : payload.days).flatMap(day => {
        const ranked = [...day.subjects].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
        return (focused ? ranked : ranked.slice(0, 3)).map(item => item.url);
      });
    }
    case 'subject_details':
    case 'episode_details':
    case 'person_details':
    case 'character_details':
      return [payload.data.url];
    default:
      return payload.data.map(item => item.url);
  }
}

/** 校验评论折叠、实际溢出及兄弟隔离 */
export async function commentState(page: Page, expanded: boolean): Promise<string> {
  const root = page.locator(DOM.templatePreview);
  await root.locator('.vCmtMore').nth(1).waitFor();
  const rows = await root.locator('.vCmtCard').evaluateAll(cards =>
    cards.map(card => {
      const body = card.querySelector('p')!;
      return {
        button: card.querySelector('button')?.textContent ?? '',
        cut: body.scrollHeight > body.clientHeight + 1,
        wide: body.scrollWidth > body.clientWidth + 1,
        text: body.textContent?.length ?? 0
      };
    })
  );
  if (
    rows.length !== 3 ||
    rows[0]?.button !== (expanded ? '收起' : '展开') ||
    rows[0].cut === expanded ||
    rows[0].text < 500 ||
    rows[1]?.button !== '展开' ||
    !rows[1].cut ||
    rows[2]?.button !== '' ||
    rows.some(row => row.wide)
  )
    throw new Error(JSON.stringify(rows));
  return expanded ? '首条全文可见，第二条折叠' : '两条长评折叠，短评无按钮';
}

/** 通过工作台取真实响应或固定样本 */
export async function componentState(
  page: Page,
  live: boolean,
  variant: Extract<InteractionStep, { kind: 'component' }>['variant']
): Promise<string> {
  const root = page.locator(DOM.preview);
  const kind = new URL(page.url()).searchParams.get('kind') as ToolResultKind;
  if (variant === 'empty' || variant === 'error') {
    const control = page.getByRole('combobox', { name: '预览状态', exact: true });
    const choose = async (name: string): Promise<void> => {
      await control.click();
      await page.getByRole('option', { name, exact: true }).click();
    };
    const success = root.locator(selectors[kind]);
    await success.first().waitFor({ timeout: 5000 });
    const snapshot = () =>
      success.evaluateAll(nodes =>
        nodes.map(node => ({
          text: node.textContent,
          links: Array.from(node.querySelectorAll('a'), a => a.getAttribute('href'))
        }))
      );
    const before = await snapshot();
    if ((await control.innerText()).trim() !== '正常') throw Error('起始状态不是正常样本');
    await choose(variant === 'empty' ? '空结果' : '调用失败');
    const hint =
      variant === 'empty'
        ? root.locator('.vEmpty').filter({ hasText: /^没有结果。/ })
        : root
            .locator('.toolError')
            .filter({ hasText: '调用失败：BGM_UPSTREAM：上游接口返回 502' });
    await hint.waitFor({ timeout: 4000 });
    if ((await root.locator('.viewBlock,.toolText').count()) || (await success.count()))
      throw Error('异常状态残留成功或兜底内容');
    await choose('正常');
    await success.first().waitFor({ timeout: 4000 });
    const after = await snapshot();
    if (await hint.count()) throw Error('恢复后提示未清除');
    if (JSON.stringify(after) !== JSON.stringify(before)) {
      const at = before.findIndex((row, n) => JSON.stringify(row) !== JSON.stringify(after[n]));
      throw Error(
        '恢复后数据不一致：' +
          kind +
          ' ' +
          before.length +
          ' → ' +
          after.length +
          '，差异行 ' +
          (at + 1) +
          ' ' +
          JSON.stringify([before[at], after[at]]).slice(0, 350)
      );
    }
    return kind + ' · ' + before.length + ' 个节点 → ' + variant + ' → 原结果';
  }
  let payload: ToolResultOf<ToolResultKind>;
  if (live) {
    const [response] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === API_PATHS.regressionSample, {
        timeout: 40000
      }),
      page.locator('[data-regression-live]').click()
    ]);
    if (!response.ok())
      throw new Error(
        '上游请求未完成 · HTTP ' +
          response.status() +
          ' ' +
          ((await response.json()) as { message?: string }).message
      );
    payload = (await response.json()) as typeof payload;
    await page.locator('[data-regression-source]').filter({ hasText: '真实响应' }).waitFor();
  } else {
    await page.locator(DOM.rawToggle).click();
    const raw = page.locator(DOM.raw);
    payload = JSON.parse(await raw.inputValue()) as typeof payload;
    if (variant === 'four' || variant === 'five') {
      const search = payload as ToolResultOf<'subject_search'>;
      search.data = search.data.slice(0, variant === 'four' ? 4 : 5);
    }
    if (variant === 'fallback') {
      const list = (payload as ToolResultOf<'subject_comments'>).data;
      Object.assign(list[0]!.author, { nickname: '', username: '回退用户' });
      Object.assign(list[0]!, { comment: '', commentTruncated: true, commentTotalChars: 1234 });
      Object.assign(list[1]!.author, { nickname: null, username: null });
    }
    if (variant) {
      await raw.fill(JSON.stringify(payload));
      await raw.blur();
      await page.locator('[data-regression-source]').filter({ hasText: '手动载荷' }).waitFor();
    }
  }
  if (payload.kind !== kind) throw new Error('结果种类不符');
  const rows = root.locator(selectors[kind]);
  await rows.first().waitFor({ timeout: 5000 });
  const expected = entityUrls(payload as Parameters<typeof entityUrls>[0]).filter(Boolean);
  if (expected.length) {
    const actual = new Set(
      await root
        .locator('a[href]:not(.vSrc)')
        .evaluateAll(links => links.map(link => link.getAttribute('href')))
    );
    const missed = expected.filter(url => !actual.has(url));
    if (missed.length) throw new Error('未展示响应里的实体链接 ' + missed[0]);
  }
  const input: Record<string, unknown> = REGRESSION_INPUTS[kind];
  const data = payload as unknown as Record<string, unknown>;
  if (live) {
    for (const key of ['subjectId', 'personId']) {
      if (key in data && data[key] !== (input.source_id ?? input.subject_id))
        throw new Error('关联对象错误 ' + key);
    }
    if ('id' in input && (data.data as { id: number }).id !== input.id)
      throw new Error('详情 ID 与请求不符');
  }
  if (
    kind === 'subject_search' ||
    kind === 'subject_browse' ||
    kind === 'person_subjects' ||
    kind === 'subject_relations'
  ) {
    const items = (payload as ToolResultOf<'subject_search'>).data;
    const links = root.locator(items.length <= 4 ? '.vCardLink' : '.vRowCardLink');
    await links.first().waitFor({ timeout: 4000 });
    if ((await links.count()) !== items.length) throw new Error('作品数量或布局不符');
    for (const [index, item] of items.entries()) {
      const link = links.nth(index);
      if (
        (await link.getAttribute('href')) !== item.url ||
        !(await link.innerText()).includes(item.name)
      )
        throw new Error('作品映射错误 ' + item.id);
    }
    if (kind === 'subject_search' && live && !items.some(item => item.id === 1424))
      throw new Error('未命中轻音少女原作');
  }
  if (kind === 'subject_comments') {
    const items = (payload as ToolResultOf<'subject_comments'>).data.slice(0, COMMENT_SHOW_LIMIT);
    if ((await rows.count()) !== items.length) throw new Error('评论展示数量不符');
    for (const [i, item] of items.entries()) {
      const row = rows.nth(i);
      const name = row.locator('.vCmtCardName');
      if (
        (await name.textContent()) !== (item.author.nickname || item.author.username || '匿名') ||
        (await name.getAttribute('href')) !== item.author.url ||
        (await row.locator('.vCmtCardText').textContent()) !== (item.comment || '（无正文）')
      )
        throw new Error('评论映射错误 ' + i);
    }
    if (variant === 'fallback')
      await root.getByText('已截断（原文 1234 字）').waitFor({ timeout: 3000 });
  }
  if (kind === 'subject_details') {
    const item = (payload as ToolResultOf<'subject_details'>).data;
    if (
      !(await root.innerText()).includes(item.name) ||
      (await root.locator('.vDetailNameLink').getAttribute('href')) !==
        'https://bgm.tv/subject/' + item.id
    )
      throw new Error('作品详情名称或链接错误');
  }
  if (kind === 'person_search' || kind === 'character_search') {
    const items = (payload as ToolResultOf<'person_search' | 'character_search'>).data;
    if ((await rows.count()) !== items.length) throw new Error('头像砖数量不符');
    for (const [index, item] of items.entries()) {
      const tile = rows.nth(index);
      if (
        (await tile.locator('.vTileName').textContent()) !== item.name ||
        (await tile.locator('.vTileLink').getAttribute('href')) !== (item.url ?? null)
      )
        throw new Error('头像砖映射错误 ' + index);
    }
  }
  if (kind === 'person_details' || kind === 'character_details') {
    const item = (payload as ToolResultOf<'person_details' | 'character_details'>).data;
    if (
      (await root.locator('.vDetailName').textContent()) !== item.name ||
      (await root.locator('.vDetailNameLink').getAttribute('href')) !== (item.url ?? null)
    )
      throw new Error('档案名称或链接错误');
  }
  if (kind === 'episode_details') {
    const item = (payload as ToolResultOf<'episode_details'>).data;
    if (
      (await root.locator('.vEpSumNameLink').textContent()) !== item.name ||
      (await root.locator('.vEpSumNameLink').getAttribute('href')) !== (item.url ?? null)
    )
      throw new Error('单集名称或链接错误');
  }
  if (kind === 'subject_characters' || kind === 'person_characters') {
    const dataItems = (payload as ToolResultOf<'subject_characters' | 'person_characters'>).data;
    const nodes = root.locator('.vCharLead, .vCharLine, .vCharChip');
    if ((await nodes.count()) !== dataItems.length) throw new Error('角色数量不符');
    const actualNames = await root
      .locator('.vCharLeadName, .vCharLineName, .vCharChipName')
      .evaluateAll(els => els.map(el => el.textContent ?? ''));
    const tally = new Map<string, number>();
    for (const name of actualNames) tally.set(name, (tally.get(name) ?? 0) + 1);
    for (const row of dataItems) {
      const name = 'character' in row ? row.character.name : row.name;
      const left = tally.get(name) ?? 0;
      if (left === 0) throw new Error('角色名称缺失 ' + name);
      if (left === 1) tally.delete(name);
      else tally.set(name, left - 1);
    }
    if (tally.size > 0) throw new Error('角色名称多余 ' + [...tally.keys()][0]);
    if (kind === 'person_characters') {
      const workHrefs = new Set(
        await root
          .locator('.vCharLeadWork, .vCharLineWork')
          .evaluateAll(els => els.map(el => el.getAttribute('href')))
      );
      for (const row of (payload as ToolResultOf<'person_characters'>).data) {
        if (row.subject.url !== null && !workHrefs.has(row.subject.url))
          throw new Error('配音角色所属作品链接缺失 ' + row.subject.url);
      }
    }
  }
  if (kind === 'subject_persons') {
    const items = (payload as ToolResultOf<'subject_persons'>).data;
    const names = root.locator('.vStaffName');
    if ((await names.count()) !== items.length) throw new Error('演职员数量不符');
    const tally = new Map<string, number>();
    for (const name of await names.evaluateAll(els => els.map(el => el.textContent ?? '')))
      tally.set(name, (tally.get(name) ?? 0) + 1);
    for (const item of items) {
      const left = tally.get(item.name) ?? 0;
      if (left === 0) throw new Error('演职员缺失 ' + item.name);
      if (left === 1) tally.delete(item.name);
      else tally.set(item.name, left - 1);
    }
    if (tally.size > 0) throw new Error('演职员多余 ' + [...tally.keys()][0]);
  }
  if (kind === 'episodes') {
    const items = (payload as ToolResultOf<'episodes'>).data;
    if ((await rows.count()) !== items.length) throw new Error('章节数量不符');
  }
  if (kind === 'calendar') {
    const cal = payload as ToolResultOf<'calendar'>;
    const title = cal.season !== '' ? cal.season : '每日放送';
    if ((await root.locator('.vCalHeadTitle').textContent()) !== title)
      throw new Error('放送表标题不符');
    const focused = cal.days.find(day => day.weekday.id === cal.focus?.weekday);
    if (focused !== undefined) {
      if ((await root.locator('.vCalGrid[data-single="1"]').count()) !== 1)
        throw new Error('单日模式属性缺失');
      if ((await rows.count()) !== focused.subjects.length) throw new Error('单日放送数量不符');
    } else if ((await root.locator('.vCalCol').count()) !== cal.days.length) {
      throw new Error('周历列数不符');
    }
  }
  if (kind === 'user_collections') {
    const items = (payload as ToolResultOf<'user_collections'>).data;
    if ((await rows.count()) !== items.length) throw new Error('收藏数量不符');
    for (const [index, item] of items.entries()) {
      const expectedName = 'name' in item.subject ? item.subject.name : '未知条目';
      if ((await rows.nth(index).locator('.vCollTitleMain').textContent()) !== expectedName)
        throw new Error('收藏名称映射错误 ' + index);
    }
  }
  if (kind === 'releases') {
    const rel = payload as ToolResultOf<'releases'>;
    if ((await root.locator('.vRelCard').count()) !== 1) throw new Error('资源卡未渲染');
    const rows = root.locator('.vRelRow');
    if (rel.releases.length === 0) {
      if ((await rows.count()) !== 0) throw new Error('空结果不该出现资源行');
    } else if (await rows.first().isHidden()) {
      throw new Error('资源行不可见');
    }
  }
  return kind + ' · ' + (await rows.count()) + ' 个展示节点';
}
