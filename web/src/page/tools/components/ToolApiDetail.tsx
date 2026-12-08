/**
 * 工具 API 视图
 *
 * 职责：按请求类型展示端点、参数、请求与响应示例、可回链页面。
 * 边界：不判断上游能力，数据全部来自目录的 api 字段。
 */
import { useState, type ReactNode } from 'react';

import type { ToolApiParamView, ToolApiVariantView, ToolApiView } from '../../../types/protocol';

/** 匹配 JSON 记号的模式 */
const JSON_TOKEN = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?)|\b(true|false|null)\b/g;

/** 渲染带记号着色的 JSON 文本 */
function JsonText({ text }: { text: string }): ReactNode {
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = JSON_TOKEN.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      if (match[2] !== undefined) {
        nodes.push(
          <span className="toolsJsonKey" key={index++}>
            {match[1]}
          </span>
        );
        nodes.push(match[2]);
      } else {
        nodes.push(
          <span className="toolsJsonStr" key={index++}>
            {match[1]}
          </span>
        );
      }
    } else if (match[3] !== undefined) {
      nodes.push(
        <span className="toolsJsonNum" key={index++}>
          {match[3]}
        </span>
      );
    } else {
      nodes.push(
        <span className="toolsJsonLit" key={index++}>
          {match[4]}
        </span>
      );
    }
    last = JSON_TOKEN.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

/** 一个参数行 */
function ParamRow({ param }: { param: ToolApiParamView }): ReactNode {
  return (
    <div className="toolsApiParam">
      <code className="toolsApiParamName">{param.name}</code>
      <span className="toolsApiParamType">{param.type}</span>
      <span className="toolsApiParamReq" data-required={param.required}>
        {param.required ? '必填' : '否'}
      </span>
      <span className="toolsApiParamDesc">{param.description}</span>
    </div>
  );
}

/** 一种请求类型 */
function VariantPanel({
  api,
  variant
}: {
  api: ToolApiView;
  variant: ToolApiVariantView;
}): ReactNode {
  return (
    <div className="toolsApiPanel">
      <section className="toolsApiCard appCard">
        <div className="toolsApiCardHead">
          <span className="toolsApiLabel">API</span>
          <span className="toolsApiMethod" data-method={variant.method}>
            {variant.method}
          </span>
          <code className="toolsApiUrl">
            {api.origin}
            {variant.path}
          </code>
        </div>
        <dl className="toolsApiMeta">
          {variant.query.length === 0 ? null : (
            <div>
              <dt>query</dt>
              <dd>
                {variant.query.map(name => (
                  <code key={name}>{name}</code>
                ))}
              </dd>
            </div>
          )}
          {variant.body.length === 0 ? null : (
            <div>
              <dt>body</dt>
              <dd>
                {variant.body.map(name => (
                  <code key={name}>{name}</code>
                ))}
              </dd>
            </div>
          )}
          <div>
            <dt>可见性</dt>
            <dd>{api.auth}</dd>
          </div>
        </dl>
      </section>

      <div className="toolsApiPanelHead">
        <h3>{variant.label}</h3>
      </div>

      <div className="toolsSectionHead">
        <h4>请求参数</h4>
        <span className="toolsSectionCount">{variant.params.length} 项</span>
      </div>
      <div className="toolsApiParams">
        <div className="toolsApiParam toolsApiParamHead">
          <span>参数</span>
          <span>类型</span>
          <span>必填</span>
          <span>说明</span>
        </div>
        {variant.params.map(param => (
          <ParamRow key={param.name} param={param} />
        ))}
      </div>

      <div className="toolsApiCodes">
        <div className="toolsApiCode">
          <div className="toolsApiCodeHead">请求示例</div>
          <pre>
            <JsonText text={variant.requestExample} />
          </pre>
        </div>
        <div className="toolsApiCode">
          <div className="toolsApiCodeHead">响应示例 · 节选</div>
          <pre>
            <JsonText text={variant.responseExample} />
          </pre>
        </div>
      </div>

      {variant.pageUrl === undefined ? null : (
        <div className="toolsApiPage">
          <span className="toolsApiPageLabel">页面</span>
          <a className="toolsApiPageLink" href={variant.pageUrl} target="_blank" rel="noreferrer">
            {variant.pageUrl}
          </a>
          {variant.pageNote === undefined ? null : (
            <span className="toolsApiPageNote">{variant.pageNote}</span>
          )}
        </div>
      )}

      {variant.note === undefined ? null : <p className="toolsApiNote">{variant.note}</p>}
    </div>
  );
}

/** 工具 API 视图 */
export function ToolApiDetail({ api }: { api: ToolApiView }): ReactNode {
  const [selected, setSelected] = useState(api.variants[0]?.key ?? '');
  const current = api.variants.find(variant => variant.key === selected) ?? api.variants[0];
  if (current === undefined) return null;
  return (
    <div className="toolsApi">
      <div className="toolsApiTabs" role="tablist" aria-label="请求类型">
        {api.variants.map(variant => (
          <button
            key={variant.key}
            type="button"
            role="tab"
            aria-selected={variant.key === current.key}
            className="toolsApiTab"
            data-current={variant.key === current.key}
            onClick={() => {
              setSelected(variant.key);
            }}
          >
            {variant.key}
          </button>
        ))}
      </div>
      <VariantPanel api={api} variant={current} />
    </div>
  );
}
