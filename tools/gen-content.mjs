#!/usr/bin/env node
/**
 * 内容契约生成器
 *
 * 职责：从前端组件 Props 与 meta 生成实验室 JSON 与宿主契约。
 * 边界：只读源码、只写两份生成物；不执行业务逻辑。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(HERE, '..');
const CONTENT_DIR = join(ROOT, 'web', 'src', 'components', 'content');
const IMPL_DIR = join(CONTENT_DIR, 'impl');
const META_FILE = join(CONTENT_DIR, 'meta.ts');
const LAB_OUT = join(CONTENT_DIR, 'content-cards.generated.json');
/** 生成物落点：跨端契约包，宿主与前端都从 `@bgm/contract/content` 读它。 */
const CONTRACT_OUT = join(ROOT, 'packages', 'contract', 'src', 'content', 'index.ts');
/** 字符串字面量别名（`SubjectKind` 这类）要从协议文件解析。 */
const PROTOCOL_FILE = join(ROOT, 'packages', 'contract', 'src', 'protocol.ts');
/** 用根 node_modules 里的 TypeScript：monorepo 只装一份，脚本不猜子包的安装位置。 */
const TS_PATH = (() => {
  try {
    return createRequire(import.meta.url).resolve('typescript');
  } catch {
    return fail('找不到 TypeScript，请先在仓库根执行 npm install');
  }
})();

const ts = (await import(pathToFileURL(TS_PATH).href)).default;

/** 名字 → 字符串字面量联合的成员；由 `readAliases()` 填。 */
let ALIASES = new Map();

function fail(message) {
  const error = new Error(message);
  error.isGeneratorError = true;
  throw error;
}

/* ---------------------------------------------------------------- 解析工具 */

/** 剥掉 `as const` / `satisfies` 外层。 */
function unwrap(node) {
  let current = node;
  while (ts.isSatisfiesExpression(current) || ts.isAsExpression(current))
    current = current.expression;
  return current;
}

/** 取 JSDoc 正文（去掉标签行）。 */
function docOf(node) {
  const comment = ts.getJSDocCommentsAndTags(node).find(item => item.kind === ts.SyntaxKind.JSDoc);
  if (comment === undefined) return '';
  return (ts.getTextOfJSDocComment(comment.comment) ?? '').trim();
}

/** 从注释里拆出「说明」与「例值」：约定写法是 `说明（例：值）`。 */
function splitExample(text) {
  const match = /^([\s\S]*?)（\s*例\s*[：:]\s*([\s\S]*?)）\s*$/.exec(text);
  if (match !== null) return { hint: match[1].trim(), example: match[2].trim() };
  return { hint: text.trim(), example: '' };
}

/** 读协议里的字符串字面量别名。 */
function readAliases() {
  const aliases = new Map();
  const source = ts.createSourceFile(
    PROTOCOL_FILE,
    readFileSync(PROTOCOL_FILE, 'utf8'),
    ts.ScriptTarget.ES2023,
    true
  );
  for (const statement of source.statements) {
    if (!ts.isTypeAliasDeclaration(statement) || !ts.isUnionTypeNode(statement.type)) continue;
    const members = statement.type.types;
    if (!members.every(item => ts.isLiteralTypeNode(item) && ts.isStringLiteral(item.literal)))
      continue;
    aliases.set(
      statement.name.text,
      members.map(item => item.literal.text)
    );
  }
  return aliases;
}

/** 读 `meta.ts` 的 `CONTENT_META` 键序：工具与实验室顺序的唯一来源。 */
function readMetaOrder() {
  const source = ts.createSourceFile(
    META_FILE,
    readFileSync(META_FILE, 'utf8'),
    ts.ScriptTarget.ES2023,
    true
  );
  const order = [];
  const visit = node => {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText() === 'CONTENT_META' &&
      node.initializer !== undefined
    ) {
      const init = unwrap(node.initializer);
      if (ts.isObjectLiteralExpression(init)) {
        for (const property of init.properties) {
          if (ts.isPropertyAssignment(property)) order.push(property.name.getText());
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (order.length === 0) fail('读不出 meta.ts 的 CONTENT_META');
  return order;
}

/** 读一个卡片的 `<Kind>.meta.ts`：title / usage / toolName / root / exposed。 */
function readMeta(kind) {
  const file = join(IMPL_DIR, kind, `${kind}.meta.ts`);
  if (!existsSync(file)) fail(`缺少 ${kind}.meta.ts`);
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.ES2023,
    true
  );
  let meta;
  const visit = node => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text.endsWith('Meta') &&
      node.initializer !== undefined
    ) {
      const init = unwrap(node.initializer);
      if (ts.isObjectLiteralExpression(init)) {
        const values = {};
        for (const property of init.properties) {
          if (!ts.isPropertyAssignment(property)) continue;
          const name = property.name.getText();
          if (property.initializer.kind === ts.SyntaxKind.TrueKeyword) values[name] = true;
          else if (property.initializer.kind === ts.SyntaxKind.FalseKeyword) values[name] = false;
          else if (ts.isStringLiteral(property.initializer))
            values[name] = property.initializer.text;
        }
        meta = values;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (meta === undefined) fail(`读不出 ${kind}.meta.ts 的元数据`);
  for (const key of ['title', 'usage', 'toolName', 'root']) {
    if (typeof meta[key] !== 'string' || meta[key] === '') fail(`${kind}.meta.ts 缺少 ${key}`);
  }
  return { ...meta, exposed: meta.exposed === true };
}

/* ---------------------------------------------------------------- 字段解析 */

/** 去掉联合里的 `undefined`（可选性已由 `?` 表达）。 */
function unwrapUnion(typeNode) {
  if (!ts.isUnionTypeNode(typeNode)) return typeNode;
  const members = typeNode.types.filter(item => item.kind !== ts.SyntaxKind.UndefinedKeyword);
  return members.length === 1 ? members[0] : typeNode;
}

/** 数组元素的对象形状：内联字面量，或同文件里的具名 interface。 */
function shapeOf(elementNode, interfaces) {
  const node = unwrapUnion(elementNode);
  if (ts.isTypeLiteralNode(node)) return node;
  if (ts.isTypeReferenceNode(node)) {
    const found = interfaces.get(node.typeName.getText());
    if (found !== undefined) return found;
  }
  return undefined;
}

/** 字段类型 → 实验室控件。返回 null 表示这个字段进不了表单。 */
function controlOf(typeNode, interfaces) {
  const node = unwrapUnion(typeNode);

  if (ts.isArrayTypeNode(node)) {
    const itemShape = shapeOf(node.elementType, interfaces);
    if (itemShape === undefined) return { kind: 'json', value: '[]' };
    return { kind: 'list', itemFields: fieldsOf(itemShape, interfaces), value: '[]' };
  }
  if (ts.isTypeLiteralNode(node)) return { kind: 'json', value: '{}' };
  if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText();
    const alias = ALIASES.get(name);
    if (alias !== undefined) return { kind: 'select', options: alias, value: alias[0] };
    if (name === 'Record' || name === 'Array' || name === 'ReadonlyArray') {
      return { kind: 'json', value: name === 'Record' ? '{}' : '[]' };
    }
    return { kind: 'json', value: '{}' };
  }
  if (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.ReadonlyKeyword) {
    return controlOf(node.type, interfaces);
  }

  switch (node.kind) {
    case ts.SyntaxKind.StringKeyword:
      return { kind: 'text', value: '' };
    case ts.SyntaxKind.NumberKeyword:
      return { kind: 'number', value: '0' };
    case ts.SyntaxKind.BooleanKeyword:
      return { kind: 'select', options: ['true', 'false'], value: 'true' };
    default:
      break;
  }

  if (ts.isUnionTypeNode(node)) {
    const members = node.types.filter(item => item.kind !== ts.SyntaxKind.UndefinedKeyword);
    if (
      members.length > 0 &&
      members.every(item => ts.isLiteralTypeNode(item) && ts.isStringLiteral(item.literal))
    ) {
      const options = members.map(item => item.literal.text);
      return { kind: 'select', options, value: options[0] };
    }
  }

  return null;
}

/** 一个 interface 的字段元数据。 */
function fieldsOf(interfaceNode, interfaces) {
  const fields = [];
  for (const member of interfaceNode.members) {
    if (!ts.isPropertySignature(member) || member.name === undefined) continue;
    const key = member.name.getText();
    const typeNode = member.type;
    if (typeNode === undefined) continue;
    const control = controlOf(typeNode, interfaces);
    if (control === null) fail(`${key} 的类型无法进表单：${typeNode.getText()}`);
    const { hint, example } = splitExample(docOf(member));
    const value = example !== '' ? example : (control.value ?? '');
    const entry = { key, kind: control.kind };
    if (control.options !== undefined) entry.options = control.options;
    if (control.itemFields !== undefined) entry.itemFields = control.itemFields;
    entry.required = member.questionToken === undefined;
    entry.optional = member.questionToken !== undefined;
    entry.value = value;
    entry.hint = hint;
    fields.push(entry);
  }
  return fields;
}

/* ---------------------------------------------------------------- zod 生成 */

/** 类型名 → 常量名：去掉 Props 后缀并转小驼峰。 */
function constNameOf(name) {
  const base = name.replace(/Props$/, '');
  return base.charAt(0).toLowerCase() + base.slice(1);
}

/** 字段名安全地作为对象键。 */
function keyOf(name) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name);
}

/** 一个对象的成员 → `z.object({ ... })`。 */
function membersZod(members, interfaces, constNames, kind) {
  const lines = [];
  for (const member of members) {
    if (!ts.isPropertySignature(member) || member.name === undefined || member.type === undefined)
      continue;
    const key = member.name.getText();
    const { hint } = splitExample(docOf(member));
    let expr = zodOf(member.type, interfaces, constNames, kind);
    if (hint !== '') expr = `${expr}.describe(${JSON.stringify(hint)})`;
    if (member.questionToken !== undefined) expr = `${expr}.optional()`;
    lines.push(`  ${keyOf(key)}: ${expr},`);
  }
  return `z.object({\n${lines.join('\n')}\n})`;
}

/** TypeScript 类型节点 → zod 表达式。 */
function zodOf(typeNode, interfaces, constNames, kind) {
  const node = unwrapUnion(typeNode);

  if (ts.isArrayTypeNode(node)) {
    return `z.array(${zodOf(node.elementType, interfaces, constNames, kind)})`;
  }
  if (ts.isTypeLiteralNode(node)) {
    return membersZod(node.members, interfaces, constNames, kind);
  }
  if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText();
    const alias = ALIASES.get(name);
    if (alias !== undefined) return `z.enum(${JSON.stringify(alias)})`;
    if (name === 'Record') {
      const args = node.typeArguments;
      if (args === undefined || args.length !== 2)
        fail(`${kind} 的 Record 需要两个类型参数：${node.getText()}`);
      return `z.record(${zodOf(args[0], interfaces, constNames, kind)}, ${zodOf(args[1], interfaces, constNames, kind)})`;
    }
    if (name === 'Array' || name === 'ReadonlyArray') {
      const args = node.typeArguments;
      if (args === undefined || args.length !== 1)
        fail(`${kind} 的 ${name} 需要一个类型参数：${node.getText()}`);
      return `z.array(${zodOf(args[0], interfaces, constNames, kind)})`;
    }
    const constName = constNames.get(name);
    if (constName !== undefined) return constName;
    fail(`${kind} 不支持的类型引用：${name}（${node.getText()}）`);
  }
  if (ts.isUnionTypeNode(node)) {
    const members = node.types.filter(item => item.kind !== ts.SyntaxKind.UndefinedKeyword);
    if (members.length === 1) return zodOf(members[0], interfaces, constNames, kind);
    if (members.every(item => ts.isLiteralTypeNode(item) && ts.isStringLiteral(item.literal))) {
      return `z.enum(${JSON.stringify(members.map(item => item.literal.text))})`;
    }
    return `z.union([${members.map(item => zodOf(item, interfaces, constNames, kind)).join(', ')}])`;
  }
  if (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.ReadonlyKeyword) {
    return zodOf(node.type, interfaces, constNames, kind);
  }
  if (ts.isParenthesizedTypeNode(node)) {
    return zodOf(node.type, interfaces, constNames, kind);
  }

  switch (node.kind) {
    case ts.SyntaxKind.StringKeyword:
      return 'z.string()';
    case ts.SyntaxKind.NumberKeyword:
      return 'z.number()';
    case ts.SyntaxKind.BooleanKeyword:
      return 'z.boolean()';
    default:
      break;
  }

  fail(`${kind} 不支持的类型：${node.getText()}`);
}

/** 一个卡片的 schema 常量块。 */
function renderSchemaBlock(card) {
  const constNames = new Map();
  for (const name of card.interfaces.keys()) constNames.set(name, constNameOf(name));

  const blocks = [];
  for (const statement of card.source.statements) {
    if (!ts.isInterfaceDeclaration(statement)) continue;
    const constName = constNames.get(statement.name.text);
    if (constName === undefined)
      fail(`${card.kind} 的 interface ${statement.name.text} 没有常量名`);
    const body = membersZod(statement.members, card.interfaces, constNames, card.kind);
    const doc = docOf(statement);
    blocks.push(
      `/** ${doc === '' ? statement.name.text : doc.replace(/\*\//g, '* /')} */\nconst ${constName} = ${body};`
    );
  }

  if (card.root === 'array') {
    const alias = card.source.statements.find(
      statement =>
        ts.isTypeAliasDeclaration(statement) && statement.name.text === `${card.kind}Props`
    );
    if (
      alias === undefined ||
      !ts.isTypeAliasDeclaration(alias) ||
      !ts.isArrayTypeNode(alias.type)
    ) {
      fail(`${card.kind} 的根类型不是数组`);
    }
    const element = alias.type.elementType;
    if (!ts.isTypeReferenceNode(element)) fail(`${card.kind} 的数组元素不是具名类型`);
    const itemConst = constNames.get(element.typeName.getText());
    if (itemConst === undefined)
      fail(`${card.kind} 的数组元素 ${element.typeName.getText()} 没有常量名`);
    blocks.push(
      `/** ${card.meta.title} */\nconst ${constNameOf(card.kind)} = z.array(${itemConst});`
    );
  }

  return blocks.join('\n\n');
}

/** 缩进 JSON 文本。 */
function indentJson(value, spaces) {
  const text = JSON.stringify(value, null, 2);
  return text
    .split('\n')
    .map((line, index) => (index === 0 ? line : `${' '.repeat(spaces)}${line}`))
    .join('\n');
}

/** 生成宿主契约源码；没有卡片时给最小模块。 */
function renderContract(cards) {
  if (cards.length === 0) return renderEmptyContract();
  const schemaBlocks = cards.map(card => renderSchemaBlock(card)).join('\n\n');

  const specs = cards
    .map(card =>
      [
        `  ${card.kind}: {`,
        `    kind: '${card.kind}',`,
        `    toolName: '${card.meta.toolName}',`,
        `    title: '${card.meta.title}',`,
        `    usage: ${JSON.stringify(card.meta.usage)},`,
        `    root: '${card.root}',`,
        `    exposed: ${card.meta.exposed === true},`,
        `    schema: ${constNameOf(card.kind)},`,
        `    fields: ${indentJson(card.fields, 4)},`,
        '  },'
      ].join('\n')
    )
    .join('\n');

  const union = cards
    .map(
      card => `  z.object({ kind: z.literal('${card.kind}'), props: ${constNameOf(card.kind)} }),`
    )
    .join('\n');

  return `// 由 tools/gen-content.mjs 生成，勿手改。
import * as z from 'zod';

${schemaBlocks}

export const CONTENT_SPECS = {
${specs}
} as const;

export type ContentKind = keyof typeof CONTENT_SPECS;
export type ContentSpecOf<K extends ContentKind> = (typeof CONTENT_SPECS)[K];
export type ContentProps<K extends ContentKind> = z.infer<ContentSpecOf<K>['schema']>;
export type ContentBlock = {
  [K in ContentKind]: { kind: K; props: ContentProps<K> };
}[ContentKind];

export const CONTENT_KINDS = Object.keys(CONTENT_SPECS) as ContentKind[];

export const contentBlockSchema = z.union([
${union}
]) as unknown as z.ZodType<ContentBlock>;

/** 模型可见的展示工具路由表 */
export function contentGuidance(): string {
  return CONTENT_KINDS
    .filter(kind => CONTENT_SPECS[kind].exposed)
    .map(kind => {
      const spec = CONTENT_SPECS[kind];
      return \`- \${spec.toolName}（\${spec.title}）：\${spec.usage}\`;
    })
    .join('\\n');
}
`;
}

/** 没有卡片时的最小契约：模型侧不存在展示工具 */
function renderEmptyContract() {
  return `// 由 tools/gen-content.mjs 生成，勿手改。
// 当前没有任何展示卡片：模型侧没有展示工具，查询结果由前端视图渲染。

export const CONTENT_SPECS = {} as const;

export type ContentKind = keyof typeof CONTENT_SPECS;
export const CONTENT_KINDS = Object.keys(CONTENT_SPECS) as ContentKind[];

/** 模型可见的展示工具路由表 */
export function contentGuidance(): string {
  return '';
}
`;
}

/* ---------------------------------------------------------------- 组件解析 */

/** 读一个组件的 Props：根形态、字段与源码。 */
function readCard(kind) {
  const file = join(IMPL_DIR, kind, 'index.tsx');
  if (!existsSync(file)) fail(`缺少 impl/${kind}/index.tsx`);
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.ES2023,
    true
  );

  let propsInterface;
  let itemInterface;
  let root = 'object';
  const interfaces = new Map();
  for (const statement of source.statements) {
    if (ts.isInterfaceDeclaration(statement)) {
      interfaces.set(statement.name.text, statement);
      if (statement.name.text === `${kind}Props`) propsInterface = statement;
      if (statement.name.text === `${kind}ItemProps`) itemInterface = statement;
    }
    if (ts.isTypeAliasDeclaration(statement) && statement.name.text === `${kind}Props`) {
      if (ts.isArrayTypeNode(statement.type)) root = 'array';
    }
  }

  const shape = root === 'array' ? itemInterface : propsInterface;
  if (shape === undefined)
    fail(`${kind} 里找不到 ${root === 'array' ? `${kind}ItemProps` : `${kind}Props`} interface`);
  return {
    kind,
    root,
    fields: fieldsOf(shape, interfaces),
    componentFile: `impl/${kind}/index.tsx`,
    source,
    interfaces
  };
}

/* ---------------------------------------------------------------- 主流程 */

function collect() {
  ALIASES = readAliases();
  if (!existsSync(META_FILE) || !existsSync(IMPL_DIR)) return { order: [], cards: [] };
  const order = readMetaOrder();
  const cards = order.map(kind => {
    const meta = readMeta(kind);
    const card = readCard(kind);
    if (meta.root !== card.root) {
      fail(`${kind} 的 meta.root 是 ${meta.root}，但组件 Props 的根形态是 ${card.root}`);
    }
    return { ...card, meta };
  });
  return { order, cards };
}

function renderLab(cards) {
  const items = cards.map(({ kind, meta, componentFile, root, fields }) => ({
    kind,
    name: meta.title,
    componentFile,
    root,
    fields
  }));
  return `${JSON.stringify({ version: 1, cards: items }, null, 2)}\n`;
}

function main() {
  const checking = process.argv.includes('--check');
  const { cards } = collect();
  const labNext = cards.length === 0 ? null : renderLab(cards);
  const contractNext = renderContract(cards);
  const labCurrent = existsSync(LAB_OUT) ? readFileSync(LAB_OUT, 'utf8') : null;
  const contractCurrent = existsSync(CONTRACT_OUT) ? readFileSync(CONTRACT_OUT, 'utf8') : null;

  if (checking) {
    if (labNext !== null && labCurrent !== labNext) {
      fail(
        'content-cards.generated.json 与组件源码不一致；运行 node tools/gen-content.mjs 重新生成'
      );
    }
    if (contractCurrent !== contractNext) {
      fail('宿主 content 契约与组件源码不一致；运行 node tools/gen-content.mjs 重新生成');
    }
    console.log('content-cards.generated.json 与宿主 content 契约均与源码一致');
    return;
  }

  if (labNext === null) console.log('没有展示卡片，跳过 content-cards.generated.json');
  else if (labCurrent === labNext) console.log('content-cards.generated.json 已是最新，未改动');
  else {
    writeFileSync(LAB_OUT, labNext, 'utf8');
    console.log(`写入 ${LAB_OUT}`);
  }

  if (contractCurrent === contractNext) console.log('宿主 content 契约已是最新，未改动');
  else {
    mkdirSync(dirname(CONTRACT_OUT), { recursive: true });
    writeFileSync(CONTRACT_OUT, contractNext, 'utf8');
    console.log(`写入 ${CONTRACT_OUT}`);
  }

  for (const card of cards) {
    console.log(
      `[${card.kind}] ${card.meta.title} · ${card.root} → ${card.fields.length} 个字段 · ${card.meta.toolName}`
    );
  }
}

try {
  main();
} catch (error) {
  if (error && error.isGeneratorError) console.error(`生成失败：${error.message}`);
  else console.error(`生成失败（未预期错误）：${error && error.stack ? error.stack : error}`);
  process.exitCode = 1;
}
