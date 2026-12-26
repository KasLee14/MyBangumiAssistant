/**
 * 作品填表回归
 *
 * 职责：核对工具页和分享图的作品身份。
 * 边界：沿用隔离会话，仅替换公开搜索和封面。
 */
import { strict as assert } from 'node:assert';

import type { Page } from 'playwright-core';

import { API_PATHS as api, type WorkSearch } from '@bgm/contract';

/** 两部不同作品及同名漫画 */
function work(name: string, id: number) {
  return {
    name,
    original: name,
    id,
    image: 'https://lain.bgm.tv/r/400/pic/cover/l/ab/cd/' + id + '_test.jpg',
    date: '2025'
  };
}

/** 运行主页上的单条填表链路 */
export async function formJourney(
  page: Page,
  action: 'form-custom' | 'form-presets'
): Promise<string> {
  const queries: WorkSearch[] = [];
  let failed = false;
  const red = work('红星', 1001),
    blue = work('蓝海', 1002),
    comic = work('红星漫画', 2001);
  await page.route('**' + api.nineSearch, async route => {
    const req = route.request().postDataJSON() as WorkSearch;
    queries.push(req);
    if (req.keyword === '重试' && !failed) {
      failed = true;
      return route.fulfill({ status: 502, json: { message: '模拟失败' } });
    }
    const more = req.keyword === '分页' && req.page === 1;
    const items =
      req.medium === 'manga'
        ? [comic]
        : req.keyword === '空白'
          ? []
          : req.page === 2 || req.keyword === '蓝海'
            ? [blue]
            : [red];
    return route.fulfill({
      json: {
        items,
        pageSize: 12,
        total: req.keyword === '分页' ? 13 : items.length,
        hasMore: more
      }
    });
  });
  await page.route('**' + api.nineCover, route => {
    const id = (route.request().postDataJSON() as { image: string }).image;
    const color = id === red.image ? 'red' : 'blue';
    return route.fulfill({
      json:
        'data:image/svg+xml,' +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="5"><rect width="4" height="5" fill="' +
            color +
            '"/></svg>'
        )
    });
  });
  const card = page.locator('.workCard'),
    slots = card.locator('.coverPick');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const search = page.locator('.pickBody input');
  const open = async (name: string) => {
    await page.locator('.nineEntry').filter({ hasText: name }).click();
    await slots.first().waitFor();
  };
  const setText = async (text: string) => {
    const input = card.locator('.nr-inline-edit input');
    await input.fill(text);
    await input.press('Enter');
  };
  const choose = async (i: number, name: string) => {
    await slots.nth(i).click();
    await search.fill(name);
    await page.locator('.filmOption').filter({ hasText: name }).first().click();
  };
  const names = () =>
    slots.locator('img').evaluateAll(nodes => nodes.map(n => n.getAttribute('alt')));
  await page.getByText('已连接', { exact: true }).first().waitFor();
  await page.locator('#composer-input:not([disabled])').waitFor();
  await page.locator('.appSidebarMe').filter({ hasText: '工具' }).click();
  await page.locator('.nineEntry .meName').first().waitFor();
  assert.deepEqual(await page.locator('.nineEntry .meName').allTextContents(), [
    '构成我的九部作品',
    '动画生涯个人喜好表',
    '年度动画大赏',
    '自定义填表'
  ]);
  if (action === 'form-presets') {
    for (const [name, n] of [
      ['动画生涯个人喜好表', 9],
      ['年度动画大赏', 6],
      ['构成我的九部作品', 9]
    ] as const) {
      await open(name);
      assert.equal(await slots.count(), n);
      assert.equal(await card.locator('header strong').innerText(), name);
      assert.equal(await card.locator('.nr-inline-trigger,.addRow,select').count(), 0);
      if (name !== '构成我的九部作品') await page.locator('.nineTools .mePlain').click();
    }
    await slots.first().click();
    await search.waitFor();
    assert.equal(queries.length, 0);
    await search.fill('分页');
    await button('下一页').click();
    await page.locator('.filmOption').filter({ hasText: '蓝海' }).click();
    assert.deepEqual(
      queries.map(q => q.page),
      [1, 2]
    );
    assert.deepEqual(await names(), ['蓝海']);
    await page.getByRole('radio', { name: '漫画', exact: true }).click();
    assert.deepEqual(await names(), []);
    await slots.first().click();
    await search.fill('重试');
    await button('重试').click();
    await page.locator('.filmOption').filter({ hasText: '红星漫画' }).click();
    assert.equal(queries.at(-1)?.medium, 'manga');
    assert.deepEqual(await names(), ['红星漫画']);
    await page.getByRole('radio', { name: '动画', exact: true }).click();
    assert.deepEqual(await names(), ['蓝海']);
    return '三个固定预设正确，第二页蓝海与漫画重试结果互不覆盖';
  }
  await open('自定义填表');
  assert.equal(await card.locator('select').count(), 0);
  await button('修改标题').click();
  await setText('我的收藏');
  await choose(0, '红星');
  await choose(1, '蓝海');
  await button('修改第 2 项的小标题').click();
  await setText('深海');
  for (const label of ['四', '五']) {
    await button('添加一项').click();
    await setText(label);
  }
  assert.equal(await slots.count(), 5);
  await button('修改第 1 项的小标题').click();
  await button('删除第 1 项').click();
  assert.deepEqual(await names(), ['蓝海']);
  assert.equal(await card.locator('.itemCaption strong').first().innerText(), '深海');
  await button('撤回').click();
  await page.locator('.nineTools .mePlain').click();
  await open('自定义填表');
  assert.deepEqual(await names(), ['红星', '蓝海']);
  assert.equal(await card.locator('header strong').innerText(), '我的收藏');
  assert.deepEqual(await card.locator('.itemCaption strong').allTextContents(), [
    '假日首选',
    '深海',
    '推荐给朋友',
    '四',
    '五'
  ]);
  await button('生成图片').click();
  const image = card.locator('.nineResult img');
  await image.waitFor();
  const pixels = await image.evaluate(async el => {
    const img = el as HTMLImageElement;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    return [
      c.width,
      c.height,
      ...ctx.getImageData(180, 300, 1, 1).data,
      ...ctx.getImageData(540, 300, 1, 1).data,
      ...ctx.getImageData(180, 600, 1, 1).data,
      ctx.getImageData(100, 606, 160, 40).data.some(channel => channel < 160),
      ...ctx.getImageData(60, 656, 1, 1).data
    ];
  });
  assert.deepEqual(pixels, [
    1080,
    1240,
    255,
    0,
    0,
    255,
    0,
    0,
    255,
    255,
    255,
    0,
    0,
    255,
    true,
    255,
    255,
    255,
    255
  ]);
  await button('继续编辑').click();
  assert.equal(await slots.count(), 5);
  return '五格题目、封面及顺序恢复，PNG 封面、题目和留白吻合';
}
