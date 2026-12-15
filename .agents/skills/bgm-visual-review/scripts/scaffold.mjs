/**
 * 基线审阅页脚手架
 *
 * 职责：把固定资产复制到场景目录，并写一份空配置。
 * 边界：不读用例、不生成截图、不批准基线。
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 仓库根：脚本在 .agents/skills/<skill>/scripts/ 下 */
const REPO_ROOT = resolve(fileURLToPath(new URL('../../../../', import.meta.url)));
/** 模板目录 */
const TEMPLATE_DIR = resolve(fileURLToPath(new URL('../templates', import.meta.url)));

const args = process.argv.slice(2);
const scenario = args[0];
if (scenario === undefined || scenario.startsWith('--')) {
  console.error(
    '用法：node scripts/scaffold.mjs <场景> [--template id] [--title 名称] [--component 目录名] [--path 目录]'
  );
  process.exit(1);
}

const options = { template: scenario, title: scenario, component: '', path: '' };
for (let index = 1; index < args.length; index += 1) {
  const key = args[index];
  const value = args[index + 1];
  if (value === undefined) continue;
  if (key === '--template') options.template = value;
  else if (key === '--title') options.title = value;
  else if (key === '--component') options.component = value;
  else if (key === '--path') options.path = value;
  else continue;
  index += 1;
}

const target =
  options.path === '' ? join(REPO_ROOT, 'artifacts', 'reviews', scenario) : resolve(options.path);
mkdirSync(join(target, 'images'), { recursive: true });

const files = [
  ['review.html', 'index.html'],
  ['review.css', 'review.css'],
  ['review.js', 'review.js'],
  ['approve-server.mjs', 'approve-server.mjs']
];
for (const [from, to] of files) {
  copyFileSync(join(TEMPLATE_DIR, from), join(target, to));
}

const configPath = join(target, 'config.json');
if (!existsSync(configPath)) {
  const config = {
    template: options.template,
    title: options.title,
    component: options.component,
    testUrl: '',
    fields: [],
    cases: {}
  };
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  console.log(`写入空配置：${configPath}`);
} else {
  console.log(`保留已有配置：${configPath}`);
}

console.log(`场景目录：${target}`);
console.log('下一步：填 config.json，把截图放进 images/，再运行 node approve-server.mjs');
