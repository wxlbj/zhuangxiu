/** 把计价配置转换为 3D 场景需要的颜色/材质参数 */
const GLASS_LOOKS = {
  standard: { color: '#d4e6e8', opacity: 0.08 },
  warm: { color: '#dcebed', opacity: 0.09 },
  lowe: { color: '#b6d2da', opacity: 0.11 },
  laminated: { color: '#c9dcdf', opacity: 0.1 },
  triple: { color: '#bdd5dc', opacity: 0.12 },
};

function handleColorFor(color, pricing) {
  const name = color?.name || '';
  if (name.includes('香槟')) return '#d8bd8f';
  if (name.includes('白')) return '#a9aaa6';
  if (name.includes('木')) return '#c8b08c';
  return '#cfcdc6';
}

export function toSceneConfig(pricing, config) {
  if (!pricing || !config) return null;
  const model = pricing.models.find((m) => m.id === config.modelId);
  if (!model) return null;
  const color = pricing.colors.find((c) => c.id === config.colorId) || pricing.colors[0];
  const glass = pricing.glasses.find((g) => g.id === config.glassId) || pricing.glasses[0];
  const look = GLASS_LOOKS[glass?.id] || { color: '#d4e6e8', opacity: 0.12 };
  return {
    type: model.type,
    width: config.width,
    height: config.height,
    panels: config.panels,
    direction: config.direction,
    tracks: config.tracks || 2,
    frameColor: color?.hex || '#3b4046',
    frameWood: Boolean(color?.name?.includes('木')) || color?.id === 'walnut',
    glassColor: look.color,
    glassOpacity: look.opacity,
    handleColor: handleColorFor(color, pricing),
  };
}

export function readRenderPreset(preset, pricing) {
  const P = {
    hero: { modelId: 'yunjing', width: 4200, height: 2600, panels: 4, direction: 'both', tracks: 2, glassId: 'lowe', colorId: 'gray', hardwareId: 'imported', open: 0.55, view: 'hero' },
    'product-yunjing': { modelId: 'yunjing', width: 3600, height: 2400, panels: 4, direction: 'both', tracks: 2, glassId: 'standard', colorId: 'gray', open: 0.0, view: 'angle' },
    'product-lanjing': { modelId: 'lanjing', width: 4200, height: 2600, panels: 4, direction: 'both', tracks: 2, glassId: 'lowe', colorId: 'black', hardwareId: 'heavy', open: 0.18, view: 'angle' },
    'product-muguang': { modelId: 'muguang', width: 1800, height: 1550, panels: 2, direction: 'inner', glassId: 'warm', colorId: 'white', open: 0.42, view: 'angle' },
    'product-xinghe': { modelId: 'xinghe', width: 2000, height: 1650, panels: 2, direction: 'tilt', glassId: 'triple', colorId: 'gray', hardwareId: 'imported', open: 0.72, view: 'angle' },
    'product-qiyun': { modelId: 'qiyun', width: 2400, height: 1500, panels: 3, direction: 'left', tracks: 2, glassId: 'standard', colorId: 'white', open: 0.35, view: 'angle' },
    'product-yufeng': { modelId: 'yufeng', width: 3000, height: 1600, panels: 4, direction: 'both', tracks: 2, glassId: 'lowe', colorId: 'champagne', open: 0.28, view: 'angle' },
    'scene-living': { modelId: 'yunjing', width: 4200, height: 2600, panels: 4, direction: 'both', tracks: 2, glassId: 'lowe', colorId: 'gray', open: 0.62, view: 'hero' },
    'scene-kitchen': { modelId: 'yunjing', width: 3000, height: 2400, panels: 3, direction: 'left', tracks: 2, glassId: 'warm', colorId: 'white', open: 0.5, view: 'angle' },
    'scene-bedroom': { modelId: 'muguang', width: 1900, height: 1550, panels: 2, direction: 'inner', glassId: 'warm', colorId: 'white', open: 0.55, view: 'angle' },
    'scene-study': { modelId: 'xinghe', width: 1700, height: 1650, panels: 2, direction: 'tilt', glassId: 'triple', colorId: 'walnut', hardwareId: 'imported', open: 0.85, view: 'angle' },
    'scene-balcony': { modelId: 'qiyun', width: 2700, height: 1550, panels: 3, direction: 'right', tracks: 2, glassId: 'lowe', colorId: 'champagne', open: 0.6, view: 'angle' },
    'scene-lounge': { modelId: 'lanjing', width: 4400, height: 2650, panels: 4, direction: 'both', tracks: 2, glassId: 'laminated', colorId: 'black', hardwareId: 'heavy', open: 0.42, view: 'hero' },
  };
  const p = P[preset] || P.hero;
  return { p, P };
}

export function buildPresetConfig(preset, pricing, makeDefaultConfig) {
  const { p } = readRenderPreset(preset, pricing);
  const { open, view, ...overrides } = p;
  const config = makeDefaultConfig(pricing, overrides.modelId, overrides);
  return { config, open, view };
}
