/**
 * store 入口
 *
 * 职责：向页面与组件交付状态容器、类型、hooks、选择器与动作。
 * 边界：只做再导出；实例创建在 create.ts。
 */
export { store } from './create';
export type {
  AppDispatch,
  AppStore,
  NoticeActionView,
  NoticeView,
  PendingEcho,
  RootState,
  SendFailureView,
  SettingsPane,
  SwitchFailureView
} from './create';
export {
  useActions,
  useAppDispatch,
  useAppSelector,
  useCatalogSync,
  useResponsiveCollapse
} from './hooks';
export * from './selectors';
export * from './actions';
export { usePacing } from './pacing';
export { useStreamSubscription } from './stream';
