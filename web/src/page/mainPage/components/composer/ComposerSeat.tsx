/**
 * 输入区座位
 *
 * 职责：决定输入位置放输入卡还是确认卡。
 * 边界：不渲染卡片内部，卡片自带内容。
 */
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { ConfirmationView } from '../../../../types/protocol';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { ConfirmationCard } from '../../../../components/conversation/ConfirmationCard';
import { DURATION, EASE_OUT, SHIFT } from '../../../../constants/motion';
import { Composer } from './Composer';

/** 座位视图 */
interface SeatView {
  /** 待确认的写入预览 */
  pending: ConfirmationView | null;
  /** 本条应答是否在途 */
  answering: boolean;
  /** 接受确认 */
  onConfirm(id: string): void;
  /** 拒绝确认 */
  onReject(id: string): void;
}

/** 一条接管形态 */
interface SeatBranch {
  /** 形态名 */
  name: string;
  /** 是否接管 */
  match(view: SeatView): boolean;
  /** 渲染接管内容 */
  render(view: SeatView): ReactNode;
}

/** 座位分支表，按顺序取第一个命中项 */
const SEAT_BRANCHES: SeatBranch[] = [
  {
    name: 'confirmation',
    match: view => view.pending !== null,
    render: view => {
      const { pending } = view;
      if (pending === null) return null;
      return (
        <motion.div
          className="appCardSeat"
          initial={{ opacity: 0, y: SHIFT.panel }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DURATION.slow, ease: EASE_OUT }}
        >
          <ConfirmationCard
            confirmation={pending}
            answering={view.answering}
            showActions
            onConfirm={view.onConfirm}
            onReject={view.onReject}
          />
        </motion.div>
      );
    },
  },
];

/** 输入区座位 */
export function ComposerSeat(): ReactNode {
  const actions = useActions();
  const pending = useAppSelector(state => state.stream.pending);
  const answering = useAppSelector(state => state.stream.answering);
  const sessionId = useAppSelector(state => state.stream.sessionId);

  const view: SeatView = {
    pending,
    answering: pending !== null && answering === pending.id,
    onConfirm: actions.confirm,
    onReject: actions.reject,
  };
  const branch = SEAT_BRANCHES.find(candidate => candidate.match(view));

  return (
    <div className="appSeat">
      {branch ? branch.render(view) : <Composer key={sessionId} />}
    </div>
  );
}
