/**
 * 打包过滤测试
 *
 * 职责：用临时夹具验证过滤边界与普通复制
 * 边界：只读写本测试创建的临时目录
 */
import assert from 'node:assert/strict';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { test } from 'node:test';

import { runtimeCopyFilter } from './package-filters.mjs';

const excludedFiles = [
  'a.js.map',
  'a.mjs.map',
  'a.cjs.map',
  'a.css.map',
  'a.d.ts',
  'a.d.mts',
  'a.d.cts',
  'a.d.ts.map',
  'a.d.mts.map',
  'a.d.cts.map',
  'a.tsbuildinfo',
  'node_modules/pkg/node_modules/child/a.d.ts'
];

const keptFiles = [
  'a.js',
  'a.mjs',
  'a.cjs',
  'a.ts',
  'data.map',
  'a.d.ts.json',
  'package.json',
  'LICENSE',
  'a.node',
  'a.wasm',
  'folder.d.ts/keep.js',
  'node_modules/pkg/node_modules/child/index.js'
];

/** 在夹具根目录写入一个文件 */
function writeFixture(root, path, content) {
  const target = join(root, ...path.split('/'));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

/** 列出夹具内全部文件的相对路径 */
function listFiles(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

/** 读取夹具内全部文件的内容快照 */
function snapshot(root) {
  return Object.fromEntries(
    listFiles(root).map(path => [path, readFileSync(join(root, ...path.split('/')), 'utf8')])
  );
}

test('运行时复制只跳过指定后缀的普通文件', t => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'bgm-package-filters-'));
  t.after(() => rmSync(tempRoot, { recursive: true, force: true }));
  const sourceRoot = join(tempRoot, 'source');
  for (const path of [...excludedFiles, ...keptFiles]) {
    writeFixture(sourceRoot, path, `content:${path}`);
  }
  const before = snapshot(sourceRoot);

  const unfilteredRoot = join(tempRoot, 'unfiltered');
  cpSync(sourceRoot, unfilteredRoot, {
    recursive: true,
    force: true,
    dereference: true
  });
  assert.deepEqual(listFiles(unfilteredRoot), [...excludedFiles, ...keptFiles].sort());

  const filteredRoot = join(tempRoot, 'filtered');
  cpSync(sourceRoot, filteredRoot, {
    recursive: true,
    force: true,
    dereference: true,
    filter: runtimeCopyFilter
  });
  assert.deepEqual(listFiles(filteredRoot), [...keptFiles].sort());
  for (const path of keptFiles) {
    assert.equal(readFileSync(join(filteredRoot, ...path.split('/')), 'utf8'), before[path]);
  }
  assert.deepEqual(snapshot(sourceRoot), before);
});

test('未启用过滤的普通复制保留映射文件', t => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'bgm-package-copy-'));
  t.after(() => rmSync(tempRoot, { recursive: true, force: true }));
  const sourceRoot = join(tempRoot, 'source');
  writeFixture(sourceRoot, 'a.js', 'export {};');
  writeFixture(sourceRoot, 'a.js.map', '{"version":3}');

  const targetRoot = join(tempRoot, 'target');
  cpSync(sourceRoot, targetRoot, { recursive: true, force: true });
  assert.ok(listFiles(targetRoot).includes('a.js.map'));
});
