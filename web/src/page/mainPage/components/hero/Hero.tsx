/**
 * 首屏引导
 *
 * 职责：渲染标题、能力说明、设置入口与示例。
 * 边界：不读 store，点击结果由调用方处理。
 */
import { motion } from 'motion/react';
import type { ReactNode } from 'react';

import { DURATION, EASE_OUT, SHIFT } from '../../../../constants/motion';
import { rememberSendOrigin } from '../../../../utils/sendOrigin';
import { GearIcon } from '../shell/icons';
import { WordReveal } from './WordReveal';

/** 示例文案 */
const SAMPLES: readonly string[] = [
  '找几部百合标签、评分 8 分以上的动画',
  '这季新番里有哪些值得追的动画',
  '《葬送的芙莉莲》的关联作品和制作人员有哪些'
];

/** 入参 */
export interface HeroProps {
  /** 当前会话 id，记起点用 */
  sessionId?: string;
  /** 点示例时直接发送 */
  onPick?: ((text: string) => void) | undefined;
  /** 打开设置弹窗 */
  onOpenSettings?: (() => void) | undefined;
}

/** 首屏引导 */
export function Hero({ sessionId, onPick, onOpenSettings }: HeroProps): ReactNode {
  return (
    <div className="appHero">
      <WordReveal text="Bangumi 助手" className="appHeroHeadline" />
      <motion.p
        className="appHeroHint"
        initial={{ opacity: 0, y: SHIFT.row }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.slow, ease: EASE_OUT, delay: 0.18 }}
      >
        用自然语言查询作品、角色、章节、评论与用户的公开收藏；只读匿名，不改动任何账户数据。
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
      {onPick === undefined ? null : (
        <motion.div
          className="appHeroSamples"
          initial={{ opacity: 0, y: SHIFT.row }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DURATION.slow, ease: EASE_OUT, delay: 0.34 }}
        >
          {SAMPLES.map(sample => (
            <button
              key={sample}
              type="button"
              data-prepare-turn=""
              className="appGlass appHeroSample"
              onClick={event => {
                const rect = event.currentTarget.getBoundingClientRect();
                rememberSendOrigin({
                  sessionId: sessionId ?? '',
                  text: sample,
                  x: rect.left + 14,
                  y: rect.top + rect.height / 2,
                  clicked: true
                });
                onPick(sample);
              }}
            >
              {sample}
            </button>
          ))}
        </motion.div>
      )}
    </div>
  );
}
