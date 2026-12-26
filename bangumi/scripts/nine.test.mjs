import assert from 'node:assert/strict';
import test from 'node:test';

import { readWorkCover, searchWorks, workPage } from '../dist/src/utils/web/nine.js';

const image = 'https://lain.bgm.tv/r/400/pic/cover/l/ab/cd/123_B3.jpg';
const row = { id: 123, type: 2, name: '原名', name_cn: '中文名', images: { common: image }, image };

test('动画分页保留原名、封面及条目身份并排除书籍和受限条目', () => {
  const data = [row, { ...row, nsfw: true, id: 124 }, { ...row, type: 1, id: 125 }];
  const page = workPage({ total: 13, data }, 0, 'anime');
  assert.deepEqual(page.items, [{ id: 123, name: '中文名', original: '原名', image, date: '' }]);
  assert.equal(page.hasMore, true);
  assert.equal(page.pageSize, 12);
  assert.equal(workPage({ total: 13, data: [row] }, 12, 'anime').hasMore, false);
});
test('漫画排除同名小说、画集、动画和未知平台', () => {
  const data = ['漫画', '小说', '画集', undefined].map((platform, i) => ({
    ...row,
    id: i + 1,
    platform,
    type: 1
  }));
  const result = workPage({ data: [row, ...data] }, 0, 'manga');
  assert.deepEqual(
    result.items.map(x => x.id),
    [1]
  );
  assert.equal(result.total, null);
  assert.equal(result.hasMore, false);
});
test('上游缺总数时满页可继续，最大偏移或空页停止', () => {
  const data = Array.from({ length: 12 }, (_, i) => ({ ...row, id: i + 1 }));
  assert.equal(workPage({ data }, 0, 'anime').hasMore, true);
  assert.equal(workPage({ data }, 9996, 'anime').hasMore, false);
  assert.equal(workPage({ data: [], total: 36 }, 12, 'anime').hasMore, false);
});
test('搜索先校验类别、作品名和页码', async () => {
  for (const input of [
    { medium: 'book' },
    { medium: null },
    { keyword: '  ' },
    { keyword: 'a'.repeat(101) },
    { page: 0 },
    { page: 835 },
    { page: 1.2 },
    { page: '1' }
  ])
    await assert.rejects(
      searchWorks({ keyword: 'x', page: 1, ...input }, new AbortController().signal),
      { code: 'INVALID_INPUT' }
    );
});
test('封面仅允许指定域和路径，不向外部地址发请求', async () => {
  for (const url of [
    image.replace('https', 'http'),
    image.replace('.tv', '.tv.invalid'),
    image + '?foo',
    image.replace('/cover/', '/user/'),
    image.replace('jpg', 'svg')
  ])
    await assert.rejects(readWorkCover({ image: url }, new AbortController().signal), {
      code: 'INVALID_INPUT'
    });
});
