/**
 * 回归场景详情
 *
 * 职责：左边视觉证据或场景示例，右边按类别展开的检查项与结果。
 * 边界：只展示传入场景与结果；执行与基线批准由页面发起。
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type {
  RegressionCheckResultView,
  RegressionCheckStepView,
  RegressionCheckView,
  RegressionScenarioView,
  RegressionStatus,
  VisualRunView
} from '@bgm/contract';

import { sceneUrlOf, visualBaselineUrl, visualImageUrl } from '../../../../utils/api';
import { moduleNameOf, STATUS_TEXT, STATUS_TONE, stepFailureOf } from '../../utils/regression';
import { Mark, Sheet, StatusPill } from './parts';

/** 检查类别顺序 */
const CHECK_GROUPS = [
  { kind: 'assertion', label: '断言' },
  { kind: 'visual', label: '视觉' },
  { kind: 'interaction', label: '交互' }
] as const;

/** 三图标签 */
const IMAGE_LABELS = ['基线图', '本次运行图', '差异图'] as const;

/** 详情入参 */
interface CaseDetailProps {
  /** 场景 */
  scene: RegressionScenarioView;
  /** 场景整体状态 */
  status: RegressionStatus;
  /** 取检查项结果 */
  resultOf: (check: RegressionCheckView) => RegressionCheckResultView | undefined;
  /** 检查项是否在跑 */
  runningOf: (check: RegressionCheckView) => boolean;
  /** 是否有执行在跑 */
  busy: boolean;
  /** 历史快照只读 */
  archive: boolean;
  /** 执行一组检查项 */
  onRun: (checks: readonly RegressionCheckView[]) => void;
  /** 批准一次视觉结果为基线 */
  onApprove: (
    check: RegressionCheckView,
    runId: string
  ) => Promise<{ ok: boolean; message?: string }>;
  /** 关闭 */
  onClose: () => void;
}

/** 检查项步骤列表 */
function CheckSteps({
  check,
  result
}: {
  check: RegressionCheckView;
  result: RegressionCheckResultView | undefined;
}): ReactNode {
  return (
    <ol className="regSubsteps">
      {check.steps.map((step: RegressionCheckStepView, index) => {
        const detail = stepFailureOf(check, index, result);
        return (
          <li key={index}>
            <span className="regNumber">{index + 1}</span>
            <strong>{step.action}</strong>
            <span className="regObservations" aria-label="观察点">
              {step.points.map((point, pointIndex) => (
                <span key={pointIndex}>{point}</span>
              ))}
            </span>
            {detail === undefined ? null : <em>{detail}</em>}
          </li>
        );
      })}
    </ol>
  );
}

/** 检查项卡片 */
function CheckUnit({
  check,
  result,
  running,
  busy,
  open,
  readOnly,
  onToggle,
  onRun
}: {
  check: RegressionCheckView;
  result: RegressionCheckResultView | undefined;
  running: boolean;
  busy: boolean;
  open: boolean;
  readOnly: boolean;
  onToggle: () => void;
  onRun: () => void;
}): ReactNode {
  const status: RegressionStatus = result?.status ?? 'todo';
  return (
    <div className="regUnit" data-open={open}>
      <div className="regCheckRow">
        <button type="button" className="regCheckName" aria-expanded={open} onClick={onToggle}>
          <Mark name="go" size={14} />
          {check.title}
        </button>
        <span className="regRunState" data-s={STATUS_TONE[status]}>
          <i data-tone={STATUS_TONE[status]} />
          {STATUS_TEXT[status]}
        </span>
        {readOnly ? null : (
          <button type="button" className="regRunOne" disabled={busy} onClick={onRun}>
            <Mark name={status === 'todo' ? 'play' : 'retry'} size={13} />
            {running ? '运行中' : status === 'todo' ? '运行' : '重跑'}
          </button>
        )}
      </div>
      {open ? <CheckSteps check={check} result={result} /> : null}
    </div>
  );
}

/** 一张图：有地址才渲染图片，坏图与空态都给可读提示 */
function Evidence({
  label,
  src,
  empty,
  broken,
  onBreak,
  className
}: {
  label: string;
  src: string | null;
  empty: string;
  broken: boolean;
  onBreak: () => void;
  className: string;
}): ReactNode {
  if (src === null || broken)
    return (
      <span className={className} data-empty="true">
        {empty}
      </span>
    );
  return <img className={className} src={src} alt={label} onError={onBreak} />;
}

/** 视觉三图 */
function VisualEvidence({
  visualCheck,
  run,
  archive,
  busy,
  onApprove
}: {
  visualCheck: RegressionCheckView | undefined;
  run: VisualRunView | undefined;
  archive: boolean;
  busy: boolean;
  onApprove: (
    check: RegressionCheckView,
    runId: string
  ) => Promise<{ ok: boolean; message?: string }>;
}): ReactNode {
  const [selected, setSelected] = useState(0);
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const [zoom, setZoom] = useState(false);
  const [approvalRunId, setApprovalRunId] = useState('');
  const [approvalMessage, setApprovalMessage] = useState('');
  const [approvalOk, setApprovalOk] = useState(false);
  const [approving, setApproving] = useState(false);
  const dialog = useRef<HTMLDialogElement | null>(null);
  const component = visualCheck?.component;
  const baselineSrc =
    run?.baseline !== undefined
      ? visualImageUrl(run.runId, run.baseline)
      : component === undefined || visualCheck === undefined
        ? null
        : visualBaselineUrl(component, visualCheck.caseId);
  const actualSrc = run?.actual === undefined ? null : visualImageUrl(run.runId, run.actual);
  const diffSrc = run?.diff === undefined ? null : visualImageUrl(run.runId, run.diff);
  const sources = [baselineSrc, actualSrc, diffSrc];
  const empties = [
    '还没有基线',
    run === undefined ? (archive ? '历史未保存截图' : '待运行') : '本次没有截图',
    run === undefined ? (archive ? '历史未保存差异图' : '待运行') : '没有差异图'
  ];
  const markBroken = (key: string): void => {
    setBroken(previous => new Set(previous).add(key));
  };
  const approve = async (check: RegressionCheckView, runId: string): Promise<void> => {
    setApproving(true);
    setApprovalMessage('');
    const result = await onApprove(check, runId);
    setApproving(false);
    setApprovalRunId(runId);
    setApprovalOk(result.ok);
    setApprovalMessage(
      result.ok ? '已批准为基线；重跑后按新基线判定。' : (result.message ?? '批准失败。')
    );
  };
  useEffect(() => {
    const node = dialog.current;
    if (node === null) return;
    if (zoom && !node.open) node.showModal();
    if (!zoom && node.open) node.close();
  }, [zoom]);
  const ratio = run?.diffRatio === undefined ? null : (run.diffRatio * 100).toFixed(2) + '%';
  const currentId = IMAGE_LABELS[selected] ?? 'image';
  const approvalCurrent = approvalRunId === (run?.runId ?? '');
  const approvalNote = approvalCurrent ? approvalMessage : '';
  const approved = approvalCurrent && approvalOk;
  return (
    <section className="testPanel regScenePanel">
      <div className="testPanelHead">
        <b>{currentId}</b>
        <span className="regSp" />
        {ratio === null ? null : <span className="regSubtle">差异 {ratio}</span>}
      </div>
      <button
        type="button"
        className="regLargePic"
        disabled={sources[selected] === null || sources[selected] === undefined}
        title="点击放大"
        onClick={() => setZoom(true)}
      >
        <Evidence
          label={currentId}
          src={sources[selected] ?? null}
          empty={empties[selected] ?? '暂无图片'}
          broken={broken.has('main' + currentId)}
          onBreak={() => markBroken('main' + currentId)}
          className="regLargeImage"
        />
      </button>
      <div className="regFilm">
        {IMAGE_LABELS.map((label, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
          >
            <span>
              <Evidence
                label={label}
                src={sources[index] ?? null}
                empty={empties[index] ?? '暂无图片'}
                broken={broken.has('film' + label)}
                onBreak={() => markBroken('film' + label)}
                className="regFilmImage"
              />
            </span>
            {label}
          </button>
        ))}
      </div>
      {run === undefined || archive || visualCheck === undefined ? null : (
        <div className="regEvidenceFoot">
          <span className="regSubtle" role="status">
            {approvalNote === '' ? '批准会用本次截图覆盖基线。' : approvalNote}
          </span>
          <span className="regSp" />
          <button
            type="button"
            className="paramBtn"
            disabled={busy || approving || approved || run.actual === undefined}
            onClick={() => {
              void approve(visualCheck, run.runId);
            }}
          >
            {approved ? '已批准为基线' : approving ? '批准中…' : '批准本次截图为基线'}
          </button>
        </div>
      )}
      <dialog
        ref={dialog}
        className="regZoom"
        onCancel={event => {
          event.preventDefault();
          setZoom(false);
        }}
      >
        <button type="button" className="regZoomClose" onClick={() => setZoom(false)}>
          关闭
        </button>
        <Evidence
          label={currentId}
          src={sources[selected] ?? null}
          empty={empties[selected] ?? '暂无图片'}
          broken={broken.has('zoom' + currentId)}
          onBreak={() => markBroken('zoom' + currentId)}
          className="regZoomImage"
        />
      </dialog>
    </section>
  );
}

/** 场景示例：没有视觉检查时展示 */
function SceneSample({ scene }: { scene: RegressionScenarioView }): ReactNode {
  const [broken, setBroken] = useState(false);
  return (
    <section className="testPanel regScenePanel">
      <div className="testPanelHead">
        <b>场景示例</b>
        <span className="regSp" />
        <span className="regSubtle">{scene.moduleKind === 'flow' ? '真实会话' : '样本预览'}</span>
      </div>
      {scene.sceneCaseId === undefined || broken ? (
        <p className="regSceneMissing">这个场景没有示例图，按右侧检查项复验。</p>
      ) : (
        <img
          className="regSceneShot"
          src={sceneUrlOf(scene.sceneCaseId)}
          alt={scene.label + ' 场景示例'}
          onError={() => setBroken(true)}
        />
      )}
      <p className="regCaption">
        {scene.moduleKind === 'flow'
          ? '用户流程会使用当前模型与真实工具，按右侧步骤逐条复验。'
          : '示例图只用于定位场景，执行结果看右侧检查项。'}
      </p>
    </section>
  );
}

/** 场景详情弹窗 */
export function CaseDetail({
  scene,
  status,
  resultOf,
  runningOf,
  busy,
  archive,
  onRun,
  onApprove,
  onClose
}: CaseDetailProps): ReactNode {
  const [open, setOpen] = useState<string | null>(null);
  const visualChecks = useMemo(
    () => scene.checks.filter(check => check.kind === 'visual'),
    [scene]
  );
  const [visualIndex, setVisualIndex] = useState(0);
  const visualCheck = visualChecks[visualIndex];
  const visualResult = visualCheck === undefined ? undefined : resultOf(visualCheck);
  const counts = scene.checks.reduce(
    (sum, check) => {
      const result = resultOf(check);
      if (result?.status === 'ok') sum.ok += 1;
      else if (result?.status === 'fail') sum.fail += 1;
      else if (result?.status === 'blocked') sum.blocked += 1;
      else sum.todo += 1;
      return sum;
    },
    { ok: 0, fail: 0, blocked: 0, todo: 0 }
  );
  return (
    <Sheet
      title={scene.label}
      meta={moduleNameOf(scene)}
      onClose={onClose}
      footer={
        <>
          <StatusPill status={status} />
          <span className="regFootFacts">
            {scene.checks.length} 个检查 · {counts.ok} 通过
            {counts.fail > 0 ? ' · ' + counts.fail + ' 失败' : ''}
            {counts.blocked > 0 ? ' · ' + counts.blocked + ' 阻塞' : ''}
            {counts.todo > 0 ? ' · ' + counts.todo + ' 未运行' : ''}
          </span>
          <span className="regSp" />
          {archive ? (
            <span className="regSubtle">历史快照，只读</span>
          ) : (
            <button
              type="button"
              className="regPrimary"
              disabled={busy}
              onClick={() => onRun(scene.checks)}
            >
              {status === 'todo' ? '运行场景' : '重跑场景'}
            </button>
          )}
        </>
      }
    >
      <div className="regSplit">
        {visualCheck === undefined ? (
          <SceneSample scene={scene} />
        ) : (
          <VisualEvidence
            visualCheck={visualCheck}
            run={visualResult?.visual}
            archive={archive}
            busy={busy}
            onApprove={onApprove}
          />
        )}
        <section className="regCaseRight">
          {visualChecks.length > 1 ? (
            <div className="regVisualPick">
              {visualChecks.map((check, index) => (
                <button
                  key={check.id}
                  type="button"
                  className="paramBtn"
                  aria-pressed={visualIndex === index}
                  onClick={() => setVisualIndex(index)}
                >
                  {check.title}
                </button>
              ))}
            </div>
          ) : null}
          {CHECK_GROUPS.map(group => {
            const rows = scene.checks.filter(check => check.kind === group.kind);
            if (rows.length === 0) return null;
            return (
              <section className="regCheckGroup" key={group.kind}>
                <h3>
                  <Mark name={group.kind} />
                  {group.label}
                </h3>
                {rows.map(check => (
                  <CheckUnit
                    key={check.id}
                    check={check}
                    result={resultOf(check)}
                    running={runningOf(check)}
                    busy={busy}
                    readOnly={archive}
                    open={open === check.id}
                    onToggle={() => setOpen(open === check.id ? null : check.id)}
                    onRun={() => onRun([check])}
                  />
                ))}
              </section>
            );
          })}
          {Object.keys(scene.args).length === 0 ? null : (
            <details className="regArgsFold">
              <summary>输入参数</summary>
              <pre className="regArgs">{JSON.stringify(scene.args, null, 2)}</pre>
            </details>
          )}
        </section>
      </div>
    </Sheet>
  );
}
