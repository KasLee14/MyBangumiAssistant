/**
 * 工具面板
 *
 * 职责：渲染工具总览，以及单个 API 的预览、说明与回链。
 * 边界：数据来自宿主目录与跨端契约，预览复用共享预览组件。
 */
import { Card, Disclosure } from '@noir/ui';
import type { ReactNode } from 'react';

import { RESULT_SPECS } from '@bgm/contract';

import { PreviewStage, previewViewOf } from '../../../components/views';
import type { ToolCatalogEntryView } from '../../../types/protocol';

/** 工具面板入参 */
export interface ToolPanelProps {
  /** 当前工具 */
  readonly tool: ToolCatalogEntryView;
  /** 空串表示总览，否则是当前请求类型的 key */
  readonly api: string;
  /** 打开某个 API */
  readonly onOpenApi: (key: string) => void;
}

/** 把回链模板拆成普通片段与字段片段 */
function splitTemplate(template: string): string[] {
  return template.split(/(\{[^}]+\})/g).filter(part => part !== '');
}

/** 工具总览 */
function Overview({
  tool,
  onOpenApi
}: {
  tool: ToolCatalogEntryView;
  onOpenApi: (key: string) => void;
}): ReactNode {
  const variants = tool.api?.variants ?? [];
  return (
    <div className="wrap">
      <div className="crumb">
        Tool Pipeline <i>/</i> {tool.name}
      </div>
      <h1 className="tool-title">{tool.title}</h1>
      <div className="tool-info">
        <Card className="info-block">
          <dt>name</dt>
          <dd>
            <span className="mono-value">{tool.name}</span>
          </dd>
        </Card>
        <Card className="info-block">
          <dt>description</dt>
          <dd>{tool.description}</dd>
        </Card>
      </div>
      <div className="api-list">
        {variants.map((variant, index) => {
          const result = RESULT_SPECS[variant.resultKind];
          return (
            <Card
              as="button"
              key={variant.key}
              type="button"
              className="api-block"
              onClick={() => {
                onOpenApi(variant.key);
              }}
            >
              <span className="no">{String(index + 1).padStart(2, '0')}</span>
              <span className="api-main">
                <span className="api-title">{variant.label}</span>
                <span className="api-path">{variant.path}</span>
              </span>
              <span className="api-out">
                <span className="method" data-method={variant.method}>
                  {variant.method}
                </span>
                <span className="tag pink">{variant.resultKind}</span>
                <span className="node view">{result.intent ?? '无'}</span>
              </span>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/** 单个 API 的预览与说明 */
function ApiDetail({ tool, api }: { tool: ToolCatalogEntryView; api: string }): ReactNode {
  const variant =
    (tool.api?.variants ?? []).find(item => item.key === api) ?? (tool.api?.variants ?? [])[0];
  if (variant === undefined) return <p className="agentEmpty">这个工具没有可展示的 API。</p>;
  const spec = RESULT_SPECS[variant.resultKind];
  const preview = previewViewOf(variant.resultKind);
  const page = spec.site.page ?? '';
  const fields = [...page.matchAll(/\{([^}]+)\}/g)].map(match => match[1]);
  return (
    <div className="wrap">
      <div className="crumb">
        Tool Pipeline <i>/</i> {tool.name} <i>/</i> {variant.label}
      </div>
      <div className="detail">
        <div className="preview-stage">
          {preview === undefined ? (
            <p className="agentEmpty">没有这个结果的预览示例。</p>
          ) : (
            <PreviewStage view={preview} />
          )}
          <div className="preview-cap">
            <span>预览 · {spec.intent ?? '无'}</span>
            <span>{variant.resultKind}</span>
          </div>
        </div>
        <aside>
          <Card className="side-card">
            <h4>当前 API</h4>
            <dl className="kv">
              <dt>方法</dt>
              <dd>
                <span className="method" data-method={variant.method}>
                  {variant.method}
                </span>
              </dd>
            </dl>
            <dl className="kv">
              <dt>路径</dt>
              <dd className="mono-value">{variant.path}</dd>
            </dl>
            <dl className="kv">
              <dt>类型</dt>
              <dd>
                <span className="tag">{variant.key}</span>
              </dd>
            </dl>
            <dl className="kv">
              <dt>参数</dt>
              <dd>{variant.params.length} 项</dd>
            </dl>
          </Card>
          <Card className="side-card">
            <h4>产出</h4>
            <dl className="kv">
              <dt>kind</dt>
              <dd>
                <span className="tag pink">{variant.resultKind}</span>
              </dd>
            </dl>
            <dl className="kv">
              <dt>意图</dt>
              <dd>
                <span className="node view">{spec.intent ?? '无'}</span>
              </dd>
            </dl>
            <Disclosure label="响应示例">
              <pre className="code">{variant.responseExample}</pre>
            </Disclosure>
          </Card>
          <Card className="side-card">
            <h4>回链</h4>
            <div className="link-base">
              {splitTemplate(page).map(part =>
                part.startsWith('{') ? <b key={part}>{part}</b> : <span key={part}>{part}</span>
              )}
            </div>
            <p className="link-note">
              {fields.length === 0
                ? '固定页面，没有动态字段。'
                : `拼上字段：${fields.map(field => `{${field}}`).join('、')}`}
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/** 工具面板 */
export function ToolPanel({ tool, api, onOpenApi }: ToolPanelProps): ReactNode {
  return api === '' ? (
    <Overview tool={tool} onOpenApi={onOpenApi} />
  ) : (
    <ApiDetail tool={tool} api={api} />
  );
}
