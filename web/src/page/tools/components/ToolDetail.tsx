/**
 * 工具详情
 *
 * 职责：有 API 的查询工具走 API 视图，其余保留目录详情。
 * 边界：不判断工具能力，字段全部来自宿主目录。
 */
import { Disclosure } from '@noir/ui';
import type { ReactNode } from 'react';

import type { ToolCatalogEntryView } from '../../../types/protocol';
import { schemaParams } from '../utils/schemaParams';
import { ToolApiDetail } from './ToolApiDetail';

/** 详情入参 */
export interface ToolDetailProps {
  /** 当前工具 */
  tool: ToolCatalogEntryView;
}

/** 工具详情 */
export function ToolDetail({ tool }: ToolDetailProps): ReactNode {
  const rows = schemaParams(tool.parameters);
  return (
    <article className="toolsDetail">
      <header className="toolsDetailHead">
        <div className="toolsDetailIntro">
          <div className="toolsDetailTitle">
            <h2>{tool.title}</h2>
            <code className="toolsDetailName">{tool.name}</code>
          </div>
          <p className="toolsDetailDesc">{tool.description}</p>
        </div>
        <div className="toolsBadges">
          <span className="appPill">{tool.access === 'read' ? '只读' : '写入'}</span>
          {tool.api === undefined ? null : <span className="appPill">API</span>}
        </div>
      </header>

      {tool.api === undefined ? (
        <>
          <dl className="toolsConfig appCard">
            <div className="toolsConfigItem">
              <dt>模型可见</dt>
              <dd>{tool.exposure}</dd>
            </div>
            <div className="toolsConfigItem">
              <dt>默认激活</dt>
              <dd>{tool.defaultActive ? '是' : '否'}</dd>
            </div>
            <div className="toolsConfigItem">
              <dt>执行模式</dt>
              <dd>{tool.executionMode}</dd>
            </div>
            <div className="toolsConfigItem">
              <dt>摘要字段</dt>
              <dd>{tool.summaryKeys.length > 0 ? tool.summaryKeys.join(' / ') : '无'}</dd>
            </div>
          </dl>

          <section className="toolsParams">
            <div className="toolsSectionHead">
              <h3>参数</h3>
              <span className="toolsSectionCount">{rows.length} 项</span>
            </div>
            {rows.length === 0 ? (
              <p className="toolsParamEmpty">这个工具没有声明参数。</p>
            ) : (
              <ul className="toolsParamList">
                {rows.map(row => (
                  <li className="toolsParam" key={row.name}>
                    <div className="toolsParamHead">
                      <code className="toolsParamName">{row.name}</code>
                      <span className="toolsParamType">{row.type}</span>
                      {row.required ? <span className="toolsParamRequired">必填</span> : null}
                      {row.defaultValue === undefined ? null : (
                        <span className="toolsParamDefault">默认 {row.defaultValue}</span>
                      )}
                    </div>
                    {row.description === '' ? null : (
                      <p className="toolsParamDesc">{row.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Disclosure className="toolsRaw appCard" label="原始 JSON">
            <pre>{JSON.stringify(tool, null, 2)}</pre>
          </Disclosure>
        </>
      ) : (
        <ToolApiDetail api={tool.api} />
      )}
    </article>
  );
}
