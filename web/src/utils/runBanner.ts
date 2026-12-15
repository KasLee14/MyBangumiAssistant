/**
 * 运行中的梗文案
 *
 * 职责：按轮次起始时刻取一条固定的梗文案。
 * 边界：不做展示，渲染在运行状态行。
 */

/** 运行中的梗文案表 */
const RUN_BANNERS = [
  '正在领域展开',
  '正在献出心脏',
  '正在召唤英灵',
  '正在签订契约',
  '正在释放爆裂魔法'
] as const;

/** 按起始时刻取一条梗，同一轮内稳定 */
export function runBannerFor(startedAt: number): string {
  const index = Math.abs(Math.floor(startedAt / 1000)) % RUN_BANNERS.length;
  return RUN_BANNERS[index] ?? RUN_BANNERS[0];
}
