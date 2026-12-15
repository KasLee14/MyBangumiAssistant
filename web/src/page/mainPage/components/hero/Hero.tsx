/**
 * 首屏引导
 *
 * 职责：渲染标题、能力说明与设置入口。
 * 边界：不读 store，打开设置由调用方处理。
 */
import { motion } from 'motion/react';
import type { ReactNode } from 'react';

import { DURATION, EASE_OUT, SHIFT } from '../../../../constants/motion';
import { GearIcon } from '../shell/icons';
import { WordReveal } from './WordReveal';

/** 入参 */
export interface HeroProps {
  /** 打开设置弹窗 */
  onOpenSettings?: (() => void) | undefined;
}

/** 首屏引导 */
export function Hero({ onOpenSettings }: HeroProps): ReactNode {
  return (
    <div className="appHero">
      <WordReveal text="Bangumi 助手" className="appHeroHeadline" />
      <motion.p
        className="appHeroHint"
        initial={{ opacity: 0, y: SHIFT.row }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.slow, ease: EASE_OUT, delay: 0.18 }}
      >
        关于 Bangumi，你想了解什么？用自然语言查询作品、角色、评论与用户的公开收藏
      </motion.p>
      {onOpenSettings === undefined ? null : (
        <motion.button
          type="button"
          className="appHeroSettings"
          initial={{ opacity: 0, y: SHIFT.row }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DURATION.slow, ease: EASE_OUT, delay: 0.26 }}
          onClick={onOpenSettings}
        >
          <GearIcon />
          设置 · 模型与密钥
        </motion.button>
      )}
    </div>
  );
}
