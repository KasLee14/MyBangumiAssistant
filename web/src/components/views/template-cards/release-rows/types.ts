/**
 * 资源卡模板类型
 *
 * 职责：定义资源行、任务状态与模板入参的形状。
 * 边界：只描述展示字段，不引用工具结果载荷。
 */

/** 资源行的一条展示数据 */
export interface ReleaseRowItem {
  /** 资源 ID，用于任务与回调配对 */
  id: string;
  /** 资源完整标题，悬停可见 */
  title: string;
  /** 字幕组名 */
  groupName: string;
  /** 分辨率 */
  resolution: string | null;
  /** 字幕语言 */
  language: string | null;
  /** 容器格式 */
  format: string | null;
  /** 体积文案 */
  size: string | null;
  /** 相对时间文案 */
  time: string | null;
  /** 集数文案；多集列表按行显示 */
  episode: string | null;
  /** 磁力链接；没有时不能复制 */
  magnet: string | null;
  /** 是否命中用户偏好 */
  preferred: boolean;
}

/** 任务状态 */
export type ReleaseTaskState = 'submitted' | 'downloading' | 'paused' | 'failed' | 'completed';

/** 一条资源的任务视图 */
export interface ReleaseTaskView {
  /** 任务状态 */
  state: ReleaseTaskState;
  /** 进度 0–1 */
  progress: number | null;
  /** 状态文案 */
  label: string;
  /** 失败或操作错误 */
  error: string | null;
}

/** 资源卡入参 */
export interface ReleaseRowsTemplateProps {
  /** 作品标题 */
  title: string;
  /** 集数文案；不限定集数时为 null */
  episode: string | null;
  /** 资源行，已按偏好与时间排好序 */
  items: readonly ReleaseRowItem[];
  /** 版本总数 */
  totalVersions: number;
  /** 初始可见行数，默认 2 */
  initialVisible?: number;
  /** 每条资源的任务状态 */
  tasks?: Readonly<Record<string, ReleaseTaskView>>;
  /** 行内操作失败文案 */
  rowErrors?: Readonly<Record<string, string>>;
  /** 正在处理中的资源 ID */
  busyIds?: ReadonlySet<string>;
  /** 是否已订阅 */
  subscribed?: boolean;
  /** 订阅按钮忙碌 */
  subscribing?: boolean;
  /** 顶部说明或空结果原因 */
  message?: string | null;
  /** 在线播放回调 */
  onPlay?: (() => void) | undefined;
  /** 订阅回调 */
  onSubscribe?: (() => void) | undefined;
  /** 复制磁力回调 */
  onCopy?: ((item: ReleaseRowItem) => void) | undefined;
  /** 本地播放回调 */
  onLocalPlay?: ((id: string) => void) | undefined;
  /** 提交下载回调 */
  onDownload?: ((item: ReleaseRowItem) => void) | undefined;
  /** 暂停任务回调 */
  onPause?: ((id: string) => void) | undefined;
  /** 继续任务回调 */
  onResume?: ((id: string) => void) | undefined;
  /** 重试任务回调 */
  onRetry?: ((id: string) => void) | undefined;
}
