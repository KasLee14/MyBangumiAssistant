/**
 * 测试页
 *
 * 职责：装配模板工作台、组件工作台与回归页。
 * 边界：预览与请求分开，回归结果由宿主判定。
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import resultSchemas from 'virtual:result-schemas';
import templateSchemas from 'virtual:template-schemas';

import type { ToolResultKind } from '@bgm/contract';

import { PanelIcon } from '../../components/icons/PanelIcon';
import { Segment } from '../../components/segment';
import { TEMPLATE_CASES, TEMPLATE_PREVIEWS } from '../../components/views';
import type { TemplatePreview } from '../../components/views';
import { useActions, useAppSelector, useResponsiveCollapse } from '../../store';
import { LabKindList } from './components/lab/LabKindList';
import { LabTemplateList } from './components/lab/LabTemplateList';
import { LabParams } from './components/LabParams';
import { LabWorkbench } from './components/LabWorkbench';
import { Regression } from './components/Regression';
import { RegressionNav } from './components/regression/RegressionNav';
import { TemplateParams } from './components/TemplateParams';
import { TemplateWorkbench } from './components/TemplateWorkbench';
import { LAB_CASES, LAB_VIEWS } from './constants/labViews';
import type { LabCase, LabView } from './types/lab';
import { cloneSample } from './utils/labPayload';

import './styles/lab.css';
import './styles/test.css';
import './styles/regression.css';

/** 工作台视图 */
const TABS = [
  { value: 'template', label: '模板' },
  { value: 'lab', label: '组件' },
  { value: 'regression', label: '回归' }
];

/** 首屏选中的种类 */
const INITIAL_KIND: ToolResultKind = 'subject_search';

/** 取查询串里的视图，非法值回落组件工作台 */
function tabOf(value: string | null): string {
  if (value === 'regression' || value === 'template') return value;
  return 'lab';
}

/** 取查询串里的种类，未登记时回落首屏 */
function kindOf(value: string | null): ToolResultKind {
  const found = LAB_VIEWS.find(item => item.kind === value);
  return found === undefined ? INITIAL_KIND : found.kind;
}

/** 取查询串里的模板，未登记时回落首屏 */
function templateOf(value: string | null): TemplatePreview {
  return TEMPLATE_PREVIEWS.find(item => item.id === value) ?? TEMPLATE_PREVIEWS[0];
}

/** 取查询串里的边界状态，非法值回落正常 */
function caseOf(value: string | null): LabCase {
  const found = LAB_CASES.find(item => item.key === value);
  return found === undefined ? 'default' : found.key;
}

/** 取回归页分区，旧链接归到新页面 */
function suiteOf(value: string | null): string {
  if (value === 'mock' || value === 'template') return 'template';
  if (value === 'flow') return 'flow';
  if (value === 'history') return 'history';
  if (value === 'component' || value === 'replay' || value === 'live' || value === 'coverage')
    return 'component';
  return 'template';
}

/** 测试页 */
export function TestPage(): ReactNode {
  useResponsiveCollapse();
  const actions = useActions();
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get('tab'));
  const suite = suiteOf(params.get('suite'));
  const kind = kindOf(params.get('kind'));
  const resultSchema = resultSchemas[kind];
  const labCase = caseOf(params.get('case'));
  const labView: LabView | undefined = LAB_VIEWS.find(item => item.kind === kind) ?? LAB_VIEWS[0];
  const template = templateOf(params.get('template'));
  const templateSchema = templateSchemas[template.id];
  const templateCaseKey = params.get('templateCase');
  const templateCase = useMemo(
    () =>
      templateCaseKey === null
        ? undefined
        : TEMPLATE_CASES[template.id]?.find(item => item.key === templateCaseKey),
    [template.id, templateCaseKey]
  );
  const templateSample = templateCase?.props ?? template.sample;
  const editKey = `${template.id}:${templateCaseKey ?? ''}`;
  const [source, setSource] = useState('本地样本');
  const [payload, setPayload] = useState<unknown>(() =>
    labView === undefined ? null : cloneSample(labView.sample)
  );
  const [templateEdit, setTemplateEdit] = useState<{ id: string; value: unknown }>(() => ({
    id: editKey,
    value: cloneSample(templateSample)
  }));
  const templateProps = templateEdit.id === editKey ? templateEdit.value : templateSample;
  /** 右侧参数面板是否展开 */
  const [panelOpen, setPanelOpen] = useState(true);

  const loadPayload = useCallback((view: LabView) => {
    setPayload(cloneSample(view.sample));
  }, []);

  useEffect(() => {
    if (labView === undefined) return;
    loadPayload(labView);
    setSource('本地样本');
  }, [labView, loadPayload]);

  const update = (mutate: (next: URLSearchParams) => void): void => {
    setParams(currentParams => {
      const next = new URLSearchParams(currentParams);
      mutate(next);
      return next;
    });
  };

  const switchTab = (next: string): void => {
    update(p => {
      p.set('tab', next);
      if (next === 'template') p.set('template', template.id);
      else p.delete('template');
    });
  };

  const selectKind = (next: ToolResultKind): void => {
    update(p => {
      p.set('kind', next);
      p.delete('case');
    });
  };

  const selectTemplate = (id: string): void => {
    update(p => {
      p.set('template', id);
      p.delete('templateCase');
    });
  };

  const selectSuite = (key: string): void => {
    update(p => {
      p.set('suite', key);
    });
  };

  const resetLab = (): void => {
    if (labView === undefined) return;
    loadPayload(labView);
    update(p => {
      p.delete('case');
    });
  };

  const resetTemplate = (): void => {
    setTemplateEdit({ id: editKey, value: cloneSample(templateSample) });
  };

  const changeTemplateProps = (next: unknown): void => {
    setTemplateEdit({ id: editKey, value: next });
  };

  const collapsePanel = (): void => {
    setPanelOpen(false);
  };

  const expandPanel = (): void => {
    setPanelOpen(true);
  };

  return (
    <div className="appFrame testFrame" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
      <aside className="testSide">
        <div className="testSideTop">
          <span className="testSideBrand">测试页</span>
          <button
            type="button"
            className="testIconButton"
            onClick={actions.toggleSidebar}
            title={collapsed ? '展开侧栏' : '收起侧栏'}
            aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
          >
            <PanelIcon />
          </button>
        </div>
        <div className="testSideViews">
          <Segment items={TABS} value={tab} onChange={switchTab} size="sm" />
        </div>
        {tab === 'regression' ? (
          <RegressionNav current={suite} onNavigate={selectSuite} />
        ) : tab === 'lab' ? (
          <LabKindList views={LAB_VIEWS} current={kind} onSelect={selectKind} />
        ) : (
          <LabTemplateList
            templates={TEMPLATE_PREVIEWS}
            current={template.id}
            onSelect={selectTemplate}
          />
        )}
      </aside>
      <main className="appConversation testMain">
        {tab === 'regression' ? (
          <Regression suite={suite} onNavigate={selectSuite} />
        ) : tab === 'lab' && labView !== undefined ? (
          <div className="testLabBody" data-panel={panelOpen ? 'open' : 'closed'}>
            <LabWorkbench view={labView} payload={payload} state={labCase} />
            {resultSchema === undefined ? (
              <aside className="testLabSide">
                <div className="testLabSideBody">结果接口未解析。</div>
              </aside>
            ) : (
              <LabParams
                source={source}
                setSource={setSource}
                key={kind}
                kind={kind}
                schema={resultSchema}
                payload={payload}
                state={labCase}
                onPayload={setPayload}
                onState={next => {
                  update(p => {
                    p.set('case', next);
                  });
                }}
                onReset={resetLab}
                onCollapse={collapsePanel}
              />
            )}
          </div>
        ) : (
          <div className="testLabBody" data-panel={panelOpen ? 'open' : 'closed'}>
            <TemplateWorkbench template={template} props={templateProps} />
            {templateSchema === undefined ? (
              <aside className="testLabSide">
                <div className="testLabSideBody">模板接口未解析。</div>
              </aside>
            ) : (
              <TemplateParams
                schema={templateSchema}
                props={templateProps}
                onProps={changeTemplateProps}
                onReset={resetTemplate}
                onCollapse={collapsePanel}
              />
            )}
          </div>
        )}
        {(tab === 'lab' || tab === 'template') && !panelOpen ? (
          <div className="testPanelBubbles">
            <button
              type="button"
              className="appCollapseBubble"
              title="展开参数面板"
              onClick={expandPanel}
            >
              <PanelIcon />
              <span className="appCollapseText">参数</span>
            </button>
          </div>
        ) : null}
      </main>
      <div className="appCollapseBubbles">
        <button
          type="button"
          className="appCollapseBubble"
          title="展开侧栏"
          onClick={actions.toggleSidebar}
        >
          <PanelIcon />
          <span className="appCollapseText">展开</span>
        </button>
      </div>
    </div>
  );
}
