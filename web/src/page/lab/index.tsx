/**
 * 卡片实验室
 *
 * 职责：左边选结果种类，中间预览视图，右边改载荷与边界状态。
 * 边界：只在前端模拟，不请求宿主也不读会话。
 */
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { RESULT_SPECS, type ToolResultKind } from '@bgm/contract';

import { PATH } from '../../constants/paths';
import { LabKindList } from './components/LabKindList';
import { LabPayloadForm } from './components/LabPayloadForm';
import { LabPreview } from './components/LabPreview';
import { LabRawPayload } from './components/LabRawPayload';
import { VisualDock } from './components/visual/VisualDock';
import { LAB_CASES, LAB_VIEWS } from './constants/views';
import type { LabCase } from './types';
import { cloneSample, isRecord } from './utils/payload';

/** 首屏选中的种类 */
const INITIAL_KIND: ToolResultKind = 'subject_search';

/** 空结果是否有意义：只有列表与日历有 */
function isEmptyable(sample: unknown): boolean {
  if (!isRecord(sample)) return false;
  return Array.isArray(sample.data) || Array.isArray(sample.days);
}

/** 取查询串里的种类，未登记时回落首屏 */
function kindOf(value: string | null): ToolResultKind {
  const found = LAB_VIEWS.find(item => item.kind === value);
  return found === undefined ? INITIAL_KIND : found.kind;
}

/** 取查询串里的边界状态，非法值回落正常 */
function caseOf(value: string | null): LabCase {
  const found = LAB_CASES.find(item => item.key === value);
  return found === undefined ? 'default' : found.key;
}

/** 卡片实验室 */
export function LabPage(): ReactNode {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const search = params.toString();
  const [kind, setKind] = useState<ToolResultKind>(() => kindOf(params.get('kind')));
  const [payload, setPayload] = useState<unknown>(() => {
    const initial = LAB_VIEWS.find(item => item.kind === kindOf(params.get('kind')));
    return initial === undefined ? null : cloneSample(initial.sample);
  });
  const [state, setState] = useState<LabCase>(() => caseOf(params.get('case')));
  /** 脚本执行时带上 `visual=1`：不渲染测试台，避免浮窗被截进基线 */
  const bare = params.get('visual') === '1';

  useEffect(() => {
    const next = new URLSearchParams(search);
    const target = LAB_VIEWS.find(item => item.kind === next.get('kind'));
    if (target !== undefined) {
      setKind(target.kind);
      setPayload(cloneSample(target.sample));
    }
    setState(caseOf(next.get('case')));
  }, [search]);

  const view = LAB_VIEWS.find(item => item.kind === kind) ?? LAB_VIEWS[0];
  if (view === undefined) return null;
  const emptyable = isEmptyable(view.sample);
  const select = (next: ToolResultKind): void => {
    const target = LAB_VIEWS.find(item => item.kind === next);
    if (target === undefined) return;
    setKind(next);
    setPayload(cloneSample(target.sample));
    setState('default');
  };
  const reset = (): void => {
    setPayload(cloneSample(view.sample));
    setState('default');
  };
  return (
    <div className="labFrame">
      <LabKindList views={LAB_VIEWS} current={kind} onSelect={select} />
      <section className="labStage">
        <div className="labTop">
          <span className="labTopCrumb">{`${view.name} · ${view.kind}`}</span>
          <span className="labSpacer" />
          <select
            className="labCaseSelect"
            aria-label="边界状态"
            value={state}
            onChange={event => {
              setState(event.target.value as LabCase);
            }}
          >
            {LAB_CASES.map(option => (
              <option
                key={option.key}
                value={option.key}
                disabled={option.key === 'empty' && !emptyable}
              >
                {option.label}
              </option>
            ))}
          </select>
          <button type="button" className="labGhost" onClick={reset}>
            重置示例
          </button>
          <button
            type="button"
            className="labGhost"
            onClick={() => {
              void navigate(PATH.home);
            }}
          >
            回主界面
          </button>
        </div>
        <div className="labChat">
          <div className="labColumn">
            <div className="labAssistant" role="group" aria-label="预览" data-lab-preview="">
              <LabPreview view={view} payload={payload} state={state} />
            </div>
          </div>
        </div>
      </section>
      <aside className="labConfig">
        <div className="labConfigHead">
          载荷
          <span className="labSpacer" />
          {RESULT_SPECS[view.kind].tool}
        </div>
        <div className="labConfigBody">
          <LabPayloadForm payload={payload} onChange={setPayload} />
          <LabRawPayload payload={payload} onChange={setPayload} onReset={reset} />
        </div>
      </aside>
      {bare ? null : <VisualDock />}
    </div>
  );
}
