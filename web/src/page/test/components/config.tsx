/**
 * 测试工作台接入
 *
 * 职责：把结果注册表、模板样本与宿主能力映射到通用工作台。
 * 边界：页面不复制测试目录、渲染器实现或回归结果。
 */
import { defineWorkbench, type Preview } from '@noir/test-workbench';
import resultSchemas from 'virtual:result-schemas';
import templateSchemas from 'virtual:template-schemas';

import { RESULT_SPECS } from '@bgm/contract';

import { TEMPLATE_CASES, TEMPLATE_PREVIEWS } from '../../../components/views';
import {
  approveVisualBaseline,
  fetchRegressionCases,
  fetchRegressionProgress,
  fetchRegressionReport,
  fetchRegressionReports,
  fetchRegressionResults,
  requestSample,
  runFullRegression,
  runRegressionChecks,
  sceneUrlOf,
  visualBaselineUrl,
  visualImageUrl
} from '../../../utils/api';
import { LAB_CASES, LAB_VIEWS } from '../constants/labViews';
import { PARAM_LABELS } from '../constants/paramLabels';
import { canPreview, previewParams, scenarioSample } from '../utils/workbench';
import { LabWorkbench } from './LabWorkbench';
import { TemplateWorkbench } from './TemplateWorkbench';

/** 结果预览。状态由原工具渲染器解释，切换时不覆盖编辑值。 */
const results = LAB_VIEWS.map<Preview>(view => ({
  id: view.kind,
  title: view.name,
  group: view.unit,
  sample: view.sample,
  schema: resultSchemas[view.kind],
  states: LAB_CASES.map(item => ({ id: item.key, title: item.label })),
  request: () => requestSample(view.kind),
  requestLabel: RESULT_SPECS[view.kind].tool,
  render: (value, { state }) => (
    <LabWorkbench
      view={view}
      payload={value}
      state={LAB_CASES.find(item => item.key === state)?.key ?? 'default'}
    />
  )
}));

/** 模板预览。保留按用例键定位的原始预设。 */
const templates = TEMPLATE_PREVIEWS.map<Preview>(template => ({
  id: template.id,
  title: template.name,
  group: template.unit,
  type: 'template',
  sample: template.sample,
  schema: templateSchemas[template.id],
  samples: Object.fromEntries(
    (TEMPLATE_CASES[template.id] ?? []).map(item => [item.key, item.props])
  ),
  render: props => <TemplateWorkbench template={template} props={props} />
}));

/** 宿主提供的页面标题与模板特例。 */
const moduleTitles = {
  'template:workbench': '工作台',
  'page:tools': '工具管理',
  'page:agent': 'Agent 配置',
  'page:workbench': '请求与重置',
  'page:resources': '资源版本',
  'page:subscriptions': '追番规则',
  'page:downloads': '下载队列',
  'page:chat': '对话输入',
  'page:library': '本地资源',
  'page:player': '本地播放器'
};

/** 工作台配置。绑定项目目录、渲染和执行协议。 */
export const workbench = defineWorkbench({
  id: 'bangumi',
  previews: [...results, ...templates],
  initialPreview: 'subject_search',
  labels: PARAM_LABELS,
  regression: {
    moduleTitles,
    flowDescription: '用户流程会使用当前模型与真实工具，按右侧步骤逐条复验。',
    confirmationText: (full, count) =>
      full
        ? '全量回归包含 ' + count + ' 条用例，会访问上游并使用当前模型，可能产生费用。'
        : '所选 ' + count + ' 项检查包含真实请求或模型对话，可能产生费用。',
    canPreview,
    previewParams,
    scenarioSample,
    loadCatalog: fetchRegressionCases,
    loadResults: fetchRegressionResults,
    runChecks: runRegressionChecks,
    full: { run: runFullRegression, progress: fetchRegressionProgress },
    history: { list: fetchRegressionReports, read: fetchRegressionReport },
    evidence: { sceneUrlOf, visualBaselineUrl, visualImageUrl, approveVisualBaseline }
  }
});
