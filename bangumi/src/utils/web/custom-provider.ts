/**
 * 自定义模型提供方
 *
 * 职责：校验中转站输入、从主机名派生 id、读写 Pi 的 models.json。
 * 边界：不碰运行时、凭据与目录；只产出配置并抛 AppError。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { AppError } from '../error/index.js';

/** models.json 的顶层结构；只声明本模块要动到的部分。 */
export interface ModelsConfigFile {
  providers: Record<string, unknown>;
}

/** 派生的提供方定义：只写 OpenAI 兼容必需的三项。 */
export interface CustomProviderDefinition {
  baseUrl: string;
  api: 'openai-completions';
  models: { id: string }[];
}

/** 模型名数量与单条长度的上限 */
const MAX_MODELS = 50;
const MAX_MODEL_ID = 200;

/** 校验 Base URL：只接受 http(s)、不带凭据，返回去掉结尾斜杠的地址。 */
export function normalizeBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new AppError(
      'INVALID_BASE_URL',
      'Base URL 不是合法地址，例：https://relay.example.com/v1。'
    );
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError('INVALID_BASE_URL', 'Base URL 只支持 http 或 https。');
  }
  if (url.username !== '' || url.password !== '') {
    throw new AppError('INVALID_BASE_URL', 'Base URL 不能带用户名或密码。');
  }
  const text = url.toString().replace(/\/+$/u, '');
  if (text.length > 2048) throw new AppError('INVALID_BASE_URL', 'Base URL 太长。');
  return text;
}

/** 规范化模型清单：去空白、去重，并检查数量与单条长度。 */
export function normalizeModels(input: readonly string[]): string[] {
  const models = new Set<string>();
  for (const raw of input) {
    const id = raw.trim();
    if (id === '') continue;
    if (id.length > MAX_MODEL_ID) {
      throw new AppError('INVALID_MODEL_ID', `模型名太长：${id.slice(0, 40)}…`);
    }
    models.add(id);
  }
  if (models.size === 0) throw new AppError('INVALID_MODEL_ID', '至少填写一个模型名。');
  if (models.size > MAX_MODELS)
    throw new AppError('INVALID_MODEL_ID', `模型名最多 ${MAX_MODELS} 个。`);
  return [...models];
}

/** 从主机名派生提供方 id；与已有 id 冲突时依次加序号。 */
export function providerIdFrom(baseUrl: string, taken: ReadonlySet<string>): string {
  const host = new URL(baseUrl).hostname;
  const base =
    host
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '-')
      .replace(/^-+|-+$/gu, '')
      .slice(0, 32) || 'relay';
  if (!taken.has(base)) return base;
  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base}-${index}`;
    if (!taken.has(candidate)) return candidate;
  }
  throw new AppError('PROVIDER_ID_EXHAUSTED', '同名提供方太多，请换一个 Base URL。');
}

/** 读 models.json；不存在视为空配置，格式错误直接拒绝、不改原文件。 */
export function readModelsConfig(path: string): ModelsConfigFile {
  if (!existsSync(path)) return { providers: {} };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf-8'));
  } catch {
    throw new AppError(
      'MODELS_JSON_INVALID',
      `models.json 不是标准 JSON（可能含注释或格式错误），请先手动整理：${path}`
    );
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new AppError('MODELS_JSON_INVALID', 'models.json 的顶层必须是对象。');
  }
  const record = parsed as Record<string, unknown>;
  const providers = record.providers;
  if (
    providers !== undefined &&
    (typeof providers !== 'object' || providers === null || Array.isArray(providers))
  ) {
    throw new AppError('MODELS_JSON_INVALID', 'models.json 的 providers 必须是对象。');
  }
  return { ...record, providers: (providers ?? {}) as Record<string, unknown> };
}

/** 读 models.json 里的自定义提供方 id；文件缺失或格式错误时返回空集。 */
export function customProviderIds(path: string): Set<string> {
  try {
    return new Set(Object.keys(readModelsConfig(path).providers));
  } catch {
    return new Set();
  }
}

/** 备份并写回 models.json；失败时保留原文件。 */
export function writeModelsConfig(path: string, config: ModelsConfigFile): void {
  try {
    if (existsSync(path)) writeFileSync(`${path}.bak`, readFileSync(path, 'utf-8'));
    writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`, 'utf-8');
  } catch (error) {
    throw new AppError(
      'MODELS_JSON_WRITE_FAILED',
      `写入 models.json 失败：${error instanceof Error ? error.message : String(error)}`
    );
  }
}
