/**
 * 提示条
 *
 * 职责：显示一次性提示并在数秒后自动清除。
 * 边界：不产生提示，提示来自 store。
 */
import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useActions, useAppSelector } from '../../../../store/hooks';
import { selectNotice } from '../../../../store/selectors';
import { DURATION, EASE_OUT, SHIFT } from '../../../../constants/motion';

/** 提示停留时长 */
const NOTICE_MS = 4000;

/** 提示条 */
export function Toast(): ReactNode {
  const actions = useActions();
  const notice = useAppSelector(selectNotice);

  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => { actions.dismissNotice(); }, NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, actions]);

  return (
    <AnimatePresence>
      {notice ? (
        <motion.div
          className="appGlass appToast"
          role="status"
          initial={{ opacity: 0, y: SHIFT.panel, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: SHIFT.panel, scale: 0.98 }}
          transition={{ duration: DURATION.base, ease: EASE_OUT }}
        >
          {notice}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
