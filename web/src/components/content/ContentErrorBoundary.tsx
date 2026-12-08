/**
 * 内容块异常兜底
 *
 * 职责：捕获渲染期异常并退到原始数据视图。
 * 边界：不处理可预期的坏数据，那由各组件降级。
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';

import { ContentRaw } from './ContentRaw';

/** 兜底入参 */
interface ContentErrorBoundaryProps {
  /** 兜底块里的 kind 名 */
  kind: string;
  /** 折叠显示的原始载荷 */
  data: unknown;
  /** 受保护的内容 */
  children: ReactNode;
}

/** 兜底状态 */
interface ContentErrorBoundaryState {
  /** 捕获到的异常 */
  error: Error | null;
}

/** 内容块的异常兜底 */
export class ContentErrorBoundary extends Component<
  ContentErrorBoundaryProps,
  ContentErrorBoundaryState
> {
  state: ContentErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ContentErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[content] ${this.props.kind} 渲染抛错`, error, info.componentStack);
  }

  componentDidUpdate(previous: ContentErrorBoundaryProps): void {
    if (this.state.error !== null && previous.data !== this.props.data) {
      this.setState({ error: null });
    }
  }

  render(): ReactNode {
    if (this.state.error !== null) {
      return <ContentRaw kind={this.props.kind} data={this.props.data} />;
    }
    return this.props.children;
  }
}
