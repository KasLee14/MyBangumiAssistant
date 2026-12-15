#!/usr/bin/env node
/**
 * AGE 在线播放回归用例
 *
 * 职责：验证解析、标题匹配、链接限制与失败分类。
 * 边界：全部用离线 HTML 与假客户端，不访问真实网络。
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ageDetailUrl,
  AgeError,
  ageSearchUrl,
  AgeService,
  ageUrlOf,
  createAgeClient,
  isVerificationHtml,
  normalizeTitle,
  parseAgeDetailPage,
  parseAgeSearchPage,
  pickAutoCandidate,
  playUrlOf
} from '../dist/src/utils/age/index.js';

/** 造一条搜索结果项 */
function resultItem(ageId, title, meta = '2023 · TV') {
  return `<div class="search-item"><div class="poster"><a href="/detail/${ageId}"><img src="x"></a></div><div class="info"><h5><a href="/detail/${ageId}">${title}</a></h5><p>${meta}</p></div></div>`;
}

/** 造搜索页 */
function searchPage(items) {
  return `<!doctype html><html><head><title>搜索</title></head><body><section class="search"><div class="list">${items.join('')}</div></section></body></html>`;
}

/** 造搜索空页 */
function emptySearchPage() {
  return `<!doctype html><html><head><title>搜索</title></head><body><section class="search"><p>没有找到相关结果</p></section></body></html>`;
}

/** 造详情页 */
function detailPage(title, lines) {
  const body = lines
    .map(
      (links, index) =>
        `<div class="road"><h3>线路${index + 1}</h3><ul>${links
          .map(([href, text]) => `<li><a href="${href}">${text}</a></li>`)
          .join('')}</ul></div>`
    )
    .join('');
  return `<!doctype html><html><head><title>${title} - AGE</title></head><body><h1>${title}</h1><div class="roads">${body}</div></body></html>`;
}

/** 三个季度的搜索页 */
function seasonsPage(ids = ['20260316', '20250029', '20230220']) {
  const titles = {
    20260316: ['药屋少女的呢喃 第三季', '2026 · TV'],
    20250029: ['药屋少女的呢喃 第二季', '2025 · TV'],
    20230220: ['药屋少女的呢喃', '2023 · TV']
  };
  return searchPage(ids.map(id => resultItem(id, titles[id][0], titles[id][1])));
}

/** 按路径分发的假客户端 */
function scriptedClient(pages) {
  const calls = [];
  return {
    calls,
    async fetchPage(url, options) {
      calls.push({ url, expect: options.expect });
      const path = new URL(url).pathname;
      const found = pages[path];
      if (found instanceof Error) throw found;
      if (found === undefined) throw new AgeError('network', 'no fixture');
      return found;
    }
  };
}

const playLine = '20230220';

test('5-A 三季逆序结果得到正确的标题与链接', () => {
  const parsed = parseAgeSearchPage(seasonsPage());
  assert.equal(parsed.recognized, true);
  assert.deepEqual(
    parsed.items.map(item => [item.ageId, item.title]),
    [
      ['20260316', '药屋少女的呢喃 第三季'],
      ['20250029', '药屋少女的呢喃 第二季'],
      ['20230220', '药屋少女的呢喃']
    ]
  );
  const html = detailPage('药屋少女的呢喃', [[[`/play/${playLine}/1/1/`, '第1集']]]);
  const detail = parseAgeDetailPage(html, playLine);
  assert.equal(detail.playUrl, `https://www.agedm.io/play/${playLine}/1/1/`);
});

test('5-B 同 ID 去重、同名不同 ID 保留', () => {
  const html = searchPage([
    resultItem('20230220', '药屋少女的呢喃'),
    resultItem('20230220', '药屋少女的呢喃'),
    resultItem('20239999', '药屋少女的呢喃', '2023 · TV')
  ]);
  const parsed = parseAgeSearchPage(html);
  assert.deepEqual(
    parsed.items.map(item => item.ageId),
    ['20230220', '20239999']
  );
});

test('5-C 第一集前的 PV、SP、预告、第 0 集被跳过', () => {
  const html = detailPage('药屋少女的呢喃', [
    [
      [`/play/${playLine}/6/1/`, 'PV'],
      [`/play/${playLine}/6/2/`, 'SP'],
      [`/play/${playLine}/6/3/`, '预告'],
      [`/play/${playLine}/6/4/`, '第0集'],
      [`/play/${playLine}/6/5/`, '第1集']
    ]
  ]);
  assert.equal(
    parseAgeDetailPage(html, playLine).playUrl,
    `https://www.agedm.io/play/${playLine}/6/5/`
  );
});

test('5-D 第一条线路无第一集时选第二条', () => {
  const html = detailPage('药屋少女的呢喃', [
    [
      [`/play/${playLine}/1/2/`, '第2集'],
      [`/play/${playLine}/1/3/`, '第3集']
    ],
    [[`/play/${playLine}/2/1/`, '第1集']]
  ]);
  assert.equal(
    parseAgeDetailPage(html, playLine).playUrl,
    `https://www.agedm.io/play/${playLine}/2/1/`
  );
});

test('5-E 非默认线路与非连续标识按实际 href 输出', () => {
  const html = detailPage('药屋少女的呢喃', [[[`/play/${playLine}/8/37/`, '第 1 集']]]);
  assert.equal(
    parseAgeDetailPage(html, playLine).playUrl,
    `https://www.agedm.io/play/${playLine}/8/37/`
  );
});

test('5-F 只有不明确剧集时回退 detail；单片电影可播', () => {
  const ambiguous = detailPage('药屋少女的呢喃', [
    [
      [`/play/${playLine}/1/2/`, '第2集'],
      [`/play/${playLine}/1/3/`, '第3集']
    ]
  ]);
  assert.equal(parseAgeDetailPage(ambiguous, playLine).playUrl, null);
  const singleLater = detailPage('药屋少女的呢喃', [[[`/play/${playLine}/1/2/`, '第2集']]]);
  assert.equal(parseAgeDetailPage(singleLater, playLine).playUrl, null);
  const movie = detailPage('某剧场版', [[['/play/20240001/1/1/', '正片']]]);
  assert.equal(
    parseAgeDetailPage(movie, '20240001').playUrl,
    'https://www.agedm.io/play/20240001/1/1/'
  );
});

test('5-G 403、验证页、损坏 HTML 与明确空结果可区分', async () => {
  const fetch403 = async () => new Response('forbidden', { status: 403 });
  const blocked = await createAgeClient(fetch403)
    .fetchPage(ageSearchUrl('测试'), { expect: { kind: 'search' } })
    .catch(error => error);
  assert.equal(blocked.kind, 'blocked');

  const verifyHtml = '<html><body>请完成人机验证</body></html>';
  const verifyClient = createAgeClient(
    async () => new Response(verifyHtml, { status: 200, headers: { 'content-type': 'text/html' } })
  );
  const verified = await verifyClient
    .fetchPage(ageSearchUrl('测试'), { expect: { kind: 'search' } })
    .catch(error => error);
  assert.equal(verified.kind, 'blocked');

  const broken = new AgeService({
    client: scriptedClient({ '/search': '<div>not a page' })
  });
  const parsedBroken = await broken.resolve({ mode: 'search', bgmId: 1, keyword: '测试' });
  assert.equal(parsedBroken.state, 'unavailable');
  assert.equal(parsedBroken.reason, 'parse');

  const empty = new AgeService({
    client: scriptedClient({ '/search': emptySearchPage() })
  });
  const noResult = await empty.resolve({ mode: 'search', bgmId: 1, keyword: '测试' });
  assert.equal(noResult.state, 'not_found');
});

test('5-H 外站、javascript:、协议相对外站与其他条目播放地址无效', () => {
  assert.equal(
    playUrlOf('/play/20230220/1/1/', playLine),
    `https://www.agedm.io/play/${playLine}/1/1/`
  );
  assert.equal(playUrlOf('https://evil.example/play/20230220/1/1/', playLine), null);
  assert.equal(playUrlOf('//evil.example/play/20230220/1/1/', playLine), null);
  assert.equal(playUrlOf('javascript:alert(1)', playLine), null);
  assert.equal(playUrlOf('/play/99999999/1/1/', playLine), null);
  assert.equal(ageUrlOf('https://user:pass@www.agedm.io/detail/20230220'), null);

  const search = searchPage([
    resultItem('20230220', '药屋少女的呢喃'),
    '<a href="https://evil.example/detail/123">广告</a>',
    '<a href="/detail/abc">坏链接</a>'
  ]);
  assert.deepEqual(
    parseAgeSearchPage(search).items.map(item => item.ageId),
    ['20230220']
  );
  const detail = detailPage('药屋少女的呢喃', [
    [
      ['javascript:alert(1)', '第1集'],
      ['//evil.example/play/20230220/1/1/', '第1集'],
      ['/play/99999999/1/1/', '第1集']
    ]
  ]);
  assert.equal(parseAgeDetailPage(detail, playLine).playUrl, null);
});

test('6-A/6-B/6-C 三季各自直达正确条目', async () => {
  const cases = [
    ['药屋少女的呢喃', '20230220'],
    ['药屋少女的呢喃 第二季', '20250029'],
    ['药屋少女的呢喃 第三季', '20260316']
  ];
  for (const [title, expected] of cases) {
    const client = scriptedClient({
      '/search': seasonsPage(),
      [`/detail/${expected}`]: detailPage(title, [[[`/play/${expected}/1/1/`, '第1集']]])
    });
    const result = await new AgeService({ client }).resolve({
      mode: 'auto',
      bgmId: 1,
      nameCn: title,
      name: '',
      year: null
    });
    assert.equal(result.state, 'resolved');
    assert.equal(result.ageId, expected);
    assert.equal(result.target, 'play');
    assert.equal(
      client.calls.some(call => call.url.includes(`/detail/${expected}`)),
      true
    );
  }
});

test('6-D 打乱顺序结果不变', async () => {
  const client = scriptedClient({
    '/search': seasonsPage(['20250029', '20230220', '20260316']),
    '/detail/20230220': detailPage('药屋少女的呢喃', [[[`/play/${playLine}/1/1/`, '第1集']]])
  });
  const result = await new AgeService({ client }).resolve({
    mode: 'auto',
    bgmId: 1,
    nameCn: '药屋少女的呢喃',
    name: '',
    year: null
  });
  assert.equal(result.state, 'resolved');
  assert.equal(result.ageId, '20230220');
});

test('6-E/6-F/6-G 无唯一匹配时展示候选且不查详情', async () => {
  const noFirst = searchPage([
    resultItem('20250029', '药屋少女的呢喃 第二季', '2025 · TV'),
    resultItem('20260316', '药屋少女的呢喃 第三季', '2026 · TV')
  ]);
  for (const html of [
    noFirst,
    searchPage([
      resultItem('20230220', '药屋少女的呢喃', '2023 · TV'),
      resultItem('20239999', '药屋少女的呢喃', '2023 · TV')
    ]),
    searchPage([resultItem('20237777', '药屋少女的呢喃 续', '2023 · TV')])
  ]) {
    const client = scriptedClient({ '/search': html });
    const result = await new AgeService({ client }).resolve({
      mode: 'auto',
      bgmId: 1,
      nameCn: '药屋少女的呢喃',
      name: '',
      year: 2023
    });
    assert.equal(result.state, 'candidates');
    assert.equal(
      client.calls.some(call => call.url.includes('/detail/')),
      false
    );
  }
});

test('6-H 缺中文名用原名；两者为空进入输入状态', async () => {
  const client = scriptedClient({
    '/search': seasonsPage(),
    '/detail/20230220': detailPage('药屋少女的呢喃', [[[`/play/${playLine}/1/1/`, '第1集']]])
  });
  const byName = await new AgeService({ client }).resolve({
    mode: 'auto',
    bgmId: 1,
    nameCn: '',
    name: '药屋少女的呢喃',
    year: null
  });
  assert.equal(byName.state, 'resolved');
  const before = client.calls.length;
  const bothEmpty = await new AgeService({ client }).resolve({
    mode: 'auto',
    bgmId: 1,
    nameCn: '  ',
    name: '',
    year: null
  });
  assert.equal(bothEmpty.state, 'not_found');
  assert.equal(bothEmpty.keyword, '');
  assert.equal(client.calls.length, before);
});

test('6-I 可靠年份冲突时禁止直达', async () => {
  const client = scriptedClient({ '/search': seasonsPage() });
  const result = await new AgeService({ client }).resolve({
    mode: 'auto',
    bgmId: 1,
    nameCn: '药屋少女的呢喃',
    name: '',
    year: 2021
  });
  assert.equal(result.state, 'candidates');
  assert.equal(
    client.calls.some(call => call.url.includes('/detail/')),
    false
  );
  assert.equal(
    pickAutoCandidate(parseAgeSearchPage(seasonsPage()).items, '药屋少女的呢喃', 2021),
    null
  );
});

test('6-J 选择后重开仍重新查询，不依赖上次绑定', async () => {
  const client = scriptedClient({
    '/search': seasonsPage(),
    '/detail/20230220': detailPage('药屋少女的呢喃', [[[`/play/${playLine}/1/1/`, '第1集']]])
  });
  const service = new AgeService({ client });
  const selected = await service.resolve({ mode: 'select', bgmId: 1, ageId: '20230220' });
  assert.equal(selected.state, 'resolved');
  const before = client.calls.length;
  await service.resolve({ mode: 'auto', bgmId: 1, nameCn: '药屋少女的呢喃', name: '', year: null });
  assert.equal(client.calls.length > before, true);
  assert.equal(new URL(client.calls[before].url).pathname, '/search');
});

test('6-K 强制重新匹配只返回候选，可再改选', async () => {
  const client = scriptedClient({
    '/search': seasonsPage(),
    '/detail/20250029': detailPage('药屋少女的呢喃 第二季', [[[`/play/20250029/1/1/`, '第1集']]])
  });
  const service = new AgeService({ client });
  const manual = await service.resolve({ mode: 'search', bgmId: 1, keyword: '药屋少女的呢喃' });
  assert.equal(manual.state, 'candidates');
  assert.equal(manual.items.length, 3);
  const picked = await service.resolve({ mode: 'select', bgmId: 1, ageId: '20250029' });
  assert.equal(picked.state, 'resolved');
  assert.equal(picked.ageId, '20250029');
});

test('真实页面形态：普通表单验证码不误判，同站 http 链接升级为 https', () => {
  const normal =
    '<html><body><form><span id="form-captcha">验证码</span></form><h5><a href="http://www.agedm.io/detail/20120068">Little Busters!</a></h5></body></html>';
  assert.equal(isVerificationHtml(normal), false);
  assert.equal(
    isVerificationHtml('<html><head><title>Just a moment...</title></head><body></body></html>'),
    true
  );
  assert.equal(
    isVerificationHtml('<html><head><title>安全验证</title></head><body></body></html>'),
    true
  );
  const parsed = parseAgeSearchPage(normal);
  assert.deepEqual(
    parsed.items.map(item => [item.ageId, item.title]),
    [['20120068', 'Little Busters!']]
  );
  const withMeta =
    '<html><body><div class="card cata_video_item"><div class="d-flex"><div class="video_cover"><a href="http://www.agedm.io/detail/20120068"><img></a></div><div class="card-body"><h5 class="card-title"><a href="http://www.agedm.io/detail/20120068">Little Busters!</a></h5><div class="video_detail_info"><span>动画种类：</span>TV</div><div class="video_detail_info"><span>首播时间：</span>2012-10-06</div><a href="http://www.agedm.io/detail/20120068">资源详情</a></div></div></div></body></html>';
  const meta = parseAgeSearchPage(withMeta).items[0];
  assert.equal(meta.year, 2012);
  assert.equal(meta.type, 'TV');
  assert.equal(
    playUrlOf('http://www.agedm.io/play/20120068/1/1', '20120068'),
    'https://www.agedm.io/play/20120068/1/1'
  );
  const detail = detailPage('Little Busters!', [
    [['http://www.agedm.io/play/20120068/1/1', '第01话']]
  ]);
  assert.equal(
    parseAgeDetailPage(detail, '20120068').playUrl,
    'https://www.agedm.io/play/20120068/1/1'
  );
  const realDetail =
    '<html><body><h1 class="modal-title">登录 注册</h1><h2 class="video_detail_title">Little Busters!</h2><a href="/play/20120068/1/1">第01话</a></body></html>';
  assert.equal(parseAgeDetailPage(realDetail, '20120068').title, 'Little Busters!');
});

test('标题规范化保留季度与数字，忽略空白与明确等价符号', () => {
  assert.equal(normalizeTitle(' 药屋少女的呢喃　第三季 '), '药屋少女的呢喃 第三季');
  assert.equal(
    pickAutoCandidate(
      [
        { ageId: '1', title: 'Fate/Zero 第二季', year: 2012 },
        { ageId: '2', title: 'Fate/Zero 第一季', year: 2011 }
      ],
      'fate/zero 第二季',
      2012
    ).ageId,
    '1'
  );
});

test('4-C/4-D 非法 ID 与跨域重定向不触发非法请求', async () => {
  const client = scriptedClient({ '/search': seasonsPage() });
  const service = new AgeService({ client });
  const invalid = await service.resolve({ mode: 'select', bgmId: 1, ageId: '../evil' });
  assert.equal(invalid.state, 'unavailable');
  assert.equal(client.calls.length, 0);

  const calls = [];
  const redirectClient = createAgeClient(async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(null, {
      status: 302,
      headers: { location: 'https://evil.example/detail/20230220' }
    });
  });
  const redirected = await redirectClient
    .fetchPage(ageDetailUrl('20230220'), { expect: { kind: 'detail', ageId: '20230220' } })
    .catch(error => error);
  assert.equal(redirected.kind, 'blocked');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.redirect, 'manual');
});
