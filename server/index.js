import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app.js';
import { DEFAULT_ADMIN_PASSWORD, DEFAULT_ADMIN_USERNAME } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const dev = args.includes('--dev') || (process.env.NODE_ENV !== 'production' && !args.includes('--prod'));
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const dataDir = process.env.DATA_DIR || path.join(rootDir, 'data');
const dbPath = process.env.DB_PATH || path.join(dataDir, 'app.db');
const uploadsDir = process.env.UPLOADS_DIR || path.join(dataDir, 'uploads');

const { app, db } = createApp({ dbPath, uploadsDir });
const server = http.createServer(app);

if (dev) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root: rootDir,
    configFile: path.join(rootDir, 'vite.config.js'),
    server: { middlewareMode: true, hmr: { server } },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distDir = path.join(rootDir, 'dist');
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    console.error('未找到 dist/index.html，请先执行 pnpm build');
    process.exit(1);
  }
  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        if (/[\\/]assets[\\/]/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    }),
  );
  app.get('*', (req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    return res.sendFile(indexPath);
  });
  app.use((req, res) => res.status(404).type('text/plain').send('Not Found'));
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${port} 已被占用，请设置环境变量 PORT 更换端口后重试。`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(port, host, () => {
  console.log('');
  console.log('  境筑门窗 JINGZHU · 系统已启动');
  console.log(`  官网地址：  http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  console.log(`  管理后台：  http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/admin`);
  console.log(`  运行模式：  ${dev ? '开发（Vite 中间件 + HMR）' : '生产（dist 静态资源）'}`);
  console.log(`  数据文件：  ${dbPath}`);
  if (!process.env.ADMIN_PASSWORD) {
    console.log(`  初始管理员：${DEFAULT_ADMIN_USERNAME} / ${DEFAULT_ADMIN_PASSWORD}（登录后请尽快修改密码）`);
  }
  console.log('');
});

let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`\n收到 ${signal}，正在关闭服务…`);
  server.close(() => {
    try {
      db.close();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 4000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
