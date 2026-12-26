/**
 * Agent 配置页
 *
 * 职责：拉取提示词与工具目录，装配分段切换、分支菜单与两个面板。
 * 边界：不写目录内容，数据全部来自宿主接口。
 */
import { IconButton, Sidebar } from '@noir/ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { BranchMenu, type BranchSection } from '../../components/branchMenu';
import { PanelIcon } from '../../components/icons/PanelIcon';
import { Segment } from '../../components/segment';
import { useActions, useAppSelector } from '../../store';
import type { PromptCatalogView, ToolCatalogView } from '../../types/protocol';
import { fetchPrompts, fetchTools } from '../../utils/api';
import { PromptPanel } from './components/PromptPanel';
import { ToolPanel } from './components/ToolPanel';

import './styles/agent.css';

/** 两个视图 */
const TABS = [
  { value: 'prompt', label: '提示词' },
  { value: 'tools', label: '工具' }
];

/** 解析侧栏节点为头与尾 */
function partsOf(value: string): { head: string; tail: string } {
  const index = value.indexOf(':');
  return index < 0
    ? { head: value, tail: '' }
    : { head: value.slice(0, index), tail: value.slice(index + 1) };
}

/** Agent 配置页 */
export function AgentPage(): ReactNode {
  const actions = useActions();
  const collapsed = useAppSelector(state => state.ui.collapsed);
  const [catalog, setCatalog] = useState<{
    prompts: PromptCatalogView;
    tools: ToolCatalogView;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('prompt');
  const [promptKey, setPromptKey] = useState('system:1');
  const [toolName, setToolName] = useState('');
  const [api, setApi] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(['system']));

  useEffect(() => {
    let alive = true;
    Promise.all([fetchPrompts(), fetchTools()])
      .then(([prompts, tools]) => {
        if (!alive) return;
        setCatalog({ prompts, tools });
      })
      .catch((reason: unknown) => {
        if (!alive) return;
        setError(reason instanceof Error ? reason.message : '无法读取 Agent 配置。');
      });
    return () => {
      alive = false;
    };
  }, []);

  const tools = useMemo(() => {
    const seen = new Set<string>();
    return (catalog?.tools.groups.flatMap(group => group.tools) ?? []).filter(tool => {
      if (seen.has(tool.name)) return false;
      seen.add(tool.name);
      return true;
    });
  }, [catalog]);
  const currentTool = tools.find(tool => tool.name === toolName) ?? tools[0];

  useEffect(() => {
    if (catalog === null || toolName !== '') return;
    const first = currentTool;
    if (first !== undefined) setToolName(first.name);
  }, [catalog, toolName, currentTool]);

  useEffect(() => {
    if (tab !== 'tools' || currentTool === undefined) return;
    setOpen(current =>
      current.has(currentTool.name) ? current : new Set([...current, currentTool.name])
    );
  }, [tab, currentTool]);

  const sections = useMemo<BranchSection[]>(() => {
    if (catalog === null) return [];
    if (tab === 'prompt') {
      const tagCount = new Map<string, number>();
      for (const item of catalog.prompts.notes) {
        tagCount.set(item.tag, (tagCount.get(item.tag) ?? 0) + 1);
      }
      return [
        {
          value: 'system',
          label: '系统提示词',
          children: catalog.prompts.system.map(item => ({
            value: `system:${item.order}`,
            label: item.tag,
            count: String(item.chars)
          }))
        },
        {
          value: 'contract',
          label: '工具契约',
          children: catalog.prompts.tool.map(item => ({
            value: `tool:${item.tool}`,
            label: item.tool,
            count: String(item.chars)
          }))
        },
        {
          value: 'notes',
          label: '动态段',
          children: catalog.prompts.notes.map((item, index) => ({
            value: `note:${index}`,
            label: (tagCount.get(item.tag) ?? 0) > 1 ? `${item.tag} · ${item.tool}` : item.tag
          }))
        }
      ];
    }
    return tools.map(tool => ({
      value: tool.name,
      label: tool.title,
      children: [
        { value: `${tool.name}:`, label: '总览', count: `${tool.api?.variants.length ?? 0} API` },
        ...(tool.api?.variants ?? []).map(variant => ({
          value: `${tool.name}:${variant.key}`,
          label: variant.key
        }))
      ]
    }));
  }, [catalog, tab, tools]);

  const active = tab === 'prompt' ? promptKey : `${currentTool?.name ?? ''}:${api}`;

  const toggle = (value: string): void => {
    setOpen(current => {
      const next = new Set(current);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  const select = (value: string): void => {
    const { head, tail } = partsOf(value);
    if (tab === 'prompt') {
      setPromptKey(value);
      const section = head === 'system' ? 'system' : head === 'tool' ? 'contract' : 'notes';
      setOpen(current => new Set([...current, section]));
      return;
    }
    setToolName(head);
    setApi(tail);
  };

  const switchTab = (next: string): void => {
    if (next === tab) return;
    setTab(next);
    if (next === 'prompt') {
      setOpen(new Set(['system']));
    } else if (currentTool !== undefined) {
      setOpen(new Set([currentTool.name]));
    }
  };

  const stats =
    catalog === null
      ? ''
      : tab === 'prompt'
        ? `${catalog.prompts.system.length} 系统段 · ${catalog.prompts.tool.length} 契约 · ${catalog.prompts.notes.length} 动态段`
        : `${tools.length} 工具 · ${tools.reduce((sum, tool) => sum + (tool.api?.variants.length ?? 0), 0)} API`;

  return (
    <div className="appFrame agentFrame" data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
      <Sidebar className="agentSide" label="Agent 配置" collapsed={collapsed}>
        <div className="agentSideTop">
          <span className="agentSideBrand">Agent 配置</span>
          <IconButton
            type="button"
            className="agentIconButton"
            onClick={actions.toggleSidebar}
            title={collapsed ? '展开侧栏' : '收起侧栏'}
            aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
          >
            <PanelIcon />
          </IconButton>
        </div>
        <div className="agentSideViews">
          <Segment items={TABS} value={tab} onChange={switchTab} size="sm" />
        </div>
        <div className="agentSideScroll" key={tab}>
          <div className="agentSideLabel">
            {tab === 'prompt' ? 'Prompt Stack' : 'Tool Pipeline'}
          </div>
          {catalog === null ? (
            <p className="agentEmpty">{error ?? '正在读取 Agent 配置…'}</p>
          ) : (
            <BranchMenu
              sections={sections}
              active={active}
              open={open}
              onToggle={toggle}
              onSelect={select}
            />
          )}
        </div>
        <div className="agentSideFoot">{error ?? stats}</div>
      </Sidebar>
      <main className="appConversation agentMain">
        <div className="agentContent">
          {error !== null ? (
            <p className="agentEmpty">{error}</p>
          ) : catalog === null ? (
            <p className="agentEmpty">正在读取 Agent 配置…</p>
          ) : tab === 'prompt' ? (
            <PromptPanel catalog={catalog.prompts} selected={promptKey} />
          ) : currentTool === undefined ? (
            <p className="agentEmpty">宿主没有注册任何工具。</p>
          ) : (
            <ToolPanel
              tool={currentTool}
              api={api}
              onOpenApi={key => {
                setApi(key);
              }}
            />
          )}
        </div>
      </main>
      <div className="appCollapseBubbles">
        <button
          type="button"
          className="appCollapseBubble"
          title="展开侧栏"
          onClick={actions.toggleSidebar}
        >
          <PanelIcon />
          <span className="appCollapseText">展开</span>
        </button>
      </div>
    </div>
  );
}
