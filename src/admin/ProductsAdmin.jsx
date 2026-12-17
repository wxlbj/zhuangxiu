import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import Modal from '../components/Modal.jsx';
import SmartImage from '../components/SmartImage.jsx';
import { api } from '../lib/api.js';
import { formatMoney } from '../lib/format.js';
import { useAdmin } from './context.js';
import { AdminLoading, ConfirmDialog, ImageField, NumberInput } from './AdminUi.jsx';

const CATEGORIES = ['推拉门', '平开窗', '推拉窗', '阳光房', '其他'];
const PRICE_UNITS = ['㎡', '樘', '套', '米'];

const EMPTY_FORM = {
  name: '',
  category: '推拉门',
  tagline: '',
  description: '',
  image: '',
  priceFrom: 0,
  priceUnit: '㎡',
  badge: '',
  configModelId: '',
  featuresText: '',
  specsText: '',
  sortOrder: 1,
  published: true,
};

function productToForm(p) {
  return {
    name: p.name,
    category: p.category,
    tagline: p.tagline || '',
    description: p.description || '',
    image: p.image || '',
    priceFrom: p.priceFrom,
    priceUnit: p.priceUnit || '㎡',
    badge: p.badge || '',
    configModelId: p.configModelId || '',
    featuresText: (p.features || []).join('\n'),
    specsText: (p.specs || []).map((s) => `${s.label}: ${s.value}`).join('\n'),
    sortOrder: p.sortOrder,
    published: Boolean(p.published),
  };
}

function parseSpecs(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.search(/[:：]/);
      if (idx < 0) return null;
      return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
    })
    .filter((item) => item && item.label && item.value);
}

function formToPayload(form) {
  return {
    name: form.name.trim(),
    category: form.category,
    tagline: form.tagline.trim(),
    description: form.description.trim(),
    image: form.image.trim(),
    priceFrom: Number(form.priceFrom) || 0,
    priceUnit: form.priceUnit,
    badge: form.badge.trim(),
    configModelId: form.configModelId || null,
    features: form.featuresText.split('\n').map((l) => l.trim()).filter(Boolean),
    specs: parseSpecs(form.specsText),
    sortOrder: Number(form.sortOrder) || 0,
    published: Boolean(form.published),
  };
}

function productToPayload(p) {
  return {
    name: p.name,
    category: p.category,
    tagline: p.tagline,
    description: p.description,
    image: p.image,
    priceFrom: p.priceFrom,
    priceUnit: p.priceUnit,
    badge: p.badge,
    configModelId: p.configModelId,
    features: p.features,
    specs: p.specs,
    sortOrder: p.sortOrder,
    published: p.published,
  };
}

export default function ProductsAdmin() {
  const { toast } = useAdmin();
  const [products, setProducts] = useState([]);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoadError('');
    try {
      const [p, s] = await Promise.all([api('/api/admin/products'), api('/api/admin/settings')]);
      setProducts(p.products);
      setModels(s.pricing.models);
    } catch (err) {
      setLoadError(err.message || '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.category} ${p.tagline} ${p.badge}`.toLowerCase().includes(q));
  }, [products, query]);

  const modelName = (id) => models.find((m) => m.id === id)?.name || null;

  const openCreate = () => {
    setFormError('');
    setEditor({ mode: 'create', id: null, form: { ...EMPTY_FORM, sortOrder: products.length + 1, configModelId: models[0]?.id || '' } });
  };
  const openEdit = (p) => {
    setFormError('');
    setEditor({ mode: 'edit', id: p.id, form: productToForm(p) });
  };
  const closeEditor = () => {
    if (saving) return;
    setEditor(null);
  };
  const setField = (key, value) => setEditor((prev) => (prev ? { ...prev, form: { ...prev.form, [key]: value } } : prev));

  const save = async (e) => {
    e.preventDefault();
    setFormError('');
    const form = editor.form;
    if (!form.name.trim()) {
      setFormError('请填写产品名称');
      return;
    }
    if (!Number.isFinite(Number(form.priceFrom)) || Number(form.priceFrom) < 0) {
      setFormError('参考单价需为不小于 0 的数字');
      return;
    }
    if (form.featuresText.split('\n').map((l) => l.trim()).filter(Boolean).length > 10) {
      setFormError('产品卖点最多 10 条，请精简后再保存');
      return;
    }
    setSaving(true);
    try {
      const payload = formToPayload(form);
      if (editor.mode === 'create') await api('/api/admin/products', { method: 'POST', body: payload });
      else await api(`/api/admin/products/${editor.id}`, { method: 'PUT', body: payload });
      await load();
      setEditor(null);
      toast(editor.mode === 'create' ? '产品已创建，官网即时生效' : '产品信息已保存');
    } catch (err) {
      setFormError(err.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (p) => {
    try {
      await api(`/api/admin/products/${p.id}`, {
        method: 'PUT',
        body: { ...productToPayload(p), published: !p.published },
      });
      await load();
      toast(!p.published ? `「${p.name}」已上架` : `「${p.name}」已下架`);
    } catch (err) {
      toast(err.message || '操作失败', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/products/${deleteTarget.id}`, { method: 'DELETE' });
      await load();
      toast(`已删除「${deleteTarget.name}」`);
      setDeleteTarget(null);
    } catch (err) {
      toast(err.message || '删除失败', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <AdminLoading text="正在加载产品…" />;
  if (loadError) {
    return (
      <div className="admin-error-box">
        <strong>产品加载失败</strong>
        <p>{loadError}</p>
        <button type="button" className="btn btn-ink btn-sm" onClick={load}>重新加载</button>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-meta">
          <span className="admin-count-pill">{products.length} 个产品</span>
          <span className="admin-page-note">下架的产品不会在前台显示，但数据会保留。</span>
        </div>
        <div className="admin-page-actions">
          <div className="admin-search">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索产品名称 / 分类" />
          </div>
          <button type="button" className="btn btn-ink" onClick={openCreate}>
            <Plus size={17} /> 新增产品
          </button>
        </div>
      </div>

      <div className="admin-card">
        {filtered.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table products-table">
              <thead>
                <tr>
                  <th>产品</th>
                  <th>分类</th>
                  <th>参考价</th>
                  <th>关联计价型号</th>
                  <th>排序</th>
                  <th>状态</th>
                  <th className="td-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="product-cell-admin">
                        <div className="admin-thumb">
                          <SmartImage src={p.image} alt={p.name} />
                        </div>
                        <div>
                          <strong>{p.name}</strong>
                          <small className="td-sub">{p.tagline || '—'}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="type-pill is-cat">{p.category}</span></td>
                    <td>
                      <strong>{formatMoney(p.priceFrom)}</strong>
                      <small className="td-sub">/{p.priceUnit} 起</small>
                    </td>
                    <td>
                      {p.configModelId ? (
                        <span className="td-model">{modelName(p.configModelId) || <em className="td-warn">{p.configModelId}（缺失）</em>}</span>
                      ) : (
                        <span className="td-muted">未关联</span>
                      )}
                    </td>
                    <td>{p.sortOrder}</td>
                    <td>
                      <span className={`status-pill ${p.published ? 'is-published' : 'is-offline'}`}>
                        {p.published ? '已上架' : '已下架'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="icon-btn" title="编辑" onClick={() => openEdit(p)}>
                          <Pencil size={16} />
                        </button>
                        <button type="button" className="icon-btn" title={p.published ? '下架' : '上架'} onClick={() => togglePublished(p)}>
                          {p.published ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                        <button type="button" className="icon-btn is-danger" title="删除" onClick={() => setDeleteTarget(p)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-empty">
            <strong>{products.length ? '没有匹配的产品' : '还没有产品'}</strong>
            <p>{products.length ? '试试更换搜索关键词。' : '点击“新增产品”开始搭建你的产品系列。'}</p>
          </div>
        )}
      </div>

      <Modal open={Boolean(editor)} onClose={closeEditor} size="lg" className="admin-modal">
        {editor ? (
          <>
            <div className="admin-modal-head">
              <span className="eyebrow">{editor.mode === 'create' ? 'NEW PRODUCT' : 'EDIT PRODUCT'}</span>
              <h2>{editor.mode === 'create' ? '新增产品' : `编辑：${editor.form.name || '产品'}`}</h2>
              <p>图片建议使用 4:3 横图（如 1200 × 900 px），前台卡片与详情弹窗会自动适配。</p>
            </div>
            <form className="admin-form" onSubmit={save}>
              <div className="admin-form-grid cols-2">
                <label className="admin-field">
                  <span>产品名称 *</span>
                  <input value={editor.form.name} onChange={(e) => setField('name', e.target.value)} maxLength={60} placeholder="如：云境 · 极窄系统推拉门" />
                </label>
                <label className="admin-field">
                  <span>产品分类 *</span>
                  <select value={editor.form.category} onChange={(e) => setField('category', e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
              </div>
              <label className="admin-field">
                <span>一句话卖点</span>
                <input value={editor.form.tagline} onChange={(e) => setField('tagline', e.target.value)} maxLength={100} placeholder="展示在产品名称下方，如：22mm 极窄边扇，把整面风景请进家" />
              </label>
              <div className="admin-form-grid cols-3">
                <label className="admin-field">
                  <span>参考单价 *</span>
                  <NumberInput value={editor.form.priceFrom} onChange={(n) => setField('priceFrom', n)} min={0} max={999999} suffix="元" />
                </label>
                <label className="admin-field">
                  <span>计价单位</span>
                  <select value={editor.form.priceUnit} onChange={(e) => setField('priceUnit', e.target.value)}>
                    {PRICE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </label>
                <label className="admin-field">
                  <span>排序（越小越靠前）</span>
                  <NumberInput value={editor.form.sortOrder} onChange={(n) => setField('sortOrder', n)} min={-9999} max={9999} integer />
                </label>
              </div>
              <div className="admin-form-grid cols-2">
                <label className="admin-field">
                  <span>角标文案（选填）</span>
                  <input value={editor.form.badge} onChange={(e) => setField('badge', e.target.value)} maxLength={20} placeholder="如：人气爆款 / 新品" />
                </label>
                <label className="admin-field">
                  <span>关联 3D 计价型号</span>
                  <select value={editor.form.configModelId} onChange={(e) => setField('configModelId', e.target.value)}>
                    <option value="">不关联（前台按钮变为获取方案）</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}（¥{m.basePricePerSqm}/㎡ 起）</option>
                    ))}
                  </select>
                  <small className="admin-field-hint">关联后，客户点击“3D 定制”会直接带入该型号。</small>
                </label>
              </div>
              <ImageField label="产品图片" value={editor.form.image} onChange={(v) => setField('image', v)} />
              <label className="admin-field">
                <span>产品描述</span>
                <textarea value={editor.form.description} onChange={(e) => setField('description', e.target.value)} rows={3} maxLength={1500} placeholder="介绍产品的适用空间、结构亮点与使用体验" />
              </label>
              <div className="admin-form-grid cols-2">
                <label className="admin-field">
                  <span>产品卖点（每行一条）</span>
                  <textarea value={editor.form.featuresText} onChange={(e) => setField('featuresText', e.target.value)} rows={5} placeholder={'6063-T5 原生铝型材\n5+20A+5 中空钢化玻璃'} />
                </label>
                <label className="admin-field">
                  <span>规格参数（每行一条，格式：名称: 参数值）</span>
                  <textarea value={editor.form.specsText} onChange={(e) => setField('specsText', e.target.value)} rows={5} placeholder={'边框可视面: 22 mm\n型材壁厚: 2.0 mm'} />
                </label>
              </div>
              <label className="admin-checkbox">
                <input type="checkbox" checked={editor.form.published} onChange={(e) => setField('published', e.target.checked)} />
                <span>上架到官网前台</span>
              </label>
              {formError ? <div className="admin-form-error" role="alert">{formError}</div> : null}
              <div className="admin-modal-foot">
                <button type="button" className="btn btn-outline-dark" onClick={closeEditor} disabled={saving}>取消</button>
                <button type="submit" className="btn btn-gold" disabled={saving}>
                  {saving ? <Loader2 size={16} className="spin" /> : null}
                  {saving ? '保存中…' : editor.mode === 'create' ? '创建产品' : '保存修改'}
                </button>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="删除产品"
        message={deleteTarget ? `确定要删除「${deleteTarget.name}」吗？删除后不可恢复，历史报价单不受影响。` : ''}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </div>
  );
}
