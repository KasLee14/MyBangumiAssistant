import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Turn } from '../../../components/conversation/Turn';
import type { TranscriptItemView } from '../../../types/protocol';
import type { TurnGroup } from '../../../types/turns';
import { turnProcessKey } from '../../../utils/process';
import { projectTurns } from '../../../utils/turns';

/**
 * 会话视图：把一批**真实协议条目**交给真实的 `Turn` / `ProcessRows` 渲染。
 *
 * 这是「状态投影」那 6 条用例的可视化：它们本身只断言纯函数（`streamReducer` / `projectTurns` /
 * `summarizeProcess`），看不到界面。这里补的不是示意画，而是**同一批条目在真实组件里的样子**——
 * 所以「工具卡从进行中变成完成」「过程区标题从『正在…』变成『2 项搜索』」这种现象，能在跑用例
 * 的同一次操作里看见。
 *
 * **跑前与跑后并排**，不是切换：这几条用例守的都是「帧进来之后状态变了」，差别只有放在一起
 * 才成立。切换着看，人得靠记忆比对两屏——那正是这一页想替人省掉的事。
 *
 * 三个刻意的选择：
 * 1. **`animate={false}`**：预览格子里没有会话区的 `#app-stage-scroll`，滚动入场动画在这里
 *    永远不会触发，内容会停在 `visibility: hidden` 上（见 `Turn` 的 `animate` 注释）；
 * 2. **开合状态留在每一栏内部**：`Turn` 的 `openMap` 本来由页面持有，这里不接 store——测试台
 *    不写真实会话的任何状态；
 * 3. **每组自己的「进行中」**：按组内过程条目的状态算，而不是整批算一次。混在一起算会让
 *    已结束的那一组也报「正在」。
 */

/** 这一组里还有过程条目没收口（工具在跑 / 思考在跑）。 */
function isRunning(group: TurnGroup): boolean {
  return group.process.some(item => (item.kind === 'tool'
    ? item.state === 'running' || item.state === 'waiting'
    : item.state === 'running'));
}

/** 一屏会话（跑前或跑后）。开合状态按栏隔离，两栏不会互相影响。 */
function Lane({ label, hint, items }: {
  label: string;
  hint: string;
  items: readonly TranscriptItemView[];
}): ReactNode {
  const turns = useMemo(() => projectTurns(items), [items]);
  /**
   * 过程区**默认全部展开**（真实会话里默认只展开进行中的那一轮）。
   *
   * 理由就是这一页的目的：过程行折叠时只剩一句「N 步」，而这几条用例要看的恰恰是行内的状态
   * 记号（进行中 → 完成 / 结果待核实）与工具标题。折叠起来等于把要看的东西藏了。
   */
  const [openMap, setOpenMap] = useState<Readonly<Record<string, boolean>>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of turns) initial[turnProcessKey(group.turn)] = true;
    return initial;
  });

  // 条目换了（跑前 → 跑后）时，新出现的轮次也默认展开；用户手动折过的键保持原样。
  useEffect(() => {
    setOpenMap(current => {
      const next: Record<string, boolean> = { ...current };
      let changed = false;
      for (const group of turns) {
        const key = turnProcessKey(group.turn);
        if (next[key] === undefined) {
          next[key] = true;
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [turns]);

  return (
    <section className="gateConvLane" aria-label={`${label}的会话`}>
      <div className="gateConvLaneHead">
        <span className="gateConvLaneLabel">{label}</span>
        <span className="gateConvLaneHint">{hint}</span>
      </div>
      {turns.length === 0 ? (
        <div className="gateEmpty">
          <span>这一帧里没有任何条目。</span>
        </div>
      ) : (
        <div className="gateConvStage">
          {/* 复用真实列宽（`.appStageColumn` 吃容器查询单位，所以外层要给 container-type）。 */}
          <div className="appStageColumn">
            {turns.map(group => (
              <Turn
                key={group.id}
                turn={group}
                running={isRunning(group)}
                reveal={0}
                animate={false}
                openMap={openMap}
                onToggleProcess={(key, open) => { setOpenMap(current => ({ ...current, [key]: open })); }}
                onToggleRow={(key, open) => { setOpenMap(current => ({ ...current, [key]: open })); }}
                // 会话视图里的确认卡是历史记录：动作只在真实输入区提供（`Turn` 里也是这么传的）。
                onConfirm={() => {}}
                onReject={() => {}}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function GateConversation({ before, after, beforeHint, afterHint }: {
  /** 跑之前的条目：用例的输入。 */
  before: readonly TranscriptItemView[];
  /** 跑之后的条目：reducer 之后的样子。没跑过时为 `undefined`。 */
  after: readonly TranscriptItemView[] | undefined;
  beforeHint: string;
  afterHint: string;
}): ReactNode {
  return (
    <div className="gateConv" role="group" aria-label="会话视图">
      <Lane label="跑前" hint={beforeHint} items={before} />
      {after === undefined ? (
        <p className="gateConvPending">点右侧这条用例，跑完这里会并排出「跑后」的那一帧。</p>
      ) : (
        <Lane label="跑后" hint={afterHint} items={after} />
      )}
    </div>
  );
}
