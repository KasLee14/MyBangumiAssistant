/**
 * 模型成本回归
 *
 * 职责：验证模型投影、历史摘要、公开收藏索引与人民币估算。
 * 边界：只用合成数据和本地假客户端。
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BANGUMI_SYSTEM_PROMPT } from '../dist/src/prompt/index.js';
import { collectionsTool } from '../dist/src/tools/impl/read/collections/index.js';
import { toolDefinition } from '../dist/src/utils/agent/extension/blueprint.js';
import { modelContext } from '../dist/src/utils/agent/extension/context.js';
import { estimateCny } from '../dist/src/utils/web/pricing.js';

function fixture() {
  const calls = [];
  const data = [9, 4, 0].map((rate, i) => ({
    subject_id: i + 1,
    type: i === 2 ? 3 : 2,
    rate,
    tags: ['测试', '测试'],
    subject: {
      id: i + 1,
      name: '作品' + i,
      type: 2,
      images: { large: 'https://example.org/cover' }
    }
  }));
  const client = {
    async v0(path, { query }) {
      calls.push([path, query]);
      return { data, total: data.length };
    }
  };
  const tool = toolDefinition(collectionsTool, client, new Map());
  const run = async args =>
    (await tool.execute('id', { username: 'owner', subject_type: 2, ...args })).details.value;
  return { calls, run, tool, data };
}

test('偏好排除零分，批量查询按请求顺序去重，复用并刷新隔离索引', async () => {
  const { calls, run, data, tool } = fixture();
  const result = await run({ preferences: true });
  assert.equal(result.preferences.average, 6.5);
  assert.deepEqual(result.preferences.tags, [{ tag: '测试', count: 3, high: 1, low: 1 }]);
  assert.deepEqual(result.preferences.watching, [3]);
  const batch = await run({ ids: [3, 1, 3, 7] });
  assert.deepEqual(
    batch.data.map(x => x.subjectId),
    [3, 1]
  );
  assert.deepEqual(batch.unmatchedIds, [7]);
  assert.equal(calls.length, 1);
  await run({ username: 'other', ids: [1] });
  await run({ collection_type: 2, ids: [1] });
  await run({ subject_type: 1, ids: [1] });
  assert.equal(calls.length, 4);
  data.pop();
  assert.equal((await run({ ids: [3], refresh: true })).data.length, 0);
  assert.equal((await run({ ids: [3] })).data.length, 0);
  assert.equal(
    (await tool.execute('id', { username: 'owner', ids: [1], preferences: true })).isError,
    true
  );
  assert.equal((await tool.execute('id', { username: 'owner', ids: [] })).isError, true);
});

test('上游提前结束不能把缺失条目判为未收藏', async () => {
  const tool = toolDefinition(collectionsTool, {
    async v0() {
      return { data: [], total: 51 };
    }
  });
  const result = await tool.execute('id', { username: 'owner', ids: [42] });
  assert.equal(result.details.value.coverage.complete, false);
});

test('投影保留展示数据、披露和配对，历史只留摘要，错误原样保留', async () => {
  const { tool } = fixture();
  const result = await tool.execute('id', { username: 'owner' });
  const message = {
    ...result,
    role: 'toolResult',
    toolCallId: 'id',
    toolName: 'get_user_collections'
  };
  message.content[0].text += '\n\n<collections_contract>规则</collections_contract>';
  const original = structuredClone(message);
  const [current] = modelContext([message]);
  assert.equal(current.toolCallId, 'id');
  assert.match(current.content[0].text, /collections_contract/);
  assert.doesNotMatch(current.content[0].text, /https:/);
  assert.ok(current.content[0].text.length < message.content[0].text.length * 0.7);
  assert.deepEqual(message, original);
  assert.deepEqual(current.details, message.details);
  const [history] = modelContext([message, { role: 'user' }]);
  const value = JSON.parse(history.content[0].text).value;
  assert.equal(value.historySummary, true);
  assert.deepEqual(value.ids, [1, 2, 3]);
  const error = { ...message, isError: true };
  assert.equal(modelContext([error])[0], error);
  assert.ok(BANGUMI_SYSTEM_PROMPT.length < 3000);
});

test('北京时间高峰、午休、周末与未知模型按各自口径计费', () => {
  const sample = {
    provider: 'deepseek',
    model: 'deepseek-flash',
    usage: { input: 41840, cacheRead: 175104, cacheWrite: 0, output: 778 }
  };
  const fee = time => estimateCny({ ...sample, timestamp: Date.parse(time + '+08:00') });
  assert.equal(fee('2026-12-15T16:46'), 0.09690816);
  assert.equal(fee('2026-12-15T12:00'), 0.04845408);
  assert.equal(fee('2026-12-13T16:46'), 0.04845408);
  assert.equal(estimateCny({ ...sample, timestamp: Date.now(), provider: 'other' }), undefined);
});
