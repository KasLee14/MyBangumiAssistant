#!/usr/bin/env node
/**
 * 装 git 钩子（`npm install` 时由 `prepare` 自动跑）。
 *
 * **为什么不用 `npx husky init`**：husky 认的是「当前目录就是 git 根」，而这个仓库是
 * 「仓库根 + `web/` 自治 npm 项目」的结构——在 `web/` 里直接跑 husky 会得到
 * `.git can't be found`。所以这里站到仓库根，把钩子目录指到 `web/.husky`：
 * `core.hooksPath` 是相对 git 根的路径，钩子本体仍然跟着 `web/` 走（前端自治）。
 *
 * 代价与边界：`web/.husky/_/` 是 husky 生成的运行期目录（自带 `.gitignore` 忽略自己），
 * 不要手改；要改钩子就改 `web/.husky/pre-commit`。
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const here = import.meta.dirname;
const repo = resolve(here, '..', '..');

if (!existsSync(resolve(repo, '.git'))) {
  // 拷出来的源码包、CI 上的浅副本都可能没有 .git；这时装钩子没有意义，也不该让安装失败。
  process.stdout.write('跳过 git 钩子：仓库根没有 .git。\n');
  process.exit(0);
}

process.chdir(repo);
const { default: husky } = await import('../node_modules/husky/index.js');
const failure = husky('web/.husky');
process.stdout.write(failure === '' ? '已安装 git 钩子（web/.husky）。\n' : `安装 git 钩子失败：${failure}\n`);
if (failure !== '') process.exitCode = 1;
