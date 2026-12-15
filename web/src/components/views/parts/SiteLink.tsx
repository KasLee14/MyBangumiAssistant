/**
 * 视图站点外链
 *
 * 职责：按结果种类取跨端契约的回链模板，渲染底部外链行。
 * 边界：只拼地址与校验协议，不判断页面是否可达。
 */
import type { ReactNode } from 'react';

import type { ToolResultKind } from '@bgm/contract';
import { renderSiteUrl, RESULT_SPECS } from '@bgm/contract';

/** 站点外链入参 */
export interface SiteLinkProps {
  /** 工具结果载荷 */
  data: unknown;
  /** 链接文案 */
  label?: string | null | undefined;
}

/** 缺省外链文案 */
const DEFAULT_LABEL = '在 Bangumi 打开 ↗';

/** 判断是否为普通对象 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 取非空文本 */
function textOf(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** 取对象里的 url 文本 */
function urlOf(value: unknown): string | null {
  if (!isRecord(value)) return null;
  return textOf(value.url);
}

/** 契约没有可用模板时，退回条目自身 url */
function fallbackUrl(data: Record<string, unknown>): string {
  const inner = data.data;
  const innerUrl = urlOf(inner);
  if (innerUrl !== null) return innerUrl;
  if (Array.isArray(inner)) {
    const firstUrl = urlOf(inner[0]);
    if (firstUrl !== null) return firstUrl;
  }
  if (Array.isArray(data.days)) {
    for (const day of data.days) {
      if (!isRecord(day) || !Array.isArray(day.subjects)) continue;
      const dayUrl = urlOf(day.subjects[0]);
      if (dayUrl !== null) return dayUrl;
    }
  }
  return '';
}

/** 按结果种类取站点子页，拿不到返回空串 */
export function siteUrlOf(data: unknown): string {
  if (!isRecord(data)) return '';
  const kind = textOf(data.kind);
  if (kind !== null && kind in RESULT_SPECS) {
    const url = renderSiteUrl(RESULT_SPECS[kind as ToolResultKind].site, data);
    if (url !== '') return url;
  }
  return fallbackUrl(data);
}

/** 站点外链：拼不出地址时返回 null */
export function SiteLink({ data, label }: SiteLinkProps): ReactNode {
  const url = siteUrlOf(data);
  if (!/^https?:\/\//i.test(url)) return null;
  const text = label === null || label === undefined || label === '' ? DEFAULT_LABEL : label;
  return (
    <p className="vSrcRow">
      <a className="vSrc" href={url} target="_blank" rel="noreferrer">
        {text}
      </a>
    </p>
  );
}

/** 模板底部外链入参 */
export interface ViewFooter {
  /** 工具结果载荷 */
  data: unknown;
  /** 外链文案，缺省用站点默认 */
  label?: string | null | undefined;
}

/** 模板底部外链：没传就不渲染 */
export function SiteFooter({ footer }: { footer?: ViewFooter | undefined }): ReactNode {
  if (footer === undefined) return null;
  return <SiteLink data={footer.data} label={footer.label} />;
}
