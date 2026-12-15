/**
 * 提示条
 *
 * 职责：显示一次性提示、撤销入口并在数秒后清除。
 * 边界：不产生提示，提示来自 store。
 */
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, type ReactNode } from 'react';

import { DURATION, EASE_OUT, SHIFT } from '../../../../constants/motion';
import { selectNotice, useActions, useAppSelector } from '../../../../store';

/** 普通提示停留时长 */
const NOTICE_MS = 4000;
/** 带撤销入口的提示停留时长 */
const ACTION_MS = 5800;

/** 提示条 */
export function Toast(): ReactNode {
  const actions = useActions();
  const notice = useAppSelector(selectNotice);

  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(
      () => {
        actions.dismissNotice();
      },
      notice.action === undefined ? NOTICE_MS : ACTION_MS
    );
    return () => clearTimeout(timer);
  }, [notice, actions]);

  return (
    <AnimatePresence>
      {notice === null ? null : (
        <motion.div
          key={notice.text}
          className="appToast"
          role="status"
          initial={{ opacity: 0, y: SHIFT.panel, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.99 }}
          transition={{ duration: DURATION.enter, ease: EASE_OUT }}
        >
          <span className="appToastText">{notice.text}</span>
          {notice.action === undefined ? null : (
            <button
              type="button"
              className="appToastAction"
              onClick={() => {
                actions.undoNotice();
              }}
            >
              {notice.action.label}
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
