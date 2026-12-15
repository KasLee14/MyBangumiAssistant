/**
 * 视图 props 解析器
 *
 * 职责：把模板与结果接口解析成字段 schema。
 * 边界：只读类型，不解析组件实现，也不生成示例值。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const here = resolve(import.meta.dirname, '..');
const tsconfigPath = join(here, 'tsconfig.json');
const templatesDir = join(here, 'src', 'components', 'views', 'template-cards');
const resultTypesFile = join(here, '..', 'packages', 'contract', 'src', 'tool-results.ts');
const templateCasesFile = join(here, 'src', 'components', 'views', 'preview', 'template-cases.ts');

/** 建一次程序，复用 checker */
function createProgram() {
  const config = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  if (config.error !== undefined) {
    throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  }
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, here);
  const program = ts.createProgram({
    rootNames: [...parsed.fileNames, resultTypesFile],
    options: parsed.options
  });
  return { program, checker: program.getTypeChecker() };
}

/** 是否导出修饰符 */
function isExported(node) {
  return node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false;
}

/** 字面量值 */
function literalValue(type) {
  if ((type.flags & ts.TypeFlags.StringLiteral) !== 0) return type.value;
  if ((type.flags & ts.TypeFlags.NumberLiteral) !== 0) return type.value;
  if ((type.flags & ts.TypeFlags.BooleanLiteral) !== 0) return type.intrinsicName === 'true';
  return null;
}

/** 是否字面量 */
function isLiteral(type) {
  return (
    (type.flags & ts.TypeFlags.StringLiteral) !== 0 ||
    (type.flags & ts.TypeFlags.NumberLiteral) !== 0 ||
    (type.flags & ts.TypeFlags.BooleanLiteral) !== 0
  );
}

/** 取对象字段 */
function objectSchema(type, checker, depth) {
  const properties = checker.getPropertiesOfType(type);
  const fields = [];
  for (const property of properties) {
    const name = property.getName();
    if (name.startsWith('__')) continue;
    if ((property.flags & ts.SymbolFlags.Method) !== 0) continue;
    const declaration =
      property.valueDeclaration ?? property.declarations?.[0] ?? type.symbol?.declarations?.[0];
    if (declaration === undefined) continue;
    const propertyType = checker.getTypeOfSymbolAtLocation(property, declaration);
    fields.push({
      name,
      required: (property.flags & ts.SymbolFlags.Optional) === 0,
      type: schemaOf(propertyType, checker, depth + 1)
    });
  }
  return fields.length === 0 ? { kind: 'json' } : { kind: 'object', fields };
}

/** 把类型解析成 schema */
function schemaOf(type, checker, depth = 0) {
  if (depth > 12) return { kind: 'json' };
  if (type.isUnion()) {
    const parts = type.types.filter(
      part => (part.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)) === 0
    );
    const nullable = parts.length !== type.types.length;
    if (parts.length === 0) return { kind: 'json', nullable: true };
    if (parts.length === 1) {
      const schema = schemaOf(parts[0], checker, depth + 1);
      return nullable ? { ...schema, nullable: true } : schema;
    }
    if (parts.every(isLiteral)) {
      return {
        kind: 'enum',
        values: parts.map(literalValue),
        ...(nullable ? { nullable: true } : {})
      };
    }
    return { kind: 'json', ...(nullable ? { nullable: true } : {}) };
  }
  if (isLiteral(type)) {
    const value = literalValue(type);
    return value === null ? { kind: 'json' } : { kind: 'enum', values: [value] };
  }
  if ((type.flags & ts.TypeFlags.String) !== 0) return { kind: 'string' };
  if ((type.flags & ts.TypeFlags.Number) !== 0) return { kind: 'number' };
  if ((type.flags & ts.TypeFlags.Boolean) !== 0) return { kind: 'boolean' };
  if ((type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never)) !== 0) {
    return { kind: 'json' };
  }
  if (checker.isTupleType(type)) return { kind: 'json' };
  if (checker.isArrayType(type) || checker.isArrayLikeType(type)) {
    const item =
      checker.getIndexTypeOfType(type, ts.IndexKind.Number) ?? checker.getTypeArguments(type)[0];
    return item === undefined
      ? { kind: 'json' }
      : { kind: 'array', item: schemaOf(item, checker, depth + 1) };
  }
  if ((type.flags & ts.TypeFlags.Object) !== 0) {
    return objectSchema(type, checker, depth);
  }
  return { kind: 'json' };
}

/** 解析全部模板接口 */
export function parseTemplateSchemas() {
  const { program, checker } = createProgram();
  const schemas = {};
  for (const directory of readdirSync(templatesDir, { withFileTypes: true })) {
    if (!directory.isDirectory()) continue;
    const typeFile = join(templatesDir, directory.name, 'types.ts');
    const sourceFile = program.getSourceFile(typeFile);
    if (sourceFile === undefined) continue;
    const declaration = sourceFile.statements.find(
      statement =>
        ts.isInterfaceDeclaration(statement) &&
        statement.name.text.endsWith('TemplateProps') &&
        isExported(statement)
    );
    if (declaration === undefined) continue;
    const type = checker.getTypeAtLocation(declaration);
    const schema = schemaOf(type, checker);
    if (schema.kind !== 'object') continue;
    schemas[directory.name] = {
      interface: declaration.name.text,
      fields: schema.fields
    };
  }
  return schemas;
}

/** 解析全部结果接口 */
export function parseResultSchemas() {
  const { program, checker } = createProgram();
  const sourceFile = program.getSourceFile(resultTypesFile);
  if (sourceFile === undefined) throw new Error('找不到 tool-results.ts');
  const declaration = sourceFile.statements.find(
    statement => ts.isInterfaceDeclaration(statement) && statement.name.text === 'ToolResultMap'
  );
  if (declaration === undefined) throw new Error('找不到 ToolResultMap');
  const mapType = checker.getTypeAtLocation(declaration);
  const schemas = {};
  for (const property of checker.getPropertiesOfType(mapType)) {
    const name = property.getName();
    const target = property.valueDeclaration ?? property.declarations?.[0] ?? declaration;
    const type = checker.getTypeOfSymbolAtLocation(property, target);
    const schema = schemaOf(type, checker);
    if (schema.kind !== 'object') continue;
    schemas[name] = {
      interface: `ToolResultMap['${name}']`,
      fields: schema.fields
    };
  }
  return schemas;
}

/** 取数组里的用例键 */
function caseKeysOf(array) {
  const keys = [];
  for (const element of array.elements) {
    if (!ts.isObjectLiteralExpression(element)) continue;
    for (const property of element.properties) {
      if (!ts.isPropertyAssignment(property)) continue;
      const name = property.name;
      const isKey =
        (ts.isIdentifier(name) && name.text === 'key') ||
        (ts.isStringLiteral(name) && name.text === 'key');
      if (isKey && ts.isStringLiteral(property.initializer)) keys.push(property.initializer.text);
    }
  }
  return keys;
}

/** 解析模板视觉用例的键 */
export function parseTemplateCaseKeys() {
  const source = ts.createSourceFile(
    templateCasesFile,
    readFileSync(templateCasesFile, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );
  const arrays = new Map();
  let cases;
  const visit = node => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer !== undefined
    ) {
      if (ts.isArrayLiteralExpression(node.initializer)) {
        arrays.set(node.name.text, node.initializer);
      }
      if (node.name.text === 'TEMPLATE_CASES') cases = node.initializer;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (cases === undefined || !ts.isObjectLiteralExpression(cases)) {
    throw new Error('找不到 TEMPLATE_CASES');
  }
  const result = {};
  for (const property of cases.properties) {
    if (!ts.isPropertyAssignment(property)) continue;
    const name =
      ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)
        ? property.name.text
        : undefined;
    if (name === undefined) continue;
    const initializer = property.initializer;
    const array = ts.isArrayLiteralExpression(initializer)
      ? initializer
      : ts.isIdentifier(initializer)
        ? arrays.get(initializer.text)
        : undefined;
    if (array === undefined) throw new Error('模板用例不是数组：' + name);
    result[name] = caseKeysOf(array);
  }
  return result;
}

/** 直接运行时输出 JSON */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(
    `${JSON.stringify({ templates: parseTemplateSchemas(), results: parseResultSchemas() }, null, 2)}\n`
  );
}
