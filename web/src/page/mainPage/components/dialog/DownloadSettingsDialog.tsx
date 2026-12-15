/**
 * 下载设置弹窗
 *
 * 职责：填写 qBittorrent 连接、下载目录与自动检查配置。
 * 边界：不直接发请求，保存与测试走操作层。
 */
import { useEffect, useState, type ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { useActions, useAppSelector } from '../../../../store';
import type {
  DownloadConnectionView,
  DownloadSettingsPayload,
  DownloadsView
} from '../../../../types/protocol';
import { Modal } from './Modal';
import { SecretInput } from './SecretInput';
import { SettingToggle } from './SettingList';

import './DownloadSettings.css';

/** 表单空值 */
const EMPTY_FORM: DownloadSettingsPayload = {
  baseUrl: 'http://127.0.0.1:8080',
  username: 'admin',
  downloadRoot: '',
  category: 'Bangumi',
  autoCheckEnabled: true,
  checkIntervalMinutes: 30,
  checkOnStartup: true
};

/** 连接状态 label */
const CONNECTION_LABEL: Record<DownloadConnectionView['state'], string> = {
  connected: '已连接',
  failed: '连接失败',
  unknown: '未检测'
};

/** 未检测过的连接状态 */
const UNKNOWN_CONNECTION: DownloadConnectionView = {
  state: 'unknown',
  version: null,
  message: null,
  checkedAt: null
};

/** 已读设置转表单 */
function formOf(view: DownloadsView | null): DownloadSettingsPayload {
  if (view === null) return EMPTY_FORM;
  const settings = view.settings;
  return {
    baseUrl: settings.baseUrl,
    username: settings.username,
    downloadRoot: settings.downloadRoot,
    category: settings.category,
    autoCheckEnabled: settings.autoCheckEnabled,
    checkIntervalMinutes: settings.checkIntervalMinutes,
    checkOnStartup: settings.checkOnStartup
  };
}

/** 取错误的文案 */
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : '请求失败。';

/** 骨架里的一格输入 */
function SkeletonField({ label }: { label: string }): ReactNode {
  return (
    <div className="dlgField">
      <label>{label}</label>
      <div className="dlgInput dlgSkeletonInput" aria-hidden="true" />
    </div>
  );
}

/** 骨架里的一个开关 */
function SkeletonToggle({ name, description }: { name: string; description: string }): ReactNode {
  return (
    <div className="settingCard settingToggle">
      <span className="settingToggleText">
        <span className="settingCardName">{name}</span>
        <span className="settingToggleDesc">{description}</span>
      </span>
      <span className="settingSwitch" data-on="true" aria-hidden="true">
        <span className="settingSwitchKnob" />
      </span>
    </div>
  );
}

/** 下载设置骨架：与真实表单同结构同尺寸 */
function DownloadSettingsSkeleton({
  error,
  onClose,
  onRetry
}: {
  error: string | null;
  onClose(): void;
  onRetry(): void;
}): ReactNode {
  return (
    <Modal
      title="下载设置"
      className="dlgDownload dlgSkeleton"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="dlgBtn dlgBtnGhost" disabled>
            测试连接
          </button>
          <div className="dlgActions dlgActionsEnd">
            <button type="button" className="dlgBtn dlgBtnPrimary" disabled>
              保存
            </button>
          </div>
        </>
      }
    >
      <span className="dlgSkeletonStatus" role="status">
        正在读取下载设置
      </span>
      <div className="dlgConn" data-state="unknown">
        <MeIcon name="server" size={15} />
        <span>本机 qBittorrent</span>
        <b>连接状态</b>
      </div>
      <div className="dlgFields">
        <SkeletonField label="qBittorrent Web UI 地址" />
        <div className="dlgPair">
          <SkeletonField label="用户名" />
          <SkeletonField label="密码" />
        </div>
        <div className="dlgPair">
          <SkeletonField label="下载根目录" />
          <SkeletonField label="下载分类" />
        </div>
        <SkeletonField label="自动检查间隔（分钟）" />
      </div>
      <div className="dlgSwitchStack">
        <SkeletonToggle name="定时检查新集" description="每 30 分钟检查一次开启自动下载的订阅" />
        <SkeletonToggle name="启动时检查一次" description="宿主启动约 15 秒后检查一轮" />
      </div>
      <p className="dlgHint">
        密码只保存在宿主本机（Windows 下用 DPAPI 加密），不会回传到页面或写进订阅文件。
        首期只支持本机 qBittorrent。
      </p>
      {error === null ? null : (
        <div className="dlgRetry" role="alert">
          <p className="modalError">{error}</p>
          <button type="button" className="dlgBtn dlgBtnGhost" onClick={onRetry}>
            重试
          </button>
        </div>
      )}
    </Modal>
  );
}

/** 下载设置弹窗 */
export function DownloadSettingsDialog(): ReactNode {
  const actions = useActions();
  const view = useAppSelector(state => state.me.downloads);
  const loadError = useAppSelector(state => state.me.downloadsError);
  const [form, setForm] = useState<DownloadSettingsPayload>(() => formOf(view));
  const [password, setPassword] = useState('');
  const [loaded, setLoaded] = useState(view !== null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<DownloadConnectionView>(
    view?.settings.connection ?? UNKNOWN_CONNECTION
  );

  useEffect(() => {
    if (loaded || view === null) return;
    setForm(formOf(view));
    setConnection(view.settings.connection);
    setLoaded(true);
  }, [loaded, view]);

  const resetConnection = (): void => {
    setConnection({ state: 'unknown', version: null, message: null, checkedAt: null });
  };

  const payload = (): DownloadSettingsPayload => ({
    ...form,
    ...(password === '' ? {} : { password })
  });

  const update = (patch: Partial<DownloadSettingsPayload>): void => {
    if (patch.baseUrl !== undefined || patch.username !== undefined) resetConnection();
    setForm(current => ({ ...current, ...patch }));
    setError(null);
  };

  const test = async (): Promise<void> => {
    setTesting(true);
    setError(null);
    try {
      const result = await actions.testDownloadConnection(payload());
      setConnection(result);
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setTesting(false);
    }
  };

  const save = async (): Promise<void> => {
    setSaving(true);
    setError(null);
    try {
      const saved = await actions.saveDownloadSettings(payload());
      setConnection(saved.connection);
      actions.closeSettings();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setSaving(false);
    }
  };

  const busy = testing || saving;
  if (!loaded)
    return (
      <DownloadSettingsSkeleton
        error={loadError}
        onClose={actions.closeSettings}
        onRetry={() => {
          void actions.loadDownloads();
        }}
      />
    );
  const state = connection.state;
  const label = testing
    ? '正在连接…'
    : state === 'connected'
      ? `已连接${connection.version === null ? '' : ` qBittorrent ${connection.version}`}`
      : state === 'failed'
        ? (connection.message ?? '连接失败，请检查地址与端口。')
        : '还没有检测过连接';
  const masked = view?.settings.passwordSet === true;

  return (
    <Modal
      title="下载设置"
      className="dlgDownload"
      onClose={actions.closeSettings}
      footer={
        <>
          <button
            type="button"
            className="dlgBtn dlgBtnGhost"
            disabled={busy}
            onClick={() => void test()}
          >
            {testing ? '检查中…' : '测试连接'}
          </button>
          <div className="dlgActions dlgActionsEnd">
            <button
              type="button"
              className="dlgBtn dlgBtnPrimary"
              disabled={busy}
              onClick={() => void save()}
            >
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </>
      }
    >
      <div className="dlgConn" data-state={testing ? 'testing' : state}>
        <MeIcon name="server" size={15} />
        <span>本机 qBittorrent</span>
        <b>{CONNECTION_LABEL[testing ? 'unknown' : state]}</b>
      </div>
      {testing || state === 'failed' ? (
        <p className="dlgConnNote" data-state={state}>
          {label}
        </p>
      ) : null}
      <div className="dlgFields" inert={busy}>
        <div className="dlgField">
          <label htmlFor="download-url">qBittorrent Web UI 地址</label>
          <input
            id="download-url"
            className="dlgInput"
            value={form.baseUrl}
            spellCheck={false}
            placeholder="http://127.0.0.1:8080"
            onChange={event => update({ baseUrl: event.target.value })}
          />
        </div>
        <div className="dlgPair">
          <div className="dlgField">
            <label htmlFor="download-username">用户名</label>
            <input
              id="download-username"
              className="dlgInput"
              value={form.username}
              spellCheck={false}
              autoComplete="off"
              onChange={event => update({ username: event.target.value })}
            />
          </div>
          <div className="dlgField">
            <label htmlFor="download-password">密码</label>
            <SecretInput
              id="download-password"
              value={password}
              placeholder={masked ? '已保存，留空表示不修改' : 'qBittorrent 密码'}
              onChange={value => {
                resetConnection();
                setPassword(value);
                setError(null);
              }}
            />
          </div>
        </div>
        <div className="dlgPair">
          <div className="dlgField">
            <label htmlFor="download-root">下载根目录</label>
            <input
              id="download-root"
              className="dlgInput"
              value={form.downloadRoot}
              spellCheck={false}
              placeholder="D:\Anime"
              onChange={event => update({ downloadRoot: event.target.value })}
            />
          </div>
          <div className="dlgField">
            <label htmlFor="download-category">下载分类</label>
            <input
              id="download-category"
              className="dlgInput"
              value={form.category}
              spellCheck={false}
              placeholder="Bangumi"
              onChange={event => update({ category: event.target.value })}
            />
          </div>
        </div>
        <div className="dlgField">
          <label htmlFor="download-interval">自动检查间隔（分钟）</label>
          <input
            id="download-interval"
            className="dlgInput"
            type="number"
            min={5}
            max={1440}
            value={form.checkIntervalMinutes}
            onChange={event => update({ checkIntervalMinutes: Number(event.target.value) || 30 })}
          />
        </div>
      </div>
      <div className="dlgSwitchStack" inert={busy}>
        <SettingToggle
          name="定时检查新集"
          description={
            form.autoCheckEnabled
              ? `每 ${form.checkIntervalMinutes} 分钟检查一次开启自动下载的订阅`
              : '已关闭；手动刷新与立即检查仍会执行'
          }
          checked={form.autoCheckEnabled}
          onToggle={() => update({ autoCheckEnabled: !form.autoCheckEnabled })}
        />
        <SettingToggle
          name="启动时检查一次"
          description={form.checkOnStartup ? '宿主启动约 15 秒后检查一轮' : '启动时不做自动检查'}
          checked={form.checkOnStartup}
          onToggle={() => update({ checkOnStartup: !form.checkOnStartup })}
        />
      </div>
      <p className="dlgHint">
        密码只保存在宿主本机（Windows 下用 DPAPI 加密），不会回传到页面或写进订阅文件。
        首期只支持本机 qBittorrent。
      </p>
      {error === null ? null : <p className="modalError">{error}</p>}
    </Modal>
  );
}
