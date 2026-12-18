import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'screenshots', 'e2e');
fs.mkdirSync(outDir, { recursive: true });
const SHOTS = !process.argv.includes('--no-shots');

const ADMIN_USER = 'admin';
const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || 'E2E@Pass1234';
const externalBase = process.env.E2E_BASE_URL || '';
const externalPass = process.env.E2E_ADMIN_PASSWORD || 'JZ@2026admin';

const chromePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find((p) => p && fs.existsSync(p));
if (!chromePath) {
  console.error('未找到 Chrome / Edge，可通过 CHROME_PATH 指定');
  process.exit(1);
}
if (!externalBase && !fs.existsSync(path.join(rootDir, 'dist', 'index.html'))) {
  console.error('缺少 dist/index.html，请先运行 pnpm build');
  process.exit(1);
}

let serverProc = null;
let tmpRoot = null;
let baseUrl = externalBase;
let adminPassword = externalBase ? externalPass : ADMIN_PASS;
let browser = null;
let exitCode = 0;
const failures = [];
const pageErrors = [];

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function startServer() {
  const port = await getFreePort();
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jingzhu-e2e-'));
  baseUrl = `http://127.0.0.1:${port}`;
  serverProc = spawn(process.execPath, ['server/index.js', '--prod'], {
    cwd: rootDir,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: tmpRoot, ADMIN_PASSWORD: adminPassword, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  serverProc.stdout.on('data', (d) => { logs += d.toString(); });
  serverProc.stderr.on('data', (d) => { logs += d.toString(); });
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      /* wait */
    }
    if (serverProc.exitCode !== null) throw new Error(`测试服务器启动失败：\n${logs}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`测试服务器启动超时：\n${logs}`);
}

async function stopServer() {
  if (browser) await browser.close().catch(() => {});
  if (serverProc) {
    serverProc.kill();
    await new Promise((r) => setTimeout(r, 500));
    serverProc = null;
  }
  if (tmpRoot) {
    const resolved = path.resolve(tmpRoot);
    const tmpResolved = path.resolve(os.tmpdir());
    if (resolved.startsWith(tmpResolved + path.sep) && path.basename(resolved).startsWith('jingzhu-e2e-')) {
      fs.rmSync(resolved, { recursive: true, force: true });
    }
    tmpRoot = null;
  }
}

function watch(page, label) {
  page.on('pageerror', (err) => pageErrors.push(`[${label}] pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // 未登录时探测 /api/auth/me 返回 401 属于预期网络响应，不视为页面错误
    if (/Failed to load resource.*(401|403)/.test(text)) return;
    pageErrors.push(`[${label}] console: ${text}`);
  });
  page.on('requestfailed', (req) => {
    if (!req.url().includes('favicon')) pageErrors.push(`[${label}] requestfailed: ${req.url()} ${req.failure()?.errorText || ''}`);
  });
}

async function shot(page, name) {
  if (!SHOTS) return;
  await page.screenshot({ path: path.join(outDir, `${name}.png`), type: 'png', timeout: 30000 }).catch((err) => {
    pageErrors.push(`[shot ${name}] ${err.message}`);
  });
}

async function step(name, fn) {
  const started = Date.now();
  try {
    await fn();
    console.log(`  ✓ ${name} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
    console.error(`  ✗ ${name}: ${err.message.split('\n')[0]}`);
    try {
      const pages = browser?.contexts().flatMap((c) => c.pages()) || [];
      if (pages[0]) await pages[0].screenshot({ path: path.join(outDir, 'failure.png'), type: 'png', timeout: 15000 });
    } catch {
      /* ignore */
    }
  }
}

async function siteData(page) {
  return page.evaluate(async () => (await fetch('/api/site')).json());
}

async function main() {
  if (!externalBase) {
    console.log('启动隔离的测试服务器（临时数据库）…');
    await startServer();
  }
  browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'],
  });

  // ======================================================================= 公共前台
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  watch(page, 'public');

  await step('首页加载：品牌、首屏与产品展示', async () => {
    await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await page.locator('.hero-quote-card').waitFor({ state: 'visible' });
    await page.waitForTimeout(1200);
    const title = await page.title();
    if (!title.includes('境筑门窗')) throw new Error(`页面标题异常：${title}`);
    const navBrand = await page.locator('.site-header .brand-text strong').first().innerText();
    if (navBrand !== '境筑门窗') throw new Error(`品牌名异常：${navBrand}`);
    const productCount = await page.locator('.product-card').count();
    if (productCount !== 6) throw new Error(`产品卡片数量应为 6，实际 ${productCount}`);
    const heroBg = await page.locator('.hero-bg').evaluate((el) => getComputedStyle(el).backgroundImage);
    if (!heroBg.includes('/seed/hero.jpg')) throw new Error('首屏背景图未加载');
    await page.waitForFunction(() => [...document.querySelectorAll('.product-media img')].slice(0, 3).every((im) => im.complete && im.naturalWidth > 0));
    await shot(page, '01-home-hero');
  });

  await step('产品筛选与详情弹窗', async () => {
    await page.locator('#products').scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    const products = page.locator('#products');
    await products.getByRole('tab', { name: '平开窗' }).click();
    await page.waitForTimeout(500);
    const filtered = await products.locator('.product-card').count();
    if (filtered !== 2) throw new Error(`平开窗筛选后应显示 2 个产品，实际 ${filtered}`);
    await products.getByRole('tab', { name: '全部' }).click();
    await page.waitForTimeout(300);
    await page.locator('.product-card .product-media').first().click();
    await page.locator('.product-modal').waitFor({ state: 'visible' });
    await page.waitForTimeout(500);
    const modalTitle = await page.locator('.product-modal h2').innerText();
    if (!modalTitle.includes('云境')) throw new Error(`产品弹窗标题异常：${modalTitle}`);
    await shot(page, '02-product-modal');
    await page.locator('.product-modal').getByRole('button', { name: /3D 定制此系列/ }).click();
    await page.locator('.product-modal').waitFor({ state: 'hidden' });
    await page.waitForTimeout(1500);
    const activeModel = await page.locator('#customize .model-card.is-active .model-info strong').innerText();
    if (activeModel !== '云境') throw new Error(`从产品详情进入配置器后型号异常：${activeModel}`);
  });

  let quoteTotal = 0;
  await step('3D 配置器：扇数、开向、材质与实时价格联动', async () => {
    const cfg = page.locator('#customize');
    await cfg.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    const stage = cfg.locator('.stage-shell');
    const canvasBox = await stage.locator('canvas').boundingBox();
    if (!canvasBox || canvasBox.width < 300 || canvasBox.height < 250) throw new Error('3D 画布尺寸异常');
    const fallback = await stage.locator('.showroom-fallback').count();
    if (fallback) throw new Error('WebGL 初始化失败，出现降级提示');
    const priceNode = cfg.locator('.price-main strong');
    const p0 = await priceNode.innerText();
    if (p0.replace(/,/g, '') !== '10505') throw new Error(`初始总价应为 10,505，实际 ${p0}`);

    const step3 = cfg.locator('.config-step').filter({ hasText: '扇数、开向与轨道' });
    await step3.getByRole('button', { name: '3 扇', exact: true }).click();
    await page.waitForTimeout(500);
    const p3 = await priceNode.innerText();
    if (p3 === p0) throw new Error('切换为 3 扇后价格没有变化');
    if (!(await step3.getByRole('button', { name: /双向对开/ }).isDisabled())) throw new Error('3 扇时双向对开按钮应为禁用状态');
    const activeDir = await step3.locator('.segmented-btn.is-active').allInnerTexts();
    if (activeDir.some((t) => t.includes('双向对开'))) throw new Error('3 扇时开向不应仍为双向对开');

    await step3.getByRole('button', { name: '4 扇', exact: true }).click();
    await page.waitForTimeout(300);
    await step3.getByRole('button', { name: /双向对开/ }).click();
    await page.waitForTimeout(400);
    const p4 = await priceNode.innerText();
    if (p4.replace(/,/g, '') !== '10505') throw new Error(`恢复 4 扇双向对开后价格应为 10,505，实际 ${p4}`);

    const step4 = cfg.locator('.config-step').filter({ hasText: '玻璃、颜色与五金' });
    await step4.locator('select').nth(0).selectOption('lowe');
    await page.waitForTimeout(350);
    await step4.getByRole('button', { name: '香槟金' }).click();
    await page.waitForTimeout(350);
    await step4.locator('select').nth(1).selectOption('imported');
    await page.waitForTimeout(350);
    await step4.locator('select').nth(2).selectOption('diamond');
    await page.waitForTimeout(500);
    const p5 = await priceNode.innerText();
    if (p5.replace(/,/g, '') === '10505') throw new Error('升级玻璃/颜色/五金/纱窗后价格未变化');
    const breakdown = await cfg.locator('.price-breakdown').innerText();
    for (const key of ['Low-E', '香槟金', '德系进口五金', '304 金刚网']) {
      if (!breakdown.includes(key)) throw new Error(`价格明细缺少升级项：${key}`);
    }
    // 取消安装
    await step4.locator('.switch-row').click();
    await page.waitForTimeout(400);
    if (await step4.locator('.switch-row input').isChecked()) throw new Error('安装开关未成功关闭');
    const p6 = await priceNode.innerText();
    if (p6 === p5) throw new Error('取消安装后价格没有变化');
    // 重新勾选安装，保持含安装方案
    await step4.locator('.switch-row').click();
    await page.waitForTimeout(300);
    quoteTotal = Number((await priceNode.innerText()).replace(/[^\d]/g, ''));

    await cfg.locator('.stage-views').getByRole('button', { name: '正面' }).click();
    await page.waitForTimeout(700);
    await cfg.locator('.stage-auto').click();
    await page.waitForTimeout(700);
    await cfg.locator('.stage-auto').click();
    await page.waitForTimeout(400);
    await shot(page, '03-configurator');
  });

  await step('提交 3D 报价单并锁定', async () => {
    const cfg = page.locator('#customize');
    await cfg.locator('.price-actions').getByRole('button', { name: '获取此方案报价' }).click();
    const modal = page.locator('.quote-modal');
    await modal.waitFor({ state: 'visible' });
    await modal.getByPlaceholder('如：王先生 / 李女士').fill('E2E客户');
    await modal.getByPlaceholder('用于接收报价与量尺预约').fill('13800138001');
    await modal.getByPlaceholder('如：张家口 / 桥西区').fill('张家口');
    await modal.getByPlaceholder('如：本周末上午方便').fill('周末上午');
    await shot(page, '04-quote-modal');
    await modal.getByRole('button', { name: /提交并锁定报价/ }).click();
    await modal.locator('.success-state p').waitFor({ state: 'visible' });
    const strongs = await modal.locator('.success-state p strong').allTextContents();
    if (!/^JZ\d{10}$/.test(strongs[0] || '')) throw new Error(`未返回有效报价单编号：${strongs[0]}`);
    if (String(strongs[1] || '').replace(/[^\d]/g, '') !== String(quoteTotal)) {
      throw new Error(`成功页金额与配置器不一致：${strongs[1]} vs ${quoteTotal}`);
    }
    await shot(page, '05-quote-success');
    await modal.getByRole('button', { name: '完成' }).click();
    await modal.waitFor({ state: 'hidden' });
  });

  await step('场景筛选、大图弹窗与预约回填', async () => {
    const scenes = page.locator('#scenes');
    await scenes.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await scenes.getByRole('tab', { name: '卧室' }).click();
    await page.waitForTimeout(700);
    const count = await scenes.locator('.scene-card').count();
    if (count !== 1) throw new Error(`卧室场景筛选后应为 1 个，实际 ${count}`);
    const title = await scenes.locator('.scene-card .scene-info strong').first().innerText();
    await scenes.locator('.scene-card').first().click();
    await page.locator('.scene-modal').waitFor({ state: 'visible' });
    await page.waitForTimeout(500);
    await shot(page, '06-scene-modal');
    await page.locator('.scene-modal').getByRole('button', { name: /预约同款设计/ }).click();
    await page.locator('.scene-modal').waitFor({ state: 'hidden' });
    await page.waitForTimeout(900);
    const msg = await page.locator('#contact textarea').inputValue();
    if (!msg.includes(title)) throw new Error('点击预约同款后，联系表单未回填场景信息');
    // 筛选还原
    await page.evaluate(() => document.querySelector('#scenes').scrollIntoView());
    await page.locator('#scenes').getByRole('tab', { name: '全部' }).click();
  });

  await step('预约量尺表单提交', async () => {
    const contact = page.locator('#contact');
    await contact.scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await contact.getByPlaceholder('如：王先生 / 李女士').fill('预约客户');
    await contact.getByPlaceholder('手机号或座机').fill('13900139000');
    await contact.getByPlaceholder('如：张家口 / 桥西区').fill('张家口');
    await contact.getByRole('button', { name: /提交预约 · 免费量尺/ }).click();
    await contact.locator('.contact-success').waitFor({ state: 'visible' });
    const text = await contact.locator('.contact-success').innerText();
    if (!/LX\d{10}/.test(text)) throw new Error('预约提交后未返回有效编号');
    await shot(page, '07-contact-success');
  });

  await context.close();

  // ======================================================================= 移动端
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const mobile = await mobileCtx.newPage();
  mobile.setDefaultTimeout(18000);
  watch(mobile, 'mobile');
  await step('移动端：首屏、菜单与 3D 配置器适配', async () => {
    await mobile.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    await mobile.locator('.hero-quote-card').waitFor({ state: 'visible' });
    await mobile.waitForTimeout(1200);
    await shot(mobile, '08-mobile-hero');
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 2) throw new Error(`移动端出现横向溢出 ${overflow}px`);
    await mobile.locator('.menu-toggle').click();
    await mobile.locator('.mobile-menu').waitFor({ state: 'visible' });
    await mobile.waitForTimeout(400);
    await shot(mobile, '09-mobile-menu');
    await mobile.locator('.mobile-menu nav a').filter({ hasText: '3D 定制' }).click();
    await mobile.waitForTimeout(900);
    if (await mobile.locator('.mobile-menu').count()) throw new Error('点击菜单后抽屉未关闭');
    await mobile.locator('#customize').scrollIntoViewIfNeeded();
    await mobile.waitForTimeout(1600);
    const priceBox = await mobile.locator('.price-card').boundingBox();
    if (!priceBox) throw new Error('移动端价格卡未渲染');
    await shot(mobile, '10-mobile-configurator');
    await mobile.locator('.price-card').scrollIntoViewIfNeeded();
    await mobile.waitForTimeout(600);
    await shot(mobile, '11-mobile-price');
    // 移动端切换扇数，确认价格联动仍工作
    const priceBefore = await mobile.locator('.price-main strong').innerText();
    const step3 = mobile.locator('#customize .config-step').filter({ hasText: '扇数、开向与轨道' });
    await step3.scrollIntoViewIfNeeded();
    await step3.getByRole('button', { name: '2 扇', exact: true }).click();
    await mobile.waitForTimeout(500);
    const priceAfter = await mobile.locator('.price-main strong').innerText();
    if (priceAfter === priceBefore) throw new Error('移动端切换扇数后价格未变化');
  });
  await mobileCtx.close();

  // ======================================================================= 后台
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const admin = await adminCtx.newPage();
  admin.setDefaultTimeout(18000);
  watch(admin, 'admin');

  await step('后台：未登录跳转与登录', async () => {
    await admin.goto(`${baseUrl}/admin/products`, { waitUntil: 'domcontentloaded' });
    await admin.waitForURL('**/admin/login', { timeout: 12000 });
    await admin.locator('.admin-login-card').waitFor({ state: 'visible' });
    await admin.waitForTimeout(900);
    await shot(admin, '12-admin-login');
    await admin.locator('input[autocomplete="current-password"]').fill('wrong-password');
    await admin.getByRole('button', { name: /进入管理后台/ }).click();
    await admin.locator('.admin-login-error').waitFor({ state: 'visible' });
    await admin.locator('input[autocomplete="current-password"]').fill(adminPassword);
    await admin.getByRole('button', { name: /进入管理后台/ }).click();
    await admin.waitForURL(/\/admin(\/products)?$/, { timeout: 12000 });
    await admin.locator('.admin-topbar').waitFor({ state: 'visible' });
    await admin.waitForTimeout(900);
  });

  await step('后台：概览数据与最新询盘', async () => {
    await admin.goto(`${baseUrl}/admin`, { waitUntil: 'domcontentloaded' });
    await admin.locator('.dash').waitFor({ state: 'visible' });
    await admin.waitForTimeout(700);
    const body = await admin.locator('.dash').innerText();
    if (!body.includes('E2E客户')) throw new Error('概览最新询盘未显示 E2E客户');
    if (!body.includes('预约客户')) throw new Error('概览最新询盘未显示 预约客户');
    await shot(admin, '13-admin-dashboard');
  });

  await step('后台：产品新增（含图片上传）、编辑、上下架与删除', async () => {
    await admin.locator('.admin-nav').getByRole('link', { name: '产品管理' }).click();
    await admin.waitForURL('**/admin/products');
    await admin.locator('.products-table').waitFor({ state: 'visible' });
    await admin.getByRole('button', { name: /新增产品/ }).click();
    const modal = admin.locator('.admin-modal');
    await modal.waitFor({ state: 'visible' });
    await modal.getByPlaceholder('如：云境 · 极窄系统推拉门').fill('E2E · 测试产品');
    await modal.getByPlaceholder(/22mm 极窄边扇/).fill('自动化测试产品卖点');
    const priceInput = modal.locator('.admin-field').filter({ hasText: '参考单价' }).locator('input');
    await priceInput.fill('1280');
    await priceInput.blur();
    await modal.locator('.admin-field').filter({ hasText: '关联 3D 计价型号' }).locator('select').selectOption('muguang');
    // 上传图片
    await modal.locator('.image-field input[type="file"]').setInputFiles(path.join(rootDir, 'public', 'seed', 'product-muguang.jpg'));
    await admin.waitForFunction(() => {
      const img = document.querySelector('.admin-modal .image-field-preview img');
      return img && img.getAttribute('src')?.startsWith('/uploads/');
    });
    await modal.locator('.admin-field').filter({ hasText: '产品卖点' }).locator('textarea').fill('第一项测试卖点\n第二项测试卖点');
    await modal.locator('.admin-field').filter({ hasText: '规格参数' }).locator('textarea').fill('型材壁厚: 2.0 mm\n边框可视面: 48 mm');
    await shot(admin, '14-admin-product-editor');
    await modal.getByRole('button', { name: '创建产品' }).click();
    await modal.waitFor({ state: 'hidden' });
    await admin.locator('.products-table').getByText('E2E · 测试产品', { exact: true }).waitFor({ state: 'visible' });

    // 编辑
    const row = admin.locator('.products-table tbody tr').filter({ hasText: 'E2E · 测试产品' });
    await row.locator('button[title="编辑"]').click();
    await modal.waitFor({ state: 'visible' });
    await modal.getByPlaceholder('如：云境 · 极窄系统推拉门').fill('E2E · 测试产品已改名');
    await modal.getByRole('button', { name: '保存修改' }).click();
    await modal.waitFor({ state: 'hidden' });
    await admin.locator('.products-table').getByText('E2E · 测试产品已改名', { exact: true }).waitFor({ state: 'visible' });

    // 下架
    const row2 = admin.locator('.products-table tbody tr').filter({ hasText: 'E2E · 测试产品已改名' });
    await row2.locator('button[title="下架"]').click();
    await row2.locator('.status-pill.is-offline').waitFor({ state: 'visible' });
    const data = await siteData(admin);
    if (data.products.some((p) => p.name.includes('E2E'))) throw new Error('下架产品仍然出现在公共站点接口中');

    // 删除
    await row2.locator('button[title="删除"]').click();
    await admin.locator('.confirm-dialog').waitFor({ state: 'visible' });
    await admin.locator('.confirm-dialog').getByRole('button', { name: '确认删除' }).click();
    await admin.locator('.confirm-dialog').waitFor({ state: 'hidden' });
    await admin.waitForFunction(() => !document.querySelector('.products-table')?.innerText.includes('E2E · 测试产品已改名'));
  });

  await step('后台：价格规则修改、前台即时生效并还原', async () => {
    await admin.locator('.admin-nav').getByRole('link', { name: '价格规则' }).click();
    await admin.waitForURL('**/admin/pricing');
    await admin.locator('.model-editor.is-open').waitFor({ state: 'visible' });
    const glassRow = admin.locator('.option-glasses .option-row').nth(1);
    const glassPrice = glassRow.locator('.option-price .num-input input');
    if ((await glassPrice.inputValue()) !== '120') throw new Error(`初始暖边玻璃加价应为 120，实际 ${await glassPrice.inputValue()}`);
    await glassPrice.fill('150');
    await glassPrice.blur();
    await admin.locator('.admin-page-actions').getByRole('button', { name: /保存价格配置/ }).click();
    await admin.locator('.admin-toast').filter({ hasText: '价格规则已保存' }).waitFor({ state: 'visible' });
    let data = await siteData(admin);
    if (data.pricing.glasses.find((g) => g.id === 'warm').pricePerSqm !== 150) throw new Error('后台修改玻璃加价后，公共接口未更新为 150');
    await shot(admin, '15-admin-pricing');
    // 还原
    await glassPrice.fill('120');
    await glassPrice.blur();
    await admin.locator('.admin-page-actions').getByRole('button', { name: /保存价格配置/ }).click();
    await admin.waitForFunction(async () => {
      const d = await (await fetch('/api/site')).json();
      return d.pricing.glasses.find((g) => g.id === 'warm').pricePerSqm === 120;
    });
    // 展开另一型号验证手风琴
    await admin.locator('.model-editor-head').nth(1).click();
    await admin.waitForTimeout(300);
    if (!(await admin.locator('.model-editor').nth(1).evaluate((el) => el.classList.contains('is-open')))) throw new Error('型号手风琴展开失败');
  });

  await step('后台：询盘详情、状态跟进与清理', async () => {
    await admin.locator('.admin-nav').getByRole('link', { name: '询盘与报价' }).click();
    await admin.waitForURL('**/admin/inquiries');
    await admin.locator('.inquiries-table').waitFor({ state: 'visible' });
    const rows = admin.locator('.inquiries-table tbody tr');
    if ((await rows.count()) !== 2) throw new Error(`询盘列表应有 2 条，实际 ${await rows.count()}`);
    const quoteRow = rows.filter({ hasText: 'E2E客户' });
    await quoteRow.getByRole('button', { name: '查看详情' }).click();
    const modal = admin.locator('.inquiry-modal');
    await modal.waitFor({ state: 'visible' });
    const modalText = await modal.innerText();
    for (const key of ['云境', 'Low-E', '香槟金', '德系进口', '304 金刚网', '报价明细']) {
      if (!modalText.includes(key)) throw new Error(`询盘详情缺少方案信息：${key}`);
    }
    await modal.locator('select').selectOption('contacted');
    await modal.getByPlaceholder(/记录沟通结果/).fill('E2E 跟进：已电话沟通，周六上门量尺');
    await shot(admin, '16-admin-inquiry-detail');
    await modal.getByRole('button', { name: /保存跟进状态/ }).click();
    await admin.locator('.admin-toast').filter({ hasText: '跟进状态已保存' }).waitFor({ state: 'visible' });
    await modal.locator('.inquiry-foot-right').getByRole('button', { name: '关闭', exact: true }).click();
    await modal.waitFor({ state: 'hidden' });
    await quoteRow.locator('.status-pill.is-contacted').waitFor({ state: 'visible' });

    // 筛选：已联系
    await admin.locator('.inquiry-tab').filter({ hasText: '已联系' }).click();
    await admin.waitForTimeout(600);
    if ((await admin.locator('.inquiries-table tbody tr').count()) !== 1) throw new Error('按“已联系”筛选后数量不为 1');
    await admin.locator('.inquiry-tab').filter({ hasText: '全部' }).click();
    await admin.waitForTimeout(600);

    // 删除两条测试询盘
    for (const name of ['E2E客户', '预约客户']) {
      const row = admin.locator('.inquiries-table tbody tr').filter({ hasText: name }).first();
      await row.locator('button[title="删除记录"]').click();
      await admin.locator('.confirm-dialog').waitFor({ state: 'visible' });
      await admin.locator('.confirm-dialog').getByRole('button', { name: '确认删除' }).click();
      await admin.locator('.confirm-dialog').waitFor({ state: 'hidden' });
      await admin.waitForTimeout(400);
    }
    await admin.locator('.admin-empty').waitFor({ state: 'visible' });
  });

  await step('后台：站点设置保存、前台同步与还原', async () => {
    await admin.locator('.admin-nav').getByRole('link', { name: '站点设置' }).click();
    await admin.waitForURL('**/admin/settings');
    await admin.locator('.settings-admin').waitFor({ state: 'visible' });
    const brandInput = admin.locator('.admin-field').filter({ hasText: '品牌中文名' }).locator('input');
    if ((await brandInput.inputValue()) !== '境筑门窗') throw new Error('站点设置未正确回填品牌名');
    const announcement = admin.locator('.admin-field').filter({ hasText: '顶部公告条文案' }).locator('input');
    const original = await announcement.inputValue();
    await announcement.fill('E2E 测试公告：预约量尺进行中');
    await admin.locator('.admin-page-actions').getByRole('button', { name: /保存站点设置/ }).click();
    await admin.locator('.admin-toast').filter({ hasText: '站点设置已保存' }).waitFor({ state: 'visible' });
    let data = await siteData(admin);
    if (data.site.announcement !== 'E2E 测试公告：预约量尺进行中') throw new Error('站点设置保存后公共接口未更新');
    await announcement.fill(original);
    await admin.locator('.admin-page-actions').getByRole('button', { name: /保存站点设置/ }).click();
    await admin.waitForFunction(async () => {
      const d = await (await fetch('/api/site')).json();
      return d.site.announcement !== 'E2E 测试公告：预约量尺进行中';
    });
    await shot(admin, '17-admin-settings');
    // 场景页仅验证加载与弹窗
    await admin.locator('.admin-nav').getByRole('link', { name: '场景案例' }).click();
    await admin.waitForURL('**/admin/scenes');
    await admin.locator('.scenes-table').waitFor({ state: 'visible' });
    await admin.getByRole('button', { name: /新增场景/ }).click();
    await admin.locator('.admin-modal').waitFor({ state: 'visible' });
    await admin.locator('.admin-modal .modal-close').click();
    await admin.waitForTimeout(300);
  });

  await adminCtx.close();

  if (pageErrors.length) {
    console.error('\n浏览器控制台 / 请求错误：');
    for (const e of pageErrors) console.error('  -', e);
    exitCode = 1;
  }
  if (failures.length) {
    console.error('\n失败步骤：');
    for (const f of failures) console.error('  -', f.split('\n')[0]);
    exitCode = 1;
  }
  if (!exitCode) console.log('\n全部端到端检查通过 ✅');
}

try {
  await main();
} catch (err) {
  console.error('E2E 运行异常：', err);
  exitCode = 1;
} finally {
  await stopServer();
}
process.exit(exitCode);
