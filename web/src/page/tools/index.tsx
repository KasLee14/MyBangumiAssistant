/**
 * 工具管理页
 *
 * 职责：读取宿主工具目录，装配侧栏与详情。
 * 边界：不维护工具清单，目录由宿主接口下发。
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { PATH } from '../../constants/paths';
import type { ToolCatalogView } from '../../types/protocol';
import { fetchTools } from '../../utils/api';
import { ToolDetail } from './components/ToolDetail';
import { ToolSidebar } from './components/ToolSidebar';

import './styles/tools.css';

/** 工具管理页 */
export function ToolsPage(): ReactNode {
  const [catalog, setCatalog] = useState<ToolCatalogView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState('');

  useEffect(() => {
    let alive = true;
    fetchTools()
      .then(data => {
        if (alive) setCatalog(data);
      })
      .catch((reason: unknown) => {
        if (!alive) return;
        setError(reason instanceof Error ? reason.message : '无法读取工具目录。');
      });
    return () => {
      alive = false;
    };
  }, []);

  const tools = catalog?.groups.flatMap(group => group.tools) ?? [];
  const current = tools.find(tool => tool.name === selected) ?? tools[0];

  return (
    <div className="toolsFrame">
      <header className="toolsTop">
        <Link className="toolsBack" to={PATH.home}>
          ← 返回对话
        </Link>
        <span className="toolsTopTitle">工具管理</span>
        <span className="toolsTopHint">API 视角：端点、入参、出参与可回链的 bgm.tv 页面</span>
        <span className="toolsTopMeta">
          {catalog === null
            ? '正在读取宿主工具目录…'
            : `${catalog.groups.length} 组 · ${tools.length} 个工具`}
        </span>
      </header>

      {error !== null ? <div className="toolsState toolsStateError">{error}</div> : null}
      {catalog === null && error === null ? (
        <div className="toolsState">正在读取宿主工具目录…</div>
      ) : null}

      {catalog !== null ? (
        <div className="toolsBody">
          <ToolSidebar
            groups={catalog.groups}
            selected={current?.name ?? ''}
            onSelect={setSelected}
          />
          <main className="toolsStage">
            {current === undefined ? (
              <div className="toolsState">宿主没有注册任何工具。</div>
            ) : (
              <ToolDetail tool={current} />
            )}
          </main>
        </div>
      ) : null}
    </div>
  );
}
