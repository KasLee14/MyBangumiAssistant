/**
 * 凭据来源文案
 *
 * 职责：把凭据来源映射成中文说明。
 * 边界：不判断来源，来源由宿主下发。
 */
import type { ProviderOptionView } from '../../../types/protocol';

/** 凭据来源文案 */
export const AUTH_LABEL: Record<ProviderOptionView['authSource'], string> = {
  runtime: '本次运行已填入',
  environment: '来自环境变量',
  stored: '已保存在本机',
  none: '尚未配置',
};
