/**
 * 测试台面板
 *
 * 职责：按主工具分组列出对话用例，点一条打开详情弹窗。
 * 边界：不执行、不展示结果；状态与指标都在弹窗里。
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { EvalCaseView } from '../../../../types/protocol';
import { fetchEvalCases } from '../../../../utils/api';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { evalCaseOpened } from '../../../../store/actions';
import { selectEvalCaseId } from '../../../../store/selectors';
import { BranchMenu, type BranchSection } from '../../../../components/branchMenu';

/** 面板入参 */
interface EvalPanelProps {
  /** 视口内的横坐标 */
  left: number;
  /** 视口内的纵坐标 */
  top: number;
  /** 收起面板 */
  onClose(): void;
}

/** 用例的轮数：有几条输入脚本 */
function turnCountOf(item: EvalCaseView): number {
  const count = item.turns?.length ?? (item.input === undefined ? 0 : 1);
  return count === 0 ? 0 : count;
}

/** 按主工具分组；一条用例归属它声明的那个工具 */
function sectionsOf(cases: readonly EvalCaseView[]): BranchSection[] {
  const buckets = new Map<string, { title: string; items: EvalCaseView[] }>();
  for (const item of cases) {
    const key = item.tool ?? 'other';
    const bucket = buckets.get(key) ?? { title: item.toolTitle ?? item.tool ?? '其它', items: [] };
    bucket.items.push(item);
    buckets.set(key, bucket);
  }
  return [...buckets.entries()].map(([value, bucket]) => ({
    value,
    label: bucket.title,
    children: bucket.items.map(item => ({
      value: item.id,
      label: item.title,
      count: `${turnCountOf(item)} 轮`,
    })),
  }));
}

/** 用例菜单 */
export function EvalPanel({ left, top, onClose }: EvalPanelProps): ReactNode {
  const dispatch = useAppDispatch();
  const active = useAppSelector(selectEvalCaseId) ?? '';
  const [cases, setCases] = useState<readonly EvalCaseView[] | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchEvalCases()
      .then(view => {
        if (!alive) return;
        const dialogue = view.cases.filter(item => item.mode === 'turn');
        setCases(dialogue);
        setOpen(new Set(sectionsOf(dialogue).map(section => section.value)));
      })
      .catch((error: unknown) => { if (alive) setProblem(error instanceof Error ? error.message : String(error)); });
    return () => { alive = false; };
  }, []);

  const sections = useMemo(() => (cases === null ? [] : sectionsOf(cases)), [cases]);
  const style = useMemo(() => ({ left, top }) as CSSProperties, [left, top]);

  const toggle = (value: string): void => {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  return (
    <section className="evalPanel dockPanel" style={style} role="dialog" aria-label="测试台">
      <header className="dockPanelHead">
        <h2 className="dockPanelTitle">测试台</h2>
        <span className="dockPanelSub">{cases === null ? '正在读取用例' : `${cases.length} 条对话用例`}</span>
        <button type="button" className="dockPanelClose" onClick={onClose} aria-label="收起测试台">×</button>
      </header>
      <div className="dockPanelBody">
        {problem === null ? null : <p className="evalProblem">{problem}</p>}
        {cases === null ? null : (
          <BranchMenu
            sections={sections}
            active={active}
            open={open}
            onToggle={toggle}
            onSelect={(value) => { dispatch(evalCaseOpened(value)); }}
          />
        )}
      </div>
    </section>
  );
}
