/**
 * 分支菜单
 *
 * 职责：按分组渲染可展开的树，活动项沿分支画出高亮。
 * 边界：只做展示与交互，条目与选中态由调用方传入。
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** 树上的一个叶子 */
export interface BranchLeaf {
  /** 节点值 */
  readonly value: string;
  /** 节点文案 */
  readonly label: string;
  /** 行尾计数 */
  readonly count?: string;
  /** 行尾自定义元素；给了就顶替计数 */
  readonly trailing?: ReactNode;
}

/** 树上的一个分组 */
export interface BranchSection {
  /** 分组值 */
  readonly value: string;
  /** 分组文案 */
  readonly label: string;
  /** 分组下的叶子 */
  readonly children: readonly BranchLeaf[];
}

/** 行高 */
const ROW = 32;
/** 树上下留白 */
const PAD = 5;
/** 分支端点缩进 */
const INDENT = 38;
/** 主干横坐标 */
const TRUNK = 12;
/** 分支圆角 */
const RADIUS = 9;
/** 滑块高度 */
const MARK = 16;

/** 第 k 行中心纵坐标 */
const rowY = (k: number): number => PAD + k * ROW + ROW / 2;
/** 第 k 行的分支路径 */
const branchPath = (k: number): string =>
  `M ${TRUNK} ${rowY(k) - RADIUS} A ${RADIUS} ${RADIUS} 0 0 0 ${TRUNK + RADIUS} ${rowY(k)} H ${INDENT - 8}`;
/** 主干到第 k 行的连线 */
const reachPath = (k: number): string =>
  `M ${TRUNK} 0 V ${rowY(k) - RADIUS} A ${RADIUS} ${RADIUS} 0 0 0 ${TRUNK + RADIUS} ${rowY(k)} H ${INDENT - 8}`;
/** 连线总长 */
const reachLength = (k: number): number =>
  rowY(k) - RADIUS + (Math.PI * RADIUS) / 2 + (INDENT - 8 - TRUNK - RADIUS);

/** 分支菜单入参 */
export interface BranchMenuProps {
  /** 分组清单 */
  readonly sections: readonly BranchSection[];
  /** 当前选中值 */
  readonly active: string;
  /** 展开的分组 */
  readonly open: ReadonlySet<string>;
  /** 切换分组展开 */
  readonly onToggle: (value: string) => void;
  /** 选中叶子 */
  readonly onSelect: (value: string) => void;
}

/** 分支菜单 */
export function BranchMenu({
  sections,
  active,
  open,
  onToggle,
  onSelect
}: BranchMenuProps): ReactNode {
  const heads = useRef(new Map<string, HTMLButtonElement>());
  const [markerTop, setMarkerTop] = useState(0);
  const activeSection = sections.find(section =>
    section.children.some(leaf => leaf.value === active)
  );
  const markerOn = activeSection !== undefined && open.has(activeSection.value);

  useLayoutEffect(() => {
    const head = activeSection === undefined ? undefined : heads.current.get(activeSection.value);
    setMarkerTop(head === undefined ? 0 : head.offsetTop + (head.offsetHeight - MARK) / 2);
  }, [activeSection, open]);

  return (
    <nav className="branched-menu">
      <span
        className="branched-menu__marker"
        style={
          {
            '--marker-top': `${markerTop}px`,
            '--marker-opacity': markerOn ? 1 : 0
          } as CSSProperties
        }
      />
      {sections.map(section => {
        const isOpen = open.has(section.value);
        const height = PAD * 2 + section.children.length * ROW;
        return (
          <div
            className="branched-menu__section"
            data-open={isOpen ? '1' : undefined}
            key={section.value}
          >
            <button
              type="button"
              className="branched-menu__head"
              aria-expanded={isOpen}
              ref={el => {
                if (el === null) heads.current.delete(section.value);
                else heads.current.set(section.value, el);
              }}
              onClick={() => {
                onToggle(section.value);
              }}
            >
              {section.label}
            </button>
            <div className="branched-menu__body">
              <div className="branched-menu__fold">
                <div
                  className="branched-menu__tree"
                  style={{ '--tree-height': `${height}px` } as CSSProperties}
                >
                  <svg
                    className="branched-menu__lines"
                    width={INDENT}
                    height={height}
                    aria-hidden="true"
                  >
                    <path
                      className="branched-menu__base"
                      d={`M ${TRUNK} 0 V ${rowY(section.children.length - 1) - RADIUS}`}
                    />
                    {section.children.map((leaf, index) => (
                      <path
                        key={`base-${leaf.value}`}
                        className="branched-menu__base"
                        d={branchPath(index)}
                      />
                    ))}
                    {section.children.map((leaf, index) => (
                      <path
                        key={`reach-${leaf.value}`}
                        className="branched-menu__reach"
                        d={reachPath(index)}
                        style={
                          {
                            '--dash': reachLength(index),
                            '--offset': leaf.value === active ? 0 : reachLength(index)
                          } as CSSProperties
                        }
                      />
                    ))}
                  </svg>
                  {section.children.map(leaf => (
                    <button
                      key={leaf.value}
                      type="button"
                      className="branched-menu__item"
                      data-active={leaf.value === active ? '1' : undefined}
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => {
                        onSelect(leaf.value);
                      }}
                    >
                      <span>{leaf.label}</span>
                      {leaf.trailing !== undefined ? (
                        <span className="branched-menu__trailing">{leaf.trailing}</span>
                      ) : leaf.count === undefined ? null : (
                        <span className="branched-menu__count">{leaf.count}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
