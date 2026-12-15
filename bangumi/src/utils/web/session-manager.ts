import { realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

import { SessionManager, type AgentSessionRuntime } from '@earendil-works/pi-coding-agent';

import type {
  CommandsView,
  ModelsView,
  ProvidersView,
  SessionOptionView,
  SessionsView,
  SubscriptionItem
} from '@bgm/contract';

import { AppError } from '../error/index.js';
import { WebServices } from './services.js';
import { WebSession, type WebSessionOptions } from './session.js';

interface SessionRecord {
  runtime: AgentSessionRuntime;
  web: WebSession;
  unsubscribe: () => void;
}

function inside(root: string, path: string): boolean {
  const child = relative(root, path);
  return child !== '' && child !== '..' && !child.startsWith('..' + sep) && !isAbsolute(child);
}

export interface WebSessionManagerOptions extends Omit<WebSessionOptions, 'runtime'> {
  initial: { runtime: AgentSessionRuntime };
  createRuntime(sessionManager: SessionManager): Promise<AgentSessionRuntime>;
  /** 由宿主编排创建并与工具面共用的业务服务；省略时自建 */
  services?: WebServices;
}

/** 执行生命周期属于会话，浏览器仅选择查看对象；同一会话始终复用一个运行时。 */
export class WebSessionManager {
  /** 独立回归会话，不参与普通草稿复用 */
  private readonly regression = new Map<string, string>();
  private readonly records = new Map<string, SessionRecord>();
  private readonly opening = new Map<string, Promise<WebSession>>();
  private readonly creating = new Set<Promise<WebSession>>();
  private readonly views = new Map<string, string>();
  private readonly selections = new Map<string, number>();
  private readonly listeners = new Set<() => void>();
  /** 订阅变更监听：进程级，与具体会话无关。 */
  private readonly subscriptionListeners = new Set<(items: SubscriptionItem[]) => void>();
  /** 进程级设置：模型目录、提供方、凭据与本人账号，所有会话共用。 */
  readonly services: WebServices;
  private readonly initialId: string;
  private closing = false;
  private disposal: Promise<void> | undefined;
  private _revision = 0;

  constructor(private readonly options: WebSessionManagerOptions) {
    this.initialId = options.initial.runtime.session.sessionId;
    this.services =
      options.services ??
      new WebServices({
        agentDir: options.initial.runtime.services.agentDir,
        modelRuntime: options.initial.runtime.session.modelRuntime,
        onSubscriptionsChanged: items => {
          this.subscriptionsChanged(items);
        }
      });
  }

  /** 订阅变更时通知订阅流监听者 */
  subscriptionsChanged(items: SubscriptionItem[]): void {
    for (const listener of this.subscriptionListeners) listener(items);
  }

  async start(): Promise<void> {
    await this.add(this.options.initial.runtime);
  }

  get revision(): number {
    return this._revision;
  }
  private emit(): void {
    this._revision++;
    for (const listener of this.listeners) listener();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** 订阅变更监听；返回取消函数。 */
  subscribeSubscriptions(listener: (items: SubscriptionItem[]) => void): () => void {
    this.subscriptionListeners.add(listener);
    return () => {
      this.subscriptionListeners.delete(listener);
    };
  }

  private async add(runtime: AgentSessionRuntime, regressionClient?: string): Promise<WebSession> {
    const web = new WebSession({ ...this.options, runtime });
    try {
      await web.start();
      if (this.closing) throw new AppError('WEB_CLOSED', 'Web 服务正在关闭。');
    } catch (error) {
      await web.dispose();
      await runtime.dispose();
      throw error;
    }
    const record = { runtime, web, unsubscribe: web.subscribe(() => this.emit()) };
    if (regressionClient) {
      this.regression.set(regressionClient, web.id);
      this.views.set(regressionClient, web.id);
    }
    this.records.set(web.id, record);
    this.emit();
    return web;
  }

  /** 流程运行器专用内存会话 */
  async regressionSession(client: string, close: boolean): Promise<{ sessionId: string }> {
    if (this.closing) throw new AppError('WEB_CLOSED', '宿主正在关闭');
    const id = this.regression.get(client);
    if (!close) {
      if (id || this.hasView(client)) throw new AppError('INVALID_INPUT', '需要独立的测试浏览器');
      const web = await this.create(SessionManager.inMemory(this.options.cwd), client);
      return { sessionId: web.id };
    }
    if (!id) throw new AppError('SESSION_NOT_FOUND', '测试会话不存在');
    const record = this.records.get(id)!;
    this.regression.delete(client);
    this.records.delete(id);
    this.forgetClient(client);
    record.unsubscribe();
    try {
      await record.runtime.session.abort();
      await record.web.dispose();
    } finally {
      await record.runtime.dispose();
    }
    this.emit();
    return { sessionId: id };
  }

  get(id: string): WebSession {
    const record = this.records.get(id);
    if (!record)
      throw new AppError('SESSION_NOT_FOUND', '该会话尚未打开或已失效，请重新选择会话。');
    return record.web;
  }

  selected(clientId: string): WebSession {
    return this.get(this.views.get(clientId) ?? this.initialId);
  }
  hasView(clientId: string): boolean {
    return this.views.has(clientId);
  }

  forgetClient(clientId: string): void {
    this.views.delete(clientId);
    this.selections.delete(clientId);
  }

  sessions(clientId: string, selectedId = this.selected(clientId).id): SessionOptionView[] {
    return [...this.records.values()]
      .filter(({ web }) => web.id === selectedId || ![...this.regression.values()].includes(web.id))
      .map(({ web }) => ({
        ...web.summary(),
        current: web.id === selectedId
      }));
  }

  async models(clientId: string): Promise<ModelsView> {
    return this.services.modelsView(this.selected(clientId).currentModel());
  }

  async providers(clientId: string): Promise<ProvidersView> {
    return this.services.providersView(this.selected(clientId).currentModel());
  }

  /**
   * 填完密钥后若当前模型仍不可用，切到第一个可用模型。
   *
   * 只有本会话受影响：其它标签页的会话各自持有自己的模型选择。
   */
  async applyModelFallback(clientId: string): Promise<string> {
    const web = this.selected(clientId);
    const available = this.services.availableModels();
    const current = web.currentModel();
    const usable =
      current !== undefined &&
      available.some(
        candidate => candidate.provider === current.provider && candidate.id === current.id
      );
    if (usable || available[0] === undefined) return '';
    const first = available[0];
    try {
      await web.applyModel(first);
      return `，已切换到 ${first.provider}/${first.id}`;
    } catch {
      return '';
    }
  }

  /** 历史会话列表：磁盘列表与内存中的活跃状态合并后下发。 */
  async sessionList(clientId: string): Promise<SessionsView> {
    const selected = this.selected(clientId);
    const { sessions } = await selected.sessionsView();
    const merged = new Map(
      sessions.map(session => [session.id, { ...session, current: session.id === selected.id }])
    );
    for (const live of this.sessions(clientId, selected.id))
      merged.set(live.id, { ...merged.get(live.id), ...live });
    return { sessions: [...merged.values()] };
  }

  async commands(clientId: string): Promise<CommandsView> {
    return await this.selected(clientId).commandsView();
  }

  /**
   * 连续点击只让最后一次选择生效，加载中的会话也不会被重复创建。
   *
   * `new` 先复用已有的草稿会话：新建请求只是“回到那个还没发送的空白对话”，
   * 每点一次就多一条空会话会让侧栏越点越长，也会让顺序变得不可解释。
   */
  async select(
    clientId: string,
    action: 'new' | 'resume',
    target?: { id?: string; path?: string }
  ): Promise<void> {
    if (this.closing) throw new AppError('WEB_CLOSED', 'Web 服务正在关闭。');
    const selection = (this.selections.get(clientId) ?? 0) + 1;
    this.selections.set(clientId, selection);
    let web: WebSession;
    if (action === 'new') {
      web = this.blank() ?? (await this.create(this.newSessionManager()));
    } else if (target?.id && this.records.has(target.id)) {
      web = this.get(target.id);
    } else {
      if (!target?.path) throw new AppError('SESSION_NOT_FOUND', '请选择有效的历史会话。');
      const root = resolve(this.options.sessionDir);
      const path = resolve(target.path);
      if (!inside(root, path)) throw new AppError('INVALID_INPUT', '只能打开本工作目录的会话。');
      const active = [...this.records.values()].find(
        record => record.web.file && relative(record.web.file, path) === ''
      );
      if (active) web = active.web;
      else {
        let pending = this.opening.get(path);
        if (!pending) {
          pending = this.open(path, root);
          this.opening.set(path, pending);
          void pending
            .finally(() => {
              this.opening.delete(path);
            })
            .catch(() => undefined);
        }
        web = await pending;
      }
    }
    if (this.selections.get(clientId) === selection && !this.closing) {
      this.views.set(clientId, web.id);
      this.emit();
    }
  }

  /** 已存在且还没有内容的会话：新建请求先复用它，避免点一次多一行。 */
  private blank(): WebSession | undefined {
    return [...this.records.values()].find(
      record => record.web.blank && ![...this.regression.values()].includes(record.web.id)
    )?.web;
  }

  /** 按首个运行时的持久化口径，为草稿会话建一个会话管理器。 */
  private newSessionManager(): SessionManager {
    return this.options.initial.runtime.session.sessionManager.isPersisted()
      ? SessionManager.create(this.options.cwd, this.options.sessionDir)
      : SessionManager.inMemory(this.options.cwd);
  }

  private async open(path: string, root: string): Promise<WebSession> {
    const canonicalRoot = await realpath(root);
    const canonicalPath = await realpath(path);
    if (!inside(canonicalRoot, canonicalPath))
      throw new AppError('INVALID_INPUT', '只能打开本工作目录的会话。');
    const sessionManager = SessionManager.open(canonicalPath, this.options.sessionDir);
    if (relative(sessionManager.getCwd(), this.options.cwd) !== '')
      throw new AppError('INVALID_INPUT', '只能打开本工作目录的会话。');
    const existing = this.records.get(sessionManager.getSessionId());
    if (existing) return existing.web;
    // 以文件中的稳定身份去重，Windows 大小写或别名路径不能创建第二个写入方。
    const key = sessionManager.getSessionId();
    const pending = this.opening.get(key);
    if (pending) return pending;
    const created = this.create(sessionManager);
    this.opening.set(key, created);
    void created
      .finally(() => {
        this.opening.delete(key);
      })
      .catch(() => undefined);
    return created;
  }

  private create(sessionManager: SessionManager, regressionClient?: string): Promise<WebSession> {
    const pending = this.options
      .createRuntime(sessionManager)
      .then(runtime => this.add(runtime, regressionClient));
    this.creating.add(pending);
    void pending
      .finally(() => {
        this.creating.delete(pending);
      })
      .catch(() => undefined);
    return pending;
  }

  notifySettingsChange(): void {
    for (const record of this.records.values()) record.web.notifySettingsChange();
  }

  dispose(): Promise<void> {
    this.disposal ??= this.close();
    return this.disposal;
  }

  private async close(): Promise<void> {
    this.closing = true;
    this.services.dispose();
    await Promise.allSettled([...this.opening.values(), ...this.creating]);
    const results = await Promise.allSettled(
      [...this.records.values()].map(async record => {
        record.unsubscribe();
        await record.web.dispose();
        await record.runtime.session.abort();
        await record.runtime.dispose();
      })
    );
    this.records.clear();
    this.views.clear();
    this.listeners.clear();
    const failed = results.find(result => result.status === 'rejected');
    if (failed?.status === 'rejected') throw failed.reason;
  }
}
