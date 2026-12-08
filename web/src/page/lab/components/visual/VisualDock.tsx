/**
 * 视觉测试台浮窗
 *
 * 职责：可拖动浮标、用例面板与详情弹窗的装配，以及执行进度的轮询。
 * 边界：不解释比对结果；判定与步骤都由宿主回传。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent as ReactPointerEvent
} from 'react';

import type { VisualCaseView, VisualCatalogView, VisualRunView } from '../../../../types/protocol';
import {
  approveVisualBaseline,
  fetchVisualCases,
  fetchVisualProgress,
  forgetVisualCases,
  runVisualRegression
} from '../../../../utils/api';
import type { ViewSize } from '../../../../utils/dockGeometry';
import {
  clampDock,
  DOCK_MARGIN,
  DOCK_SIZE,
  DRAG_THRESHOLD,
  panelPoint,
  snapDock,
  viewSize
} from '../../../../utils/dockGeometry';
import type { DockPoint } from '../../../../utils/dockStorage';
import { readDockPoint, writeDockPoint } from '../../../../utils/dockStorage';
import { VisualCaseDialog } from './VisualCaseDialog';
import { VisualPanel } from './VisualPanel';

/** 进度轮询间隔 */
const POLL_MS = 700;

/** 面板设计高度；视口更矮时按视口收缩 */
const PANEL_HEIGHT = 560;

/** 浮标位置键：与主界面测试台分开记 */
const POSITION_KEY = 'bgm-assistant.visual-dock';

/** 拖动中的原始状态 */
interface DragState {
  /** 指针按下时的横坐标 */
  startX: number;
  /** 指针按下时的纵坐标 */
  startY: number;
  /** 按下时浮标的位置 */
  origin: DockPoint;
  /** 松手吸附用它，避免读到旧 state */
  latest: DockPoint;
  /** 是否已经越过拖动阈值 */
  moved: boolean;
}

/** 浮标初始位置：右下角贴边，读不到存档时用它 */
function initialPoint(): DockPoint {
  const view = viewSize();
  const saved = readDockPoint(POSITION_KEY);
  if (saved !== null) return clampDock(saved, view);
  return {
    x: view.width - DOCK_SIZE - DOCK_MARGIN,
    y: view.height - DOCK_SIZE - DOCK_MARGIN
  };
}

/** 视觉测试台浮窗 */
export function VisualDock(): ReactNode {
  const [view, setView] = useState<ViewSize>(viewSize);
  const [point, setPoint] = useState<DockPoint>(initialPoint);
  /** 面板开合：只活在本次会话内，每次加载都收起 */
  const [open, setOpen] = useState(false);
  const drag = useRef<DragState | null>(null);

  const [catalog, setCatalog] = useState<VisualCatalogView | null>(null);
  /** 本次打开页面后的执行结果；不读历史，刷新后为空 */
  const [runs, setRuns] = useState<readonly VisualRunView[]>([]);
  const [running, setRunning] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const onResize = (): void => {
      const next = viewSize();
      setView(next);
      setPoint(previous => clampDock(previous, next));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void fetchVisualCases()
      .then(nextCatalog => {
        if (alive) setCatalog(nextCatalog);
      })
      .catch((error: unknown) => {
        if (alive) setProblem(error instanceof Error ? error.message : String(error));
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const tick = (): void => {
      void fetchVisualProgress(true)
        .then(next => {
          if (!alive) return;
          setRuns(next.runs);
          setRunning(next.running);
        })
        .catch(() => {
          /* 单次失败不算错。 */
        });
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [running]);

  const refreshCatalog = useCallback(async (): Promise<void> => {
    forgetVisualCases();
    const next = await fetchVisualCases().catch(() => null);
    if (next !== null) setCatalog(next);
  }, []);

  const start = useCallback(
    async (caseIds?: readonly string[]): Promise<void> => {
      if (running) return;
      setRunning(true);
      setProblem(null);
      try {
        const result = await runVisualRegression({
          ...(caseIds === undefined ? {} : { caseIds: [...caseIds] }),
          origin: window.location.origin,
          reset: caseIds === undefined
        });
        setRuns(result.runs);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        setRunning(false);
        await refreshCatalog();
      }
    },
    [running, refreshCatalog]
  );

  const approve = useCallback(
    async (item: VisualCaseView, runId: string): Promise<void> => {
      try {
        const result = await approveVisualBaseline(item.id, runId);
        if (!result.ok) setProblem(result.message ?? '批准失败。');
        else setProblem(null);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        await refreshCatalog();
      }
    },
    [refreshCatalog]
  );

  const close = useCallback((): void => {
    setOpen(false);
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* 合成事件没有真实指针。 */
      }
      drag.current = {
        startX: event.clientX,
        startY: event.clientY,
        origin: point,
        latest: point,
        moved: false
      };
    },
    [point]
  );

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>): void => {
    const state = drag.current;
    if (state === null) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    state.moved = true;
    state.latest = clampDock({ x: state.origin.x + dx, y: state.origin.y + dy }, viewSize());
    setPoint(state.latest);
  }, []);

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>): void => {
      const state = drag.current;
      drag.current = null;
      if (state === null) return;
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        /* 指针已失效。 */
      }
      if (!state.moved) {
        setOpen(!open);
        return;
      }
      const snapped = snapDock(state.latest, viewSize());
      setPoint(snapped);
      writeDockPoint(POSITION_KEY, snapped);
    },
    [open]
  );

  const dockStyle = useMemo(() => ({ left: point.x, top: point.y }), [point]);
  const panelStyle = useMemo(() => {
    if (!open) return null;
    const height = Math.min(PANEL_HEIGHT, view.height - 2 * DOCK_MARGIN);
    return panelPoint(point, view, height);
  }, [open, point, view]);

  const groups = useMemo(() => catalog?.groups ?? [], [catalog]);
  /** 自检用例期望有差异，普通用例期望一致 */
  const isBad = (item: VisualCaseView, run: { status: string }): boolean =>
    item.expect === 'mismatch' ? run.status !== 'changed' : run.status !== 'pass';
  const bad = groups
    .flatMap(group => group.cases)
    .filter(item => runs.some(run => run.caseId === item.id && isBad(item, run))).length;
  const current =
    picked === null
      ? undefined
      : groups.flatMap(group => group.cases).find(item => item.id === picked);

  return (
    <>
      <button
        type="button"
        className="labVisualDock dockButton"
        style={dockStyle}
        data-open={open ? 'true' : 'false'}
        aria-expanded={open}
        aria-label={open ? '收起视觉测试台' : '打开视觉测试台'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <svg
          width={20}
          height={20}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 18a8 8 0 1 1 16 0" />
          <path d="M12 14l3.5-3.5" />
          <circle cx="12" cy="14" r="1.4" />
        </svg>
        <span
          className="labVisualDockDot"
          data-on={bad > 0 ? 'true' : 'false'}
          data-running={running ? 'true' : 'false'}
        />
      </button>
      {panelStyle === null ? null : (
        <VisualPanel
          groups={groups}
          runs={runs}
          running={running}
          left={panelStyle.x}
          top={panelStyle.y}
          picked={picked}
          onRunAll={() => {
            void start();
          }}
          onRunFailed={() => {
            const failed = groups
              .flatMap(group => group.cases)
              .filter(item => runs.some(run => run.caseId === item.id && isBad(item, run)))
              .map(item => item.id);
            void start(failed);
          }}
          onPick={item => {
            setPicked(item.id);
          }}
          onClose={close}
        />
      )}
      {problem === null ? null : <p className="labVisualToast">{problem}</p>}
      {current === undefined ? null : (
        <VisualCaseDialog
          item={current}
          run={runs.find(run => run.caseId === current.id)}
          groups={groups}
          runs={runs}
          busy={running}
          onPick={item => {
            setPicked(item.id);
          }}
          onRun={() => {
            void start([current.id]);
          }}
          onApprove={() => {
            const run = runs.find(candidate => candidate.caseId === current.id);
            if (run !== undefined) void approve(current, run.runId);
          }}
          onClose={() => {
            setPicked(null);
          }}
        />
      )}
    </>
  );
}
