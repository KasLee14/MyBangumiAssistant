import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { ModelRuntime, SessionManager } from '@earendil-works/pi-coding-agent';
import { fauxAssistantMessage, fauxProvider, fauxText, fauxToolCall } from '@earendil-works/pi-ai/providers/faux';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBangumiRuntime } from '../../../bangumi/dist/src/pi-host.js';
import { TaskQueue } from '../../../bangumi/dist/src/support/task-queue.js';
import { ProxyController } from '../../../bangumi/dist/src/support/proxy-controller.js';
import { policyFor } from '../../../bangumi/dist/src/support/proxy.js';
import { WebInteractionChannel } from '../../../bangumi/dist/src/web/session.js';
import { WebSessionManager } from '../../../bangumi/dist/src/web/session-manager.js';
import { startWebTerminal, type WebTerminal } from '../../../bangumi/dist/src/web/server.js';
import type { AccountSessionStore } from '../../../bangumi/dist/src/login/index.js';
import { INITIAL_ROOT_STATE, rootReducer } from '../store/reducers/index';
import type { RootState } from '../store/reducers/index';
import { frameActions } from '../store/frames';
import type { ServerEvent, TranscriptItemView } from '../types/protocol';
import { projectTurns } from '../utils/turns';

/**
 * 宿主集成 2 条：**真起宿主**（`startWebTerminal`）+ 离线 faux 模型。
 *
 * 为什么值得多花 5 秒：其余 61 条都在验「零件」，这一层验的是**拼起来之后还对不对**——
 * SSE 帧的字段、条目合并的顺序、`turn` 边界的位置，全都只有真宿主会给出。代价是它需要
 * `bangumi` 先 `tsc`（`check:full` 里排在 `build` 之后），所以不在 `npm run test` 里，
 * 走 `npm run test:host`。
 *
 * 两条边界：
 * 1. **不碰真实网络**：`fauxProvider` 是 Pi 自带的离线提供方，工具也只是本地注册的假工具；
 * 2. **不重复宿主的断言**：宿主的 `web-fixture.mjs` 已经在验帧的取舍规则，这里只用**前端的**
 *    reducer 与投影函数去验「浏览器拿到这些帧之后，界面状态对不对」。
 */

const CLIENT_ID = 'gate-host-test';
/** 端口固定但允许被占用时顺延（`startWebTerminal` 自带 20 次尝试）。 */
const PORT = 19031;

/**
 * 把一帧喂进真实的根 reducer：分派用 `store/frames.ts` 的同一个纯函数（Hook 用的也是它），
 * 归约用 `rootReducer`。所以这条用例走的是**生产路径**，测试里没有第二份分派实现。
 */
function applyFrame(state: RootState, frame: ServerEvent): RootState {
  return frameActions(frame).reduce<RootState>((next, action) => rootReducer(next, action), state);
}

/** 内容数组 → 纯文本；faux 的响应形状是 `string | {type,text}[]`。 */
function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map(part => (typeof part === 'object' && part !== null && 'text' in part ? String((part as { text: unknown }).text) : ''))
    .join('');
}

async function eventually(check: () => boolean, label: string, timeoutMs = 15_000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > end) throw new Error(`等待「${label}」超时（${timeoutMs}ms）`);
    await delay(5);
  }
}

describe('宿主集成（真起宿主 + faux 模型）', () => {
  let terminal: WebTerminal | undefined;
  let manager: WebSessionManager | undefined;
  let root = '';
  let base = '';
  let token = '';
  let stopStream: () => void = () => {};
  let app: RootState = INITIAL_ROOT_STATE;
  const frames: ServerEvent[] = [];
  let items: TranscriptItemView[] = [];

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'bangumi-gate-host-'));
    const faux = fauxProvider();
    faux.setResponses(Array.from({ length: 20 }, () => context => {
      const messages = context.messages;
      const last = messages[messages.length - 1];
      if (last !== undefined && last.role === 'toolResult') {
        return fauxAssistantMessage(`工具已经回来了：${textOf(last.content)}`);
      }
      let prompt = '';
      for (let index = messages.length - 1; index >= 0; index -= 1) {
        const message = messages[index];
        if (message !== undefined && message.role === 'user') { prompt = textOf(message.content); break; }
      }
      return fauxAssistantMessage(
        [fauxText(`先记一下：${prompt}`), fauxToolCall('probe_subject', { key: prompt })],
        { stopReason: 'toolUse' },
      );
    }));

    const modelRuntime = await ModelRuntime.create({
      authPath: join(root, 'auth.json'),
      modelsPath: null,
      allowModelNetwork: false,
    });
    modelRuntime.registerNativeProvider(faux.provider);
    await modelRuntime.setRuntimeApiKey('faux', 'offline-placeholder');

    const sessionDir = join(root, 'sessions');
    const createRuntime = (sessionManager: SessionManager) => createBangumiRuntime({
      cwd: root,
      agentDir: root,
      sessionManager,
      modelRuntime,
      provider: 'faux',
      model: 'faux-1',
      extension: pi => {
        pi.registerTool({
          name: 'probe_subject',
          label: 'Probe',
          description: '离线假工具：立刻返回，只用来产生一张工具卡',
          parameters: { type: 'object', properties: { key: { type: 'string' } }, required: ['key'], additionalProperties: false },
          execute: async (_id: string, args: { key: string }) => ({
            content: [{ type: 'text', text: `已核对：${args.key}` }],
            details: {},
          }),
        });
      },
    });

    const initial = await createRuntime(SessionManager.inMemory(root));
    manager = new WebSessionManager({
      initial: { runtime: initial, channel: new WebInteractionChannel() },
      createRuntime: async sessionManager => createRuntime(sessionManager),
      cwd: root,
      sessionDir,
      // 本用例不碰登录：给一个只回答「没有已保存会话」的最小实现。
      store: { load: async () => null } as unknown as AccountSessionStore,
      proxy: new ProxyController(policyFor(null), 'direct'),
      timeoutMs: 1000,
      accountQueue: new TaskQueue(),
    });
    await manager.start();

    terminal = await startWebTerminal({ sessions: manager, port: PORT, open: false });
    base = `http://127.0.0.1:${terminal.port}`;
    token = new URL(terminal.url).searchParams.get('token') ?? '';

    // 连 SSE 并在到达时投影：这一层就是浏览器在做的事，测试里只把「副作用」换成了数组。
    const abort = new AbortController();
    stopStream = () => { abort.abort(); };
    const response = await fetch(`${base}/api/events?clientId=${CLIENT_ID}`, {
      headers: { 'x-bgm-token': token },
      signal: abort.signal,
    });
    if (response.status !== 200) throw new Error(`SSE 连接失败：HTTP ${response.status}`);
    const reader = response.body?.getReader();
    if (reader === undefined) throw new Error('SSE 响应没有 body。');
    void (async () => {
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) return;
          buffer += decoder.decode(value, { stream: true });
          let end = buffer.indexOf('\n\n');
          while (end !== -1) {
            const chunk = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            if (chunk.startsWith('data: ')) {
              const frame = JSON.parse(chunk.slice(6)) as ServerEvent;
              frames.push(frame);
              app = applyFrame(app, frame);
              if (frame.type === 'state') items = app.stream.items;
            }
            end = buffer.indexOf('\n\n');
          }
        }
      } catch {
        // 关闭时 read() 会被 abort 打断，这里静默——不是被测行为。
      }
    })();
  }, 60_000);

  afterAll(async () => {
    stopStream();
    await terminal?.close();
    await manager?.dispose();
    if (root !== '') {
      // 只删自己建的临时目录（`mkdtempSync` 保证它一定在系统临时目录下）。
      if (!resolve(root).startsWith(resolve(tmpdir()) + sep)) throw new Error('临时目录不在系统临时目录下，拒绝删除。');
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('首屏：SSE 首帧经前端 reducer 投影出正确标量', async () => {
    await eventually(() => frames.some(frame => frame.type === 'state'), '收到首帧');

    expect(app.stream.ready, `ready 应当为 true；当前状态行是「${app.stream.status}」`).toBe(true);
    expect(app.stream.sessionId, 'sessionId 应当由宿主下发，不能是空串').not.toBe('');
    expect(app.stream.connected, '收到帧之后连接标记应当为 true').toBe(true);
    expect(app.stream.modelLabel, `modelLabel 应当来自宿主（当前「${app.stream.modelLabel}」）`).toContain('faux');
  });

  it('一轮对话：用户消息 → 工具卡 → 正文 → 轮次分组', async () => {
    const response = await fetch(`${base}/api/submit`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-bgm-token': token,
        'x-bgm-client': CLIENT_ID,
        // 写命令的归属以**发出请求时的会话 ID** 为准：宿主按这个头路由到具体会话。
        'x-bgm-session': app.stream.sessionId,
      },
      body: JSON.stringify({ input: '轻音少女的评分是多少' }),
    });
    expect(response.status, `POST /api/submit 失败：HTTP ${response.status} ${await response.text()}`).toBe(200);

    await eventually(() => app.stream.busy === false
      && items.some(item => item.kind === 'user')
      && items.some(item => item.kind === 'assistant'), '一轮对话落定');

    const kinds = items.map(item => item.kind);
    expect(kinds, `条目里应当有一张工具卡；实际顺序：${kinds.join(' → ')}`).toContain('tool');

    // 一轮里模型可能不止一步（先写一句 + 调工具，工具回来再写正文），所以正文取**最后**那条助手消息。
    const assistants = items.filter(item => item.kind === 'assistant');
    const last = assistants[assistants.length - 1];
    const body = last !== undefined && last.kind === 'assistant' ? textOf(last.content) : '';
    expect(body, `正文应当包含工具回来之后写的那句；实际正文：「${body}」`).toContain('工具已经回来了');

    // 轮次分组按宿主下发的 `turn` 条目切（`utils/turns.ts`）。实测顺序是
    // `user → turn → assistant → tool → assistant`：用户消息落在 turn 之前的那一组里，
    // 所以这里挑**由 turn 条目开出来的那一组**来验过程区与正文。
    const shape = items.map(item => {
      const withTurn = item.kind === 'turn' || item.kind === 'assistant' || item.kind === 'tool';
      return withTurn ? `${item.kind}(轮${item.turn})` : item.kind;
    }).join(' → ');
    const turnGroup = projectTurns(items).find(turn => turn.meta !== null);
    expect(turnGroup !== undefined, `应当有一个由宿主 turn 条目开出的轮次（条目：${shape}）`).toBe(true);
    expect(turnGroup?.process.length, `这一轮的过程区应当有 1 条工具调用（条目：${shape}）`).toBe(1);
    expect(turnGroup?.body.length, `这一轮的正文应当有 2 条助手消息（调工具前一句 + 工具回来后的正文）`).toBe(2);

    // 过程条目在正文之前：不能靠「重排后数组长什么样」，直接比原始下标。
    const positions = items.map(item => item.kind);
    const toolAt = positions.indexOf('tool');
    const bodyAt = positions.lastIndexOf('assistant');
    expect(toolAt, `工具卡应当排在最后一条正文之前；实际顺序：${positions.join(' → ')}`).toBeLessThan(bodyAt);
  }, 30_000);
});
