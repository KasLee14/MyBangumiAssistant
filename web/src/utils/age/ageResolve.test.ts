/**
 * AGE 在线播放生命周期断言
 *
 * 职责：验证状态机、过期请求、取消、重试与外跳校验。
 * 边界：用受控 Promise 与假外跳，不访问网络也不渲染 DOM。
 */
import { describe, expect, it } from 'vitest';

import type { AgeCandidate, AgeResolveRequest, AgeResolveResult } from '@bgm/contract';

import { createAgeController, type AgeOpener, type AgeTileIdentity } from './ageResolve';
import { ageSearchLink, isAgeTargetUrl } from './ageTarget';

/** 测试作品 */
const TILE: AgeTileIdentity = {
  bgmId: 1,
  nameCn: '药屋少女的呢喃',
  name: '',
  year: 2023
};

/** 造一个已解析结果 */
function resolved(ageId: string, target: 'play' | 'detail' = 'play'): AgeResolveResult {
  return {
    state: 'resolved',
    target,
    title: '药屋少女的呢喃',
    ageId,
    url:
      target === 'play'
        ? `https://www.agedm.io/play/${ageId}/8/37/`
        : `https://www.agedm.io/detail/${ageId}`
  };
}

/** 造一个候选结果 */
function candidates(items: AgeCandidate[], keyword = '药屋少女的呢喃'): AgeResolveResult {
  return { state: 'candidates', keyword, items };
}

/** 等待页操作记录 */
interface TargetLog {
  /** 是否已被关闭 */
  closed: boolean;
  /** 已导航地址 */
  navigated: string[];
  /** 关闭调用次数 */
  closeCalls: number;
}

/** 造外跳器与记录 */
function openers(): {
  opener: AgeOpener;
  targets: TargetLog[];
  opened: string[];
  prepareCount: number;
  blocked: boolean;
} {
  const state = {
    prepareCount: 0,
    targets: [] as TargetLog[],
    opened: [] as string[],
    blocked: false,
    opener: null as unknown as AgeOpener
  };
  const opener: AgeOpener = {
    prepare() {
      state.prepareCount += 1;
      const target: TargetLog = { closed: false, navigated: [], closeCalls: 0 };
      state.targets.push(target);
      return {
        get closed() {
          return target.closed;
        },
        navigate(url: string) {
          target.navigated.push(url);
        },
        close() {
          target.closeCalls += 1;
          target.closed = true;
        }
      };
    },
    open(url: string) {
      if (state.blocked) return false;
      state.opened.push(url);
      return true;
    }
  };
  state.opener = opener;
  return state;
}

/** 一次受控请求 */
interface Call {
  /** 请求体 */
  request: AgeResolveRequest;
  /** 取消信号 */
  signal: AbortSignal;
  /** 完成回调 */
  resolve: (value: AgeResolveResult) => void;
  /** 失败回调 */
  reject: (error: unknown) => void;
}

/** 造受控请求回调 */
function requests(): {
  request: (request: AgeResolveRequest, signal: AbortSignal) => Promise<AgeResolveResult>;
  calls: Call[];
} {
  const calls: Call[] = [];
  return {
    calls,
    request(request, signal) {
      return new Promise<AgeResolveResult>((resolve, reject) => {
        calls.push({ request, signal, resolve, reject });
      });
    }
  };
}

/** 等待微任务与宏任务排空 */
const flush = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

describe('AGE 状态机', () => {
  it('8-A 挂起 A 后关闭，成功结果不外跳；关闭再开同一条目也不外跳', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    const first = request.calls[0]!;
    controller.invalidate();
    expect(out.targets[0]!.closed).toBe(true);
    first.resolve(resolved('20230220'));
    await flush();
    expect(out.opened).toEqual([]);
    expect(out.targets[0]!.navigated).toEqual([]);

    controller.startAuto(TILE);
    const second = request.calls[1]!;
    controller.invalidate();
    controller.startAuto(TILE);
    const third = request.calls[2]!;
    second.resolve(resolved('20250029'));
    third.resolve(resolved('20230220'));
    await flush();
    expect(out.opened).toEqual([]);
    expect(out.targets[2]!.navigated).toEqual(['https://www.agedm.io/play/20230220/8/37/']);
    expect(controller.getState().phase).toBe('resolved');
  });

  it('8-B 从 A 切到 B，只打开 B 且界面无 A 状态', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    controller.invalidate();
    controller.startAuto({ ...TILE, bgmId: 2, nameCn: '药屋少女的呢喃 第二季' });
    const second = request.calls[1]!;
    const first = request.calls[0]!;
    second.resolve(resolved('20250029'));
    await flush();
    first.resolve(resolved('20230220'));
    await flush();
    expect(out.opened).toEqual([]);
    expect(controller.getState().ageId).toBe('20250029');
    expect(out.targets[1]!.navigated).toEqual(['https://www.agedm.io/play/20250029/8/37/']);
    expect(out.targets[1]!.closeCalls).toBe(0);
  });

  it('8-C 新关键词先返回，旧响应不得覆盖', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.search('旧词');
    controller.search('新词');
    const second = request.calls[1]!;
    const first = request.calls[0]!;
    second.resolve(candidates([{ ageId: '2', title: '新词结果' }], '新词'));
    await flush();
    first.resolve(candidates([{ ageId: '1', title: '旧词结果' }], '旧词'));
    await flush();
    expect(controller.getState().keyword).toBe('新词');
    expect(controller.getState().items.map(item => item.title)).toEqual(['新词结果']);
    expect(out.opened).toEqual([]);
  });

  it('8-D 连点 5 次只发起一个流程和一次外跳，结束后可重试', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    for (let index = 0; index < 5; index += 1) controller.startAuto(TILE);
    expect(request.calls.length).toBe(1);
    expect(out.prepareCount).toBe(1);
    request.calls[0]!.resolve(resolved('20230220'));
    await flush();
    expect(out.targets[0]!.navigated).toHaveLength(1);
    controller.startAuto(TILE);
    expect(request.calls.length).toBe(2);
  });

  it('8-E 先失败再重试成功，旧提示消失', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    request.calls[0]!.resolve({
      state: 'unavailable',
      reason: 'timeout',
      message: '请求 AGE 超时，请稍后重试。'
    });
    await flush();
    expect(controller.getState().phase).toBe('error');
    expect(controller.getState().errorMessage).toBe('请求 AGE 超时，请稍后重试。');
    controller.retry();
    expect(controller.getState().phase).toBe('loading');
    expect(controller.getState().errorMessage).toBeNull();
    request.calls[1]!.resolve(resolved('20230220'));
    await flush();
    expect(controller.getState().phase).toBe('resolved');
    expect(controller.getState().errorReason).toBeNull();
    expect(controller.getState().opened).toBe(true);
  });

  it('8-F 等待期间进入订阅设置，旧请求成功也不跳转', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    controller.invalidate();
    request.calls[0]!.resolve(resolved('20230220'));
    await flush();
    expect(out.opened).toEqual([]);
    expect(controller.getState().phase).toBe('idle');
  });

  it('8-G 取消后可重新查询，过期请求不影响新请求', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    controller.cancel();
    expect(controller.getState().phase).toBe('idle');
    expect(out.targets[0]!.closeCalls).toBe(1);
    controller.startAuto(TILE);
    request.calls[0]!.resolve(resolved('20230220'));
    await flush();
    expect(out.targets[0]!.navigated).toEqual([]);
    expect(controller.getState().phase).toBe('loading');
    request.calls[1]!.resolve(resolved('20230220'));
    await flush();
    expect(out.targets[1]!.navigated).toEqual(['https://www.agedm.io/play/20230220/8/37/']);
    expect(controller.getState().phase).toBe('resolved');
  });

  it('候选歧义不自动外跳，选中后才解析并外跳', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    request.calls[0]!.resolve(
      candidates([
        { ageId: '20230220', title: '药屋少女的呢喃', year: 2023 },
        { ageId: '20239999', title: '药屋少女的呢喃', year: 2023 }
      ])
    );
    await flush();
    expect(out.prepareCount).toBe(1);
    expect(out.targets[0]!.closed).toBe(true);
    expect(out.opened).toEqual([]);
    expect(controller.getState().phase).toBe('candidates');

    controller.select('20239999');
    expect(request.calls[1]!.request).toEqual({ mode: 'select', bgmId: 1, ageId: '20239999' });
    expect(out.prepareCount).toBe(2);
    request.calls[1]!.resolve(resolved('20239999'));
    await flush();
    expect(out.targets[1]!.navigated).toEqual(['https://www.agedm.io/play/20239999/8/37/']);
    expect(controller.getState().target).toBe('play');
  });

  it('强制重新匹配只返回候选，不自动外跳', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    request.calls[0]!.resolve(resolved('20230220'));
    await flush();
    controller.rematch();
    expect(request.calls[1]!.request.mode).toBe('search');
    expect(out.prepareCount).toBe(1);
    request.calls[1]!.resolve(candidates([{ ageId: '20230220', title: '药屋少女的呢喃' }]));
    await flush();
    expect(controller.getState().phase).toBe('candidates');
    expect(out.opened).toHaveLength(0);
    expect(out.targets[0]!.navigated).toHaveLength(1);
  });

  it('保留用户首字为空时进入输入状态且不外跳', () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto({ ...TILE, nameCn: ' ', name: '' });
    expect(request.calls).toHaveLength(0);
    expect(out.prepareCount).toBe(0);
    expect(controller.getState().phase).toBe('not_found');
    expect(controller.getState().keyword).toBe('');
  });

  it('等待页被用户主动关闭后不强行重开', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    out.targets[0]!.closed = true;
    request.calls[0]!.resolve(resolved('20230220'));
    await flush();
    expect(controller.getState().opened).toBe(false);
    expect(controller.getState().url).toBe('https://www.agedm.io/play/20230220/8/37/');
    expect(out.opened).toEqual([]);
  });

  it('弹窗被拦截时保留手动打开地址', async () => {
    const request = requests();
    const controller = createAgeController({
      request: request.request,
      opener: {
        prepare: () => null,
        open: () => false
      }
    });
    controller.startAuto(TILE);
    request.calls[0]!.resolve(resolved('20230220'));
    await flush();
    expect(controller.getState().phase).toBe('resolved');
    expect(controller.getState().opened).toBe(false);
    expect(controller.getState().url).toBe('https://www.agedm.io/play/20230220/8/37/');
  });

  it('宿主返回非法地址时不外跳', async () => {
    const request = requests();
    const out = openers();
    const controller = createAgeController({ request: request.request, opener: out.opener });
    controller.startAuto(TILE);
    out.targets[0]!.closed = true;
    request.calls[0]!.resolve({
      state: 'resolved',
      target: 'play',
      title: 'x',
      ageId: '20230220',
      url: 'https://evil.example/play/20230220/1/1/'
    });
    await flush();
    expect(controller.getState().phase).toBe('error');
    expect(out.opened).toEqual([]);
  });
});

describe('AGE 外跳地址', () => {
  it('限制来源、路径与条目 ID', () => {
    expect(isAgeTargetUrl('https://www.agedm.io/play/20230220/8/37/', '20230220', 'play')).toBe(
      true
    );
    expect(isAgeTargetUrl('https://www.agedm.io/play/20239999/8/37/', '20230220', 'play')).toBe(
      false
    );
    expect(isAgeTargetUrl('http://www.agedm.io/play/20230220/8/37/', '20230220', 'play')).toBe(
      false
    );
    expect(isAgeTargetUrl('https://evil.example/play/20230220/8/37/', '20230220', 'play')).toBe(
      false
    );
    expect(isAgeTargetUrl('javascript:alert(1)', '20230220', 'play')).toBe(false);
    expect(isAgeTargetUrl('https://u:p@www.agedm.io/detail/20230220', '20230220', 'detail')).toBe(
      false
    );
    expect(isAgeTargetUrl('https://www.agedm.io/detail/20230220', '20230220', 'detail')).toBe(true);
  });

  it('搜索链接按当前关键词编码', () => {
    expect(ageSearchLink('药屋少女的呢喃')).toBe(
      'https://www.agedm.io/search?query=%E8%8D%AF%E5%B1%8B%E5%B0%91%E5%A5%B3%E7%9A%84%E5%91%A2%E5%96%83'
    );
  });
});
