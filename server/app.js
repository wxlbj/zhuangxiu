import express from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizePricing,
  calculateQuote,
  describeConfig,
} from '../shared/pricing.js';
import {
  openDatabase,
  getSetting,
  setSetting,
  parseJson,
  nowIso,
  DEFAULT_ADMIN_USERNAME,
  DEFAULT_ADMIN_PASSWORD,
} from './db.js';
import { defaultSite } from './seedData.js';

const SESSION_COOKIE = 'jz_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PRODUCT_CATEGORIES = ['推拉门', '平开窗', '推拉窗', '阳光房', '其他'];
const INQUIRY_STATUSES = ['new', 'contacted', 'won', 'lost'];
const DUMMY_HASH = bcrypt.hashSync('jingzhu-dummy-password', 10);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const badRequest = (message) => new HttpError(400, message);
const notFound = (message = '资源不存在') => new HttpError(404, message);

const wrap = (fn) => (req, res, next) => {
  try {
    const result = fn(req, res, next);
    if (result && typeof result.catch === 'function') result.catch(next);
  } catch (err) {
    next(err);
  }
};

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function cleanText(value, label, { max = 200, required = false } = {}) {
  const text = value === null || value === undefined ? '' : String(value).trim();
  if (required && !text) throw badRequest(`${label}不能为空`);
  if (text.length > max) throw badRequest(`${label}不能超过 ${max} 个字符`);
  return text;
}

function cleanNumber(value, label, { min = 0, max = 999999, integer = false, required = false } = {}) {
  if (value === '' || value === null || value === undefined) {
    if (required) throw badRequest(`${label}不能为空`);
    return 0;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw badRequest(`${label}必须是数字`);
  if (integer && !Number.isInteger(n)) throw badRequest(`${label}必须是整数`);
  if (n < min) throw badRequest(`${label}不能小于 ${min}`);
  if (n > max) throw badRequest(`${label}不能大于 ${max}`);
  return n;
}

function cleanImageUrl(value, label = '图片地址') {
  const text = cleanText(value, label, { max: 800 });
  if (!text) return '';
  if (text.startsWith('/') && !text.startsWith('//')) return text;
  if (/^https?:\/\//i.test(text)) return text;
  throw badRequest(`${label}需为站内路径（/ 开头）或 http(s) 地址`);
}

function cleanStringArray(value, label, { maxItems = 12, maxLength = 200 } = {}) {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) throw badRequest(`${label}格式不正确`);
  if (value.length > maxItems) throw badRequest(`${label}最多 ${maxItems} 项`);
  return value
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
    .map((item) => {
      if (item.length > maxLength) throw badRequest(`${label}单项不能超过 ${maxLength} 个字符`);
      return item;
    });
}

function cleanSpecs(value) {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) throw badRequest('规格参数格式不正确');
  if (value.length > 20) throw badRequest('规格参数最多 20 项');
  return value
    .map((item) => {
      const label = cleanText(item?.label, '规格名称', { max: 40 });
      const val = cleanText(item?.value, '规格值', { max: 80 });
      return { label, value: val };
    })
    .filter((item) => item.label && item.value);
}

function productToApi(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    tagline: row.tagline,
    description: row.description,
    image: row.image,
    priceFrom: row.price_from,
    priceUnit: row.price_unit,
    badge: row.badge,
    configModelId: row.config_model_id || null,
    features: parseJson(row.features, []),
    specs: parseJson(row.specs, []),
    sortOrder: row.sort_order,
    published: Boolean(row.published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sceneToApi(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    style: row.style,
    description: row.description,
    image: row.image,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function inquiryToApi(row) {
  const quote = parseJson(row.quote_json, null);
  return {
    id: row.id,
    quoteNo: row.quote_no,
    type: row.type,
    name: row.name,
    phone: row.phone,
    city: row.city,
    message: row.message,
    status: row.status,
    note: row.note,
    config: parseJson(row.config_json, null),
    quote,
    total: row.total,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function localDay(iso) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function makeQuoteNo(db, prefix) {
  const day = localDay(new Date().toISOString()).replace(/-/g, '').slice(2);
  for (let i = 0; i < 30; i += 1) {
    const no = `${prefix}${day}${String(crypto.randomInt(0, 10000)).padStart(4, '0')}`;
    const exists = db.prepare('SELECT 1 FROM inquiries WHERE quote_no = ?').get(no);
    if (!exists) return no;
  }
  return `${prefix}${day}${Date.now().toString().slice(-6)}`;
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) return '密码至少需要 8 位';
  if (password.length > 72) return '密码不能超过 72 位';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return '密码需同时包含字母和数字';
  return null;
}

function sniffImage(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.slice(1, 4).toString('ascii') === 'PNG') return 'png';
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  const head = buffer.slice(0, 6).toString('ascii');
  if (head === 'GIF87a' || head === 'GIF89a') return 'gif';
  return null;
}

export function createApp({
  dbPath,
  uploadsDir,
  adminUsername = DEFAULT_ADMIN_USERNAME,
  adminPassword = DEFAULT_ADMIN_PASSWORD,
} = {}) {
  if (!dbPath) throw new Error('createApp 需要 dbPath');
  if (!uploadsDir) throw new Error('createApp 需要 uploadsDir');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const db = openDatabase({ dbPath, adminUsername, adminPassword });
  const app = express();
  app.disable('x-powered-by');
  // 位于可信反向代理（如 Nginx）之后时开启，限流与日志才能拿到真实客户端 IP
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  // 同源校验：浏览器发起的写请求，Origin 必须与当前 Host 一致
  app.use('/api', (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
    const origin = req.headers.origin;
    if (!origin) return next();
    try {
      if (new URL(origin).host !== req.headers.host) {
        return res.status(403).json({ error: '请求来源校验失败，请刷新页面后重试' });
      }
    } catch {
      return res.status(403).json({ error: '请求来源校验失败' });
    }
    return next();
  });

  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', fallthrough: true }));

  const loginAttempts = new Map();
  const inquiryHits = new Map();

  function hitRate(map, key, limit, windowMs) {
    const now = Date.now();
    const entry = map.get(key);
    if (!entry || now > entry.resetAt) {
      map.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    entry.count += 1;
    if (entry.count > limit) return false;
    return true;
  }

  function loginBlocked(ip) {
    const entry = loginAttempts.get(ip);
    if (!entry) return false;
    if (Date.now() > entry.resetAt) {
      loginAttempts.delete(ip);
      return false;
    }
    return entry.count >= 8;
  }

  function getPricing() {
    return normalizePricing(getSetting(db, 'pricing'));
  }

  function getSite() {
    return { ...defaultSite, ...getSetting(db, 'site', {}) };
  }

  function issueSession(req, res, adminId) {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + SESSION_TTL_MS;
    db.prepare('INSERT INTO sessions (token_hash, admin_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      sha256(token),
      adminId,
      expiresAt,
      nowIso(),
    );
    const secure = process.env.COOKIE_SECURE === '1';
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? '; Secure' : ''}`,
    );
    return token;
  }

  function clearSessionCookie(res) {
    const secure = process.env.COOKIE_SECURE === '1';
    res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`);
  }

  function currentAdmin(req) {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (!token) return null;
    const hash = sha256(token);
    const row = db
      .prepare(
        `SELECT s.token_hash, s.expires_at, a.id, a.username
         FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token_hash = ?`,
      )
      .get(hash);
    if (!row) return null;
    if (row.expires_at < Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash);
      return null;
    }
    return { id: row.id, username: row.username };
  }

  function requireAdmin(req, res, next) {
    const admin = currentAdmin(req);
    if (!admin) return res.status(401).json({ error: '登录已失效，请重新登录' });
    req.admin = admin;
    return next();
  }

  // ------------------------------------------------------------------ 公共接口
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, name: 'jingzhu-windows', time: nowIso() });
  });

  app.get('/api/site', (req, res) => {
    const pricing = getPricing();
    const products = db
      .prepare('SELECT * FROM products WHERE published = 1 ORDER BY sort_order ASC, id ASC')
      .all()
      .map(productToApi);
    const scenes = db.prepare('SELECT * FROM scenes ORDER BY sort_order ASC, id ASC').all().map(sceneToApi);
    res.json({ site: getSite(), pricing, products, scenes });
  });

  app.post('/api/quote', (req, res) => {
    const pricing = getPricing();
    const result = calculateQuote(pricing, req.body?.config ?? req.body);
    if (!result.ok) return res.status(400).json({ error: result.errors.join('；'), errors: result.errors });
    return res.json({ quote: result.quote });
  });

  app.post('/api/inquiries', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!hitRate(inquiryHits, ip, 30, 10 * 60 * 1000)) {
      return res.status(429).json({ error: '提交过于频繁，请稍后再试或直接致电我们' });
    }
    const body = req.body || {};
    const type = body.type === 'quote' ? 'quote' : 'contact';
    const name = cleanText(body.name, '称呼', { max: 40, required: true });
    const phone = cleanText(body.phone, '联系电话', { max: 24, required: true });
    if (!/^[0-9+\-\s()]{6,24}$/.test(phone) || phone.replace(/\D/g, '').length < 6) {
      throw badRequest('请填写有效的联系电话');
    }
    const city = cleanText(body.city, '所在城市', { max: 40 });
    const message = cleanText(body.message, '备注', { max: 600 });

    let quote = null;
    let config = null;
    let total = null;
    let quoteNo;
    if (type === 'quote') {
      const pricing = getPricing();
      const result = calculateQuote(pricing, body.config);
      if (!result.ok) throw badRequest(result.errors.join('；'));
      quote = result.quote;
      config = quote.config;
      total = quote.total;
      quoteNo = makeQuoteNo(db, 'JZ');
    } else {
      quoteNo = makeQuoteNo(db, 'LX');
    }

    const ts = nowIso();
    const info = db
      .prepare(
        `INSERT INTO inquiries (quote_no, type, name, phone, city, message, status, note, config_json, quote_json, total, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'new', '', ?, ?, ?, ?, ?)`,
      )
      .run(
        quoteNo,
        type,
        name,
        phone,
        city,
        message,
        config ? JSON.stringify(config) : null,
        quote ? JSON.stringify({ ...quote, summary: describeConfig(getPricing(), config) }) : null,
        total,
        ts,
        ts,
      );

    return res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), quoteNo, type, total });
  });

  // ------------------------------------------------------------------ 鉴权
  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (loginBlocked(ip)) {
      return res.status(429).json({ error: '尝试次数过多，请 10 分钟后再试' });
    }
    const username = cleanText(req.body?.username, '用户名', { max: 40, required: true });
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) return res.status(400).json({ error: '请输入密码' });
    const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
    const ok = admin ? bcrypt.compareSync(password, admin.password_hash) : bcrypt.compareSync(password, DUMMY_HASH) && false;
    if (!ok) {
      const entry = loginAttempts.get(ip);
      const now = Date.now();
      if (!entry || now > entry.resetAt) loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
      else entry.count += 1;
      return res.status(401).json({ error: '用户名或密码不正确' });
    }
    loginAttempts.delete(ip);
    issueSession(req, res, admin.id);
    return res.json({ admin: { id: admin.id, username: admin.username } });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const admin = currentAdmin(req);
    if (!admin) return res.status(401).json({ error: '未登录' });
    return res.json({ admin });
  });

  app.post('/api/auth/change-password', requireAdmin, (req, res) => {
    const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const next = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);
    if (!admin || !bcrypt.compareSync(current, admin.password_hash)) {
      throw badRequest('当前密码不正确');
    }
    const problem = validatePassword(next);
    if (problem) throw badRequest(problem);
    if (current === next) throw badRequest('新密码不能与当前密码相同');
    db.prepare('UPDATE admins SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      bcrypt.hashSync(next, 10),
      nowIso(),
      admin.id,
    );
    db.prepare('DELETE FROM sessions WHERE admin_id = ?').run(admin.id);
    issueSession(req, res, admin.id);
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------ 后台上传
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 6 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
        cb(new HttpError(400, '仅支持 JPG、PNG、WebP、GIF 图片'));
        return;
      }
      cb(null, true);
    },
  });

  app.post('/api/admin/upload', requireAdmin, upload.single('image'), (req, res) => {
    if (!req.file) throw badRequest('请选择要上传的图片');
    const ext = sniffImage(req.file.buffer);
    if (!ext) throw badRequest('图片文件内容无法识别，请更换图片后重试');
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), req.file.buffer);
    res.status(201).json({ url: `/uploads/${filename}`, size: req.file.size, type: ext });
  });

  // ------------------------------------------------------------------ 后台：概览
  app.get('/api/admin/stats', requireAdmin, (req, res) => {
    const count = (table) => db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
    const inquiries = db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC, id DESC').all();
    const now = Date.now();
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const day = localDay(new Date(now - i * 86400000).toISOString());
      days.push({ date: day, label: day.slice(5), count: 0 });
    }
    const byDay = new Map(days.map((d) => [d.date, d]));
    for (const row of inquiries) {
      const bucket = byDay.get(localDay(row.created_at));
      if (bucket) bucket.count += 1;
    }
    const quoteRows = inquiries.filter((row) => row.type === 'quote');
    res.json({
      counts: {
        products: count('products'),
        scenes: count('scenes'),
        inquiries: inquiries.length,
        newInquiries: inquiries.filter((row) => row.status === 'new').length,
        quotes: quoteRows.length,
        contacts: inquiries.filter((row) => row.type === 'contact').length,
        quoteTotal: quoteRows.reduce((sum, row) => sum + (Number(row.total) || 0), 0),
      },
      weekly: days,
      recent: inquiries.slice(0, 6).map(inquiryToApi),
    });
  });

  // ------------------------------------------------------------------ 后台：产品
  app.get('/api/admin/products', requireAdmin, (req, res) => {
    const rows = db.prepare('SELECT * FROM products ORDER BY sort_order ASC, id ASC').all().map(productToApi);
    res.json({ products: rows });
  });

  function parseProductBody(body, pricing, existingId = null) {
    const name = cleanText(body?.name, '产品名称', { max: 60, required: true });
    const category = cleanText(body?.category, '产品分类', { max: 20, required: true });
    if (!PRODUCT_CATEGORIES.includes(category)) throw badRequest(`产品分类仅支持：${PRODUCT_CATEGORIES.join('、')}`);
    const tagline = cleanText(body?.tagline, '一句话卖点', { max: 100 });
    const description = cleanText(body?.description, '产品描述', { max: 1500 });
    const image = cleanImageUrl(body?.image, '产品图片');
    const priceFrom = cleanNumber(body?.priceFrom, '参考单价', { min: 0, max: 999999 });
    const priceUnit = cleanText(body?.priceUnit || '㎡', '计价单位', { max: 8 }) || '㎡';
    if (!['㎡', '樘', '套', '米'].includes(priceUnit)) throw badRequest('计价单位仅支持 ㎡、樘、套、米');
    const badge = cleanText(body?.badge, '角标', { max: 20 });
    const configModelId = cleanText(body?.configModelId, '关联计价型号', { max: 40 }) || null;
    if (configModelId && !pricing.models.some((m) => m.id === configModelId)) {
      throw badRequest('关联的计价型号不存在，请先在“价格规则”中创建');
    }
    const features = cleanStringArray(body?.features, '产品卖点', { maxItems: 10, maxLength: 120 });
    const specs = cleanSpecs(body?.specs);
    const sortOrder = cleanNumber(body?.sortOrder, '排序值', { min: -9999, max: 9999, integer: true });
    const published = body?.published !== false && body?.published !== 0 && body?.published !== 'false';
    return { name, category, tagline, description, image, priceFrom, priceUnit, badge, configModelId, features, specs, sortOrder, published, existingId };
  }

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const pricing = getPricing();
    const p = parseProductBody(req.body, pricing);
    const ts = nowIso();
    const info = db
      .prepare(
        `INSERT INTO products (name, category, tagline, description, image, price_from, price_unit, badge, config_model_id, features, specs, sort_order, published, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(p.name, p.category, p.tagline, p.description, p.image, p.priceFrom, p.priceUnit, p.badge, p.configModelId, JSON.stringify(p.features), JSON.stringify(p.specs), p.sortOrder, p.published ? 1 : 0, ts, ts);
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json({ product: productToApi(row) });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) throw notFound('产品不存在');
    const pricing = getPricing();
    const p = parseProductBody(req.body, pricing, id);
    db.prepare(
      `UPDATE products SET name = ?, category = ?, tagline = ?, description = ?, image = ?, price_from = ?, price_unit = ?, badge = ?, config_model_id = ?, features = ?, specs = ?, sort_order = ?, published = ?, updated_at = ? WHERE id = ?`,
    ).run(p.name, p.category, p.tagline, p.description, p.image, p.priceFrom, p.priceUnit, p.badge, p.configModelId, JSON.stringify(p.features), JSON.stringify(p.specs), p.sortOrder, p.published ? 1 : 0, nowIso(), id);
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    res.json({ product: productToApi(row) });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) throw notFound('产品不存在');
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------ 后台：场景
  app.get('/api/admin/scenes', requireAdmin, (req, res) => {
    res.json({ scenes: db.prepare('SELECT * FROM scenes ORDER BY sort_order ASC, id ASC').all().map(sceneToApi) });
  });

  function parseSceneBody(body) {
    return {
      title: cleanText(body?.title, '场景标题', { max: 60, required: true }),
      category: cleanText(body?.category, '空间分类', { max: 20, required: true }),
      style: cleanText(body?.style, '风格标签', { max: 60 }),
      description: cleanText(body?.description, '场景描述', { max: 400 }),
      image: cleanImageUrl(body?.image, '场景图片'),
      sortOrder: cleanNumber(body?.sortOrder, '排序值', { min: -9999, max: 9999, integer: true }),
    };
  }

  app.post('/api/admin/scenes', requireAdmin, (req, res) => {
    const s = parseSceneBody(req.body);
    const ts = nowIso();
    const info = db
      .prepare('INSERT INTO scenes (title, category, style, description, image, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(s.title, s.category, s.style, s.description, s.image, s.sortOrder, ts, ts);
    const row = db.prepare('SELECT * FROM scenes WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json({ scene: sceneToApi(row) });
  });

  app.put('/api/admin/scenes/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM scenes WHERE id = ?').get(id);
    if (!existing) throw notFound('场景不存在');
    const s = parseSceneBody(req.body);
    db.prepare('UPDATE scenes SET title = ?, category = ?, style = ?, description = ?, image = ?, sort_order = ?, updated_at = ? WHERE id = ?').run(
      s.title, s.category, s.style, s.description, s.image, s.sortOrder, nowIso(), id,
    );
    const row = db.prepare('SELECT * FROM scenes WHERE id = ?').get(id);
    res.json({ scene: sceneToApi(row) });
  });

  app.delete('/api/admin/scenes/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM scenes WHERE id = ?').get(id);
    if (!existing) throw notFound('场景不存在');
    db.prepare('DELETE FROM scenes WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------ 后台：询盘与报价单
  app.get('/api/admin/inquiries', requireAdmin, (req, res) => {
    const { status, type, q } = req.query;
    const where = [];
    const params = [];
    if (status && status !== 'all') {
      if (!INQUIRY_STATUSES.includes(String(status))) throw badRequest('状态参数无效');
      where.push('status = ?');
      params.push(String(status));
    }
    if (type && type !== 'all') {
      if (!['quote', 'contact'].includes(String(type))) throw badRequest('类型参数无效');
      where.push('type = ?');
      params.push(String(type));
    }
    const query = String(q || '').trim().slice(0, 60);
    if (query) {
      where.push('(quote_no LIKE ? OR name LIKE ? OR phone LIKE ? OR city LIKE ?)');
      const like = `%${query.replace(/[%_]/g, '')}%`;
      params.push(like, like, like, like);
    }
    const sql = `SELECT * FROM inquiries ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC, id DESC LIMIT 500`;
    const rows = db.prepare(sql).all(...params).map(inquiryToApi);
    res.json({ inquiries: rows });
  });

  app.get('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const row = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(Number(req.params.id));
    if (!row) throw notFound('记录不存在');
    res.json({ inquiry: inquiryToApi(row) });
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
    if (!existing) throw notFound('记录不存在');
    let status = existing.status;
    let note = existing.note;
    if (req.body?.status !== undefined) {
      status = String(req.body.status);
      if (!INQUIRY_STATUSES.includes(status)) throw badRequest('状态值无效');
    }
    if (req.body?.note !== undefined) note = cleanText(req.body.note, '跟进备注', { max: 1000 });
    db.prepare('UPDATE inquiries SET status = ?, note = ?, updated_at = ? WHERE id = ?').run(status, note, nowIso(), id);
    const row = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
    res.json({ inquiry: inquiryToApi(row) });
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM inquiries WHERE id = ?').get(id);
    if (!existing) throw notFound('记录不存在');
    db.prepare('DELETE FROM inquiries WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------ 后台：站点设置与价格规则
  app.get('/api/admin/settings', requireAdmin, (req, res) => {
    res.json({ site: getSite(), pricing: getPricing() });
  });

  app.put('/api/admin/settings/site', requireAdmin, (req, res) => {
    const current = getSite();
    const next = { ...current };
    const allowed = Object.keys(defaultSite);
    for (const key of allowed) {
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, key)) {
        next[key] = cleanText(req.body[key], `站点设置 ${key}`, { max: 2000 });
      }
    }
    if (!String(next.brandName || '').trim()) throw badRequest('品牌名称不能为空');
    if (!String(next.phone || '').trim()) throw badRequest('联系电话不能为空');
    if (next.heroImage) next.heroImage = cleanImageUrl(next.heroImage, '首屏背景图');
    if (next.aboutImage) next.aboutImage = cleanImageUrl(next.aboutImage, '品牌配图');
    setSetting(db, 'site', next);
    res.json({ site: getSite() });
  });

  app.put('/api/admin/settings/pricing', requireAdmin, (req, res) => {
    let pricing;
    try {
      pricing = normalizePricing(req.body?.pricing ?? req.body);
    } catch (err) {
      throw badRequest(err.message || '价格配置校验失败');
    }
    const referenced = db
      .prepare('SELECT DISTINCT config_model_id FROM products WHERE config_model_id IS NOT NULL')
      .all()
      .map((r) => r.config_model_id);
    const missing = referenced.filter((id) => !pricing.models.some((m) => m.id === id));
    if (missing.length) {
      throw badRequest(`以下计价型号仍被产品关联，不能删除：${missing.join('、')}`);
    }
    setSetting(db, 'pricing', pricing);
    res.json({ pricing });
  });

  // API 404 与统一错误处理
  app.use('/api', (req, res) => res.status(404).json({ error: '接口不存在' }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: '图片不能超过 6MB' });
    if (err?.name === 'MulterError') return res.status(400).json({ error: '图片上传失败，请检查文件格式与大小' });
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: '请求内容过大' });
    if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: '请求数据格式不正确' });
    console.error('[server error]', err);
    return res.status(500).json({ error: '服务器开小差了，请稍后重试' });
  });

  return { app, db, uploadsDir };
}
