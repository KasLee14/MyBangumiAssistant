// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LabPage } from '../page/lab';

/**
 * 卡片实验室的交互 4 条（jsdom + `@testing-library/react`）。
 *
 * **为什么不进测试页**：这 4 条要 DOM、要剪贴板、要「点一下再看」；测试页跑在浏览器里虽然也有
 * DOM，但页面只渲染结果字符串，不模拟点击。所以它们住在这里，`npm run test` 一起跑。
 *
 * 两条纪律：
 * 1. **按角色与可访问名定位**（`getByRole` / `getByLabelText`），不按类名与 id——类名一改测试就
 *    红，而界面完全正常，那是「脆型」坏测试（见 `web/docs/testing.md` 第三节）；
 * 2. **断言看用户能看见的东西**（预览区内容、错误文案、按钮文字），不看组件内部 state。
 */

/** 预览区：页面用 `role="group"` + 「预览」给它命了名。 */
function preview(): HTMLElement {
  return screen.getByRole('group', { name: '预览' });
}

/** 默认那张卡（生成物第一张）的标题字段例值；「空载荷」之后它必须消失。 */
const DEFAULT_TITLE = '搜索结果';

let written: string[] = [];

beforeEach(() => {
  written = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: (text: string) => { written.push(text); return Promise.resolve(); } },
  });
});

afterEach(() => {
  // `globals: false` 时 testing-library 不会自动清理（它挂的是全局 afterEach），所以显式清。
  cleanup();
  vi.restoreAllMocks();
});

describe('卡片实验室交互（4 条）', () => {
  it('改一个字段，预览跟着变', () => {
    render(<MemoryRouter><LabPage /></MemoryRouter>);
    const input = screen.getByLabelText('title');
    expect(input, '生成物第一张卡的第一个文本字段叫 title，它应当有可访问名').toBeInstanceOf(HTMLInputElement);

    fireEvent.change(input, { target: { value: '改过的标题' } });

    expect(preview().textContent ?? '', '预览区应当出现改过的标题').toContain('改过的标题');
    expect(preview().textContent ?? '', '改过之后不该还留着旧标题').not.toContain(DEFAULT_TITLE);
  });

  it('切到「空载荷」边界状态，预览不再展示例值', () => {
    render(<MemoryRouter><LabPage /></MemoryRouter>);
    expect(preview().textContent ?? '', '默认状态的预览应当有例值里的标题').toContain(DEFAULT_TITLE);

    fireEvent.change(screen.getByLabelText('边界状态'), { target: { value: 'empty' } });

    const text = preview().textContent ?? '';
    expect(text, '空载荷之后标题应当没了').not.toContain(DEFAULT_TITLE);
    // 实验室的「空载荷」把所有字段清空（必填也包括），所以 `payloadOf` 会拒绝组装、预览显示原因。
    // 这与测试台那条「空载荷」用例不同：那条从合法载荷派生，组件仍会渲染成空态。
    expect(text, '组装不出来时预览应当给出原因，而不是白屏').toContain('还不能预览');
    expect(text, '原因应当指到具体字段（items 是必填的数组字段）').toContain('items');
  });

  it('「复制载荷 JSON」把当前载荷写进剪贴板', () => {
    render(<MemoryRouter><LabPage /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: '复制载荷 JSON' }));

    expect(written.length, '剪贴板应当被写了一次').toBe(1);
    const text = written[0] ?? '';
    expect(() => JSON.parse(text) as unknown, `写进剪贴板的不是 JSON：「${text.slice(0, 60)}…」`).not.toThrow();
    expect(text, '写进去的应当是当前载荷（含生成物里的例值）').toContain('"title"');
  });

  it('原始 JSON 写坏时显示错误，页面不崩', () => {
    render(<MemoryRouter><LabPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: '原始 JSON' }));

    const area = screen.getByLabelText('原始 JSON');
    fireEvent.change(area, { target: { value: '{"title": ' } });

    // 红字按可见文案找，不按类名找：`.labFieldError` 是排版实现，不是契约。
    // 同一句原因会出现两次（预览区一次、字段下方一次），所以按「至少一处」断言。
    const reasons = screen.getAllByText(/JSON 解析失败/);
    expect(reasons.length, '应当至少有一处说明 JSON 解析失败').toBeGreaterThan(0);
    // 不崩的判据：预览区还在、还给出「不能预览」的原因，而不是白屏。
    expect(preview().textContent ?? '', '预览区应当说明为什么不能预览').toContain('还不能预览');
    expect(screen.getByRole('button', { name: '复制载荷 JSON' }), '主按钮应当还在（说明整页没崩）').toBeTruthy();
  });
});
