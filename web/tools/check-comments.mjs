#!/usr/bin/env node
/**
 * 注释风格检查：TS/TSX 文件头四行块、字段与函数各一行；CSS 每条规则上方一行，其余位置零注释。
 *
 * 规则见 web/AGENTS.md 的「注释风格」一节；用法：node tools/check-comments.mjs [子路径]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(HERE, '..', '..');
const SRC_DIR = join(ROOT, 'web', 'src');
/** 用根 node_modules 里的 TypeScript：monorepo 只装一份，脚本不猜子包的安装位置。 */
let TS_PATH;
try {
  TS_PATH = createRequire(import.meta.url).resolve('typescript');
} catch {
  console.error('找不到 TypeScript，请先在仓库根执行 npm install。');
  process.exit(1);
}

/** 各类注释的字数上限（不含空白与注释符号）。 */
const LIMIT = { headerTitle: 20, headerLine: 40, field: 20, fn: 30, constant: 30 };

const ts = (await import(pathToFileURL(TS_PATH).href)).default;
const problems = [];

const charCount = text => [...text.replace(/\s+/g, '')].length;

function collect(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      files.push(...collect(full));
      continue;
    }
    if (name.endsWith('.ts') || name.endsWith('.tsx') || name.endsWith('.css')) files.push(full);
  }
  return files;
}

/** 取节点前面的 `/** *\/` 块原文；没有则返回空串。 */
function docBlockOf(text, node) {
  const before = text.slice(node.getFullStart(), node.getStart());
  const match = /\/\*\*[\s\S]*?\*\//g;
  let last = '';
  let hit = match.exec(before);
  while (hit !== null) {
    last = hit[0];
    hit = match.exec(before);
  }
  return last;
}

/** 注释正文（去掉 `/**`、`*\/`、行首 `*` 与空白）。 */
function bodyOf(block) {
  return block
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map(line => line.replace(/^\s*\*?\s?/, ''))
    .join('')
    .trim();
}

function checkDoc(file, text, node, kind, label, docNode = node) {
  const block = docBlockOf(text, docNode);
  const where = `${relative(ROOT, file)}:${node.getStart() === 0 ? 1 : text.slice(0, node.getStart()).split('\n').length}`;
  if (block === '') {
    problems.push(`${where} 缺少注释：${label}`);
    return;
  }
  if (block.includes('\n')) {
    problems.push(`${where} 注释必须单行：${label}`);
    return;
  }
  const body = bodyOf(block);
  if (body === '') {
    problems.push(`${where} 注释为空：${label}`);
    return;
  }
  // 卡片实验室的 props 字段带「（例：值）」，例值由生成器解析，长度不设限。
  if (kind === 'field' && body.includes('（例：')) return;
  const limit = LIMIT[kind];
  if (charCount(body) > limit) {
    problems.push(`${where} 注释超过 ${limit} 字（${charCount(body)} 字）：${body}`);
  }
}

/** 文件头：四行固定字段（标题 / 职责 / 边界），且位于所有 import 之前。 */
function checkHeader(file, text, source) {
  const lines = text.split('\n');
  const start = lines.findIndex(line => line.trim() !== '');
  const where = relative(ROOT, file);
  if (start < 0) {
    problems.push(`${where}:1 空文件`);
    return;
  }
  if (lines[start].trim() !== '/**') {
    problems.push(`${where}:${start + 1} 文件头必须是多行块，首行单独写 /**`);
    return;
  }
  let end = -1;
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line === '*/') {
      end = index;
      break;
    }
    if (line.endsWith('*/')) break;
  }
  if (end < 0) {
    problems.push(`${where}:${start + 1} 文件头没有正常结束（缺单独一行的 *\/）`);
    return;
  }

  const body = lines.slice(start + 1, end).map(line => line.replace(/^\s*\*\s?/, '').trim());
  if (body.length !== 4) {
    problems.push(
      `${where}:${start + 1} 文件头必须是 4 行：标题 / 空行 / 职责 / 边界（当前 ${body.length} 行）`
    );
  } else {
    const [title, blank, duty, boundary] = body;
    if (title === '') problems.push(`${where}:${start + 2} 文件头缺标题`);
    else if (charCount(title) > LIMIT.headerTitle) {
      problems.push(
        `${where}:${start + 2} 文件头标题超过 ${LIMIT.headerTitle} 字（${charCount(title)} 字）：${title}`
      );
    }
    if (blank !== '') problems.push(`${where}:${start + 3} 标题与职责之间必须是空行（只写 *）`);
    if (!duty.startsWith('职责：'))
      problems.push(`${where}:${start + 4} 文件头第三行必须以「职责：」开头`);
    else if (charCount(duty.slice(3)) > LIMIT.headerLine) {
      problems.push(
        `${where}:${start + 4} 职责行超过 ${LIMIT.headerLine} 字（${charCount(duty.slice(3))} 字）：${duty.slice(3)}`
      );
    }
    if (!boundary.startsWith('边界：'))
      problems.push(`${where}:${start + 5} 文件头第四行必须以「边界：」开头`);
    else if (charCount(boundary.slice(3)) > LIMIT.headerLine) {
      problems.push(
        `${where}:${start + 5} 边界行超过 ${LIMIT.headerLine} 字（${charCount(boundary.slice(3))} 字）：${boundary.slice(3)}`
      );
    }
  }

  const firstImport = source.statements.find(statement => ts.isImportDeclaration(statement));
  if (firstImport !== undefined) {
    const importLine = text.slice(0, firstImport.getStart()).split('\n').length;
    if (importLine <= end + 1) {
      problems.push(`${where}:${start + 1} 文件头必须写在所有 import 之前`);
    }
  }
}

/** 行内注释：整行 `//`、代码行尾 `//`、JSX `{/* *\/}` 一律不允许（指令类除外）。 */
function checkInline(file, text) {
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    const where = `${relative(ROOT, file)}:${index + 1}`;
    if (line.includes('{/*')) {
      // JSX 里的 eslint 指令必须留在原位，不是注释风格问题。
      if (/eslint-(disable|enable)/.test(line)) return;
      problems.push(`${where} 不允许 JSX 注释`);
      return;
    }
    const at = line.indexOf('//');
    if (at < 0) return;
    const before = line.slice(0, at);
    // `https://` 的 `//` 是指定分隔符、正则里的 `\/\/` 是转义斜杠，都不是注释。
    if (before.endsWith(':') || before.endsWith('\\')) return;
    if (/eslint-disable|eslint-enable|@ts-expect-error|@ts-ignore|@ts-nocheck/.test(line)) return;
    if (before.trim() === '') {
      problems.push(`${where} 不允许整行 // 注释`);
      return;
    }
    problems.push(`${where} 不允许行尾 // 注释`);
  });
}

/** CSS 里不算「规则」的容器：它们自身不写注释，内部规则才写。 */
const CSS_CONTAINERS = ['@media', '@supports', '@keyframes'];
/** @keyframes 内部的步骤（`from` / `to` / `0%, 49%`）不是选择器规则。 */
const CSS_STEP = /^((from|to)|(\d+(\.\d+)?%)(,\s*\d+(\.\d+)?%)*)$/;

/** 找出每条 CSS 规则的起始行（块规则与单行规则都算，多行选择器取首行）。 */
function cssRuleStarts(lines) {
  const starts = [];
  for (let index = 0; index < lines.length; index += 1) {
    const head = lines[index].trim();
    if (head === '' || CSS_CONTAINERS.some(prefix => head.startsWith(prefix))) continue;
    const singleLine = head.includes('{') && head.endsWith('}');
    const blockStart = head.endsWith('{');
    if (!singleLine && !blockStart) continue;
    const selector = head.slice(0, head.indexOf('{')).trim();
    if (CSS_STEP.test(selector)) continue;
    let start = index;
    if (blockStart) {
      while (start - 1 >= 0 && lines[start - 1].trim().endsWith(',')) start -= 1;
    }
    starts.push({ index: start, selector });
  }
  return starts;
}

/** CSS：每条规则上方恰好一行注释，其余位置零注释。 */
function checkCss(file, text) {
  const lines = text.split('\n');
  const where = relative(ROOT, file);
  const commentLines = new Set();

  for (const rule of cssRuleStarts(lines)) {
    const above = rule.index - 1;
    const comment = above >= 0 ? lines[above].trim() : '';
    const isComment = comment.startsWith('/*') && comment.endsWith('*/') && comment.length > 4;
    if (!isComment) {
      problems.push(
        `${where}:${rule.index + 1} CSS 规则缺少单行注释：${rule.selector.slice(0, 40)}`
      );
      continue;
    }
    if (comment.slice(2, -2).includes('*/')) {
      problems.push(`${where}:${above + 1} CSS 注释里有重复的 *\/`);
      continue;
    }
    if (comment.slice(2, -2).trim() === '') problems.push(`${where}:${above + 1} CSS 注释为空`);
    commentLines.add(above);
  }

  lines.forEach((raw, index) => {
    if (!raw.includes('/*') && !raw.includes('*/')) return;
    if (commentLines.has(index)) return;
    const line = raw.trim();
    const beforeComment = line
      .slice(0, line.indexOf('/*') < 0 ? line.length : line.indexOf('/*'))
      .trim();
    if (beforeComment !== '') {
      problems.push(`${where}:${index + 1} CSS 不允许行内注释`);
      return;
    }
    problems.push(`${where}:${index + 1} CSS 注释只能出现在规则上方：${line.slice(0, 30)}`);
  });
}

function checkFile(file) {
  const text = readFileSync(file, 'utf8');
  if (text.trim() === '') return;
  if (file.endsWith('.css')) {
    checkCss(file, text);
    return;
  }
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.ES2023, true);

  checkHeader(file, text, source);
  checkInline(file, text);

  const walk = statement => {
    if (ts.isInterfaceDeclaration(statement)) {
      checkDoc(file, text, statement, 'fn', `interface ${statement.name.text}`);
      for (const member of statement.members) {
        if (!ts.isPropertySignature(member) && !ts.isMethodSignature(member)) continue;
        if (member.name === undefined) continue;
        checkDoc(file, text, member, 'field', `${statement.name.text}.${member.name.getText()}`);
      }
      return;
    }
    if (ts.isTypeAliasDeclaration(statement)) {
      checkDoc(file, text, statement, 'fn', `type ${statement.name.text}`);
      if (ts.isTypeLiteralNode(statement.type)) {
        for (const member of statement.type.members) {
          if (!ts.isPropertySignature(member) || member.name === undefined) continue;
          checkDoc(file, text, member, 'field', `${statement.name.text}.${member.name.getText()}`);
        }
      }
      return;
    }
    if (ts.isFunctionDeclaration(statement) && statement.name !== undefined) {
      checkDoc(file, text, statement, 'fn', `函数 ${statement.name.text}`);
      return;
    }
    if (!ts.isVariableStatement(statement)) return;
    for (const declaration of statement.declarationList.declarations) {
      const label = declaration.name.getText();
      const init = declaration.initializer;
      const isFunction =
        init !== undefined &&
        (ts.isArrowFunction(init) ||
          ts.isFunctionExpression(init) ||
          (ts.isCallExpression(init) && /memo|forwardRef/.test(init.expression.getText())));
      checkDoc(
        file,
        text,
        declaration,
        isFunction ? 'fn' : 'constant',
        isFunction ? `函数 ${label}` : `常量 ${label}`,
        statement
      );
    }
  };

  for (const statement of source.statements) walk(statement);
}

/** 可选参数：只检查 `web/src` 下的某个子路径，便于分批推进。 */
const only = process.argv[2];
const root = only === undefined ? SRC_DIR : join(SRC_DIR, only);
for (const file of collect(root)) checkFile(file);

if (problems.length === 0) {
  console.log('注释风格检查通过');
} else {
  for (const problem of problems) console.error(problem);
  console.error(`\n共 ${problems.length} 处不符合注释风格`);
  process.exitCode = 1;
}
