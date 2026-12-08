/**
 * 工具目录侧栏
 *
 * 职责：按工具组列出全部工具并高亮当前项。
 * 边界：不读取目录，数据与选择都由页面传入。
 */
import type { ReactNode } from 'react';

import type { ToolCatalogGroupView } from '../../../types/protocol';

/** 侧栏入参 */
export interface ToolSidebarProps {
  /** 工具组列表 */
  groups: ToolCatalogGroupView[];
  /** 当前选中的工具名 */
  selected: string;
  /** 选择工具 */
  onSelect(name: string): void;
}

/** 工具目录侧栏 */
export function ToolSidebar({ groups, selected, onSelect }: ToolSidebarProps): ReactNode {
  const total = groups.reduce((sum, group) => sum + group.tools.length, 0);
  return (
    <aside className="toolsSidebar">
      <div className="toolsSidebarHead">
        <span>工具</span>
        <span className="toolsSidebarCount">{total}</span>
      </div>
      <div className="toolsSidebarScroll">
        {groups.map(group => (
          <section className="toolsNavGroup" key={group.id}>
            <div className="toolsNavGroupTitle">{group.title}</div>
            <p className="toolsNavGroupHint">{group.summary}</p>
            <div className="toolsNavList">
              {group.tools.map(tool => (
                <button
                  key={tool.name}
                  type="button"
                  className="toolsNavItem"
                  data-current={tool.name === selected}
                  title={tool.description}
                  onClick={() => {
                    onSelect(tool.name);
                  }}
                >
                  <span className="toolsNavName">{tool.title}</span>
                  <code className="toolsNavCode">{tool.name}</code>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}
