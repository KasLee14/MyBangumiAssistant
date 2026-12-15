/**
 * 模板用例候选枚举
 *
 * 职责：按固定值类表从模板接口枚举单字段候选参数。
 * 边界：只产规范化基线与候选，不判断取舍、不写用例。
 */
import { parseTemplateSchemas } from './parse-view-schemas.mjs';

/** 通用封面：与视觉回归共用，避免占位态干扰 */
const COVER = 'https://lain.bgm.tv/pic/cover/l/48/9d/1424_q8FMQ.jpg';

/** 超长文本：验证省略与换行 */
const LONG = '这是一个非常长的名称用来验证省略与换行是否正常不应该撑破容器宽度的示例文本';

/** 通用数值 */
const NUMBER = 8;

/** 按字段名给通用好值 */
function goodText(name) {
  const key = name.toLowerCase();
  if (key.includes('image') || key.includes('avatar') || key.includes('cover')) return COVER;
  if (key.includes('url') || key.includes('href')) return 'https://bgm.tv/subject/1';
  if (key.includes('date') || key.includes('time')) return '2024-01-01';
  if (key.includes('namecn')) return '示例中文名';
  if (key.includes('meta') || key.includes('subline') || key.includes('comment')) {
    return '示例副行';
  }
  if (key.includes('summary') || key.includes('note')) return '示例说明';
  if (key.includes('status')) return '在看';
  if (key.includes('group')) return '示例分组';
  if (key.includes('label') || key.includes('title')) return '示例标题';
  if (key.includes('name')) return '示例名称';
  return '示例文本';
}

/** 叶子字段的通用好值 */
function goodLeaf(type, name, value) {
  if (value !== undefined && value !== null && value !== '') return value;
  if (type.kind === 'enum') return type.values?.[0];
  if (type.kind === 'number') return NUMBER;
  if (type.kind === 'boolean') return true;
  return goodText(name);
}

/** 按接口把示例补齐成“其他字段都是好的” */
function normalize(type, name, value) {
  if (type.kind === 'array') {
    const items = Array.isArray(value) ? value : [];
    if (items.length === 0 && type.item !== undefined) {
      return [normalize(type.item, name, {})];
    }
    return items.map(item => normalize(type.item ?? { kind: 'json' }, name, item));
  }
  if (type.kind === 'object') {
    const fields = type.fields ?? [];
    const source = value !== null && typeof value === 'object' ? value : {};
    if (name === 'footer') return source;
    const next = {};
    for (const field of fields) {
      const filled = normalize(field.type, field.name, source[field.name]);
      if (filled !== undefined) next[field.name] = filled;
    }
    return next;
  }
  return goodLeaf(type, name, value);
}

/** 复制一份 */
function clone(value) {
  return structuredClone(value);
}

/** 把值写到路径上；数组用 `[*]` 表示全部项 */
function setPath(props, path, value) {
  const segments = path.split('.');
  if (segments.length === 1) {
    props[segments[0]] = clone(value);
    return;
  }
  const [head, ...rest] = segments;
  const match = /^([A-Za-z_$][\w$]*)(?:\[(\*|0)\])?$/.exec(head);
  if (match === null) return;
  const key = match[1];
  const index = match[2];
  const tail = rest.join('.');
  if (index === '*') {
    for (const item of props[key] ?? []) setPath(item, tail, value);
    return;
  }
  if (index === '0') {
    setPath((props[key] ?? [])[0] ?? {}, tail, value);
    return;
  }
  setPath(props[key] ?? {}, tail, value);
}

/** 一条用例改动到的字段路径集合；下标归一成 `[*]` */
function fieldPaths(left, right, at = '') {
  if (left === right) return new Set();
  if (Array.isArray(left) && Array.isArray(right)) {
    const paths = new Set();
    const length = Math.max(left.length, right.length);
    for (let index = 0; index < length; index += 1) {
      for (const path of fieldPaths(left[index], right[index], `${at}[*]`)) paths.add(path);
    }
    return paths;
  }
  const bothObject =
    left !== null &&
    right !== null &&
    typeof left === 'object' &&
    typeof right === 'object' &&
    !Array.isArray(left) &&
    !Array.isArray(right);
  if (bothObject) {
    const paths = new Set();
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
      const next = at === '' ? key : `${at}.${key}`;
      for (const path of fieldPaths(left[key], right[key], next)) paths.add(path);
    }
    return paths;
  }
  return new Set([at]);
}

/** 数组字段的三种数量变体 */
function arrayCases(path, items, make) {
  const cases = [{ key: `${path}-empty`, path, class: 'empty', value: [] }];
  if (items.length > 0) {
    cases.push({ key: `${path}-single`, path, class: 'single', value: [clone(items[0])] });
    const doubled = [...items, ...items];
    cases.push({ key: `${path}-many`, path, class: 'many', value: doubled });
  }
  return cases.map(item => ({ ...item, props: make(item.path, item.value) }));
}

/** 单个字段的值类变体 */
function leafCases(path, type, value, make, scope = 'all') {
  const cases = [];
  if (type.nullable === true) cases.push({ key: `${path}-null`, path, class: 'null', value: null });
  if (type.kind === 'string') {
    cases.push({ key: `${path}-blank`, path, class: 'blank', value: '' });
    cases.push({ key: `${path}-long`, path, class: 'long', value: LONG });
  }
  if (type.kind === 'number') {
    cases.push({ key: `${path}-zero`, path, class: 'zero', value: 0 });
    cases.push({ key: `${path}-negative`, path, class: 'negative', value: -1 });
  }
  if (type.kind === 'enum') {
    for (const literal of type.values ?? []) {
      cases.push({
        key: `${path}-${String(literal)}`,
        path,
        class: String(literal),
        value: literal
      });
    }
  }
  if (type.kind === 'boolean') {
    cases.push({ key: `${path}-true`, path, class: 'true', value: true });
    cases.push({ key: `${path}-false`, path, class: 'false', value: false });
  }
  return cases
    .filter(item => item.value !== value)
    .map(item => {
      const first = item.class === 'long' || scope === 'first';
      const actual = first ? path.replace('[*]', '[0]') : path;
      return { ...item, path: actual, props: make(actual, item.value) };
    });
}

/** 枚举一个模板的全部候选 */
function candidatesOf(schema, baseline) {
  const make = (path, value) => {
    const props = clone(baseline);
    setPath(props, path, value);
    return props;
  };
  const cases = [];
  const skipped = [];
  for (const field of schema.fields) {
    const type = field.type;
    const value = baseline[field.name];
    if (type.kind === 'array') {
      cases.push(...arrayCases(field.name, Array.isArray(value) ? value : [], make));
      const item = type.item;
      if (item !== undefined && item.kind === 'object') {
        for (const child of item.fields ?? []) {
          const path = `${field.name}[*].${child.name}`;
          const sample = Array.isArray(value) ? (value[0] ?? {})[child.name] : undefined;
          cases.push(...leafCases(path, child.type, sample, make));
        }
      }
      continue;
    }
    if (type.kind === 'object') {
      if (field.name === 'footer') {
        skipped.push({ path: field.name, reason: '需要真实载荷，交给 AI 补' });
        continue;
      }
      for (const child of type.fields ?? []) {
        cases.push(
          ...leafCases(`${field.name}.${child.name}`, child.type, undefined, make, 'first')
        );
      }
      continue;
    }
    cases.push(...leafCases(field.name, type, value, make, 'first'));
  }
  return { cases, skipped };
}

/** 入口：输出一个模板的候选 */
const templateId = process.argv[2];
if (templateId === undefined || templateId === '') {
  console.error('用法：node tools/template-case-candidates.mjs <模板 id>');
  process.exit(1);
}
const schemas = parseTemplateSchemas();
const schema = schemas[templateId];
if (schema === undefined) {
  console.error(`没有这个模板：${templateId}。可用：${Object.keys(schemas).join('、')}`);
  process.exit(1);
}
const { TEMPLATE_SAMPLES } = await import('../src/components/views/preview/template-samples.ts');
const sample = TEMPLATE_SAMPLES[templateId];
const baseline = normalize({ kind: 'object', fields: schema.fields }, templateId, clone(sample));
const { cases, skipped } = candidatesOf(schema, baseline);
const checked = cases.map(item => {
  const paths = [...fieldPaths(baseline, item.props)];
  if (paths.length !== 1) {
    throw new Error(`候选 ${item.key} 改了 ${paths.length} 条路径：${paths.join('、')}`);
  }
  return { ...item, field: paths[0] };
});
console.log(
  JSON.stringify(
    { template: templateId, interface: schema.interface, baseline, candidates: checked, skipped },
    null,
    2
  )
);
