/**
 * 运行状态行
 *
 * 职责：显示梗文案与已用秒数，每秒刷新一次。
 * 边界：不判断本轮是否结束，结束由调用方决定。
 */
import { memo, useEffect, useState, type ReactNode } from 'react';

import { runBannerFor } from '../../utils/runBanner';
import { ReasoningIcon } from './ProcessIcons';

/** 计时刷新间隔 */
const TICK_MS = 1000;

/** 已用整秒 */
const Elapsed = memo(function Elapsed({ since }: { since: number }): ReactNode {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [since]);
  return <>用时 {Math.max(0, Math.floor((now - since) / 1000))} 秒</>;
});

/** 运行状态行 */
export const RunStatus = memo(function RunStatus({
  since,
  divided
}: {
  /** 本轮起始时刻 */
  since: number;
  /** 上方是否画分隔线 */
  divided: boolean;
}): ReactNode {
  return (
    <div className="runStatus">
      <span className="visuallyHidden" role="status" aria-live="polite" aria-atomic="true">
        正在回复
      </span>
      {divided ? <span className="runStatusDivider" aria-hidden="true" /> : null}
      <span className="runStatusLine">
        <ReasoningIcon className="runStatusIcon" />
        <span className="runStatusText">
          {runBannerFor(since)}......
          <Elapsed since={since} />
        </span>
      </span>
    </div>
  );
});
