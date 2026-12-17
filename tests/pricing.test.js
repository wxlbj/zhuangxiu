import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePricing,
  makeDefaultConfig,
  validateConfig,
  calculateQuote,
  describeConfig,
  allowedDirections,
  TYPES,
} from '../shared/pricing.js';
import { defaultPricingInput } from '../server/seedData.js';

const pricing = normalizePricing(defaultPricingInput);

test('种子价格配置可以规范化，生成 6 个型号', () => {
  assert.equal(pricing.models.length, 6);
  assert.equal(pricing.discountPercent, 95);
  assert.equal(pricing.installationPerSqm, 80);
  for (const model of pricing.models) {
    assert.ok(model.defaults.width >= model.minWidth && model.defaults.width <= model.maxWidth);
    assert.ok(model.defaults.height >= model.minHeight && model.defaults.height <= model.maxHeight);
    assert.ok(model.panels.includes(model.defaults.panels));
    assert.ok(allowedDirections(model, model.defaults.panels).includes(model.defaults.direction));
  }
});

test('每个型号的默认配置都能成功报价', () => {
  for (const model of pricing.models) {
    const config = makeDefaultConfig(pricing, model.id);
    const result = calculateQuote(pricing, config);
    assert.equal(result.ok, true, `${model.id}: ${result.errors?.join('；')}`);
    assert.ok(result.quote.total > 0);
    assert.ok(result.quote.lines.length >= 2);
    assert.equal(result.quote.lines.reduce((sum, l) => sum + l.amount, 0), result.quote.subtotal);
    assert.equal(result.quote.total, result.quote.subtotal - result.quote.discountAmount);
  }
});

test('规格：云境 3600×2400、4 扇双向对开的价格明细正确', () => {
  const config = makeDefaultConfig(pricing, 'yunjing');
  const { quote } = calculateQuote(pricing, config);
  assert.equal(quote.area, 8.64);
  assert.equal(quote.billedArea, 8.64);
  const base = quote.lines.find((l) => l.key === 'base');
  assert.equal(base.amount, Math.round(8.64 * 980));
  assert.equal(quote.lines.find((l) => l.key === 'panel').amount, 4 * 380);
  assert.equal(quote.lines.find((l) => l.key === 'direction').amount, 380);
  assert.equal(quote.lines.find((l) => l.key === 'install').amount, Math.round(8.64 * 80));
  assert.equal(quote.subtotal, Math.round(8.64 * 980) + 1520 + 380 + Math.round(8.64 * 80));
  assert.equal(quote.discountAmount, Math.round((quote.subtotal * 5) / 100));
  assert.equal(quote.total, quote.subtotal - quote.discountAmount);
});

test('扇数不同则价格不同，三扇不支持双向对开', () => {
  const base = makeDefaultConfig(pricing, 'yunjing');
  const totals = new Map();
  for (const panels of [2, 3, 4]) {
    for (const direction of ['left', 'right']) {
      const result = calculateQuote(pricing, { ...base, panels, direction });
      assert.equal(result.ok, true);
      totals.set(`${panels}-${direction}`, result.quote.total);
    }
  }
  assert.notEqual(totals.get('2-left'), totals.get('3-left'));
  assert.notEqual(totals.get('3-left'), totals.get('4-left'));
  assert.equal(totals.get('2-left'), totals.get('2-right'));

  const bad = calculateQuote(pricing, { ...base, panels: 3, direction: 'both' });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(''), /双向对开仅支持 4 扇/);
});

test('最低计费面积生效', () => {
  const config = makeDefaultConfig(pricing, 'muguang', { width: 500, height: 800, panels: 1, direction: 'inner' });
  const { quote } = calculateQuote(pricing, config);
  assert.equal(quote.area, 0.4);
  assert.equal(quote.billedArea, 0.8);
  assert.equal(quote.minAreaApplied, true);
  assert.equal(quote.lines.find((l) => l.key === 'base').amount, Math.round(0.8 * 780));
});

test('轨道、玻璃、颜色、五金、纱窗、安装费都会影响总价', () => {
  const base = makeDefaultConfig(pricing, 'yunjing');
  const baseQuote = calculateQuote(pricing, base).quote;

  const threeTracks = calculateQuote(pricing, { ...base, tracks: 3 }).quote;
  assert.equal(threeTracks.total - baseQuote.total, Math.round(260 * 0.95));

  const lowe = calculateQuote(pricing, { ...base, glassId: 'lowe' }).quote;
  assert.ok(lowe.total > baseQuote.total);
  assert.equal(lowe.lines.find((l) => l.key === 'glass').amount, Math.round(8.64 * 260));

  const gold = calculateQuote(pricing, { ...base, colorId: 'champagne' }).quote;
  assert.equal(gold.lines.find((l) => l.key === 'color').amount, Math.round(8.64 * 80));

  const imported = calculateQuote(pricing, { ...base, hardwareId: 'imported' }).quote;
  assert.equal(imported.lines.find((l) => l.key === 'hardware').amount, 4 * 380);

  const screen = calculateQuote(pricing, { ...base, screenId: 'diamond' }).quote;
  assert.equal(screen.lines.find((l) => l.key === 'screen').amount, Math.round(8.64 * 140));

  const noInstall = calculateQuote(pricing, { ...base, install: false }).quote;
  assert.equal(noInstall.lines.some((l) => l.key === 'install'), false);
  assert.ok(noInstall.total < baseQuote.total);
});

test('超宽、超高加价生效', () => {
  const big = makeDefaultConfig(pricing, 'yunjing', { width: 4600, height: 3000, panels: 4, direction: 'both' });
  const { quote } = calculateQuote(pricing, big);
  assert.ok(quote.lines.some((l) => l.key === 'wide' && l.amount === 900));
  assert.ok(quote.lines.some((l) => l.key === 'tall' && l.amount === 500));
});

test('平开窗的内开、外开、内开内倒价格不同', () => {
  const base = makeDefaultConfig(pricing, 'xinghe');
  const inner = calculateQuote(pricing, { ...base, direction: 'inner' }).quote;
  const outer = calculateQuote(pricing, { ...base, direction: 'outer' }).quote;
  const tilt = calculateQuote(pricing, { ...base, direction: 'tilt' }).quote;
  assert.ok(outer.total > inner.total);
  assert.ok(tilt.total > outer.total);
  assert.ok(tilt.trackLabel === '—');
});

test('严格校验非法配置', () => {
  const base = makeDefaultConfig(pricing, 'yunjing');
  const cases = [
    [{ ...base, width: 300 }, /宽度需在/],
    [{ ...base, height: 9000 }, /高度需在/],
    [{ ...base, panels: 1 }, /仅支持/],
    [{ ...base, direction: 'inner' }, /开向/],
    [{ ...base, glassId: 'nope' }, /玻璃配置/],
    [{ ...base, modelId: 'missing' }, /型号不存在/],
    [{ ...base, width: 3600.5 }, /整数毫米/],
  ];
  for (const [config, pattern] of cases) {
    const result = validateConfig(pricing, config);
    assert.equal(result.ok, false);
    assert.match(result.errors.join('；'), pattern);
  }
});

test('normalizePricing 拒绝非法配置', () => {
  const clone = () => JSON.parse(JSON.stringify(defaultPricingInput));
  assert.throws(() => normalizePricing({ ...clone(), discountPercent: 20 }), /折扣百分比/);
  const badRange = clone();
  badRange.models[0].maxWidth = 1000;
  assert.throws(() => normalizePricing(badRange), /最大宽度必须大于最小宽度/);
  const badHex = clone();
  badHex.colors[0].hex = 'red';
  assert.throws(() => normalizePricing(badHex), /#RRGGBB/);
  const dup = clone();
  dup.glasses[1].id = dup.glasses[0].id;
  assert.throws(() => normalizePricing(dup), /重复/);
  const badDir = clone();
  badDir.models[0].directions.push('inner');
  assert.throws(() => normalizePricing(badDir), /开向选项与产品类型不匹配/);
  const onlyBoth = clone();
  onlyBoth.models[0].directions = ['both'];
  assert.throws(() => normalizePricing(onlyBoth), /适用于 2 扇/);
  const noModels = clone();
  noModels.models = [];
  assert.throws(() => normalizePricing(noModels), /至少需要一个计价型号/);
});

test('所有产品类型均在 3D 支持范围内', () => {
  assert.deepEqual(Object.keys(TYPES).sort(), ['casement-window', 'sliding-door', 'sliding-window']);
});

test('describeConfig 输出可读的配置摘要', () => {
  const config = makeDefaultConfig(pricing, 'yunjing', { glassId: 'lowe', colorId: 'champagne' });
  const quote = calculateQuote(pricing, config).quote;
  const summary = describeConfig(pricing, config);
  assert.match(summary, /云境/);
  assert.match(summary, /3600 × 2400 mm/);
  assert.match(summary, /双向对开/);
  assert.match(summary, /Low-E/);
  assert.match(summary, /含安装/);
  assert.equal(quote.config.glassId, 'lowe');
});
