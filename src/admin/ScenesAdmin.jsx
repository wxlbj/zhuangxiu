import { useEffect, useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import Modal from '../components/Modal.jsx';
import SmartImage from '../components/SmartImage.jsx';
import { api } from '../lib/api.js';
import { useAdmin } from './context.js';
import { AdminLoading, ConfirmDialog, ImageField, NumberInput } from './AdminUi.jsx';

const SCENE_CATEGORIES = ['客厅', '餐厨', '卧室', '书房', '阳台', '别墅', '其他'];
const EMPTY_FORM = { title: '', category: '客厅', style: '', description: '', image: '', sortOrder: 1 };

export default function ScenesAdmin() {
  const { toast } = useAdmin();
  const [scenes, setScenes] = useState([]);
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
      const res = await api('/api/admin/scenes');
      setScenes(res.scenes);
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
    if (!q) return scenes;
    return scenes.filter((s) => `${s.title} ${s.style} ${s.category} ${s.description}`.toLowerCase().includes(q));
  }, [scenes, query]);

  const openCreate = () => {
    setFormError('');
    setEditor({ mode: 'create', id: null, form: { ...EMPTY_FORM, sortOrder: scenes.length + 1 } });
  };
  const openEdit = (s) => {
    setFormError('');
    setEditor({
      mode: 'edit',
      id: s.id,
      form: {
        title: s.title,
        category: s.category,
        style: s.style || '',
        description: s.description || '',
        image: s.image || '',
        sortOrder: s.sortOrder,
      },
    });
  };
  const closeEditor = () => {
    if (!saving) setEditor(null);
  };
  const setField = (key, value) => setEditor((prev) => (prev ? { ...prev, form: { ...prev.form, [key]: value } } : prev));

  const save = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!editor.form.title.trim()) {
      setFormError('请填写场景标题');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: editor.form.title.trim(),
        category: editor.form.category,
        style: editor.form.style.trim(),
        description: editor.form.description.trim(),
        image: editor.form.image.trim(),
        sortOrder: Number(editor.form.sortOrder) || 0,
      };
      if (editor.mode === 'create') await api('/api/admin/scenes', { method: 'POST', body: payload });
      else await api(`/api/admin/scenes/${editor.id}`, { method: 'PUT', body: payload });
      await load();
      setEditor(null);
      toast(editor.mode === 'create' ? '场景已创建，官网即时生效' : '场景已保存');
    } catch (err) {
      setFormError(err.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/scenes/${deleteTarget.id}`, { method: 'DELETE' });
      await load();
      toast(`已删除「${deleteTarget.title}」`);
      setDeleteTarget(null);
    } catch (err) {
      toast(err.message || '删除失败', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <AdminLoading text="正在加载场景…" />;
  if (loadError) {
    return (
      <div className="admin-error-box">
        <strong>场景加载失败</strong>
        <p>{loadError}</p>
        <button type="button" className="btn btn-ink btn-sm" onClick={load}>重新加载</button>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div className="admin-page-meta">
          <span className="admin-count-pill">{scenes.length} 个场景</span>
          <span className="admin-page-note">场景展示在官网“场景灵感”区域，支持按空间分类筛选。</span>
        </div>
        <div className="admin-page-actions">
          <div className="admin-search">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索场景标题 / 风格" />
          </div>
          <button type="button" className="btn btn-ink" onClick={openCreate}>
            <Plus size={17} /> 新增场景
          </button>
        </div>
      </div>

      <div className="admin-card">
        {filtered.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table scenes-table">
              <thead>
                <tr>
                  <th>场景</th>
                  <th>空间分类</th>
                  <th>风格标签</th>
                  <th>描述</th>
                  <th>排序</th>
                  <th className="td-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="product-cell-admin">
                        <div className="admin-thumb is-scene">
                          <SmartImage src={s.image} alt={s.title} />
                        </div>
                        <div>
                          <strong>{s.title}</strong>
                          <small className="td-sub">#{s.id}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="type-pill is-cat">{s.category}</span></td>
                    <td>{s.style || <span className="td-muted">—</span>}</td>
                    <td><span className="td-clip td-clip-wide">{s.description || '—'}</span></td>
                    <td>{s.sortOrder}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="icon-btn" title="编辑" onClick={() => openEdit(s)}>
                          <Pencil size={16} />
                        </button>
                        <button type="button" className="icon-btn is-danger" title="删除" onClick={() => setDeleteTarget(s)}>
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
            <strong>{scenes.length ? '没有匹配的场景' : '还没有场景'}</strong>
            <p>{scenes.length ? '试试更换搜索关键词。' : '点击“新增场景”上传你的第一个实景案例。'}</p>
          </div>
        )}
      </div>

      <Modal open={Boolean(editor)} onClose={closeEditor} size="md" className="admin-modal">
        {editor ? (
          <>
            <div className="admin-modal-head">
              <span className="eyebrow">{editor.mode === 'create' ? 'NEW SCENE' : 'EDIT SCENE'}</span>
              <h2>{editor.mode === 'create' ? '新增场景' : '编辑场景'}</h2>
              <p>建议上传 1600 × 1000 px 以上的横图，展现完整空间与门窗效果。</p>
            </div>
            <form className="admin-form" onSubmit={save}>
              <div className="admin-form-grid cols-2">
                <label className="admin-field">
                  <span>场景标题 *</span>
                  <input value={editor.form.title} onChange={(e) => setField('title', e.target.value)} maxLength={60} placeholder="如：城市天际线下的会客厅" />
                </label>
                <label className="admin-field">
                  <span>空间分类</span>
                  <select value={editor.form.category} onChange={(e) => setField('category', e.target.value)}>
                    {SCENE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    {!SCENE_CATEGORIES.includes(editor.form.category) ? (
                      <option value={editor.form.category}>{editor.form.category}</option>
                    ) : null}
                  </select>
                </label>
              </div>
              <div className="admin-form-grid cols-2">
                <label className="admin-field">
                  <span>风格标签</span>
                  <input value={editor.form.style} onChange={(e) => setField('style', e.target.value)} maxLength={60} placeholder="如：现代极简 · 全景推拉门" />
                </label>
                <label className="admin-field">
                  <span>排序（越小越靠前）</span>
                  <NumberInput value={editor.form.sortOrder} onChange={(n) => setField('sortOrder', n)} min={-9999} max={9999} integer />
                </label>
              </div>
              <ImageField label="场景图片" value={editor.form.image} onChange={(v) => setField('image', v)} />
              <label className="admin-field">
                <span>场景描述</span>
                <textarea value={editor.form.description} onChange={(e) => setField('description', e.target.value)} rows={3} maxLength={400} placeholder="一句话描述空间氛围与门窗带来的体验" />
              </label>
              {formError ? <div className="admin-form-error" role="alert">{formError}</div> : null}
              <div className="admin-modal-foot">
                <button type="button" className="btn btn-outline-dark" onClick={closeEditor} disabled={saving}>取消</button>
                <button type="submit" className="btn btn-gold" disabled={saving}>
                  {saving ? <Loader2 size={16} className="spin" /> : null}
                  {saving ? '保存中…' : editor.mode === 'create' ? '创建场景' : '保存修改'}
                </button>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="删除场景"
        message={deleteTarget ? `确定要删除「${deleteTarget.title}」吗？删除后官网将不再展示该场景。` : ''}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </div>
  );
}
