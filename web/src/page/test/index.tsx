/**
 * 测试页
 *
 * 职责：挂载工作台并沿用当前应用的查询参数导航。
 * 边界：业务注册与回归执行由项目配置接入。
 */
import { TestWorkbench } from '@noir/test-workbench';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { workbench } from './components/config';

import '@noir/test-workbench/style.css';
import './styles/theme.css';

/** 工作台页面，保留旧链接和浏览器历史。 */
export function TestPage(): ReactNode {
  const [params, navigate] = useSearchParams();
  return <TestWorkbench config={workbench} navigation={{ params, navigate }} />;
}
