/**
 * 首屏引导
 *
 * 职责：渲染标题、能力说明、设置入口与示例。
 * 边界：不读 store，点击结果由调用方处理。
 */
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { BlurText } from '../../../../components/motion/vendor/BlurText';
import { DURATION, EASE_OUT, SHIFT } from '../../../../constants/motion';
import { GearIcon } from '../shell/icons';

/** 示例文案 */
const SAMPLES: readonly string[] = [
  '找几部百合标签、评分 8 分以上的动画',
  '把《雨夜之月》标记为看过',
  '我最近标记完成的动画有哪些',
];

/** 入参 */
export interface HeroProps {
  /** 点示例时填入输入框 */
  onPick?: ((text: string) => void) | undefined;
  /** 打开设置弹窗 */
  onOpenSettings?: (() => void) | undefined;
}

/** 首屏引导 */
export function Hero({ onPick, onOpenSettings }: HeroProps): ReactNode {
  return (
    <div className="appHero">
      <BlurText
        text="Bangumi 助手"
        className="appHeroHeadline"
        animateBy="words"
        direction="top"
        delay={40}
        stepDuration={0.35}
      />
      <motion.p
        className="appHeroHint"
        initial={{ opacity: 0, y: SHIFT.row }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.slow, ease: EASE_OUT, delay: 0.18 }}
      >
        用自然语言查询作品、管理收藏与更新观看或阅读进度；写入前会先给出预览并等待确认。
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
          设置 · 模型 / 代理 / 登录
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
              className="appGlass appHeroSample"
              onClick={() => { onPick(sample); }}
            >
              {sample}
            </button>
          ))}
        </motion.div>
      )}
    </div>
  );
}
