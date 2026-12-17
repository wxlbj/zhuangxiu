import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { normalizePricing } from '../shared/pricing.js';
import { defaultSite, defaultPricingInput, defaultProducts, defaultScenes } from './seedData.js';

export const DEFAULT_ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
export const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'JZ@2026admin';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  price_from REAL NOT NULL DEFAULT 0,
  price_unit TEXT NOT NULL DEFAULT '㎡',
  badge TEXT NOT NULL DEFAULT '',
  config_model_id TEXT,
  features TEXT NOT NULL DEFAULT '[]',
  specs TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_no TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'contact',
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  note TEXT NOT NULL DEFAULT '',
  config_json TEXT,
  quote_json TEXT,
  total REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_admin ON sessions(admin_id);
CREATE INDEX IF NOT EXISTS idx_products_sort ON products(sort_order, id);
`;

export function nowIso() {
  return new Date().toISOString();
}

export function getSetting(db, key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return fallback;
  }
}

export function setSetting(db, key, value) {
  db.prepare(
    'INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, JSON.stringify(value));
}

export function parseJson(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function openDatabase({ dbPath, adminUsername = DEFAULT_ADMIN_USERNAME, adminPassword = DEFAULT_ADMIN_PASSWORD } = {}) {
  if (!dbPath) throw new Error('dbPath 不能为空');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);

  // 首次运行：写入演示内容与管理账号
  if (!getSetting(db, 'site')) setSetting(db, 'site', defaultSite);
  if (!getSetting(db, 'pricing')) setSetting(db, 'pricing', normalizePricing(defaultPricingInput));

  const productCount = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
  if (productCount === 0) {
    const insert = db.prepare(`
      INSERT INTO products (name, category, tagline, description, image, price_from, price_unit, badge,
        config_model_id, features, specs, sort_order, published, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const ts = nowIso();
    for (const p of defaultProducts) {
      insert.run(
        p.name, p.category, p.tagline, p.description, p.image, p.price_from, p.price_unit, p.badge,
        p.config_model_id, JSON.stringify(p.features), JSON.stringify(p.specs), p.sort_order, p.published, ts, ts,
      );
    }
  }

  const sceneCount = db.prepare('SELECT COUNT(*) AS c FROM scenes').get().c;
  if (sceneCount === 0) {
    const insert = db.prepare(`
      INSERT INTO scenes (title, category, style, description, image, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const ts = nowIso();
    for (const s of defaultScenes) {
      insert.run(s.title, s.category, s.style, s.description, s.image, s.sort_order, ts, ts);
    }
  }

  const adminCount = db.prepare('SELECT COUNT(*) AS c FROM admins').get().c;
  if (adminCount === 0) {
    const ts = nowIso();
    if (!adminPassword || adminPassword.length < 8) {
      throw new Error('初始管理员密码至少需要 8 位');
    }
    db.prepare('INSERT INTO admins (username, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?)').run(
      adminUsername,
      bcrypt.hashSync(adminPassword, 10),
      ts,
      ts,
    );
  }

  return db;
}
