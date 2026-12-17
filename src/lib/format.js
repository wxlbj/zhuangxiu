export function formatMoney(value, { digits = 0, symbol = true } = {}) {
  const n = Number(value) || 0;
  const text = n.toLocaleString('zh-CN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
  return symbol ? `¥${text}` : text;
}

export function formatNumber(value) {
  return (Number(value) || 0).toLocaleString('zh-CN');
}

export function formatDate(iso, withTime = true) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const base = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  if (!withTime) return base;
  const time = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${base} ${time}`;
}

export function splitBrandName(name = '') {
  const idx = name.indexOf('·');
  if (idx > 0) return { brand: name.slice(0, idx).trim(), sub: name.slice(idx + 1).trim() };
  return { brand: name, sub: '' };
}

export function formatPhoneHref(phone = '') {
  return String(phone).replace(/[^\d+]/g, '');
}

export function digitsOnly(value = '') {
  return String(value).replace(/[^\d]/g, '');
}

export const PLACEHOLDER_IMAGE =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#162b25"/><stop offset="1" stop-color="#6d5b44"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><g fill="none" stroke="#d6b98e" stroke-width="5" opacity=".65"><rect x="330" y="180" width="540" height="440"/><path d="M600 180v440M330 400h540"/></g><text x="600" y="690" fill="#f4eadb" font-family="Arial,sans-serif" font-size="28" text-anchor="middle" opacity=".75">JINGZHU · 境筑门窗</text></svg>`,
  );
