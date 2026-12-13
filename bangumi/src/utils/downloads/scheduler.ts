/**
 * 自动检查调度
 *
 * 职责：按设置启动启动检查与定时检查，关闭时清理。
 * 边界：只排期；检查内容与并发控制由 service 负责。
 */
import type { DownloadSettings } from '../qbittorrent/index.js';

/** 启动检查延迟，等宿主与窗口就绪 */
const STARTUP_DELAY_MS = 15_000;

/** 调度器入参 */
export interface SchedulerOptions {
  /** 读当前设置 */
  readSettings(): DownloadSettings;
  /** 跑一轮自动检查 */
  run(): Promise<void>;
}

/** 自动检查调度器 */
export class DownloadScheduler {
  private bootTimer: ReturnType<typeof setTimeout> | null = null;
  private intervalTimer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private options: SchedulerOptions | null = null;

  /** 启动或重启；关闭定时检查时只清理旧定时器 */
  start(options: SchedulerOptions): void {
    this.stop();
    this.options = options;
    const settings = options.readSettings();
    if (!settings.autoCheckEnabled) return;
    if (settings.checkOnStartup) {
      this.bootTimer = setTimeout(() => {
        this.bootTimer = null;
        void this.fire();
      }, STARTUP_DELAY_MS);
      this.bootTimer.unref?.();
    }
    this.intervalTimer = setInterval(
      () => void this.fire(),
      settings.checkIntervalMinutes * 60_000
    );
    this.intervalTimer.unref?.();
  }

  /** 清理全部定时器 */
  stop(): void {
    if (this.bootTimer !== null) clearTimeout(this.bootTimer);
    if (this.intervalTimer !== null) clearInterval(this.intervalTimer);
    this.bootTimer = null;
    this.intervalTimer = null;
  }

  /** 立即跑一轮；上一轮没结束时跳过 */
  private async fire(): Promise<void> {
    if (this.running || this.options === null) return;
    this.running = true;
    try {
      await this.options.run();
    } catch {
      /* 单轮失败等下一轮 */
    } finally {
      this.running = false;
    }
  }
}
