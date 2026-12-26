/**
 * 独立验收清单
 *
 * 职责：按公开结果契约、模板输入矩阵和用户路径登记必要行为。
 * 边界：登记范围不读取执行器，关联时保留没有用例的规则。
 */
import { REGRESSION_INPUTS, type RegressionCaseView, type RegressionRuleView } from '@bgm/contract';

/** 固定模板验收输入，审计时与前端预设双向核对 */
export const shapes: Record<string, string> = {
  'subject-cards':
    'cards-1 cards-4 cards-empty-fields cards-zero-values cards-5 cards-field-matrix cards-text-edges rows-1 rows-5 rows-long-text rows-same-name rows-field-matrix empty footer empty-rows-footer',
  tiles: 'default empty single many meta-blank image-blank url-null name-long field-matrix footer',
  'character-groups':
    'default empty single many group-null note-work note-null url-null name-long lead-switch field-matrix footer',
  'staff-groups': 'default empty group-null eps-missing url-null name-long field-matrix footer',
  'episode-grid': 'default empty group-null name-cn-missing url-null name-long field-matrix footer',
  'collection-rows':
    'default empty comment-missing status-null rating-null name-long field-matrix footer',
  'release-rows': 'default empty language-null resolution-null time-null title-long field-matrix',
  'comment-cards':
    'overflow default empty home-null status-null rating-null cutnote-null field-matrix footer',
  'subject-detail':
    'default empty-sections summary-empty score-null tag-null aside-missing field-matrix footer',
  dossier: 'default empty-rows summary-null collects-null facts-null url-null field-matrix footer',
  'episode-summary':
    'default number-null name-cn-missing meta-empty summary-null field-matrix footer',
  airing:
    'default single-mode cap-1 score-null empty-days empty-single single-many field-matrix footer'
};

/** 自定义分支和跨页面路径 */
const paths: readonly [string, string, string, string, string][] = [
  [
    'template:workbench',
    'template-switch',
    'template-switch',
    '工作台切换后地址和预览一致',
    '测试页导航'
  ],
  [
    'template:comment-cards',
    'comment-toggle-1440',
    'comment-toggle-1440',
    '宽屏长评独立展开与收起',
    '评论卡折叠规则'
  ],
  [
    'template:comment-cards',
    'comment-toggle-960',
    'comment-toggle-960',
    '桌面最小窗口宽度下长评独立展开与收起',
    '评论卡折叠规则'
  ],
  [
    'template:tiles',
    'tiles-link-second',
    'tiles-link-second',
    '第二张头像砖打开第二个目标',
    '头像砖链接'
  ],
  [
    'component:subject_search',
    'subject_search.four',
    'replay-subject_search-four',
    '四条展示卡片墙',
    '作品列表布局'
  ],
  [
    'component:subject_search',
    'subject_search.five',
    'replay-subject_search-five',
    '五条切换为清单',
    '作品列表布局'
  ],
  [
    'component:subject_comments',
    'subject_comments.fallback',
    'replay-subject_comments-fallback',
    '昵称、正文回退与截断字数',
    '评论展示规则'
  ],
  ['page:tools', 'local-tools', 'local-tools', '选择工具时同步详情与读写权限', '/tools · 工具目录'],
  [
    'page:tools',
    'local-tools-retry',
    'local-tools-retry',
    '目录失败后刷新恢复',
    '/tools · 读取失败'
  ],
  [
    'page:agent',
    'local-agent',
    'local-agent',
    '提示词、工具 API 与展示结果相互对应',
    '/agent · 工具管线'
  ],
  [
    'page:workbench',
    'local-sample-retry',
    'local-sample-retry',
    '请求失败保留原数据，重试替换结果',
    '/test · 结果请求'
  ],
  [
    'page:workbench',
    'local-sample-reset',
    'local-sample-reset',
    '重置后迟到响应失效',
    '/test · 结果请求'
  ],
  [
    'page:resources',
    'local-release',
    'local-release',
    '资源版本展开收起保持条目顺序',
    '资源卡版本列表'
  ],
  ['flow:flow-search', 'flow-search', 'flow-search', '搜索命中目标作品并打开详情', '对话 · 搜索'],
  ['flow:flow-follow', 'flow-follow', 'flow-follow', '追问沿用首轮作品身份', '对话 · 连续追问'],
  ['flow:flow-comments', 'flow-comments', 'flow-comments', '短评与作者回链一致', '对话 · 短评'],
  ['flow:flow-calendar', 'flow-calendar', 'flow-calendar', '每日放送展示正确日期', '对话 · 放送'],
  ['flow:flow-empty', 'flow-empty', 'flow-empty', '空搜索不给出伪造结果', '对话 · 搜索'],
  [
    'page:subscriptions',
    'subscriptions.restore',
    'local-rule',
    '订阅规则保存后重新进入仍指向同一作品',
    '我的 · 追番规则'
  ],
  [
    'page:downloads',
    'downloads.pause',
    'local-queue',
    '暂停任务后刷新状态且不影响相邻任务',
    '我的 · 下载队列'
  ],
  [
    'page:forms',
    'forms.custom',
    'local-form-custom',
    '改名增删保留作品身份并导出',
    '工具 · 自定义填表'
  ],
  [
    'page:forms',
    'forms.presets',
    'local-form-presets',
    '固定预设与分页搜索、媒介分离',
    '工具 · 固定预设'
  ],
  ['page:chat', 'chat.interrupt', 'local-chat', '中止回复后可继续下一轮对话', '主界面 · 会话'],
  [
    'page:library',
    'library.browse',
    'local-library-browse',
    '分组、文件数和容量汇总准确，排序可逆',
    '我的 · 本地资源'
  ],
  [
    'page:library',
    'library.search',
    'local-library-search',
    '搜索保留命中组，清空恢复完整目录',
    '我的 · 本地资源'
  ],
  [
    'page:library',
    'library.scan',
    'local-library-scan',
    '失败可重试，部分目录不可读时保留可用结果',
    '我的 · 本地资源'
  ],
  [
    'page:library',
    'library.empty',
    'local-library-empty',
    '空目录可进入下载设置',
    '我的 · 本地资源'
  ],
  [
    'page:library',
    'library.delete',
    'local-library-delete',
    '取消无副作用，单集删除只影响目标文件',
    '我的 · 本地资源'
  ],
  [
    'page:library',
    'library.batch',
    'local-library-batch',
    '整组删除不波及其他番剧，关联任务同步刷新',
    '我的 · 本地资源'
  ],
  [
    'page:library',
    'library.denied',
    'local-library-denied',
    '删除失败无虚假成功，重扫恢复可操作列表',
    '我的 · 本地资源'
  ],
  [
    'page:library',
    'library.limit',
    'local-library-limit',
    '超出 500 个视频时禁止整组提交',
    '我的 · 本地资源'
  ],
  [
    'page:player',
    'player.episodes',
    'local-player-episodes',
    '只播放同番已完成任务，先切合集文件再切任务',
    '本地播放器'
  ],
  [
    'page:player',
    'player.resume',
    'local-player-resume',
    '两个入口共享同文件进度，支持从头播放',
    '本地播放器'
  ],
  [
    'page:player',
    'player.bounds',
    'local-player-bounds',
    '续播排除片头片尾，各文件进度独立',
    '本地播放器'
  ],
  [
    'page:player',
    'player.keys',
    'local-player-keys',
    '播放器快捷键有效，退出后释放媒体',
    '本地播放器'
  ],
  [
    'page:player',
    'player.subtitle',
    'local-player-subtitle',
    '字幕可纠错，切换文件后清理旧字幕',
    '本地播放器'
  ],
  [
    'page:player',
    'player.failure',
    'local-player-failure',
    '坏文件显示播放错误且不阻塞下一集',
    '本地播放器'
  ],
  [
    'page:player',
    'player.missing',
    'local-player-missing',
    '任务读取失败可退出重试，旧错误被清除',
    '本地播放器'
  ]
];

/** 声明基础模板交互对应的操作 */
const actions: Record<string, string> = {
  'subject-cards': 'subject-card-link',
  tiles: 'tiles-link',
  'release-rows': 'release-expand'
};

/** 独立定义需要共享同一数据前提的规则 */
function scenarioKey(objectId: string, caseId: string): string {
  if (objectId.startsWith('template:')) {
    if (caseId === 'template-switch') return 'switch';
    if (caseId.startsWith('comment-toggle-')) return 'overflow';
    return caseId.split('@')[1] ?? (objectId === 'template:subject-cards' ? 'cards-1' : 'default');
  }
  if (objectId.startsWith('component:')) {
    const aliases: Record<string, string> = {
      'subject-search@link': 'cards-3',
      'replay-subject_search': 'baseline',
      'replay-subject_browse': 'baseline',
      'replay-subject_search-empty': 'empty',
      'replay-subject_search-error': 'error'
    };
    return (
      aliases[caseId] ??
      caseId.split('@')[1] ??
      caseId.replace('-' + objectId.slice('component:'.length), '')
    );
  }
  return caseId;
}

/** 生成带关联用例的独立范围 */
export function inventory(cases: readonly RegressionCaseView[]): RegressionRuleView[] {
  const available = new Set(cases.map(item => item.id));
  const rules: RegressionRuleView[] = [];
  function add(
    objectId: string,
    layer: string,
    id: string,
    title: string,
    source: string,
    caseId: string,
    scenario = scenarioKey(objectId, caseId || id)
  ): void {
    const group = objectId.startsWith('template:')
      ? '展示模板'
      : objectId.startsWith('component:')
        ? '业务结果'
        : objectId.startsWith('flow:')
          ? '对话流程'
          : '页面与交互';
    rules.push({
      id,
      objectId,
      group,
      scenario,
      layer,
      title,
      source,
      caseIds: available.has(caseId) ? [caseId] : []
    });
  }
  for (const [template, inputs] of Object.entries(shapes)) {
    const obj = 'template:' + template;
    for (const key of inputs.split(' ')) {
      const id = 'template-' + template + '@' + key;
      add(
        obj,
        '模板用例',
        'shape.' + id,
        '核对 ' + key + ' 的布局与内容',
        '模板输入矩阵 · ' + template,
        id
      );
    }
    const base =
      'template-' + template + '@' + (template === 'subject-cards' ? 'cards-1' : 'default');
    add(
      obj,
      '模板',
      'visual.' + template,
      '默认布局与批准基线一致',
      '模板基线 · ' + template,
      base
    );
    add(
      obj,
      '交互',
      'action.' + template,
      template === 'release-rows' ? '展开其他版本' : '核对导航目标与可聚焦性',
      '模板交互 · ' + template,
      actions[template] ?? 'link-' + template
    );
  }
  for (const kind of Object.keys(REGRESSION_INPUTS)) {
    const obj = 'component:' + kind,
      source = '结果契约 · ' + kind;
    add(obj, '回放', 'replay.' + kind, '本地样本与展示结果一致', source, 'replay-' + kind);
    add(obj, '真实', 'live.' + kind, '请求与上游响应的目标一致', source, 'live-' + kind);
    add(
      obj,
      '规则',
      kind + '.error',
      '失败清除旧结果，恢复后数据一致',
      'ToolResultView · 错误优先',
      'replay-' + kind + '-error'
    );
    if (
      !['subject_details', 'person_details', 'character_details', 'episode_details'].includes(kind)
    )
      add(
        obj,
        '规则',
        kind + '.empty',
        '空集合无成功残留，可恢复原结果',
        'ToolResultView · 空集合',
        'replay-' + kind + '-empty'
      );
  }
  for (const key of [
    'baseline',
    'cards-3',
    'empty',
    'wrong-type',
    'error',
    'unknown-kind',
    'empty-unknown-tool',
    'link',
    'browse'
  ]) {
    const browse = key === 'browse';
    const id = browse ? 'subject-browse@baseline' : 'subject-search@' + key;
    add(
      browse ? 'component:subject_browse' : 'component:subject_search',
      '组件视觉',
      'visual.' + id,
      '核对 ' + key + ' 的容器与内容',
      '作品结果容器',
      id
    );
  }
  for (const [obj, id, caseId, title, source] of paths)
    add(obj, obj.startsWith('flow:') ? '流程' : '规则', id, title, source, caseId);
  return rules;
}
