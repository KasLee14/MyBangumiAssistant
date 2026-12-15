const POINTS = 'visual-review-points';
const OPEN = 'visual-review-open';
const STATUS_TEXT = {
  pass: '通过',
  changed: '有变化',
  missing: '缺基线',
  error: '执行失败',
  orphan: '基线多余'
};

let config = null;
let groups = [];
let subFields = [];
let scopes = [];
let cards = [];
let pointBoxes = [];
let state = new Map();
let openFields = new Set();
let filter = 'all';
let online = location.protocol !== 'file:';
let toastTimer = 0;

const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );

const pad = value => String(value).padStart(2, '0');

function timeText(iso) {
  if (iso === null || iso === undefined) return '';
  const date = new Date(iso);
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toast(text, bad = false) {
  const element = document.getElementById('toast');
  element.textContent = text;
  element.className = bad ? 'toast bad show' : 'toast show';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    element.className = 'toast';
  }, 2600);
}

function chevron() {
  return '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>';
}

function caseCount(field) {
  const direct = (field.cases ?? []).length;
  const nested = (field.subfields ?? []).reduce((sum, sub) => sum + (sub.cases ?? []).length, 0);
  return direct + nested;
}

function renderAssert(assert) {
  return `<div class="assert-item"><span class="assert-label">${esc(assert.label)}</span><span class="assert-check">${assert.check ?? ''}</span></div>`;
}

function renderPoints(item) {
  const points = item.points ?? [];
  if (points.length === 0) return '<p class="muted">无需看图。</p>';
  return points
    .map(
      (point, index) =>
        `<label class="point"><input type="checkbox" data-point="${esc(item.caseId)}#${index}" /><span>${esc(point)}</span></label>`
    )
    .join('');
}

function renderCase(key) {
  const item = config.cases?.[key];
  if (item === undefined) return '';
  const pass = item.pass === true;
  const asserts = item.asserts ?? [];
  const shot =
    item.image === undefined || item.image === ''
      ? '<div class="shot-empty"><b>此用例不截图</b><span>shot: none · 断言已通过 · 不需要批准基线</span></div>'
      : `<a href="${esc(item.image)}" target="_blank" rel="noreferrer"><img src="${esc(item.image)}" alt="${esc(item.title)}" /></a><figcaption>实际渲染${item.size === undefined ? '' : ` · ${esc(item.size)}`} · 点击看原图</figcaption>`;
  const footer = pass
    ? '<span class="hint">这条不参与基线批准。</span>'
    : `<button type="button" class="approve-btn" data-approve="${esc(item.caseId)}">批准为基线</button><span class="approve-note" data-note="${esc(item.caseId)}">读取状态…</span>`;
  return `<article class="case" data-case="${esc(item.caseId)}" data-approved="0" data-pass="${pass ? '1' : '0'}">
    <header class="case-head">
      <div><div class="case-id">${esc(item.caseId)}</div><h2>${esc(item.title)}</h2></div>
      <span class="status ${pass ? 'pass' : 'pending'}">${pass ? '已通过' : '待入库'}</span>
    </header>
    <div class="valuebar"><code class="assign"><span class="key">${esc(item.field)}</span><span class="colon">：</span><span class="val">${esc(item.value)}</span></code></div>
    <figure class="shot">${shot}</figure>
    <div class="case-grid">
      <section class="panel">
        <h3>${asserts.length === 0 ? '断言' : '断言 · 已通过'}</h3>
        ${asserts.length === 0 ? '<p class="muted">无断言，纯截图用例。</p>' : asserts.map(renderAssert).join('')}
      </section>
      <section class="panel"><h3>复核点</h3>${renderPoints(item)}</section>
    </div>
    <footer class="case-foot">${footer}</footer>
  </article>`;
}

function renderSub(field, sub) {
  const count = (sub.cases ?? []).length;
  return `<section class="sub-field" data-sub="${esc(sub.key)}">
    <div class="sub-head">
      <code class="field">${esc(sub.name)}</code>
      <span class="type">${esc(sub.type ?? '')}</span>
      <span class="count">${count} 条</span>
      <span class="group-progress">0/${count} 已入库</span>
    </div>
    <div class="sub-cases">${(sub.cases ?? []).map(renderCase).join('')}</div>
  </section>`;
}

function renderGroup(field) {
  const direct = field.cases ?? [];
  const subs = field.subfields ?? [];
  return `<section class="field-group" data-field="${esc(field.key)}" data-open="0">
    <button type="button" class="field-toggle" aria-expanded="false">
      ${chevron()}
      <code class="field">${esc(field.name)}</code>
      <span class="type">${esc(field.type ?? '')}</span>
      <span class="count">${caseCount(field)} 条</span>
      <span class="group-progress">0/0 已入库</span>
    </button>
    <div class="field-cases" hidden>
      ${direct.map(renderCase).join('')}
      ${subs.map(sub => renderSub(field, sub)).join('')}
    </div>
  </section>`;
}

function bind() {
  groups = Array.from(document.querySelectorAll('.field-group'));
  subFields = Array.from(document.querySelectorAll('.sub-field'));
  scopes = [...groups, ...subFields];
  cards = Array.from(document.querySelectorAll('.case'));
  pointBoxes = Array.from(document.querySelectorAll('input[data-point]'));

  groups.forEach(group => {
    group.querySelector('.field-toggle').addEventListener('click', () => {
      const field = group.dataset.field;
      if (openFields.has(field)) openFields.delete(field);
      else openFields.add(field);
      saveOpen();
      applyVisibility();
    });
  });

  pointBoxes.forEach(box => {
    box.checked = savedPoints.has(box.dataset.point);
    box.addEventListener('change', () => {
      if (box.checked) savedPoints.add(box.dataset.point);
      else savedPoints.delete(box.dataset.point);
      localStorage.setItem(POINTS, JSON.stringify([...savedPoints]));
    });
  });

  document.addEventListener('click', event => {
    const button = event.target.closest('.approve-btn');
    if (button === null) return;
    approve(button.dataset.approve, button);
  });

  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      filter = chip.dataset.filter;
      document.querySelectorAll('.chip').forEach(item => {
        item.setAttribute('aria-pressed', item === chip ? 'true' : 'false');
      });
      applyFilter();
    });
  });
}

let savedPoints = new Set();

function saveOpen() {
  localStorage.setItem(OPEN, JSON.stringify([...openFields]));
}

function applyVisibility() {
  groups.forEach(group => {
    const hasVisible = group.querySelector('.case:not([hidden])') !== null;
    group.hidden = !hasVisible;
    const open = openFields.has(group.dataset.field);
    group.dataset.open = open ? '1' : '0';
    group.querySelector('.field-toggle').setAttribute('aria-expanded', open ? 'true' : 'false');
    group.querySelector('.field-cases').hidden = !open;
  });
  subFields.forEach(sub => {
    sub.hidden = sub.querySelector('.case:not([hidden])') === null;
  });
}

function applyFilter() {
  cards.forEach(card => {
    const baselined = state.get(card.dataset.case)?.baselined === true;
    const isPass = card.dataset.pass === '1';
    card.hidden = !(
      filter === 'all' ||
      (filter === 'pending' && !baselined && !isPass) ||
      (filter === 'approved' && baselined)
    );
  });
  if (filter !== 'all') {
    groups.forEach(group => {
      if (group.querySelector('.case:not([hidden])') !== null) openFields.add(group.dataset.field);
    });
    saveOpen();
  }
  applyVisibility();
}

function render() {
  const approvable = cards.filter(card => card.dataset.pass !== '1');
  const total = approvable.length;
  const done = approvable.filter(card => state.get(card.dataset.case)?.baselined === true).length;
  const ratio = total === 0 ? 0 : Math.round((done / total) * 100);
  document.getElementById('ring-count').textContent = String(done);
  document.getElementById('ring-label').textContent = `/ ${total} 已入库`;
  document.getElementById('ring').style.setProperty('--p', String(ratio));
  document.getElementById('bar-fill').style.width = ratio + '%';
  document.getElementById('legend-count').textContent = String(done);
  document.getElementById('pending-count').textContent = String(total - done);
  document.getElementById('stat-done').textContent = String(done);

  cards.forEach(card => {
    const caseId = card.dataset.case;
    const info = state.get(caseId);
    const isPass = card.dataset.pass === '1';
    const baselined = info?.baselined === true;
    const bad = info?.latest?.status === 'error';
    card.dataset.approved = baselined ? '1' : '0';

    const status = card.querySelector('.status');
    if (status !== null) {
      status.textContent = baselined ? '已入库' : isPass ? '已通过' : '待入库';
      status.className = baselined || isPass ? 'status pass' : 'status pending';
    }

    const button = card.querySelector('.approve-btn');
    if (button !== null) {
      const stale =
        baselined &&
        info?.latest !== null &&
        info?.latest !== undefined &&
        new Date(info.latest.at) > new Date(info.baselineAt ?? 0);
      button.disabled = !online || bad || (baselined && !stale);
      button.textContent = baselined ? (stale ? '更新基线' : '已入库') : '批准为基线';
    }

    const note = card.querySelector('.approve-note');
    if (note !== null) {
      if (baselined) note.textContent = `基线写入 ${timeText(info.baselineAt)}`;
      else if (!online) note.textContent = '通过服务打开后可写入';
      else if (bad) note.textContent = '最近一次执行失败，先重跑';
      else if (info?.latest)
        note.textContent = `最近执行 ${timeText(info.latest.at)} · ${STATUS_TEXT[info.latest.status] ?? info.latest.status}`;
      else note.textContent = '还没有执行记录';
    }
  });

  scopes.forEach(scope => {
    const scopeCards = [...scope.querySelectorAll('.case')].filter(
      card => card.dataset.pass !== '1'
    );
    const scopeDone = scopeCards.filter(
      card => state.get(card.dataset.case)?.baselined === true
    ).length;
    const label = scope.querySelector('.group-progress');
    if (label !== null) label.textContent = `${scopeDone}/${scopeCards.length} 已入库`;
    scope.dataset.done = scopeCards.length > 0 && scopeDone === scopeCards.length ? '1' : '0';
  });

  applyFilter();
}

async function loadState() {
  if (!online) {
    document.getElementById('offline').hidden = false;
    render();
    return;
  }
  try {
    const response = await fetch('/api/state', { cache: 'no-store' });
    if (!response.ok) throw new Error(`状态接口返回 ${response.status}`);
    const data = await response.json();
    for (const item of data.cases) state.set(item.caseId, item);
    document.getElementById('offline').hidden = true;
  } catch (error) {
    document.getElementById('offline').hidden = false;
    toast(`读取基线状态失败：${error.message}`, true);
  }
  render();
}

async function approve(caseId, button) {
  if (!online) {
    toast('请通过 approve-server 打开页面', true);
    return;
  }
  button.disabled = true;
  button.textContent = '写入中…';
  try {
    const response = await fetch('/api/approve', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ caseId })
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true) throw new Error(result.message ?? '批准失败');
    state.set(caseId, {
      ...(state.get(caseId) ?? {}),
      caseId,
      baselined: true,
      baselineAt: new Date().toISOString()
    });
    toast(`已写入基线：${caseId}`);
  } catch (error) {
    toast(error.message, true);
  }
  render();
}

function boot() {
  document.title = `${config.title ?? ''} · 基线审阅`;
  document.getElementById('eyebrow').textContent =
    `视觉回归 · 模板 ${config.template} · 按接口字段分组`;
  document.getElementById('hero-title').innerHTML = `${esc(config.title ?? '')} <em>基线审阅</em>`;
  const testLink = document.getElementById('test-link');
  if (typeof config.testUrl === 'string' && config.testUrl !== '') testLink.href = config.testUrl;
  else testLink.hidden = true;

  document.getElementById('fields').innerHTML = (config.fields ?? []).map(renderGroup).join('');
  const cases = Object.values(config.cases ?? {});
  document.getElementById('stat-cases').textContent = String(cases.length);
  const fieldCount = (config.fields ?? []).reduce(
    (sum, field) => sum + (field.pseudo === true ? 0 : 1) + (field.subfields ?? []).length,
    0
  );
  document.getElementById('stat-fields').textContent = String(fieldCount);
  document.getElementById('stat-pass').textContent = String(
    cases.filter(item => item.pass === true).length
  );
  document.querySelector('.toolbar .legend').innerHTML =
    `已入库 <b id="legend-count">0</b> / ${cases.filter(item => item.pass !== true).length}`;

  savedPoints = new Set(JSON.parse(localStorage.getItem(POINTS) || '[]'));
  openFields = new Set(JSON.parse(localStorage.getItem(OPEN) || '[]'));
  bind();
  render();
  loadState();
}

fetch('config.json', { cache: 'no-store' })
  .then(response => {
    if (!response.ok) throw new Error(`config.json 返回 ${response.status}`);
    return response.json();
  })
  .then(data => {
    config = data;
    boot();
  })
  .catch(error => {
    document.getElementById('fields').innerHTML =
      `<p class="muted">读取 config.json 失败：${esc(error.message)}。请用 approve-server 打开本目录。</p>`;
    document.getElementById('offline').hidden = false;
  });

document.addEventListener('touchstart', () => {}, { passive: true });
