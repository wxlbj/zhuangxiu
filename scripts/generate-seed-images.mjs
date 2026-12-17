import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'seed');
const baseUrl = process.env.RENDER_BASE_URL || 'http://127.0.0.1:3000';
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.split('=')[1].split(',') : null;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const executablePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error('未找到 Chrome/Edge，可通过 CHROME_PATH 指定浏览器路径');
  process.exit(1);
}

const TARGETS = [
  { name: 'hero', preset: 'hero', width: 1600, height: 1000 },
  { name: 'product-yunjing', preset: 'product-yunjing', width: 1200, height: 900 },
  { name: 'product-lanjing', preset: 'product-lanjing', width: 1200, height: 900 },
  { name: 'product-muguang', preset: 'product-muguang', width: 1200, height: 900 },
  { name: 'product-xinghe', preset: 'product-xinghe', width: 1200, height: 900 },
  { name: 'product-qiyun', preset: 'product-qiyun', width: 1200, height: 900 },
  { name: 'product-yufeng', preset: 'product-yufeng', width: 1200, height: 900 },
  { name: 'scene-living', preset: 'scene-living', width: 1400, height: 900 },
  { name: 'scene-kitchen', preset: 'scene-kitchen', width: 1200, height: 900 },
  { name: 'scene-bedroom', preset: 'scene-bedroom', width: 1200, height: 900 },
  { name: 'scene-study', preset: 'scene-study', width: 1200, height: 900 },
  { name: 'scene-balcony', preset: 'scene-balcony', width: 1200, height: 900 },
  { name: 'scene-lounge', preset: 'scene-lounge', width: 1400, height: 900 },
];

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'],
});
let errors = 0;

for (const target of TARGETS) {
  if (only && !only.includes(target.name)) continue;
  // 每张图使用独立页面，避免软件 WebGL 上下文累积导致渲染异常
  const context = await browser.newContext({
    viewport: { width: target.width, height: target.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on('pageerror', (err) => {
    errors += 1;
    console.error(`[${target.name}] pageerror`, err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(`[${target.name}] console`, msg.text());
  });
  try {
    await page.goto(`${baseUrl}/render?preset=${encodeURIComponent(target.preset)}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('.render-lab canvas', { timeout: 30000 });
    await page.waitForTimeout(1500);
    const hasFallback = await page.locator('.showroom-fallback').count();
    if (hasFallback) {
      console.error(`${target.name}: 渲染失败（WebGL fallback）`);
      errors += 1;
      continue;
    }
    const outPath = path.join(outDir, `${target.name}.jpg`);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 90 });
    const size = fs.statSync(outPath).size;
    console.log(`${target.name}.jpg  ${target.width}x${target.height}  ${(size / 1024).toFixed(0)} KB`);
  } catch (err) {
    console.error(`${target.name}: ${err.message}`);
    errors += 1;
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

await browser.close();
if (errors) {
  console.error(`完成，但有 ${errors} 个错误`);
  process.exit(1);
}
console.log('种子渲染图已生成：', outDir);
