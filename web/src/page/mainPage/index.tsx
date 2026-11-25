/**
 * 主界面薄壳
 *
 * 职责：挂载五个生命周期订阅并渲染外壳。
 * 边界：不含界面结构，结构在 Shell 里。
 */
import type { ReactNode } from 'react';
import {
  useCatalogSync,
  useEscapeShortcut,
  useResponsiveCollapse,
} from '../../store/hooks';
import { usePacing } from '../../store/pacing';
import { useStreamSubscription } from '../../store/stream';
import { Shell } from './components/shell/Shell';

/** 主界面 */
export function MainPage(): ReactNode {
  useStreamSubscription();
  usePacing();
  useCatalogSync();
  useResponsiveCollapse();
  useEscapeShortcut();

  return <Shell />;
}
