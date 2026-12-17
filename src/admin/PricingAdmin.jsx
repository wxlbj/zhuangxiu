import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  CircleDollarSign,
  Loader2,
  Palette,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { TYPES, DIRECTION_LABELS, PANEL_OPTIONS } from '../../shared/pricing.js';
import { api } from '../lib/api.js';
import { useAdmin } from './context.js';
import { AdminLoading, ConfirmDialog, NumberInput } from './AdminUi.jsx';

const OPTION_LABELS = {
  glasses: { title: '玻璃配置', eyebrow: 'GLASS', add: '添加玻璃', unit: '加价 / ㎡', icon: Sparkles },
  colors: { title: '型材颜色', eyebrow: 'COLOR', add: '添加颜色', unit: '加价 / ㎡', icon: Palette },
  hardwares: { title: '五金配置', eyebrow: 'HARDWARE', add: '添加五金', unit: '加价 / 扇', icon: Wrench },
  screens: { title: '纱窗配置', eyebrow: 'SCREEN', add: '添加纱窗', unit: '加价 / ㎡', icon: CircleDollarSign },
};

const NEW_OPTION_DEFAULTS = {
  glasses: () => ({ id: `glass-${Date.now().toString(36)}`, name: '新玻璃配置', desc: '', pricePerSqm: 0 }),
  colors: () => ({ id: `color-${Date.now().toString(36)}`, name: '新颜色', hex: '#8a8f98', pricePerSqm: 0 }),
  hardwares: () => ({ id: `hardware-${Date.now().toString(36)}`, name: '新五金配置', desc: '', pricePerPanel: 0 }),
  screens: () => ({ id: `screen-${Date.now().toString(36)}`, name: '新纱窗配置', pricePerSqm: 0 }),
};

function newModel() {
  const ts = Date.now().toString(36);
  return {
    id: `model-${ts}`,
    name: '新计价型号',
    type: 'sliding-door',
    basePricePerSqm: 980,
    panelFee: 300,
    minArea: 1.5,
    minAreaPerPanel: 0,
    minWidth: 1200,
    maxWidth: 5000,
    minHeight: 1500,
    maxHeight: 3000,
    panels: [2, 3, 4],
    directions: ['left', 'right', 'both'],
    tracks: [2, 3],
    trackFees: { 2: 0, 3: 200 },
    directionFees: { left: 0, right: 0, both: 300 },
    wideThreshold: 4200,
    wideFee: 800,
    tallThreshold: 2600,
    tallFee: 500,
  };
}

export default function PricingAdmin() {
  const { toast } = useAdmin();
  const [pricing, setPricing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [openModel, setOpenModel] = useState(null);
  const [deleteModel, setDeleteModel] = useState(null);
  const [deleteOption, setDeleteOption] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api('/api/admin/settings');
      setPricing(res.pricing);
      setOpenModel(res.pricing.models[0]?.id || null);
    } catch (err) {
      setLoadError(err.message || '加载失败');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  if (loading) return <AdminLoading text="正在加载价格规则…" />;
  if (loadError || !pricing) {
    return (
      <div className="admin-error-box">
        <strong>价格规则加载失败</strong>
        <p>{loadError || '未获取到数据'}</p>
        <button type="button" className="btn btn-ink btn-sm" onClick={load}>重新加载</button>
      </div>
    );
  }

  const patchPricing = (patch) => setPricing((prev) => ({ ...prev, ...patch }));
  const patchModel = (id, patch) =>
    setPricing((prev) => ({ ...prev, models: prev.models.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));

  const togglePanel = (m, p) => {
    if ((TYPES[m.type].sliding && p === 1) || (m.type === 'casement-window' && p === 4)) return;
    const panels = m.panels.includes(p) ? m.panels.filter((x) => x !== p) : [...m.panels, p].sort((a, b) => a - b);
    if (!panels.length) {
      toast('至少保留一种扇数', 'error');
      return;
    }
    patchModel(m.id, { panels });
  };

  const toggleDirection = (m, d) => {
    const dirs = m.directions.includes(d) ? m.directions.filter((x) => x !== d) : [...m.directions, d];
    if (!dirs.length) {
      toast('至少保留一个开向', 'error');
      return;
    }
    if (TYPES[m.type].sliding && !dirs.some((x) => x !== 'both')) {
      toast('推拉类型号至少需要保留一个适用于 2 扇的开向', 'error');
      return;
    }
    const directionFees = { ...(m.directionFees || {}) };
    for (const dir of dirs) if (directionFees[dir] === undefined) directionFees[dir] = 0;
    patchModel(m.id, { directions: dirs, directionFees });
  };

  const toggleTrack = (m, t) => {
    const tracks = m.tracks.includes(t) ? m.tracks.filter((x) => x !== t) : [...m.tracks, t].sort((a, b) => a - b);
    if (!tracks.length) {
      toast('至少保留一种轨道', 'error');
      return;
    }
    const trackFees = { ...(m.trackFees || {}) };
    for (const tr of tracks) if (trackFees[tr] === undefined) trackFees[tr] = 0;
    patchModel(m.id, { tracks, trackFees });
  };

  const changeType = (m, type) => {
    const meta = TYPES[type];
    let panels = (m.panels || []).filter((p) => (type === 'casement-window' ? p <= 3 : p >= 2));
    if (!panels.length) panels = type === 'casement-window' ? [1, 2, 3] : [2, 3, 4];
    let dirs = (m.directions || []).filter((d) => meta.directions.includes(d));
    if (type === 'casement-window') {
      if (!dirs.length) dirs = ['inner', 'outer', 'tilt'];
    } else if (!dirs.some((d) => d !== 'both')) {
      dirs = ['left', 'right', 'both'];
    }
    const tracks = meta.sliding ? (m.tracks?.length ? m.tracks : [2, 3]) : [];
    const trackFees = {};
    for (const t of tracks) trackFees[t] = m.trackFees?.[t] ?? 0;
    const directionFees = {};
    for (const d of dirs) directionFees[d] = m.directionFees?.[d] ?? 0;
    patchModel(m.id, { type, panels, directions: dirs, tracks, trackFees, directionFees });
  };

  const addModel = () => {
    const m = newModel();
    setPricing((prev) => ({ ...prev, models: [...prev.models, m] }));
    setOpenModel(m.id);
    toast('已添加新计价型号，完善后请点击保存');
  };

  const confirmDeleteModel = () => {
    if (!deleteModel) return;
    if (pricing.models.length <= 1) {
      toast('至少需要保留一个计价型号', 'error');
      setDeleteModel(null);
      return;
    }
    setPricing((prev) => ({ ...prev, models: prev.models.filter((m) => m.id !== deleteModel.id) }));
    if (openModel === deleteModel.id) setOpenModel(null);
    setDeleteModel(null);
    toast('型号已移除，请记得保存价格配置');
  };

  const addOption = (kind) => {
    const item = NEW_OPTION_DEFAULTS[kind]();
    setPricing((prev) => ({ ...prev, [kind]: [...prev[kind], item] }));
  };
  const patchOption = (kind, id, patch) =>
    setPricing((prev) => ({ ...prev, [kind]: prev[kind].map((item) => (item.id === id ? { ...item, ...patch } : item)) }));
  const confirmDeleteOption = () => {
    if (!deleteOption) return;
    const { kind, id } = deleteOption;
    if (pricing[kind].length <= 1) {
      toast('至少需要保留一个配置选项', 'error');
      setDeleteOption(null);
      return;
    }
    setPricing((prev) => ({ ...prev, [kind]: prev[kind].filter((item) => item.id !== id) }));
    setDeleteOption(null);
    toast('选项已移除，请记得保存价格配置');
  };

  const save = async () => {
    setSaving(true);
    setSaveError('');
    try {
      const res = await api('/api/admin/settings/pricing', { method: 'PUT', body: { pricing } });
      setPricing(res.pricing);
      toast('价格规则已保存，官网配置器即时生效');
    } catch (err) {
      setSaveError(err.message || '保存失败');
      toast(err.message || '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-page pricing-admin">
      <div className="admin-page-head">
        <div className="admin-page-meta">
          <span className="admin-count-pill">{pricing.models.length} 个计价型号</span>
          <span className="admin-page-note">保存后，前台 3D 配置器与报价计算会立即使用新规则。</span>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="btn btn-gold" onClick={save} disabled={saving}>
            {saving ? <Loader2 size={17} className="spin" /> : <Save size={17} />}
            {saving ? '正在保存…' : '保存价格配置'}
          </button>
        </div>
      </div>

      {saveError ? (
        <div className="admin-error-banner" role="alert">
          <AlertCircle size={18} />
          <div>
            <strong>保存失败，请根据提示修正</strong>
            <p>{saveError}</p>
          </div>
        </div>
      ) : null}

      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <span className="eyebrow">GLOBAL RULES</span>
            <h3>全局活动与安装费</h3>
          </div>
        </div>
        <div className="admin-form-grid cols-3">
          <label className="admin-field">
            <span>活动名称（显示在价格卡片与明细中）</span>
            <input value={pricing.discountLabel} onChange={(e) => patchPricing({ discountLabel: e.target.value })} maxLength={40} placeholder="如：开业礼遇" />
          </label>
          <label className="admin-field">
            <span>折扣百分比（100 表示不打折，95 即 95 折）</span>
            <NumberInput value={pricing.discountPercent} onChange={(n) => patchPricing({ discountPercent: n })} min={50} max={100} integer suffix="%" />
          </label>
          <label className="admin-field">
            <span>上门安装与调试单价</span>
            <NumberInput value={pricing.installationPerSqm} onChange={(n) => patchPricing({ installationPerSqm: n })} min={0} max={10000} suffix="元 / ㎡" />
          </label>
        </div>
      </section>

      <section className="admin-card model-list-card">
        <div className="admin-card-head">
          <div>
            <span className="eyebrow">PRICING MODELS</span>
            <h3>计价型号</h3>
            <p>每个型号对应前台配置器中的一个系列。基础价按「计费面积」计算，扇数费和五金按扇数计算。</p>
          </div>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={addModel}>
            <Plus size={15} /> 新增型号
          </button>
        </div>
        <div className="model-list">
          {pricing.models.map((m) => {
            const meta = TYPES[m.type];
            const isOpen = openModel === m.id;
            return (
              <div key={m.id} className={`model-editor ${isOpen ? 'is-open' : ''}`}>
                <button type="button" className="model-editor-head" onClick={() => setOpenModel(isOpen ? null : m.id)} aria-expanded={isOpen}>
                  <span className="model-editor-title">
                    <span className="type-pill is-cat">{meta.label}</span>
                    <strong>{m.name || '未命名型号'}</strong>
                    <small>默认 {m.defaults?.width} × {m.defaults?.height} mm · {m.defaults?.panels} 扇 · {m.defaults?.direction ? DIRECTION_LABELS[m.defaults.direction] : ''}</small>
                  </span>
                  <span className="model-editor-side">
                    <em>¥{m.basePricePerSqm}/㎡ 起</em>
                    <ChevronDown size={18} className={isOpen ? 'rotate' : ''} />
                  </span>
                </button>
                {isOpen ? (
                  <div className="model-editor-body">
                    <div className="admin-form-grid cols-3">
                      <label className="admin-field span-2">
                        <span>型号名称 *</span>
                        <input value={m.name} onChange={(e) => patchModel(m.id, { name: e.target.value })} maxLength={50} />
                      </label>
                      <label className="admin-field">
                        <span>产品类型 *</span>
                        <select value={m.type} onChange={(e) => changeType(m, e.target.value)}>
                          {Object.entries(TYPES).map(([key, t]) => (
                            <option key={key} value={key}>{t.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="model-section-label">计价参数</div>
                    <div className="admin-form-grid cols-4">
                      <label className="admin-field">
                        <span>基础价</span>
                        <NumberInput value={m.basePricePerSqm} onChange={(n) => patchModel(m.id, { basePricePerSqm: n })} min={0} max={100000} suffix="元 / ㎡" />
                      </label>
                      <label className="admin-field">
                        <span>扇数配置费</span>
                        <NumberInput value={m.panelFee} onChange={(n) => patchModel(m.id, { panelFee: n })} min={0} max={100000} suffix="元 / 扇" />
                      </label>
                      <label className="admin-field">
                        <span>最低计费面积</span>
                        <NumberInput value={m.minArea} onChange={(n) => patchModel(m.id, { minArea: n })} min={0} max={200} suffix="㎡" />
                      </label>
                      <label className="admin-field">
                        <span>单扇最低计费面积</span>
                        <NumberInput value={m.minAreaPerPanel} onChange={(n) => patchModel(m.id, { minAreaPerPanel: n })} min={0} max={50} suffix="㎡ / 扇" />
                      </label>
                    </div>

                    <div className="model-section-label">可定制尺寸范围（毫米）</div>
                    <div className="admin-form-grid cols-4">
                      <label className="admin-field">
                        <span>最小宽度</span>
                        <NumberInput value={m.minWidth} onChange={(n) => patchModel(m.id, { minWidth: n })} min={200} max={12000} integer suffix="mm" />
                      </label>
                      <label className="admin-field">
                        <span>最大宽度</span>
                        <NumberInput value={m.maxWidth} onChange={(n) => patchModel(m.id, { maxWidth: n })} min={200} max={12000} integer suffix="mm" />
                      </label>
                      <label className="admin-field">
                        <span>最小高度</span>
                        <NumberInput value={m.minHeight} onChange={(n) => patchModel(m.id, { minHeight: n })} min={200} max={6000} integer suffix="mm" />
                      </label>
                      <label className="admin-field">
                        <span>最大高度</span>
                        <NumberInput value={m.maxHeight} onChange={(n) => patchModel(m.id, { maxHeight: n })} min={200} max={6000} integer suffix="mm" />
                      </label>
                    </div>

                    <div className="model-section-label">可选配置项</div>
                    <div className="choice-groups">
                      <div className="choice-group">
                        <span className="choice-label">可选扇数</span>
                        <div className="choice-pills">
                          {PANEL_OPTIONS.map((p) => {
                            const disabled = (meta.sliding && p === 1) || (m.type === 'casement-window' && p === 4);
                            const active = m.panels.includes(p);
                            return (
                              <button
                                key={p}
                                type="button"
                                className={`choice-pill ${active ? 'is-active' : ''}`}
                                disabled={disabled}
                                onClick={() => togglePanel(m, p)}
                                aria-pressed={active}
                                title={disabled ? (meta.sliding ? '推拉类至少 2 扇' : '平开窗 3D 支持 1–3 扇') : ''}
                              >
                                {active ? <Check size={13} /> : null}{p} 扇
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="choice-group">
                        <span className="choice-label">可选开向</span>
                        <div className="choice-pills">
                          {meta.directions.map((d) => {
                            const active = m.directions.includes(d);
                            return (
                              <button
                                key={d}
                                type="button"
                                className={`choice-pill ${active ? 'is-active' : ''}`}
                                onClick={() => toggleDirection(m, d)}
                                aria-pressed={active}
                              >
                                {active ? <Check size={13} /> : null}{DIRECTION_LABELS[d]}
                                {d === 'both' ? <small>限 4 扇</small> : null}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {meta.sliding ? (
                        <div className="choice-group">
                          <span className="choice-label">可选轨道</span>
                          <div className="choice-pills">
                            {[2, 3].map((t) => {
                              const active = m.tracks.includes(t);
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  className={`choice-pill ${active ? 'is-active' : ''}`}
                                  onClick={() => toggleTrack(m, t)}
                                  aria-pressed={active}
                                >
                                  {active ? <Check size={13} /> : null}{t} 轨
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="admin-form-grid cols-4 fee-grid">
                      {meta.sliding
                        ? m.tracks.map((t) => (
                            <label key={`track-${t}`} className="admin-field">
                              <span>{t} 轨升级加价</span>
                              <NumberInput
                                value={m.trackFees?.[t] ?? 0}
                                onChange={(n) => patchModel(m.id, { trackFees: { ...(m.trackFees || {}), [t]: n } })}
                                min={0}
                                max={100000}
                                suffix="元"
                              />
                            </label>
                          ))
                        : null}
                      {m.directions.map((d) => (
                        <label key={`dir-${d}`} className="admin-field">
                          <span>「{DIRECTION_LABELS[d]}」加价</span>
                          <NumberInput
                            value={m.directionFees?.[d] ?? 0}
                            onChange={(n) => patchModel(m.id, { directionFees: { ...(m.directionFees || {}), [d]: n } })}
                            min={0}
                            max={100000}
                            suffix="元"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="model-section-label">超尺寸定制加价（宽度或高度超过阈值时收取）</div>
                    <div className="admin-form-grid cols-4">
                      <label className="admin-field">
                        <span>超宽阈值</span>
                        <NumberInput value={m.wideThreshold} onChange={(n) => patchModel(m.id, { wideThreshold: n })} min={100} max={20000} integer suffix="mm" />
                      </label>
                      <label className="admin-field">
                        <span>超宽加价</span>
                        <NumberInput value={m.wideFee} onChange={(n) => patchModel(m.id, { wideFee: n })} min={0} max={100000} suffix="元" />
                      </label>
                      <label className="admin-field">
                        <span>超高阈值</span>
                        <NumberInput value={m.tallThreshold} onChange={(n) => patchModel(m.id, { tallThreshold: n })} min={100} max={10000} integer suffix="mm" />
                      </label>
                      <label className="admin-field">
                        <span>超高加价</span>
                        <NumberInput value={m.tallFee} onChange={(n) => patchModel(m.id, { tallFee: n })} min={0} max={100000} suffix="元" />
                      </label>
                    </div>

                    <div className="model-editor-foot">
                      <p>型号内部 ID：<code>{m.id}</code>。修改该系列名称或价格不会影响已保存的历史报价单。</p>
                      <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setDeleteModel(m)}>
                        <Trash2 size={15} /> 删除此型号
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <div className="option-grid">
        {Object.keys(OPTION_LABELS).map((kind) => {
          const meta = OPTION_LABELS[kind];
          const Icon = meta.icon;
          const items = pricing[kind];
          return (
            <section key={kind} className={`admin-card option-card option-${kind}`}>
              <div className="admin-card-head">
                <div>
                  <span className="eyebrow">{meta.eyebrow}</span>
                  <h3><Icon size={18} /> {meta.title}</h3>
                </div>
                <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => addOption(kind)}>
                  <Plus size={15} /> {meta.add}
                </button>
              </div>
              <div className="option-rows">
                {items.map((item) => (
                  <div key={item.id} className="option-row">
                    <label className="admin-field">
                      <span>名称</span>
                      <input value={item.name} onChange={(e) => patchOption(kind, item.id, { name: e.target.value })} maxLength={50} />
                    </label>
                    {kind === 'colors' ? (
                      <label className="admin-field">
                        <span>色值</span>
                        <div className="color-admin-input">
                          <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(item.hex) ? item.hex : '#888888'} onChange={(e) => patchOption(kind, item.id, { hex: e.target.value })} aria-label={`${item.name} 色值`} />
                          <input value={item.hex} onChange={(e) => patchOption(kind, item.id, { hex: e.target.value })} maxLength={7} />
                        </div>
                      </label>
                    ) : null}
                    {kind === 'glasses' || kind === 'hardwares' ? (
                      <label className="admin-field option-desc">
                        <span>说明（选填）</span>
                        <input value={item.desc || ''} onChange={(e) => patchOption(kind, item.id, { desc: e.target.value })} maxLength={100} placeholder="如：标配 · 隔音约 35dB" />
                      </label>
                    ) : null}
                    <label className="admin-field option-price">
                      <span>{meta.unit}</span>
                      {kind === 'hardwares' ? (
                        <NumberInput value={item.pricePerPanel} onChange={(n) => patchOption(kind, item.id, { pricePerPanel: n })} min={0} max={100000} suffix="元" />
                      ) : (
                        <NumberInput value={item.pricePerSqm} onChange={(n) => patchOption(kind, item.id, { pricePerSqm: n })} min={0} max={100000} suffix="元" />
                      )}
                    </label>
                    <button type="button" className="icon-btn is-danger option-delete" title="删除此选项" onClick={() => setDeleteOption({ kind, id: item.id, name: item.name })}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <p className="option-footnote">选项 ID 由系统生成；修改名称与加价后，已保存报价单保持不变。</p>
            </section>
          );
        })}
      </div>

      <div className="admin-save-bar">
        <span>确认修改无误后保存，价格规则会立即应用到前台 3D 配置器。</span>
        <button type="button" className="btn btn-gold" onClick={save} disabled={saving}>
          {saving ? <Loader2 size={17} className="spin" /> : <Save size={17} />}
          {saving ? '正在保存…' : '保存价格配置'}
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(deleteModel)}
        title="删除计价型号"
        message={deleteModel ? `确定要移除「${deleteModel.name || deleteModel.id}」吗？如果还有前台产品关联该型号，保存时会被阻止；请先到“产品管理”调整关联。` : ''}
        onCancel={() => setDeleteModel(null)}
        onConfirm={confirmDeleteModel}
        confirmText="移除型号"
      />
      <ConfirmDialog
        open={Boolean(deleteOption)}
        title="删除配置选项"
        message={deleteOption ? `确定要移除「${deleteOption.name || deleteOption.id}」吗？保存后前台配置器将不再显示该选项。` : ''}
        onCancel={() => setDeleteOption(null)}
        onConfirm={confirmDeleteOption}
        confirmText="移除选项"
      />
    </div>
  );
}
