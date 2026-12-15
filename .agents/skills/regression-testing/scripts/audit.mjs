import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function index(rows, label) {
  const map = new Map();
  for (const row of rows) {
    if (!row.id || map.has(row.id)) throw new Error(label + ' ID 缺失或重复 ' + row.id);
    map.set(row.id, row);
  }
  return map;
}

export function audit({ requirements, cases, results = [] }) {
  const rules = index(requirements, '规则');
  const tests = index(cases, '用例');
  const evidence = index(results, '结果');
  if (!rules.size) throw new Error('没有覆盖分母');
  for (const item of tests.values()) {
    if (!item.covers.length || item.covers.some(key => !rules.has(key)))
      throw new Error('缺少规则映射 ' + item.id);
    if (!item.assertions.some(text => text.trim())) throw new Error('没有断言 ' + item.id);
  }
  for (const result of results)
    if (!tests.has(result.id) || !['pass', 'fail', 'blocked', 'pending'].includes(result.status))
      throw new Error('无效执行结果 ' + result.id);
  return requirements.map(rule => {
    const ids = cases.filter(item => item.covers.includes(rule.id)).map(item => item.id);
    const states = ids.map(id => evidence.get(id)?.status);
    const status = !ids.length
      ? 'missing'
      : states.includes('fail')
        ? 'fail'
        : states.includes('pass')
          ? 'pass'
          : states.includes('blocked')
            ? 'blocked'
            : 'pending';
    return { ...rule, ids, status };
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const rows = audit(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(JSON.stringify(rows, null, 2));
  if (rows.some(row => row.status !== 'pass')) process.exitCode = 1;
}
