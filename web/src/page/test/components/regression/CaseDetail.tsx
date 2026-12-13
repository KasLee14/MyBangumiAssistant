/**
 * 回归用例详情
 *
 * 职责：左边场景示例，右边验证步骤、失败原因、期望实际与输入参数。
 * 边界：只展示传入的结果；运行与否由页面决定。
 */
import type { ReactNode } from 'react';

import type { InteractionStepView, RegressionCaseView, RegressionStatus } from '@bgm/contract';

import { sceneUrlOf } from '../../../../utils/api';
import {
  caseTitle,
  componentName,
  durationText,
  templateName,
  timeText
} from '../../utils/regression';
import { categoryText, Sheet, StatusPill } from './parts';

/** 详情属性 */
interface CaseDetailProps {
  /** 当前用例 */
  view: RegressionCaseView;
  /** 当前结论 */
  status: RegressionStatus;
  /** 逐步骤结果 */
  steps: readonly InteractionStepView[];
  /** 失败说明 */
  message?: string | undefined;
  /** 整条耗时 */
  ms?: number;
  /** 完成时间 */
  at?: number;
  /** 历史快照只读 */
  archive: boolean;
  /** 是否正在执行 */
  running: boolean;
  /** 运行这一条 */
  onRun: () => void;
  /** 关闭 */
  onClose: () => void;
}

/** 分组名：模板与业务组件都取中文名 */
function groupNameOf(view: RegressionCaseView): string {
  if (view.category === 'flow') return '用户流程';
  if (view.scope === 'template') return templateName(view.groupId);
  return componentName(view.groupId);
}

/** 只展示说明性文字，工具参数已经在输入参数里 */
function captionOf(view: RegressionCaseView): string {
  return /^[a-z_]+ · \{/.test(view.note) ? '' : view.note;
}

/** 一条步骤的结论 */
function stepStatus(step: InteractionStepView | undefined): RegressionStatus {
  if (step === undefined) return 'todo';
  return step.ok ? 'ok' : 'fail';
}

/** 用例详情弹窗 */
export function CaseDetail({
  view,
  status,
  steps,
  message,
  ms,
  at,
  archive,
  running,
  onRun,
  onClose
}: CaseDetailProps): ReactNode {
  const facts = [status === 'todo' ? '尚未运行' : timeText(at ?? 0), durationText(ms ?? 0)];
  return (
    <Sheet
      title={view.category === 'visual' ? view.label : groupNameOf(view) + ' · ' + caseTitle(view)}
      meta={categoryText(view.category) + ' / ' + view.groupId}
      onClose={onClose}
      footer={
        <>
          <span className="regFootFacts">{archive ? '历史快照' : facts.join(' · ')}</span>
          <span className="regSp" />
          {archive ? null : view.category === 'visual' ? (
            <span className="regSubtle">只随全量回归执行</span>
          ) : (
            <button type="button" className="regPrimary" disabled={running} onClick={onRun}>
              运行此用例
            </button>
          )}
        </>
      }
    >
      <div className="regSplit">
        <section className="testPanel regScenePanel">
          <div className="testPanelHead">
            <b>场景示例</b>
            <span className="regSp" />
            <span className="regSubtle">预览样本 · 非执行截图</span>
          </div>
          {view.hasScene ? (
            <img
              className="regSceneShot"
              src={sceneUrlOf(view.id)}
              alt={view.label + ' 场景示例'}
            />
          ) : (
            <p className="regSceneMissing">这条用例没有截图，按验证步骤核对页面状态。</p>
          )}
          <p className="regCaption">{captionOf(view)}</p>
        </section>
        <section className="regCaseRight">
          <div className="regSectionHead">
            <h3>验证步骤</h3>
            <span className="regSp" />
            <StatusPill status={status} />
          </div>
          <ol className="regSteps">
            {view.steps.map((label, index) => {
              const step = steps[index];
              return (
                <li key={index} className="regStep" data-status={stepStatus(step)}>
                  <small>{String(index + 1).padStart(2, '0')}</small>
                  <span className="regStepBody">
                    <span>{label}</span>
                    {step === undefined ? null : <small>{step.detail}</small>}
                  </span>
                  <StatusPill status={stepStatus(step)} />
                </li>
              );
            })}
            {view.steps.length === 0 ? (
              <li className="regStepEmpty">这条用例没有登记步骤。</li>
            ) : null}
          </ol>
          {message === undefined || message === '' ? null : (
            <div className="regDiagnosis">
              <b>失败原因</b>
              <p>{message}</p>
            </div>
          )}
          <div className="regSectionHead">
            <h3>输入参数</h3>
          </div>
          <pre className="regArgs">{JSON.stringify(view.args, null, 2)}</pre>
        </section>
      </div>
    </Sheet>
  );
}
