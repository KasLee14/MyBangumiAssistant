/**
 * AGE 在线播放控制器
 *
 * 职责：管理匹配、候选、失败与解析状态，校验请求序号并负责外跳。
 * 边界：不发 HTTP 也不操作 DOM，请求与外跳由外部注入。
 */
import {
  ageTitleOf,
  type AgeCandidate,
  type AgeResolveRequest,
  type AgeResolveResult
} from '@bgm/contract';

import { isAgeTargetUrl } from './ageTarget';

/** AGE 失败原因 */
export type AgeErrorReason = Extract<AgeResolveResult, { state: 'unavailable' }>['reason'];

/** AGE 状态机阶段 */
export type AgePhase = 'idle' | 'loading' | 'candidates' | 'not_found' | 'error' | 'resolved';

/** 抽屉里一部作品的身份 */
export interface AgeTileIdentity {
  /** Bangumi 条目 ID */
  bgmId: number;
  /** 中文名 */
  nameCn: string;
  /** 原名 */
  name: string;
  /** 首播年份；未知为 null */
  year: number | null;
}

/** 控制器对外暴露的状态 */
export interface AgeState {
  /** 当前阶段 */
  phase: AgePhase;
  /** 发起操作的 Bangumi 条目 ID */
  bgmId: number | null;
  /** 当前有效关键词 */
  keyword: string;
  /** 候选列表 */
  items: readonly AgeCandidate[];
  /** 已解析标题 */
  title: string;
  /** 已解析目标类型 */
  target: 'play' | 'detail' | null;
  /** 已解析的 AGE 条目 ID */
  ageId: string | null;
  /** 已解析的校验地址 */
  url: string | null;
  /** 目标是否已交给外部打开 */
  opened: boolean;
  /** 失败类别 */
  errorReason: AgeErrorReason | null;
  /** 面向用户的失败说明 */
  errorMessage: string | null;
}

/** 点击时同步创建的等待页 */
export interface AgePendingTarget {
  /** 用户是否已主动关闭 */
  readonly closed: boolean;
  /** 跳转到已校验的目标 */
  navigate(url: string): void;
  /** 清理等待页 */
  close(): void;
}

/** 两端外跳能力 */
export interface AgeOpener {
  /** 点击时创建等待页；不需要返回 null */
  prepare(): AgePendingTarget | null;
  /** 打开已校验地址；被拦截时返回 false */
  open(url: string): boolean;
}

/** 解析服务回调 */
export type AgeRequestFn = (
  request: AgeResolveRequest,
  signal: AbortSignal
) => Promise<AgeResolveResult>;

/** 控制器选项 */
export interface AgeControllerOptions {
  /** 调用宿主接口 */
  request: AgeRequestFn;
  /** 外部打开实现 */
  opener: AgeOpener;
}

/** 控制器接口 */
export interface AgeController {
  /** 读取当前状态 */
  getState(): AgeState;
  /** 订阅状态变化 */
  subscribe(listener: () => void): () => void;
  /** 按当前作品自动匹配 */
  startAuto(tile: AgeTileIdentity): void;
  /** 用给定关键词搜索候选 */
  search(keyword: string): void;
  /** 用当前关键词重新匹配，只返回候选 */
  rematch(): void;
  /** 重试上一次失败的请求 */
  retry(): void;
  /** 选择候选并解析详情 */
  select(ageId: string): void;
  /** 取消当前请求 */
  cancel(): void;
  /** 关闭抽屉、切换条目或卸载时失效 */
  invalidate(): void;
  /** 卸载清理 */
  dispose(): void;
}

/** 初始状态 */
const IDLE: AgeState = {
  phase: 'idle',
  bgmId: null,
  keyword: '',
  items: [],
  title: '',
  target: null,
  ageId: null,
  url: null,
  opened: false,
  errorReason: null,
  errorMessage: null
};

/** 只合并给定字段并清掉上一轮结果 */
function loadingState(base: AgeState, update: { bgmId: number; keyword: string }): AgeState {
  return {
    ...base,
    phase: 'loading',
    bgmId: update.bgmId,
    keyword: update.keyword,
    items: [],
    title: '',
    target: null,
    ageId: null,
    url: null,
    opened: false,
    errorReason: null,
    errorMessage: null
  };
}

/** 创建 AGE 在线播放控制器 */
export function createAgeController(options: AgeControllerOptions): AgeController {
  let state: AgeState = IDLE;
  let fallback: AgeState = IDLE;
  let identity: AgeTileIdentity | null = null;
  let serial = 0;
  let abort: AbortController | null = null;
  let pending: AgePendingTarget | null = null;
  let lastRequest: AgeResolveRequest | null = null;
  const listeners = new Set<() => void>();

  const emit = (): void => {
    for (const listener of listeners) listener();
  };

  const setState = (next: AgeState): void => {
    state = next;
    emit();
  };

  const closePending = (): void => {
    const target = pending;
    pending = null;
    if (target === null || target.closed) return;
    try {
      target.close();
    } catch {
      /* 等待页已被浏览器回收 */
    }
  };

  const invalidatePending = (): void => {
    serial += 1;
    abort?.abort();
    abort = null;
    closePending();
  };

  const failRequest = (id: number, error: unknown): void => {
    if (id !== serial) return;
    abort = null;
    closePending();
    const message =
      error instanceof Error && error.message !== '' ? error.message : '无法连接 AGE，请稍后重试。';
    setState({
      ...state,
      phase: 'error',
      items: [],
      title: '',
      target: null,
      ageId: null,
      url: null,
      opened: false,
      errorReason: 'network',
      errorMessage: message
    });
  };

  const finishResolved = (id: number, result: AgeResolveResult): void => {
    if (id !== serial) return;
    abort = null;
    const base = { ...state };
    if (result.state === 'resolved') {
      if (!isAgeTargetUrl(result.url, result.ageId, result.target)) {
        closePending();
        setState({
          ...base,
          phase: 'error',
          items: [],
          title: '',
          target: null,
          ageId: null,
          url: null,
          opened: false,
          errorReason: 'parse',
          errorMessage: 'AGE 返回的地址不在允许范围。'
        });
        return;
      }
      const waiting = pending;
      pending = null;
      let opened = false;
      if (waiting !== null) {
        if (!waiting.closed) {
          try {
            waiting.navigate(result.url);
            opened = true;
          } catch {
            opened = false;
          }
        }
      } else {
        try {
          opened = options.opener.open(result.url);
        } catch {
          opened = false;
        }
      }
      setState({
        ...base,
        phase: 'resolved',
        items: [],
        title: result.title,
        target: result.target,
        ageId: result.ageId,
        url: result.url,
        opened,
        errorReason: null,
        errorMessage: null
      });
      return;
    }
    closePending();
    if (result.state === 'candidates') {
      setState({
        ...base,
        phase: 'candidates',
        keyword: result.keyword,
        items: result.items,
        title: '',
        target: null,
        ageId: null,
        url: null,
        opened: false,
        errorReason: null,
        errorMessage: null
      });
      return;
    }
    if (result.state === 'not_found') {
      setState({
        ...base,
        phase: 'not_found',
        keyword: result.keyword,
        items: [],
        title: '',
        target: null,
        ageId: null,
        url: null,
        opened: false,
        errorReason: null,
        errorMessage: null
      });
      return;
    }
    setState({
      ...base,
      phase: 'error',
      items: [],
      title: '',
      target: null,
      ageId: null,
      url: null,
      opened: false,
      errorReason: result.reason,
      errorMessage: result.message
    });
  };

  const start = (
    request: AgeResolveRequest,
    update: { bgmId: number; keyword: string },
    mayOpen: boolean
  ): void => {
    if (state.phase !== 'loading') fallback = state;
    lastRequest = request;
    serial += 1;
    const id = serial;
    abort?.abort();
    const controller = new AbortController();
    abort = controller;
    closePending();
    if (mayOpen) {
      try {
        pending = options.opener.prepare();
      } catch {
        pending = null;
      }
    }
    setState(loadingState(state, update));
    let task: Promise<AgeResolveResult>;
    try {
      task = options.request(request, controller.signal);
    } catch (error) {
      task = Promise.reject(
        error instanceof Error ? error : new Error('无法连接 AGE，请稍后重试。')
      );
    }
    void task.then(
      result => {
        finishResolved(id, result);
      },
      (error: unknown) => {
        failRequest(id, error);
      }
    );
  };

  const startAuto = (tile: AgeTileIdentity): void => {
    if (state.phase === 'loading') return;
    identity = { ...tile };
    const keyword = ageTitleOf(tile.nameCn, tile.name);
    if (keyword === '') {
      invalidatePending();
      setState({
        ...loadingState(state, { bgmId: tile.bgmId, keyword: '' }),
        phase: 'not_found',
        items: [],
        errorReason: null,
        errorMessage: null
      });
      return;
    }
    start(
      {
        mode: 'auto',
        bgmId: tile.bgmId,
        nameCn: tile.nameCn,
        name: tile.name,
        year: tile.year
      },
      { bgmId: tile.bgmId, keyword },
      true
    );
  };

  const search = (keyword: string): void => {
    const trimmed = keyword.trim();
    const bgmId = state.bgmId ?? identity?.bgmId ?? 0;
    if (trimmed === '') {
      invalidatePending();
      setState({
        ...loadingState(state, { bgmId, keyword: '' }),
        phase: 'not_found',
        items: [],
        errorReason: null,
        errorMessage: null
      });
      return;
    }
    start({ mode: 'search', bgmId, keyword: trimmed }, { bgmId, keyword: trimmed }, false);
  };

  const rematch = (): void => {
    const keyword =
      state.keyword.trim() || (identity === null ? '' : ageTitleOf(identity.nameCn, identity.name));
    search(keyword);
  };

  const retry = (): void => {
    if (state.phase === 'loading' || lastRequest === null) return;
    const request = lastRequest;
    const bgmId = state.bgmId ?? identity?.bgmId ?? 0;
    start(request, { bgmId, keyword: state.keyword }, request.mode !== 'search');
  };

  const select = (ageId: string): void => {
    if (state.phase === 'loading') return;
    const bgmId = state.bgmId ?? identity?.bgmId ?? 0;
    if (!/^\d{1,12}$/.test(ageId)) {
      closePending();
      setState({
        ...state,
        phase: 'error',
        items: state.items,
        errorReason: 'parse',
        errorMessage: 'AGE 条目 ID 不合法。'
      });
      return;
    }
    start({ mode: 'select', bgmId, ageId }, { bgmId, keyword: state.keyword }, true);
  };

  const cancel = (): void => {
    const wasLoading = state.phase === 'loading';
    invalidatePending();
    if (
      wasLoading &&
      (fallback.phase === 'candidates' ||
        fallback.phase === 'not_found' ||
        fallback.phase === 'error')
    ) {
      setState(fallback);
      return;
    }
    setState({ ...IDLE });
  };

  const invalidate = (): void => {
    invalidatePending();
    identity = null;
    fallback = IDLE;
    lastRequest = null;
    setState({ ...IDLE });
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    startAuto,
    search,
    rematch,
    retry,
    select,
    cancel,
    invalidate,
    dispose: invalidate
  };
}
