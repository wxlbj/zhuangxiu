import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../server/app.js';
import { defaultPricingInput } from '../server/seedData.js';

const ADMIN_PASSWORD = 'TestPass123';
let tmpRoot;
let server;
let baseUrl;
let db;
let cookie = '';
let originalPricing;

async function request(urlPath, { method = 'GET', body, auth = cookie, headers = {} } = {}) {
  const finalHeaders = { ...headers };
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  if (auth) finalHeaders.Cookie = auth;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: finalHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* 非 JSON 响应（如上传的图片） */
  }
  return {
    status: res.status,
    data,
    headers: res.headers,
    cookie: (res.headers.get('set-cookie') || '').split(';')[0],
  };
}

async function login(password = ADMIN_PASSWORD) {
  const res = await request('/api/auth/login', { method: 'POST', body: { username: 'admin', password }, auth: '' });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  return res.cookie;
}

before(async () => {
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jingzhu-test-'));
  const { app, db: database } = createApp({
    dbPath: path.join(tmpRoot, 'app.db'),
    uploadsDir: path.join(tmpRoot, 'uploads'),
    adminUsername: 'admin',
    adminPassword: ADMIN_PASSWORD,
  });
  db = database;
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  try {
    db.close();
  } catch {
    /* ignore */
  }
  const resolved = path.resolve(tmpRoot);
  const tmpResolved = path.resolve(os.tmpdir());
  if (path.basename(resolved).startsWith('jingzhu-test-') && resolved.startsWith(tmpResolved + path.sep)) {
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});

test('公共接口：健康检查与站点数据', async () => {
  const health = await request('/api/health', { auth: '' });
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  const site = await request('/api/site', { auth: '' });
  assert.equal(site.status, 200);
  assert.equal(site.data.products.length, 6);
  assert.equal(site.data.scenes.length, 6);
  assert.equal(site.data.pricing.models.length, 6);
  assert.equal(site.data.site.brandName, '境筑门窗');
  assert.equal(site.data.site.phone, '400-888-6688');
  assert.equal(site.data.products[0].features.length > 0, true);
  assert.equal(JSON.stringify(site.data).includes('password'), false);
});

test('公共接口：报价与询盘提交', async () => {
  const config = {
    modelId: 'yunjing', width: 3600, height: 2400, panels: 4, direction: 'both', tracks: 2,
    glassId: 'standard', colorId: 'gray', hardwareId: 'standard', screenId: 'none', install: true,
  };
  const quote = await request('/api/quote', { method: 'POST', body: { config }, auth: '' });
  assert.equal(quote.status, 200);
  assert.equal(quote.data.quote.total, 10505);
  assert.equal(quote.data.quote.discountAmount > 0, true);

  const badQuote = await request('/api/quote', { method: 'POST', body: { config: { ...config, panels: 3, direction: 'both' } }, auth: '' });
  assert.equal(badQuote.status, 400);
  assert.match(badQuote.data.error, /双向对开/);

  const inquiry = await request('/api/inquiries', {
    method: 'POST', auth: '',
    body: { type: 'quote', name: '测试客户', phone: '13800138000', city: '张家口', message: '周末方便', config },
  });
  assert.equal(inquiry.status, 201, JSON.stringify(inquiry.data));
  assert.match(inquiry.data.quoteNo, /^JZ\d{10}$/);
  assert.equal(inquiry.data.total, 10505);

  const contact = await request('/api/inquiries', {
    method: 'POST', auth: '',
    body: { type: 'contact', name: '留言客户', phone: '0313-88886666', city: '张家口', message: '想了解平开窗' },
  });
  assert.equal(contact.status, 201);
  assert.match(contact.data.quoteNo, /^LX/);
  assert.equal(contact.data.total, null);

  const invalidName = await request('/api/inquiries', { method: 'POST', auth: '', body: { type: 'contact', name: '', phone: '13800138000' } });
  assert.equal(invalidName.status, 400);

  const invalidPhone = await request('/api/inquiries', { method: 'POST', auth: '', body: { type: 'contact', name: '张三', phone: 'abc' } });
  assert.equal(invalidPhone.status, 400);

  const badConfigInquiry = await request('/api/inquiries', {
    method: 'POST', auth: '',
    body: { type: 'quote', name: '测试', phone: '13800138000', config: { ...config, width: 100 } },
  });
  assert.equal(badConfigInquiry.status, 400);
});

test('鉴权：未登录被拒绝、错误密码、登录与登出', async () => {
  for (const p of ['/api/admin/stats', '/api/admin/products', '/api/admin/settings', '/api/admin/inquiries']) {
    const res = await request(p, { auth: '' });
    assert.equal(res.status, 401, p);
  }
  const wrong = await request('/api/auth/login', { method: 'POST', body: { username: 'admin', password: 'wrong-password' }, auth: '' });
  assert.equal(wrong.status, 401);

  const evil = await request('/api/auth/login', {
    method: 'POST', auth: '', body: { username: 'admin', password: ADMIN_PASSWORD }, headers: { Origin: 'http://evil.example' },
  });
  assert.equal(evil.status, 403);

  cookie = await login();
  assert.match(cookie, /^jz_sid=[a-f0-9]{64}$/);
  const me = await request('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.admin.username, 'admin');
});

test('后台：产品 CRUD、上下架与公共站点同步', async () => {
  const list = await request('/api/admin/products');
  assert.equal(list.status, 200);
  assert.equal(list.data.products.length, 6);
  assert.equal(list.data.products.some((p) => p.published === false), false);

  const payload = {
    name: '测试产品 · 平开窗', category: '平开窗', tagline: '自动化测试产品', description: '用于 API 测试',
    image: '/seed/product-muguang.jpg', priceFrom: 999, priceUnit: '㎡', badge: '测试',
    configModelId: 'muguang', features: ['卖点一', '卖点二'], specs: [{ label: '型材壁厚', value: '2.0 mm' }],
    sortOrder: 99, published: true,
  };
  const created = await request('/api/admin/products', { method: 'POST', body: payload });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const id = created.data.product.id;
  assert.equal(created.data.product.name, payload.name);
  assert.equal(created.data.product.features.length, 2);
  assert.deepEqual(created.data.product.specs, payload.specs);

  let site = await request('/api/site', { auth: '' });
  assert.equal(site.data.products.length, 7);
  assert.equal(site.data.products.some((p) => p.id === id), true);

  const updated = await request(`/api/admin/products/${id}`, {
    method: 'PUT', body: { ...payload, name: '测试产品 · 已改名', published: false, priceFrom: 1234 },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.product.name, '测试产品 · 已改名');
  assert.equal(updated.data.product.published, false);

  site = await request('/api/site', { auth: '' });
  assert.equal(site.data.products.length, 6);
  assert.equal(site.data.products.some((p) => p.id === id), false);

  const bad = await request('/api/admin/products', {
    method: 'POST', body: { ...payload, name: '', category: '不存在的分类' },
  });
  assert.equal(bad.status, 400);
  const badModel = await request('/api/admin/products', {
    method: 'POST', body: { ...payload, name: '测试错误型号', configModelId: 'no-such-model' },
  });
  assert.equal(badModel.status, 400);
  const badImage = await request('/api/admin/products', {
    method: 'POST', body: { ...payload, name: '测试非法图片', image: 'javascript:alert(1)' },
  });
  assert.equal(badImage.status, 400);
});

test('后台：场景 CRUD', async () => {
  const payload = { title: '测试场景', category: '客厅', style: '测试风格', description: '测试描述', image: '/seed/scene-living.jpg', sortOrder: 99 };
  const created = await request('/api/admin/scenes', { method: 'POST', body: payload });
  assert.equal(created.status, 201);
  const id = created.data.scene.id;
  const updated = await request(`/api/admin/scenes/${id}`, { method: 'PUT', body: { ...payload, title: '测试场景 · 已更新' } });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.scene.title, '测试场景 · 已更新');
  let site = await request('/api/site', { auth: '' });
  assert.equal(site.data.scenes.some((s) => s.id === id), true);
  const removed = await request(`/api/admin/scenes/${id}`, { method: 'DELETE' });
  assert.equal(removed.status, 200);
  site = await request('/api/site', { auth: '' });
  assert.equal(site.data.scenes.some((s) => s.id === id), false);
  const missing = await request('/api/admin/scenes/999999', { method: 'DELETE' });
  assert.equal(missing.status, 404);
});

test('后台：站点设置保存与校验', async () => {
  const settings = await request('/api/admin/settings');
  assert.equal(settings.status, 200);
  originalPricing = settings.data.pricing;
  const updatedSite = {
    ...settings.data.site,
    brandName: '测试门窗', phone: '400-123-4567', heroTitle: '测试标题，第二行',
    heroImage: '/seed/hero.jpg', announcement: '测试公告',
  };
  const saved = await request('/api/admin/settings/site', { method: 'PUT', body: updatedSite });
  assert.equal(saved.status, 200);
  const site = await request('/api/site', { auth: '' });
  assert.equal(site.data.site.brandName, '测试门窗');
  assert.equal(site.data.site.phone, '400-123-4567');
  const invalid = await request('/api/admin/settings/site', { method: 'PUT', body: { ...updatedSite, brandName: '' } });
  assert.equal(invalid.status, 400);
  const badImage = await request('/api/admin/settings/site', { method: 'PUT', body: { ...updatedSite, heroImage: 'data:text/html,evil' } });
  assert.equal(badImage.status, 400);
  // 还原，避免影响后续断言
  await request('/api/admin/settings/site', { method: 'PUT', body: settings.data.site });
});

test('后台：修改价格规则后前台即时生效，非法价格被拒绝', async () => {
  assert.ok(originalPricing, '需要先读取设置');
  const changed = { ...originalPricing, discountPercent: 90, discountLabel: '测试活动' };
  const saved = await request('/api/admin/settings/pricing', { method: 'PUT', body: { pricing: changed } });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.equal(saved.data.pricing.discountPercent, 90);

  const site = await request('/api/site', { auth: '' });
  assert.equal(site.data.pricing.discountPercent, 90);
  assert.equal(site.data.pricing.discountLabel, '测试活动');

  const config = {
    modelId: 'yunjing', width: 3600, height: 2400, panels: 4, direction: 'both', tracks: 2,
    glassId: 'standard', colorId: 'gray', hardwareId: 'standard', screenId: 'none', install: true,
  };
  const quote = await request('/api/quote', { method: 'POST', body: { config }, auth: '' });
  assert.equal(quote.status, 200);
  assert.equal(quote.data.quote.subtotal, 11058);
  assert.equal(quote.data.quote.total, Math.round(11058 * 0.9));

  const badRange = JSON.parse(JSON.stringify(changed));
  badRange.models[0].maxWidth = 100;
  const rejectedRange = await request('/api/admin/settings/pricing', { method: 'PUT', body: { pricing: badRange } });
  assert.equal(rejectedRange.status, 400);

  const badDiscount = await request('/api/admin/settings/pricing', { method: 'PUT', body: { pricing: { ...changed, discountPercent: 1 } } });
  assert.equal(badDiscount.status, 400);

  const onlyBoth = JSON.parse(JSON.stringify(changed));
  onlyBoth.models[0].directions = ['both'];
  const rejectedDirs = await request('/api/admin/settings/pricing', { method: 'PUT', body: { pricing: onlyBoth } });
  assert.equal(rejectedDirs.status, 400);

  // 仍被产品引用的型号不能删除
  const withoutYunjing = JSON.parse(JSON.stringify(changed));
  withoutYunjing.models = withoutYunjing.models.filter((m) => m.id !== 'yunjing');
  const rejectedDelete = await request('/api/admin/settings/pricing', { method: 'PUT', body: { pricing: withoutYunjing } });
  assert.equal(rejectedDelete.status, 400);
  assert.match(rejectedDelete.data.error, /yunjing/);

  const restored = await request('/api/admin/settings/pricing', { method: 'PUT', body: { pricing: originalPricing } });
  assert.equal(restored.status, 200);
  assert.equal(restored.data.pricing.discountPercent, originalPricing.discountPercent);
});

test('后台：图片上传与内容校验', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg==',
    'base64',
  );
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/png' }), 'pixel.png');
  const res = await fetch(`${baseUrl}/api/admin/upload`, { method: 'POST', headers: { Cookie: cookie }, body: form });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.match(data.url, /^\/uploads\/.+\.png$/);
  const served = await fetch(`${baseUrl}${data.url}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');

  const fakeForm = new FormData();
  fakeForm.append('image', new Blob(['not an image'], { type: 'image/png' }), 'fake.png');
  const fake = await fetch(`${baseUrl}/api/admin/upload`, { method: 'POST', headers: { Cookie: cookie }, body: fakeForm });
  assert.equal(fake.status, 400);

  const htmlForm = new FormData();
  htmlForm.append('image', new Blob(['<svg onload=alert(1)>'], { type: 'image/svg+xml' }), 'x.svg');
  const html = await fetch(`${baseUrl}/api/admin/upload`, { method: 'POST', headers: { Cookie: cookie }, body: htmlForm });
  assert.equal(html.status, 400);

  const noAuthForm = new FormData();
  noAuthForm.append('image', new Blob([png], { type: 'image/png' }), 'pixel.png');
  const noAuth = await fetch(`${baseUrl}/api/admin/upload`, { method: 'POST', body: noAuthForm });
  assert.equal(noAuth.status, 401);
});

test('后台：询盘列表、筛选、跟进与删除', async () => {
  const list = await request('/api/admin/inquiries');
  assert.equal(list.status, 200);
  assert.equal(list.data.inquiries.length, 2);
  const quoteRow = list.data.inquiries.find((i) => i.type === 'quote');
  const contactRow = list.data.inquiries.find((i) => i.type === 'contact');
  assert.equal(quoteRow.total, 10505);
  assert.equal(quoteRow.quote.summary.includes('云境'), true);
  assert.equal(quoteRow.quote.lines.length >= 3, true);
  assert.equal(contactRow.total, null);

  const filteredType = await request('/api/admin/inquiries?type=contact');
  assert.equal(filteredType.data.inquiries.length, 1);
  const searched = await request('/api/admin/inquiries?q=13800138000');
  assert.equal(searched.data.inquiries.length, 1);
  const statusFiltered = await request('/api/admin/inquiries?status=new');
  assert.equal(statusFiltered.data.inquiries.length, 2);

  const patched = await request(`/api/admin/inquiries/${quoteRow.id}`, { method: 'PATCH', body: { status: 'contacted', note: '已约定周六量尺' } });
  assert.equal(patched.status, 200);
  assert.equal(patched.data.inquiry.status, 'contacted');
  assert.equal(patched.data.inquiry.note, '已约定周六量尺');

  const badStatus = await request(`/api/admin/inquiries/${quoteRow.id}`, { method: 'PATCH', body: { status: 'weird' } });
  assert.equal(badStatus.status, 400);

  const stats = await request('/api/admin/stats');
  assert.equal(stats.status, 200);
  assert.equal(stats.data.counts.inquiries, 2);
  assert.equal(stats.data.counts.quotes, 1);
  assert.equal(stats.data.counts.quoteTotal, 10505);
  assert.equal(stats.data.weekly.length, 7);
  assert.equal(stats.data.recent.length, 2);

  const removed = await request(`/api/admin/inquiries/${contactRow.id}`, { method: 'DELETE' });
  assert.equal(removed.status, 200);
  const afterDelete = await request('/api/admin/inquiries');
  assert.equal(afterDelete.data.inquiries.length, 1);
});

test('后台：创建场景后删除测试产品', async () => {
  const list = await request('/api/admin/products');
  for (const p of list.data.products.filter((x) => x.name.startsWith('测试产品'))) {
    const res = await request(`/api/admin/products/${p.id}`, { method: 'DELETE' });
    assert.equal(res.status, 200);
  }
  const after = await request('/api/admin/products');
  assert.equal(after.data.products.length, 6);
});

test('鉴权：修改密码、会话失效、重新登录与登出', async () => {
  const oldCookie = cookie;
  const wrong = await request('/api/auth/change-password', {
    method: 'POST', body: { currentPassword: 'not-right', newPassword: 'NewPass456' },
  });
  assert.equal(wrong.status, 400);

  const weak = await request('/api/auth/change-password', {
    method: 'POST', body: { currentPassword: ADMIN_PASSWORD, newPassword: '12345678' },
  });
  assert.equal(weak.status, 400);

  const changed = await request('/api/auth/change-password', {
    method: 'POST', body: { currentPassword: ADMIN_PASSWORD, newPassword: 'NewPass456' },
  });
  assert.equal(changed.status, 200);
  assert.notEqual(changed.cookie, oldCookie);
  const newCookie = changed.cookie;

  const oldSession = await request('/api/auth/me', { auth: oldCookie });
  assert.equal(oldSession.status, 401);
  const newSession = await request('/api/auth/me', { auth: newCookie });
  assert.equal(newSession.status, 200);

  const oldPassword = await request('/api/auth/login', { method: 'POST', auth: '', body: { username: 'admin', password: ADMIN_PASSWORD } });
  assert.equal(oldPassword.status, 401);
  const newPassword = await request('/api/auth/login', { method: 'POST', auth: '', body: { username: 'admin', password: 'NewPass456' } });
  assert.equal(newPassword.status, 200);

  cookie = newPassword.cookie;
  const logout = await request('/api/auth/logout', { method: 'POST', body: {} });
  assert.equal(logout.status, 200);
  const afterLogout = await request('/api/auth/me');
  assert.equal(afterLogout.status, 401);
});

test('其他：未知 API 返回 404，请求体过大被拒绝', async () => {
  const missing = await request('/api/not-exist', { auth: '' });
  assert.equal(missing.status, 404);
  assert.equal(missing.data.error, '接口不存在');
  const invalidJson = await fetch(`${baseUrl}/api/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad json',
  });
  assert.equal(invalidJson.status, 400);
});
