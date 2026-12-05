/**
 * 宿主 HTTP 路径
 *
 * 职责：浏览器与宿主共用的全部接口路径，一处增删、两端引用。
 * 边界：只放路径字符串；请求体、校验与处理在各端。
 */

/** 宿主接口路径 */
export const API_PATHS = {
  session: '/api/session',
  submit: '/api/submit',
  cancel: '/api/cancel',
  model: '/api/model',
  thinking: '/api/thinking',
  credentials: '/api/credentials',
  credentialsClear: '/api/credentials/clear',
  state: '/api/state',
  catalog: '/api/catalog',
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
} as const;
