import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  Check,
  ChevronDown,
  DoorOpen,
  Info,
  Layers,
  Maximize2,
  MousePointer2,
  Palette,
  PanelsTopLeft,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  TYPES,
  DIRECTION_LABELS,
  allowedDirections,
  makeDefaultConfig,
  calculateQuote,
} from '../../shared/pricing.js';
import Showroom3D from './Showroom3D.jsx';
import QuoteModal from './QuoteModal.jsx';
import { toSceneConfig } from '../lib/visuals.js';
import { formatMoney, splitBrandName } from '../lib/format.js';

const MODEL_ICONS = {
  'sliding-door': DoorOpen,
  'sliding-window': PanelsTopLeft,
  'casement-window': AppWindow,
};

const VIEWS = [
  { id: 'angle', label: '45°' },
  { id: 'front', label: '正面' },
  { id: 'top', label: '俯视' },
];

function SizeField({ label, sublabel, value, min, max, onChange }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText(String(value));
  }, [value]);

  const commit = () => {
    const digits = text.replace(/[^\d]/g, '');
    if (!digits) {
      setText(String(value));
      return;
    }
    const n = Math.min(max, Math.max(min, Math.round(Number(digits) / 10) * 10));
    setText(String(n));
    if (n !== value) onChange(n);
  };

  const changeText = (raw) => {
    const digits = raw.replace(/[^\d]/g, '').slice(0, 5);
    setText(digits);
    const n = Number(digits);
    if (digits && n >= min && n <= max) onChange(Math.round(n));
  };

  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className="size-field">
      <div className="size-field-head">
        <label>
          {label} <em>{sublabel}</em>
        </label>
        <div className="size-input-wrap">
          <input
            inputMode="numeric"
            value={text}
            onChange={(e) => changeText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label={`${label}（毫米）`}
          />
          <span>mm</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={50}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--pct': `${pct}%` }}
        aria-label={`${label}滑块`}
      />
      <div className="size-range-labels">
        <span>{min}</span>
        <span>{max} mm</span>
      </div>
    </div>
  );
}

function Segmented({ options, value, onChange, ariaLabel }) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`segmented-btn ${value === opt.value ? 'is-active' : ''}`}
          onClick={() => !opt.disabled && onChange(opt.value)}
          disabled={opt.disabled}
          title={opt.title || ''}
          aria-pressed={value === opt.value}
        >
          {opt.label}
          {opt.fee ? <small>+{formatMoney(opt.fee)}</small> : null}
        </button>
      ))}
    </div>
  );
}

export default function Configurator({ pricing, site, preset }) {
  const initialModelId = useMemo(() => {
    if (preset?.modelId && pricing.models.some((m) => m.id === preset.modelId)) return preset.modelId;
    return pricing.models[0].id;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [config, setConfig] = useState(() => makeDefaultConfig(pricing, initialModelId));
  const [open, setOpen] = useState(0.4);
  const [autoPlay, setAutoPlay] = useState(false);
  const [view, setView] = useState('angle');
  const [quoteOpen, setQuoteOpen] = useState(false);
  const lastPreset = useRef(preset?.nonce || null);

  useEffect(() => {
    if (!preset?.nonce || preset.nonce === lastPreset.current) return;
    lastPreset.current = preset.nonce;
    if (!pricing.models.some((m) => m.id === preset.modelId)) return;
    setConfig(makeDefaultConfig(pricing, preset.modelId));
    setOpen(0.42);
    setAutoPlay(false);
    setView('angle');
  }, [preset?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const model = pricing.models.find((m) => m.id === config.modelId) || pricing.models[0];
  const meta = TYPES[model.type];
  const ModelIcon = MODEL_ICONS[model.type] || DoorOpen;
  const quoteResult = useMemo(() => calculateQuote(pricing, config), [pricing, config]);
  const quote = quoteResult.ok ? quoteResult.quote : null;
  const sceneConfig = useMemo(() => toSceneConfig(pricing, config), [pricing, config]);

  const patch = (changes) => setConfig((prev) => ({ ...prev, ...changes }));

  const chooseModel = (modelId) => {
    if (modelId === config.modelId) return;
    setConfig(makeDefaultConfig(pricing, modelId));
    setView('angle');
    setOpen(0.4);
    setAutoPlay(false);
  };

  const choosePanels = (panels) => {
    setConfig((prev) => {
      const dirs = allowedDirections(model, panels);
      const direction = dirs.includes(prev.direction) ? prev.direction : dirs[0];
      return { ...prev, panels, direction };
    });
  };

  const resetConfig = () => {
    setConfig(makeDefaultConfig(pricing, config.modelId));
    setOpen(0.4);
    setAutoPlay(false);
    setView('angle');
  };

  const color = pricing.colors.find((c) => c.id === config.colorId) || pricing.colors[0];
  const glass = pricing.glasses.find((g) => g.id === config.glassId) || pricing.glasses[0];

  const directionOptions = (model.directions || []).map((d) => {
    const disabledForPanels = d === 'both' && config.panels !== 4;
    return {
      value: d,
      label: DIRECTION_LABELS[d],
      fee: model.directionFees?.[d] || 0,
      disabled: disabledForPanels,
      title: disabledForPanels ? '双向对开仅支持 4 扇配置' : '',
    };
  });

  return (
    <section id="customize" className="config-section">
      <div className="container">
        <div className="section-head section-head-light config-head">
          <div>
            <span className="eyebrow">3D CONFIGURATOR · 在线定制</span>
            <h2>先看见，再决定。</h2>
          </div>
          <p>
            调节尺寸、扇数、开向与材质，3D 样板间即时呈现开合效果。每一项加价都清晰列出，30 秒得到透明预估价。
          </p>
        </div>

        <div className="config-grid">
          <div className="config-stage-col">
            <div className="stage-shell">
              <Showroom3D
                sceneConfig={sceneConfig}
                open={open}
                autoPlay={autoPlay}
                view={view}
                interactive
              />
              <div className="stage-top">
                <span className="stage-badge">
                  <span className="live-dot" /> 3D 实时预览
                </span>
                <div className="stage-views" role="group" aria-label="视角切换">
                  {VIEWS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={view === v.id ? 'is-active' : ''}
                      onClick={() => setView(v.id)}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="stage-bottom">
                <div className="stage-open">
                  <span className="stage-open-label">
                    <Maximize2 size={14} /> 开合演示
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={open}
                    disabled={autoPlay}
                    onChange={(e) => setOpen(Number(e.target.value))}
                    aria-label="开合程度"
                    style={{ '--pct': `${open * 100}%` }}
                  />
                  <button
                    type="button"
                    className={`stage-auto ${autoPlay ? 'is-active' : ''}`}
                    onClick={() => setAutoPlay((v) => !v)}
                  >
                    {autoPlay ? <Pause size={14} /> : <Play size={14} />}
                    {autoPlay ? '停止' : '自动演示'}
                  </button>
                </div>
              </div>
              <div className="stage-meta">
                <span className="stage-dimension">
                  {config.width} × {config.height} mm · {config.panels} 扇 · {quote?.directionLabel || DIRECTION_LABELS[config.direction]}
                </span>
                <span className="stage-hint">
                  <MousePointer2 size={13} /> 拖拽旋转 · 滚轮缩放
                </span>
              </div>
            </div>
            <div className="stage-under">
              <span><Ruler size={15} /> 尺寸与实物 1:1 还原</span>
              <span><Layers size={15} /> 玻璃、颜色、五金实时切换</span>
              <span><ShieldCheck size={15} /> 预估价锁定 7 天</span>
            </div>
          </div>

          <div className="config-panel">
            <div className="config-step">
              <div className="step-title">
                <span>01</span>
                <div>
                  <h3>选择系列</h3>
                  <p>不同系列对应不同型材、承重与工艺标准</p>
                </div>
              </div>
              <div className="model-grid">
                {pricing.models.map((m) => {
                  const Icon = MODEL_ICONS[m.type] || DoorOpen;
                  const { brand, sub } = splitBrandName(m.name);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`model-card ${config.modelId === m.id ? 'is-active' : ''}`}
                      onClick={() => chooseModel(m.id)}
                      aria-pressed={config.modelId === m.id}
                    >
                      <span className="model-icon">
                        <Icon size={18} />
                      </span>
                      <span className="model-info">
                        <strong>{brand}</strong>
                        <small>{sub || TYPES[m.type].label}</small>
                        <em>¥{m.basePricePerSqm}/㎡起</em>
                      </span>
                      {config.modelId === m.id ? (
                        <span className="model-check">
                          <Check size={12} />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="config-step">
              <div className="step-title">
                <span>02</span>
                <div>
                  <h3>输入洞口尺寸</h3>
                  <p>单位为毫米，支持 {model.minWidth}–{model.maxWidth} mm 宽、{model.minHeight}–{model.maxHeight} mm 高</p>
                </div>
              </div>
              <div className="size-grid">
                <SizeField
                  label="宽度"
                  sublabel="左右"
                  value={config.width}
                  min={model.minWidth}
                  max={model.maxWidth}
                  onChange={(n) => patch({ width: n })}
                />
                <SizeField
                  label="高度"
                  sublabel="上下"
                  value={config.height}
                  min={model.minHeight}
                  max={model.maxHeight}
                  onChange={(n) => patch({ height: n })}
                />
              </div>
              <div className="area-note">
                <Info size={14} />
                {quote ? (
                  <span>
                    实际面积 {quote.area} ㎡
                    {quote.minAreaApplied
                      ? `，低于最低计费标准，按 ${quote.billedArea} ㎡ 计费`
                      : `，按 ${quote.billedArea} ㎡ 计费`}
                  </span>
                ) : (
                  <span>请检查尺寸范围</span>
                )}
              </div>
            </div>

            <div className="config-step">
              <div className="step-title">
                <span>03</span>
                <div>
                  <h3>扇数、开向与轨道</h3>
                  <p>扇数与开向会影响五金数量、联动结构与最终价格</p>
                </div>
              </div>
              <div className="field-label">扇数</div>
              <Segmented
                ariaLabel="选择扇数"
                value={config.panels}
                onChange={choosePanels}
                options={model.panels.map((p) => ({ value: p, label: `${p} 扇` }))}
              />
              <div className="field-label">
                开启方向
                {config.direction === 'both' && config.panels !== 4 ? (
                  <em className="field-warn">双向对开需 4 扇</em>
                ) : null}
              </div>
              <Segmented
                ariaLabel="选择开启方向"
                value={config.direction}
                onChange={(d) => patch({ direction: d })}
                options={directionOptions}
              />
              {meta.sliding ? (
                <>
                  <div className="field-label">轨道系统</div>
                  <Segmented
                    ariaLabel="选择轨道数"
                    value={config.tracks}
                    onChange={(t) => patch({ tracks: t })}
                    options={model.tracks.map((t) => ({
                      value: t,
                      label: `${t} 轨`,
                      fee: model.trackFees?.[t] || 0,
                    }))}
                  />
                </>
              ) : null}
            </div>

            <div className="config-step">
              <div className="step-title">
                <span>04</span>
                <div>
                  <h3>玻璃、颜色与五金</h3>
                  <p>根据采光、隔音、保温与装修风格自由搭配</p>
                </div>
              </div>

              <label className="select-field">
                <span>
                  <Sparkles size={14} /> 玻璃配置
                </span>
                <div className="select-wrap">
                  <select value={config.glassId} onChange={(e) => patch({ glassId: e.target.value })}>
                    {pricing.glasses.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                        {g.pricePerSqm > 0 ? `　+¥${g.pricePerSqm}/㎡` : '　（标配）'}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} />
                </div>
                <small className="field-help">{glass.desc || ' '}</small>
              </label>

              <div className="field-label">
                <Palette size={14} /> 型材颜色
                <em className="field-value">{color.name}{color.pricePerSqm > 0 ? ` · +¥${color.pricePerSqm}/㎡` : ' · 标配'}</em>
              </div>
              <div className="color-row">
                {pricing.colors.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`color-swatch ${config.colorId === c.id ? 'is-active' : ''}`}
                    onClick={() => patch({ colorId: c.id })}
                    title={`${c.name}${c.pricePerSqm > 0 ? ` +¥${c.pricePerSqm}/㎡` : ''}`}
                    aria-pressed={config.colorId === c.id}
                    aria-label={c.name}
                  >
                    <span className="swatch-dot" style={{ background: c.hex }} />
                    <span className="swatch-name">{c.name}</span>
                  </button>
                ))}
              </div>

              <div className="two-selects">
                <label className="select-field">
                  <span>
                    <Wrench size={14} /> 五金配置
                  </span>
                  <div className="select-wrap">
                    <select value={config.hardwareId} onChange={(e) => patch({ hardwareId: e.target.value })}>
                      {pricing.hardwares.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                          {h.pricePerPanel > 0 ? `　+¥${h.pricePerPanel}/扇` : '　（标配）'}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} />
                  </div>
                </label>
                <label className="select-field">
                  <span>
                    <Layers size={14} /> 纱窗
                  </span>
                  <div className="select-wrap">
                    <select value={config.screenId} onChange={(e) => patch({ screenId: e.target.value })}>
                      {pricing.screens.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                          {s.pricePerSqm > 0 ? `　+¥${s.pricePerSqm}/㎡` : '　（不增配）'}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} />
                  </div>
                </label>
              </div>

              <label className="switch-row">
                <input
                  type="checkbox"
                  checked={config.install}
                  onChange={(e) => patch({ install: e.target.checked })}
                />
                <span className="switch-ui" aria-hidden="true" />
                <span className="switch-text">
                  包含上门安装与调试
                  <small>
                    {pricing.installationPerSqm > 0
                      ? `按计费面积 ${pricing.installationPerSqm} 元/㎡ 计算`
                      : '当前免安装费'}
                  </small>
                </span>
              </label>
            </div>

            {quote ? (
              <div className="price-card">
                <div className="price-head">
                  <div>
                    <span className="eyebrow">实时预估价</span>
                    <h3>
                      <ModelIcon size={18} /> {model.name}
                    </h3>
                  </div>
                  <span className="price-percent">
                    {pricing.discountPercent < 100 ? `${pricing.discountPercent} 折` : '透明计价'}
                  </span>
                </div>
                <div className="price-main">
                  <span className="price-currency">¥</span>
                  <strong>{formatMoney(quote.total, { symbol: false })}</strong>
                  <span className="price-note">预估总价</span>
                </div>
                <div className="price-save">
                  {quote.discountAmount > 0 ? (
                    <>
                      已享「{pricing.discountLabel}」立省 <strong>{formatMoney(quote.discountAmount)}</strong>
                    </>
                  ) : (
                    '所有项目明码标价，无隐藏增项'
                  )}
                </div>
                <div className="price-metrics">
                  <div>
                    <span>计费面积</span>
                    <strong>{quote.billedArea} ㎡</strong>
                  </div>
                  <div>
                    <span>开启方式</span>
                    <strong>{quote.directionLabel}</strong>
                  </div>
                  <div>
                    <span>玻璃配置</span>
                    <strong>{glass.name.split(' ')[0]}</strong>
                  </div>
                  <div>
                    <span>折后均价</span>
                    <strong>¥{quote.perSqm}/㎡</strong>
                  </div>
                </div>
                <details className="price-breakdown" open>
                  <summary>
                    价格明细 <ChevronDown size={16} />
                  </summary>
                  <ul>
                    {quote.lines.map((line) => (
                      <li key={line.key}>
                        <div>
                          <span>{line.label}</span>
                          <small>{line.detail}</small>
                        </div>
                        <strong>{formatMoney(line.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                  <div className="price-total-row">
                    <span>小计</span>
                    <span>{formatMoney(quote.subtotal)}</span>
                  </div>
                  {quote.discountAmount > 0 ? (
                    <div className="price-total-row is-discount">
                      <span>{pricing.discountLabel}（{pricing.discountPercent} 折）</span>
                      <span>-{formatMoney(quote.discountAmount)}</span>
                    </div>
                  ) : null}
                  <div className="price-total-row is-final">
                    <span>预估总价</span>
                    <strong>{formatMoney(quote.total)}</strong>
                  </div>
                </details>
                <div className="price-actions">
                  <button type="button" className="btn btn-gold btn-lg" onClick={() => setQuoteOpen(true)}>
                    获取此方案报价
                  </button>
                  <button type="button" className="btn btn-ghost-light" onClick={resetConfig}>
                    <RotateCcw size={15} /> 重置
                  </button>
                </div>
                <p className="price-fine">{quote.disclaimer}</p>
              </div>
            ) : (
              <div className="price-card price-error">
                <h3>配置需要调整</h3>
                <ul>
                  {quoteResult.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
                <button type="button" className="btn btn-gold" onClick={resetConfig}>
                  恢复推荐配置
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {quote && quoteOpen ? (
        <QuoteModal
          open={quoteOpen}
          onClose={() => setQuoteOpen(false)}
          quote={quote}
          config={config}
          site={site}
        />
      ) : null}
    </section>
  );
}
