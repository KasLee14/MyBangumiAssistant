/**
 * 应用图标构建
 *
 * 职责：把两份 SVG 母版分别渲染成 ICO 与 web favicon。
 * 边界：只读母版、只写产物；不改源码、不碰窗口配置。
 *
 * 白底母版 app-icon-solid.svg → 多尺寸 ICO（桌面窗口与 electron-builder 打包图标）；
 * 透明母版 app-icon.svg → web/public/favicon.svg（浏览器标签页）。
 * ICO 内部是 PNG-in-ICO；需要单张 PNG 素材时再按 ICON_SIZES 补生成。
 * 用 Electron 自身渲染而不是引入图像依赖：Chromium 的渲染结果与最终显示一致，
 * 且项目里已有 electron.exe。用法：npm run build:icon
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);

/**
 * 不是 Electron 主进程时，转交给 electron.exe 重跑自己。
 * 宿主环境（如 DSH）会带 ELECTRON_RUN_AS_NODE，Electron 见到它就退化成纯 Node，
 * `electron` 模块只剩路径字符串；同时在命令行关沙箱，本机这类 Windows 环境会在 ready 前崩。
 */
if (!process.versions.electron) {
  const electronPath = require('electron');
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const result = spawnSync(electronPath, [import.meta.filename, '--no-sandbox'], {
    stdio: 'inherit',
    env
  });
  process.exit(result.status ?? 1);
}

const { app, BrowserWindow } = await import('electron');

const ROOT = join(import.meta.dirname, '..');
const ICON_DIR = join(ROOT, 'assets', 'icon');
/** 透明母版：浏览器标签页用，原样复制成 favicon。 */
const SVG_PATH = join(ICON_DIR, 'app-icon.svg');
/** 白底母版：桌面窗口与打包用，渲染成多尺寸 ICO。 */
const SOLID_SVG_PATH = join(ICON_DIR, 'app-icon-solid.svg');
const WEB_PUBLIC = join(ROOT, 'web', 'public');

// 同桌面壳：默认 userData 目录在本机对 Chromium 的沙箱文件访问会拒绝，缓存建不起来
// 会让进程在 ready 之前以 0xC0000005 退出。挪到仓库内被忽略的 runtime/ 下。
app.setPath('userData', join(ROOT, 'runtime', 'icon-build'));
// 离屏渲染用软件光栅化就够；开着 GPU 会让这台的 GPU 进程在建 ShaderCache 时崩掉主进程。
app.disableHardwareAcceleration();
// 离屏窗口在渲染后立刻销毁，默认行为是「窗口全关就退出应用」，会把后面的写文件全掐掉。
app.on('window-all-closed', () => {
  /* 由 main 完成后再 quit */
});

/** Electron 在 Windows 下 stdout 常常丢失，过程日志同时落一份文件，便于定位卡在哪一步。 */
const LOG_FILE = join(ROOT, 'runtime', 'icon-build.log');
const log = message => {
  const line = `${new Date().toISOString()} ${message}`;
  try {
    appendFileSync(LOG_FILE, line + '\n');
  } catch {
    /* 日志失败不影响构建 */
  }
  console.log(line);
};

/** ICO 内含的尺寸；Windows 10/11 会按 DPI 自动挑最合适的一档。 */
const ICO_SIZES = [16, 24, 32, 48, 256];

/** 渲染画布边长，与母版 viewBox 一致。 */
const CANVAS = 512;

/**
 * 打包 ICO（PNG-in-ICO）。
 * ICONDIR 头 6 字节 + 每张 16 字节目录项 + 各张 PNG 原始字节；Windows Vista 起支持内嵌 PNG。
 */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  const bodies = [];
  let offset = 6 + images.length * 16;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    // 256 及以上在 ICO 目录里记作 0
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // 调色板数
    entry.writeUInt8(0, 3); // 保留
    entry.writeUInt16LE(1, 4); // 颜色平面
    entry.writeUInt16LE(32, 6); // 位深
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
    bodies.push(data);
  }
  return Buffer.concat([header, ...entries, ...bodies]);
}

/** 离屏渲染指定母版，返回 512 见方的 NativeImage。 */
async function renderMaster(svgPath) {
  const svg = await readFile(svgPath, 'utf8');
  const html = `<!doctype html><html><head><meta charset="utf-8">
    <style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}
    svg{display:block;width:${CANVAS}px;height:${CANVAS}px}</style></head>
    <body>${svg}</body></html>`;

  const window = new BrowserWindow({
    width: CANVAS,
    height: CANVAS,
    useContentSize: true,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: { backgroundThrottling: false }
  });

  try {
    await window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    // 等滤镜与渐变完成首帧绘制，否则 capturePage 可能拿到空白
    await new Promise(resolve => setTimeout(resolve, 350));
    const shot = await window.webContents.capturePage();
    // 高 DPI 下截图可能大于 512，统一缩放回母版尺寸再降采样
    const { width } = shot.getSize();
    return width === CANVAS
      ? shot
      : shot.resize({ width: CANVAS, height: CANVAS, quality: 'best' });
  } finally {
    window.destroy();
  }
}

async function main() {
  log('start');
  await app.whenReady();
  log('ready');
  await mkdir(ICON_DIR, { recursive: true });
  await mkdir(WEB_PUBLIC, { recursive: true });

  const master = await renderMaster(SOLID_SVG_PATH);
  log(`rendered ${JSON.stringify(master.getSize())}`);
  const pngBySize = new Map();

  for (const size of ICO_SIZES) {
    const image =
      size === CANVAS ? master : master.resize({ width: size, height: size, quality: 'best' });
    pngBySize.set(size, image.toPNG());
  }

  const ico = buildIco(ICO_SIZES.map(size => ({ size, data: pngBySize.get(size) })));
  await writeFile(join(ICON_DIR, 'app-icon.ico'), ico);
  log(`ico ${ico.length}`);

  await copyFile(SVG_PATH, join(WEB_PUBLIC, 'favicon.svg'));
  log('favicon copied');

  log(
    `完成：${join(ICON_DIR, 'app-icon.ico')}（${ICO_SIZES.map(s => `${s}px`).join('/')}，${ico.length} 字节）`
  );
  log(`完成：${join(WEB_PUBLIC, 'favicon.svg')}`);
}

main()
  .then(() => app.quit())
  .catch(error => {
    const detail = error instanceof Error ? error.stack : String(error);
    log(`FAILED ${detail}`);
    console.error(detail);
    app.exit(1);
  });
