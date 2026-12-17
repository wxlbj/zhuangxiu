/**
 * 境筑门窗 · 计价引擎（前后端共用）
 * 所有价格均以人民币元计；尺寸单位为毫米（mm）。
 * 后台保存的 pricing 配置会先经过 normalizePricing 校验，前端与后端调用同一套计算逻辑，
 * 保证用户看到的预估价、提交给后台的报价单完全一致。
 */

export const TYPES = {
  'sliding-door': {
    label: '推拉门',
    sliding: true,
    bottom: 0,
    directions: ['left', 'right', 'both'],
  },
  'sliding-window': {
    label: '推拉窗',
    sliding: true,
    bottom: 0.92,
    directions: ['left', 'right', 'both'],
  },
  'casement-window': {
    label: '平开窗',
    sliding: false,
    bottom: 0.92,
    directions: ['inner', 'outer', 'tilt'],
  },
};

export const DIRECTION_LABELS = {
  left: '向左推拉',
  right: '向右推拉',
  both: '双向对开',
  inner: '内开',
  outer: '外开',
  tilt: '内开内倒',
};

export const PANEL_OPTIONS = [1, 2, 3, 4];

const MAX_PRICE = 999999;
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const round3 = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function toNumber(value, label, { min = 0, max = MAX_PRICE, integer = false } = {}) {
  if (value === '' || value === null || value === undefined) {
    throw new Error(`${label}不能为空`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${label}必须是数字`);
  if (integer && !Number.isInteger(n)) throw new Error(`${label}必须是整数`);
  if (n < min) throw new Error(`${label}不能小于 ${min}`);
  if (n > max) throw new Error(`${label}不能大于 ${max}`);
  return n;
}

function toText(value, label, { max = 60, required = true } = {}) {
  const text = value === null || value === undefined ? '' : String(value).trim();
  if (required && !text) throw new Error(`${label}不能为空`);
  if (text.length > max) throw new Error(`${label}不能超过 ${max} 个字符`);
  return text;
}

function normalizeId(value, label) {
  const id = String(value ?? '').trim();
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/.test(id)) {
    throw new Error(`${label}的 ID 只能包含字母、数字、短横线和下划线`);
  }
  return id;
}

function normalizeOptions(list, label, mapper) {
  if (!Array.isArray(list) || list.length === 0) throw new Error(`${label}至少需要一项`);
  const seen = new Set();
  return list.map((item, index) => {
    if (!item || typeof item !== 'object') throw new Error(`${label}第 ${index + 1} 项格式不正确`);
    const id = normalizeId(item.id, `${label}第 ${index + 1} 项`);
    if (seen.has(id)) throw new Error(`${label}的 ID「${id}」重复`);
    seen.add(id);
    return mapper(item, index, id);
  });
}

/** 推拉类产品在指定扇数下可选的开向 */
export function allowedDirections(model, panels) {
  if (!model) return [];
  return (model.directions || []).filter((d) => (d === 'both' ? panels === 4 : true));
}

/** 校验并规范化后台保存的价格配置 */
export function normalizePricing(input) {
  if (!input || typeof input !== 'object') throw new Error('价格配置格式不正确');
  const discountPercent = toNumber(input.discountPercent ?? 100, '折扣百分比', { min: 50, max: 100 });
  const discountLabel = toText(input.discountLabel ?? '', '活动名称', { max: 40, required: false });
  const installationPerSqm = toNumber(input.installationPerSqm ?? 0, '安装费单价', { min: 0, max: 10000 });

  const models = (Array.isArray(input.models) ? input.models : []).map((raw, index) => {
    const tag = `型号第 ${index + 1} 项`;
    if (!raw || typeof raw !== 'object') throw new Error(`${tag}格式不正确`);
    const type = String(raw.type || '');
    if (!TYPES[type]) throw new Error(`${tag}的产品类型无效`);
    const typeMeta = TYPES[type];
    const id = normalizeId(raw.id, tag);
    const name = toText(raw.name, `${tag}名称`, { max: 50 });
    const minWidth = toNumber(raw.minWidth, `${tag}最小宽度`, { min: 200, max: 12000, integer: true });
    const maxWidth = toNumber(raw.maxWidth, `${tag}最大宽度`, { min: 200, max: 12000, integer: true });
    const minHeight = toNumber(raw.minHeight, `${tag}最小高度`, { min: 200, max: 6000, integer: true });
    const maxHeight = toNumber(raw.maxHeight, `${tag}最大高度`, { min: 200, max: 6000, integer: true });
    if (maxWidth <= minWidth) throw new Error(`${tag}的最大宽度必须大于最小宽度`);
    if (maxHeight <= minHeight) throw new Error(`${tag}的最大高度必须大于最小高度`);

    const panels = [...new Set((Array.isArray(raw.panels) ? raw.panels : []).map(Number))].sort((a, b) => a - b);
    if (!panels.length || panels.some((p) => !PANEL_OPTIONS.includes(p))) {
      throw new Error(`${tag}可选扇数只能从 1、2、3、4 中选择`);
    }
    if (type !== 'casement-window' && panels.some((p) => p < 2)) {
      throw new Error(`${tag}推拉类产品至少需要 2 扇`);
    }
    const directions = [...new Set((Array.isArray(raw.directions) ? raw.directions : []).map(String))];
    if (!directions.length || directions.some((d) => !typeMeta.directions.includes(d))) {
      throw new Error(`${tag}的开向选项与产品类型不匹配`);
    }
    const directionsUsable = directions.filter((d) => d !== 'both');
    if (!directionsUsable.length) throw new Error(`${tag}至少需要一个适用于 2 扇的开向`);

    const tracks = typeMeta.sliding
      ? [...new Set((Array.isArray(raw.tracks) ? raw.tracks : []).map(Number))].sort((a, b) => a - b)
      : [];
    if (typeMeta.sliding && (!tracks.length || tracks.some((t) => ![2, 3].includes(t)))) {
      throw new Error(`${tag}的轨道数只能选择 2 轨或 3 轨`);
    }

    const trackFees = {};
    if (typeMeta.sliding) {
      for (const t of tracks) trackFees[t] = toNumber(raw.trackFees?.[t] ?? 0, `${tag} ${t} 轨加价`, { min: 0, max: 100000 });
    }
    const directionFees = {};
    for (const d of directions) {
      directionFees[d] = toNumber(raw.directionFees?.[d] ?? 0, `${tag}「${DIRECTION_LABELS[d]}」加价`, { min: 0, max: 100000 });
    }

    const clean = {
      id,
      name,
      type,
      basePricePerSqm: toNumber(raw.basePricePerSqm, `${tag}基础价`, { min: 0, max: 100000 }),
      panelFee: toNumber(raw.panelFee ?? 0, `${tag}每扇费用`, { min: 0, max: 100000 }),
      minArea: toNumber(raw.minArea ?? 0, `${tag}最低计费面积`, { min: 0, max: 200 }),
      minAreaPerPanel: toNumber(raw.minAreaPerPanel ?? 0, `${tag}单扇最低计费面积`, { min: 0, max: 50 }),
      minWidth,
      maxWidth,
      minHeight,
      maxHeight,
      panels,
      directions,
      tracks,
      trackFees,
      directionFees,
      wideThreshold: toNumber(raw.wideThreshold ?? 99999, `${tag}超宽阈值`, { min: 100, max: 20000, integer: true }),
      wideFee: toNumber(raw.wideFee ?? 0, `${tag}超宽加价`, { min: 0, max: 100000 }),
      tallThreshold: toNumber(raw.tallThreshold ?? 99999, `${tag}超高阈值`, { min: 100, max: 10000, integer: true }),
      tallFee: toNumber(raw.tallFee ?? 0, `${tag}超高加价`, { min: 0, max: 100000 }),
    };

    // 默认配置：保证落在可选范围内，供配置器初始化使用
    const d = raw.defaults && typeof raw.defaults === 'object' ? raw.defaults : {};
    const defaultPanels = panels.includes(Number(d.panels))
      ? Number(d.panels)
      : typeMeta.sliding
        ? panels.includes(3)
          ? 3
          : panels[panels.length - 1]
        : panels.includes(2)
          ? 2
          : panels[0];
    const dirsForPanels = allowedDirections(clean, defaultPanels);
    const defaultDirection = dirsForPanels.includes(d.direction)
      ? d.direction
      : type === 'casement-window'
        ? dirsForPanels.includes('inner')
          ? 'inner'
          : dirsForPanels[0]
        : dirsForPanels.includes('left')
          ? 'left'
          : dirsForPanels[0];
    const defaultTracks = typeMeta.sliding
      ? tracks.includes(Number(d.tracks))
        ? Number(d.tracks)
        : tracks[0]
      : null;
    const pickSize = (value, min, max, fallback) => {
      const n = Number(value);
      const base = Number.isFinite(n) ? n : fallback;
      return clamp(Math.round(base / 50) * 50, min, max);
    };
    clean.defaults = {
      width: pickSize(d.width, minWidth, maxWidth, (minWidth + maxWidth) / 2),
      height: pickSize(d.height, minHeight, maxHeight, (minHeight + maxHeight) / 2),
      panels: defaultPanels,
      direction: defaultDirection,
      ...(typeMeta.sliding ? { tracks: defaultTracks } : {}),
    };
    return clean;
  });

  if (!models.length) throw new Error('至少需要一个计价型号');
  const modelIds = new Set();
  for (const m of models) {
    if (modelIds.has(m.id)) throw new Error(`型号 ID「${m.id}」重复`);
    modelIds.add(m.id);
  }

  const glasses = normalizeOptions(input.glasses, '玻璃选项', (item, index, id) => ({
    id,
    name: toText(item.name, `玻璃选项第 ${index + 1} 项名称`, { max: 50 }),
    desc: toText(item.desc ?? '', `玻璃选项第 ${index + 1} 项说明`, { max: 100, required: false }),
    pricePerSqm: toNumber(item.pricePerSqm ?? 0, `玻璃选项第 ${index + 1} 项加价`, { min: 0, max: 100000 }),
  }));

  const colors = normalizeOptions(input.colors, '颜色选项', (item, index, id) => {
    const hex = String(item.hex ?? '').trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`颜色选项第 ${index + 1} 项色值需为 #RRGGBB`);
    return {
      id,
      name: toText(item.name, `颜色选项第 ${index + 1} 项名称`, { max: 30 }),
      hex: hex.toLowerCase(),
      pricePerSqm: toNumber(item.pricePerSqm ?? 0, `颜色选项第 ${index + 1} 项加价`, { min: 0, max: 100000 }),
    };
  });

  const hardwares = normalizeOptions(input.hardwares, '五金选项', (item, index, id) => ({
    id,
    name: toText(item.name, `五金选项第 ${index + 1} 项名称`, { max: 50 }),
    desc: toText(item.desc ?? '', `五金选项第 ${index + 1} 项说明`, { max: 100, required: false }),
    pricePerPanel: toNumber(item.pricePerPanel ?? 0, `五金选项第 ${index + 1} 项加价`, { min: 0, max: 100000 }),
  }));

  const screens = normalizeOptions(input.screens, '纱窗选项', (item, index, id) => ({
    id,
    name: toText(item.name, `纱窗选项第 ${index + 1} 项名称`, { max: 50 }),
    pricePerSqm: toNumber(item.pricePerSqm ?? 0, `纱窗选项第 ${index + 1} 项加价`, { min: 0, max: 100000 }),
  }));

  return {
    discountPercent,
    discountLabel,
    installationPerSqm,
    models,
    glasses,
    colors,
    hardwares,
    screens,
  };
}

/** 生成某个型号的合法初始配置（用于切换型号、重置配置） */
export function makeDefaultConfig(pricing, modelId, overrides = {}) {
  const model =
    pricing.models.find((m) => m.id === modelId) || pricing.models.find((m) => m.id === overrides.modelId) || pricing.models[0];
  if (!model) return null;
  const meta = TYPES[model.type];
  const d = model.defaults || {};
  const panels = model.panels.includes(Number(overrides.panels)) ? Number(overrides.panels) : d.panels;
  const dirs = allowedDirections(model, panels);
  let direction = dirs.includes(overrides.direction) ? overrides.direction : d.direction;
  if (!dirs.includes(direction)) direction = dirs[0];
  const tracks = meta.sliding
    ? model.tracks.includes(Number(overrides.tracks))
      ? Number(overrides.tracks)
      : d.tracks
    : null;
  const size = (value, fallback, min, max) => {
    const n = Number(value);
    const base = Number.isFinite(n) ? n : fallback;
    return clamp(Math.round(base / 50) * 50, min, max);
  };
  const pick = (list, value) => (list.some((x) => x.id === value) ? value : list[0].id);
  return {
    modelId: model.id,
    width: size(overrides.width, d.width, model.minWidth, model.maxWidth),
    height: size(overrides.height, d.height, model.minHeight, model.maxHeight),
    panels,
    direction,
    ...(meta.sliding ? { tracks } : {}),
    glassId: pick(pricing.glasses, overrides.glassId),
    colorId: pick(pricing.colors, overrides.colorId),
    hardwareId: pick(pricing.hardwares, overrides.hardwareId),
    screenId: pick(pricing.screens, overrides.screenId),
    install: overrides.install === undefined ? true : Boolean(overrides.install),
  };
}

/** 严格校验用户提交的配置，返回中文错误列表 */
export function validateConfig(pricing, raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['配置参数缺失'], config: null };
  const model = pricing.models.find((m) => m.id === raw.modelId);
  if (!model) return { ok: false, errors: ['所选产品型号不存在，请刷新页面后重试'], config: null };
  const meta = TYPES[model.type];

  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!Number.isInteger(width)) errors.push('宽度必须填写整数毫米');
  else if (width < model.minWidth || width > model.maxWidth) {
    errors.push(`宽度需在 ${model.minWidth}–${model.maxWidth} mm 之间`);
  }
  if (!Number.isInteger(height)) errors.push('高度必须填写整数毫米');
  else if (height < model.minHeight || height > model.maxHeight) {
    errors.push(`高度需在 ${model.minHeight}–${model.maxHeight} mm 之间`);
  }

  const panels = Number(raw.panels);
  if (!Number.isInteger(panels) || !model.panels.includes(panels)) {
    errors.push(`该系列仅支持 ${model.panels.join(' / ')} 扇`);
  }

  const direction = String(raw.direction || '');
  if (!model.directions.includes(direction)) {
    errors.push('所选开向不适用于该系列');
  } else if (direction === 'both' && panels !== 4) {
    errors.push('双向对开仅支持 4 扇配置');
  } else if (!allowedDirections(model, panels).includes(direction)) {
    errors.push('当前扇数不支持所选开向');
  }

  let tracks = null;
  if (meta.sliding) {
    tracks = Number(raw.tracks);
    if (!Number.isInteger(tracks) || !model.tracks.includes(tracks)) {
      errors.push(`轨道数仅支持 ${model.tracks.join(' / ')} 轨`);
    }
  }

  const glass = pricing.glasses.find((g) => g.id === raw.glassId);
  if (!glass) errors.push('所选玻璃配置已下架，请重新选择');
  const color = pricing.colors.find((c) => c.id === raw.colorId);
  if (!color) errors.push('所选颜色已下架，请重新选择');
  const hardware = pricing.hardwares.find((h) => h.id === raw.hardwareId);
  if (!hardware) errors.push('所选五金配置已下架，请重新选择');
  const screen = pricing.screens.find((s) => s.id === raw.screenId);
  if (!screen) errors.push('所选纱窗配置已下架，请重新选择');

  if (errors.length) return { ok: false, errors, config: null };
  return {
    ok: true,
    errors: [],
    config: {
      modelId: model.id,
      width,
      height,
      panels,
      direction,
      ...(meta.sliding ? { tracks } : {}),
      glassId: glass.id,
      colorId: color.id,
      hardwareId: hardware.id,
      screenId: screen.id,
      install: Boolean(raw.install),
    },
  };
}

/** 按配置计算完整报价明细 */
export function calculateQuote(pricing, rawConfig) {
  const checked = validateConfig(pricing, rawConfig);
  if (!checked.ok) return { ok: false, errors: checked.errors, quote: null };
  const config = checked.config;
  const model = pricing.models.find((m) => m.id === config.modelId);
  const meta = TYPES[model.type];
  const glass = pricing.glasses.find((g) => g.id === config.glassId);
  const color = pricing.colors.find((c) => c.id === config.colorId);
  const hardware = pricing.hardwares.find((h) => h.id === config.hardwareId);
  const screen = pricing.screens.find((s) => s.id === config.screenId);

  const widthM = config.width / 1000;
  const heightM = config.height / 1000;
  const actualArea = round3(widthM * heightM);
  const billedArea = round3(
    Math.max(actualArea, model.minArea || 0, (model.minAreaPerPanel || 0) * config.panels),
  );
  const minAreaApplied = billedArea - actualArea > 0.0005;

  const lines = [];
  const addLine = (key, label, detail, amount) => {
    lines.push({ key, label, detail, amount: Math.round(amount) });
  };

  addLine(
    'base',
    '基础框架与标配玻璃',
    `${billedArea} ㎡ × ¥${model.basePricePerSqm}/㎡${minAreaApplied ? '（按最低计费面积）' : ''}`,
    billedArea * model.basePricePerSqm,
  );
  if (model.panelFee > 0) {
    addLine('panel', '扇数配置费', `${config.panels} 扇 × ¥${model.panelFee}/扇`, model.panelFee * config.panels);
  }
  if (glass.pricePerSqm > 0) {
    addLine('glass', `玻璃升级 · ${glass.name}`, `${billedArea} ㎡ × ¥${glass.pricePerSqm}/㎡`, billedArea * glass.pricePerSqm);
  }
  if (color.pricePerSqm > 0) {
    addLine('color', `颜色工艺 · ${color.name}`, `${billedArea} ㎡ × ¥${color.pricePerSqm}/㎡`, billedArea * color.pricePerSqm);
  }
  if (hardware.pricePerPanel > 0) {
    addLine('hardware', `五金升级 · ${hardware.name}`, `${config.panels} 扇 × ¥${hardware.pricePerPanel}/扇`, hardware.pricePerPanel * config.panels);
  }
  if (screen.pricePerSqm > 0) {
    addLine('screen', `纱窗增配 · ${screen.name}`, `${billedArea} ㎡ × ¥${screen.pricePerSqm}/㎡`, billedArea * screen.pricePerSqm);
  }
  if (meta.sliding && model.trackFees[config.tracks] > 0) {
    addLine('track', `${config.tracks} 轨系统升级`, `${config.tracks} 轨联动结构`, model.trackFees[config.tracks]);
  }
  if (model.directionFees[config.direction] > 0) {
    addLine('direction', `开向工艺 · ${DIRECTION_LABELS[config.direction]}`, '五金与受力结构升级', model.directionFees[config.direction]);
  }
  if (model.wideFee > 0 && config.width > model.wideThreshold) {
    addLine('wide', '超宽定制加价', `宽度 ${config.width} mm > ${model.wideThreshold} mm`, model.wideFee);
  }
  if (model.tallFee > 0 && config.height > model.tallThreshold) {
    addLine('tall', '超高定制加价', `高度 ${config.height} mm > ${model.tallThreshold} mm`, model.tallFee);
  }
  if (config.install && pricing.installationPerSqm > 0) {
    addLine('install', '上门安装与调试', `${billedArea} ㎡ × ¥${pricing.installationPerSqm}/㎡`, billedArea * pricing.installationPerSqm);
  }

  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
  const discountAmount = Math.round((subtotal * (100 - pricing.discountPercent)) / 100);
  const total = Math.max(0, subtotal - discountAmount);
  const perSqm = billedArea > 0 ? Math.round(total / billedArea) : 0;

  const panelText = `${config.panels} 扇`;
  return {
    ok: true,
    errors: [],
    quote: {
      currency: 'CNY',
      config,
      model: { id: model.id, name: model.name, type: model.type, typeLabel: meta.label },
      area: round2(actualArea),
      billedArea: round2(billedArea),
      minArea: model.minArea,
      minAreaPerPanel: model.minAreaPerPanel,
      minAreaApplied,
      panelCount: config.panels,
      panelText,
      directionLabel: DIRECTION_LABELS[config.direction],
      trackLabel: meta.sliding ? `${config.tracks} 轨` : '—',
      glass: { id: glass.id, name: glass.name, pricePerSqm: glass.pricePerSqm },
      color: { id: color.id, name: color.name, hex: color.hex, pricePerSqm: color.pricePerSqm },
      hardware: { id: hardware.id, name: hardware.name, pricePerPanel: hardware.pricePerPanel },
      screen: { id: screen.id, name: screen.name, pricePerSqm: screen.pricePerSqm },
      install: config.install,
      lines,
      subtotal,
      discountPercent: pricing.discountPercent,
      discountLabel: pricing.discountLabel,
      discountAmount,
      total,
      perSqm,
      disclaimer:
        '本报价为标准化配置的即时预估价，已含标配玻璃与基础五金。实际价格以工程师上门复尺、确认洞口条件与运输距离后的正式报价为准。',
    },
  };
}

/** 供后台列表/报价单使用的简短配置描述 */
export function describeConfig(pricing, config) {
  if (!pricing || !config) return '';
  const model = pricing.models.find((m) => m.id === config.modelId);
  if (!model) return '';
  const meta = TYPES[model.type];
  const glass = pricing.glasses.find((g) => g.id === config.glassId);
  const color = pricing.colors.find((c) => c.id === config.colorId);
  const hardware = pricing.hardwares.find((h) => h.id === config.hardwareId);
  const screen = pricing.screens.find((s) => s.id === config.screenId);
  const parts = [
    model.name,
    `${config.width} × ${config.height} mm`,
    `${config.panels} 扇`,
    DIRECTION_LABELS[config.direction] || '',
    meta.sliding ? `${config.tracks} 轨` : '',
    glass?.name,
    color?.name,
    hardware?.name,
    screen && screen.pricePerSqm > 0 ? screen.name : '',
    config.install ? '含安装' : '不含安装',
  ];
  return parts.filter(Boolean).join(' / ');
}
