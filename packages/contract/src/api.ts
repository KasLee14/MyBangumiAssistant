/**
 * 宿主 HTTP 路径
 *
 * 职责：浏览器与宿主共用的全部接口路径，一处增删、两端引用。
 * 边界：只放路径字符串；请求体、校验与处理在各端。
 */

/** 宿主接口路径 */
export const API_PATHS = {
  sessionNew: '/api/session/new',
  sessionResume: '/api/session/resume',
  submit: '/api/submit',
  cancel: '/api/cancel',
  model: '/api/model',
  thinking: '/api/thinking',
  credentials: '/api/credentials',
  credentialsClear: '/api/credentials/clear',
  credentialDetail: '/api/credentials/detail',
  state: '/api/state',
  models: '/api/models',
  providers: '/api/providers',
  profile: '/api/profile',
  collections: '/api/collections',
  subscriptions: '/api/subscriptions',
  subscriptionAdd: '/api/subscriptions/add',
  subscriptionRemove: '/api/subscriptions/remove',
  subscriptionRefresh: '/api/subscriptions/refresh',
  sessions: '/api/sessions',
  commands: '/api/commands',
  catalogRefresh: '/api/catalog/refresh',
  customProvider: '/api/catalog/custom-provider',
  customProviderRemove: '/api/catalog/custom-provider/remove',
  tools: '/api/tools',
  prompts: '/api/prompts',
  events: '/api/events',
  evalCases: '/api/eval/cases',
  evalRun: '/api/eval/run',
  evalProgress: '/api/eval/progress',
  visualCases: '/api/visual/cases',
  visualRun: '/api/visual/run',
  visualProgress: '/api/visual/progress',
  visualApprove: '/api/visual/approve',
  visualBaseline: '/api/visual/baseline',
  visualImage: '/api/visual/image',
  visualRecords: '/api/visual/records',
  interactionCases: '/api/interaction/cases',
  interactionRun: '/api/interaction/run'
} as const;
