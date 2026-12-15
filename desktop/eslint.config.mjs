/**
 * 桌面壳的 ESLint 入口
 *
 * 职责：使用共享的 Electron 配置。
 * 边界：规则在 packages/eslint-config，本文件只做装配。
 */
import electron from '@bgm/eslint-config/electron';

export default electron;
