/**
 * 订阅与自动下载表单
 *
 * 职责：编辑订阅模式、下载规则，并展示规则命中的资源预览。
 * 边界：读写走操作层；只保留表单与预览这类局部状态。
 */
import { Button, Disclosure, Input, SegmentedControl, Select } from '@noir/ui';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';

import { MeIcon } from '../../../../components/icons/MeIcons';
import { useActions, useAppSelector } from '../../../../store';
import type {
  DownloadScope,
  SubscriptionDownloadRule,
  SubscriptionOptionsView,
  SubscriptionPreviewView,
  SubscriptionRelease
} from '../../../../types/protocol';
import { subtitleLabel, titleOf, type MeTile } from '../../../../utils/meLibrary';

/** 预览防抖时长 */
const PREVIEW_DELAY_MS = 280;

/** 取错误文案 */
const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : '请求失败。';

/** 表单状态 */
interface RuleForm {
  /** 字幕组 */
  group: string;
  /** 分辨率 */
  resolution: string;
  /** 字幕类型 */
  subtitle: string;
  /** 下载范围 */
  scope: DownloadScope;
  /** 起始集数 */
  start: number | '';
  /** 保存目录 */
  savePath: string;
  /** 包含关键词 */
  include: string;
  /** 排除关键词 */
  exclude: string;
}

/** 由已有订阅推出表单 */
function formOf(tile: MeTile): RuleForm {
  const config = tile.subscription?.download ?? null;
  return {
    group: config?.groupName ?? '',
    resolution: config?.resolution ?? '',
    subtitle: config?.subtitle ?? '',
    scope: config?.scope ?? 'future',
    start: config?.startEpisode ?? 1,
    savePath: config?.savePath ?? '',
    include: config?.includeKeywords ?? '',
    exclude: config?.excludeKeywords ?? ''
  };
}

/** 表单转规则 */
function ruleOf(form: RuleForm): SubscriptionDownloadRule {
  return {
    enabled: true,
    groupName: form.group === '' ? null : form.group,
    resolution: form.resolution === '' ? null : form.resolution,
    subtitle: form.subtitle === '' ? null : form.subtitle,
    scope: form.scope,
    startEpisode: form.scope === 'from' ? Math.max(1, Number(form.start)) : null,
    savePath: form.savePath.trim() === '' ? null : form.savePath.trim(),
    includeKeywords: form.include.trim(),
    excludeKeywords: form.exclude.trim()
  };
}

/** 订阅表单 */
export function MeSubscribePanel({
  tile,
  configured,
  downloadRoot,
  onDone,
  onClose,
  onOpenSettings
}: {
  tile: MeTile;
  configured: boolean;
  downloadRoot: string;
  onDone(message: string): void;
  onClose(): void;
  onOpenSettings(): void;
}): ReactNode {
  const actions = useActions();
  const busy = useAppSelector(state => state.me.busy[`rule:${tile.bgmId}`] === true);
  const fieldId = useId();
  const [auto, setAuto] = useState(tile.subscription?.download?.enabled === true);
  const [form, setForm] = useState<RuleForm>(() => formOf(tile));
  const [options, setOptions] = useState<SubscriptionOptionsView | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [preview, setPreview] = useState<SubscriptionPreviewView | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const sequence = useRef(0);
  const title = titleOf(tile);
  const rule = useMemo(() => ruleOf(form), [form]);
  const existing = tile.subscription;

  useEffect(() => {
    let cancelled = false;
    setOptionsError(null);
    void actions
      .loadSubscriptionOptions(tile.bgmId)
      .then(view => {
        if (!cancelled) setOptions(view);
      })
      .catch(failure => {
        if (!cancelled) setOptionsError(messageOf(failure));
      });
    return () => {
      cancelled = true;
    };
  }, [actions, tile.bgmId]);

  useEffect(() => {
    if (!auto) {
      setPreview(null);
      setPreviewError(null);
      return;
    }
    const ticket = sequence.current + 1;
    sequence.current = ticket;
    setPreview(null);
    setPreviewError(null);
    setPreviewBusy(true);
    const timer = setTimeout(() => {
      void actions
        .previewSubscription(tile.bgmId, rule)
        .then(view => {
          if (sequence.current !== ticket) return;
          setPreview(view);
          setPreviewError(null);
        })
        .catch(failure => {
          if (sequence.current !== ticket) return;
          setPreview(null);
          setPreviewError(messageOf(failure));
        })
        .finally(() => {
          if (sequence.current === ticket) setPreviewBusy(false);
        });
    }, PREVIEW_DELAY_MS);
    return () => {
      sequence.current += 1;
      clearTimeout(timer);
    };
  }, [actions, auto, rule, tile.bgmId]);

  const patch = (next: Partial<RuleForm>): void => {
    setForm(current => ({ ...current, ...next }));
    setError(null);
  };

  const save = async (): Promise<void> => {
    if (busy) return;
    setError(null);
    try {
      if (
        auto &&
        form.scope === 'from' &&
        (!Number.isInteger(form.start) || Number(form.start) < 1 || Number(form.start) > 9999)
      ) {
        setError('起始集数请输入 1 到 9999 的整数。');
        return;
      }
      if (existing === null) {
        await actions.addSubscription({
          bgmId: tile.bgmId,
          ...(tile.name === '' ? {} : { name: tile.name }),
          ...(tile.nameCn === '' ? {} : { nameCn: tile.nameCn }),
          image: tile.image,
          download: auto ? rule : null
        });
        onDone(auto ? '已订阅，自动下载规则已保存。' : '已订阅这部番剧。');
        return;
      }
      const result = await actions.updateSubscriptionDownload(tile.bgmId, auto ? rule : null);
      if (result.error !== null) {
        setError(result.error);
        return;
      }
      if (!auto) onDone('已切换为仅订阅资源，已有下载任务保留。');
      else if (result.added > 0) onDone(`规则已保存，新增 ${result.added} 个下载。`);
      else onDone('规则已保存，本次没有需要新增的下载。');
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const remove = async (): Promise<void> => {
    if (busy) return;
    setError(null);
    try {
      await actions.removeSubscription(tile.bgmId);
      onDone('已取消订阅，已有下载任务与本地文件都保留。');
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const defaultFolder = downloadRoot === '' ? '' : `${downloadRoot}\\${title}`;
  const matched = preview?.matched ?? 0;
  const additions = preview?.additions ?? 0;
  const skipped = preview?.skipped ?? 0;
  const firstRun = existing?.download?.initializedAt == null;
  const samples = useMemo(() => {
    const seen = new Set<string>();
    const picked: SubscriptionRelease[] = [];
    for (const release of preview?.releases ?? []) {
      const key = release.episodeNumber === null ? release.releaseId : `n:${release.episodeNumber}`;
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(release);
      if (picked.length === 3) break;
    }
    return picked;
  }, [preview]);

  return (
    <div className="meFormPanel">
      <div className="meMini">
        <span className="meMiniCover">
          {tile.image === null ? (
            <span className="meIdentFallback" aria-hidden="true">
              {title.slice(0, 1)}
            </span>
          ) : (
            <img src={tile.image} alt="" loading="lazy" />
          )}
        </span>
        <div className="meMiniText">
          <b>{title}</b>
          <small>
            {tile.latestEpisode === null ? '暂无可用集数' : `已发布至第 ${tile.latestEpisode} 集`}
          </small>
        </div>
      </div>

      {confirming ? (
        <div className="meConfirm">
          <p>停止追踪《{title}》的新资源？已有下载任务和本地文件都会保留。</p>
          <div className="meConfirmActions">
            <Button
              type="button"
              className="mePlain"
              onClick={() => {
                setConfirming(false);
              }}
            >
              保留订阅
            </Button>
            <button
              type="button"
              className="meDangerBtn"
              disabled={busy}
              onClick={() => {
                void remove();
              }}
            >
              取消订阅
            </button>
          </div>
        </div>
      ) : (
        <>
          <SegmentedControl
            label="订阅方式"
            items={[
              { value: 'manual', label: '仅订阅资源' },
              { value: 'auto', label: '自动下载' }
            ]}
            value={auto ? 'auto' : 'manual'}
            onValueChange={next => {
              setAuto(next === 'auto');
              setError(null);
            }}
          />

          {!auto ? (
            <p className="meNote">
              新资源会出现在订阅里，你可以随时挑版本手动下载；不会自动向 qBittorrent 提交任务。
            </p>
          ) : null}
          <div className={`meAuto${auto ? ' meAutoOpen' : ''}`} aria-hidden={!auto} inert={!auto}>
            <div>
              {auto && !configured ? (
                <p className="meInlineError" data-tone="warn">
                  <MeIcon name="alert" size={14} />
                  qBittorrent 还没有配置，自动下载暂时不会执行。
                  <Button
                    variant="ghost"
                    type="button"
                    className="meLinkBtn"
                    onClick={onOpenSettings}
                  >
                    去配置
                  </Button>
                </p>
              ) : null}
              <div className="mePair">
                <label className="meField" htmlFor={fieldId + '-1'}>
                  字幕组
                  <Select
                    id={fieldId + '-1'}
                    className="meChoice"
                    aria-label="字幕组"
                    value={form.group}
                    onChange={event => {
                      patch({ group: event.target.value });
                    }}
                    options={[
                      { value: '', label: '不限字幕组' },
                      ...(options?.groups ?? []).map(item => ({
                        value: item.name,
                        label: item.name + '（' + item.count + '）'
                      }))
                    ]}
                  />
                </label>
                <label className="meField" htmlFor={fieldId + '-2'}>
                  分辨率
                  <Select
                    id={fieldId + '-2'}
                    className="meChoice"
                    aria-label="分辨率"
                    value={form.resolution}
                    onChange={event => {
                      patch({ resolution: event.target.value });
                    }}
                    options={[
                      { value: '', label: '不限分辨率' },
                      ...(options?.resolutions ?? []).map(item => ({ value: item, label: item }))
                    ]}
                  />
                </label>
              </div>
              <div className="mePair">
                <label className="meField" htmlFor={fieldId + '-3'}>
                  字幕类型
                  <Select
                    id={fieldId + '-3'}
                    className="meChoice"
                    aria-label="字幕"
                    value={form.subtitle}
                    onChange={event => {
                      patch({ subtitle: event.target.value });
                    }}
                    options={[
                      { value: '', label: '不限字幕' },
                      ...(options?.subtitles ?? []).map(item => ({
                        value: item,
                        label: subtitleLabel(item)
                      }))
                    ]}
                  />
                </label>
                <label className="meField" htmlFor={fieldId + '-4'}>
                  保存目录
                  <Input
                    id={fieldId + '-4'}
                    className="meInput"
                    value={form.savePath}
                    spellCheck={false}
                    placeholder={defaultFolder === '' ? '默认按番剧名称生成' : defaultFolder}
                    onChange={event => {
                      patch({ savePath: event.target.value });
                    }}
                  />
                </label>
              </div>
              <div className="meRange" role="radiogroup" aria-label="下载范围">
                <b>下载范围</b>
                {(
                  [
                    ['future', '仅下载今后发布的新集'],
                    ['latest', '下载当前最新一集及后续更新'],
                    ['from', '从指定集数开始']
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} data-on={form.scope === value}>
                    <input
                      type="radio"
                      name={`scope-${tile.bgmId}`}
                      checked={form.scope === value}
                      onChange={() => {
                        patch({ scope: value });
                      }}
                    />
                    {label}
                  </label>
                ))}
                {form.scope !== 'from' ? null : (
                  <label className="meStartField" htmlFor={fieldId + '-5'}>
                    起始集数
                    <Input
                      id={fieldId + '-5'}
                      className="meInput"
                      type="number"
                      min={1}
                      max={9999}
                      value={form.start}
                      onChange={event => {
                        patch({
                          start: event.target.value === '' ? '' : Number(event.target.value)
                        });
                      }}
                    />
                  </label>
                )}
              </div>
              <Disclosure
                className="meDetails"
                label="关键词筛选"
                defaultOpen={form.include !== '' || form.exclude !== ''}
              >
                <div className="mePair">
                  <label className="meField" htmlFor={fieldId + '-6'}>
                    包含关键词
                    <Input
                      id={fieldId + '-6'}
                      className="meInput"
                      value={form.include}
                      spellCheck={false}
                      placeholder="例如 HEVC，空格分隔"
                      onChange={event => {
                        patch({ include: event.target.value });
                      }}
                    />
                  </label>
                  <label className="meField" htmlFor={fieldId + '-7'}>
                    排除关键词
                    <Input
                      id={fieldId + '-7'}
                      className="meInput"
                      value={form.exclude}
                      spellCheck={false}
                      placeholder="例如 合集、SP"
                      onChange={event => {
                        patch({ exclude: event.target.value });
                      }}
                    />
                  </label>
                </div>
              </Disclosure>
              <div className="mePreview" aria-live="polite">
                <div className="mePreviewHead">
                  <b>匹配预览</b>
                  <span data-busy={previewBusy}>
                    {previewBusy ? '匹配中…' : `匹配 ${matched} 条`}
                  </span>
                </div>
                {previewError === null ? null : <p className="meInlineError">{previewError}</p>}
                {preview === null ? (
                  <p className="meNote">调整规则后会实时显示命中的资源。</p>
                ) : (
                  <>
                    <p className="meNote">
                      {form.scope === 'future'
                        ? `从下一次更新开始，本次不会补下载已发布的 ${matched} 集。`
                        : form.scope === 'latest' && firstRun
                          ? `首次保存只下载最新一集，之后按新集追更。`
                          : additions === 0
                            ? '本次没有需要新增的任务。'
                            : `本次将新增 ${additions} 个下载，已存在的任务自动跳过。`}
                      {skipped > 0 && form.scope !== 'future'
                        ? `（${skipped} 条已在队列或已下载）`
                        : ''}
                    </p>
                    {samples.map(release => (
                      <small className="mePreviewRow" key={release.releaseId}>
                        {release.episodeNumber === null
                          ? '集数未知'
                          : `第 ${release.episodeNumber} 集`}{' '}
                        · {release.groupName ?? '未知字幕组'} · {release.resolution ?? '未知清晰度'}{' '}
                        · {subtitleLabel(release.subtitle)}
                      </small>
                    ))}
                    {preview.truncated ? (
                      <small className="mePreviewMore">只展示最近 12 条命中资源。</small>
                    ) : null}
                  </>
                )}
              </div>
              <p className="meNote">
                AniBT 每个字幕组只返回最近 30
                条，更早的旧集会需要手动下载；无法可靠识别集数的合集与特别篇不会自动下载。
              </p>
            </div>
          </div>
          {optionsError === null ? null : (
            <p className="meInlineError">
              <MeIcon name="alert" size={14} />
              资源选项读取失败：{optionsError}
            </p>
          )}
          {error === null ? null : (
            <p className="meInlineError">
              <MeIcon name="alert" size={14} />
              {error}
            </p>
          )}
        </>
      )}

      <div className="meFormFoot">
        {existing === null || confirming ? null : (
          <button
            type="button"
            className="meDangerText"
            disabled={busy}
            onClick={() => {
              setConfirming(true);
            }}
          >
            取消订阅
          </button>
        )}
        <div className="meFormButtons">
          {confirming ? null : (
            <Button type="button" className="mePlain" onClick={onClose}>
              返回
            </Button>
          )}
          {confirming ? null : (
            <Button
              variant="primary"
              loading={busy}
              type="button"
              className="mePrimary"
              disabled={busy}
              onClick={() => {
                void save();
              }}
            >
              {busy
                ? '保存中…'
                : existing === null
                  ? auto
                    ? '订阅并检查'
                    : '订阅'
                  : auto
                    ? '保存并检查'
                    : '保存'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
