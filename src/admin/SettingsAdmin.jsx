import { useEffect, useState } from 'react';
import { KeyRound, Loader2, Save } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAdmin } from './context.js';
import { AdminLoading, ImageField } from './AdminUi.jsx';

const SECTION_FIELDS = [
  {
    title: '品牌信息',
    eyebrow: 'BRAND',
    desc: '展示在导航栏、页脚与浏览器标题中的品牌名称与标语。',
    fields: [
      { key: 'brandName', label: '品牌中文名', required: true, max: 30 },
      { key: 'brandEn', label: '品牌英文名', max: 30 },
      { key: 'brandShort', label: '品牌简称', max: 12 },
      { key: 'tagline', label: '品牌标语', max: 40 },
      { key: 'announcement', label: '顶部公告条文案', max: 100, full: true },
    ],
  },
  {
    title: '首屏与品牌图',
    eyebrow: 'HERO',
    desc: '首屏背景图建议使用 1920 × 1080 px 以上的深色调场景图，文字会叠加在左侧。',
    images: [
      { key: 'heroImage', label: '首屏背景图' },
      { key: 'aboutImage', label: '品牌配图（备用）' },
    ],
    fields: [
      { key: 'heroEyebrow', label: '首屏眉标（英文 + 中文）', max: 80, full: true },
      { key: 'heroTitle', label: '首屏主标题（用中文逗号「，」分行，后半句高亮）', max: 50, full: true },
      { key: 'heroSubtitle', label: '首屏副标题', type: 'textarea', rows: 2, max: 200, full: true },
    ],
  },
  {
    title: '数据与承诺',
    eyebrow: 'NUMBERS',
    desc: '显示在首屏底部与工艺模块中的关键数字，请填写纯数字（统计值）。',
    fields: [
      { key: 'statYears', label: '行业深耕（年）', max: 8 },
      { key: 'statHomes', label: '服务家庭（户）', max: 12 },
      { key: 'statProjects', label: '工程项目（个）', max: 8 },
      { key: 'statWarranty', label: '质保年限（年）', max: 8 },
      { key: 'statQc', label: '出厂质检工序（道）', max: 8 },
    ],
  },
  {
    title: '联系与页脚',
    eyebrow: 'CONTACT & FOOTER',
    desc: '电话、地址与邮箱会同步显示在首屏、预约区和页脚中。',
    fields: [
      { key: 'phone', label: '咨询热线', required: true, max: 30 },
      { key: 'wechat', label: '微信顾问号', max: 40 },
      { key: 'email', label: '商务邮箱', max: 80 },
      { key: 'hours', label: '营业时间', max: 60 },
      { key: 'address', label: '展厅地址', max: 100, full: true },
      { key: 'ctaTitle', label: '预约区主标题', max: 80, full: true },
      { key: 'ctaText', label: '预约区引导文案', type: 'textarea', rows: 2, max: 200, full: true },
      { key: 'contactNote', label: '表单上方提示', max: 100, full: true },
      { key: 'footerText', label: '页脚品牌简介', type: 'textarea', rows: 2, max: 200, full: true },
      { key: 'icp', label: 'ICP 备案号', max: 60 },
      { key: 'copyright', label: '版权文案', max: 100 },
    ],
  },
];

export default function SettingsAdmin() {
  const { toast, refreshSite } = useAdmin();
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api('/api/admin/settings');
      setSite(res.site);
    } catch (err) {
      setLoadError(err.message || '加载失败');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const setField = (key, value) => setSite((prev) => ({ ...prev, [key]: value }));

  const saveSite = async () => {
    setSaving(true);
    setSaveError('');
    try {
      const res = await api('/api/admin/settings/site', { method: 'PUT', body: site });
      setSite(res.site);
      await refreshSite();
      toast('站点设置已保存，官网即时生效');
    } catch (err) {
      setSaveError(err.message || '保存失败');
      toast(err.message || '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (!pwForm.currentPassword || !pwForm.newPassword) {
      setPwError('请填写当前密码与新密码');
      return;
    }
    if (pwForm.newPassword.length < 8 || !/[A-Za-z]/.test(pwForm.newPassword) || !/\d/.test(pwForm.newPassword)) {
      setPwError('新密码至少 8 位，且需同时包含字母和数字');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('两次输入的新密码不一致');
      return;
    }
    if (pwForm.newPassword === pwForm.currentPassword) {
      setPwError('新密码不能与当前密码相同');
      return;
    }
    setPwSaving(true);
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword } });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast('登录密码已修改，其他设备的登录已失效');
    } catch (err) {
      setPwError(err.message || '修改失败');
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) return <AdminLoading text="正在加载站点设置…" />;
  if (loadError || !site) {
    return (
      <div className="admin-error-box">
        <strong>站点设置加载失败</strong>
        <p>{loadError || '未获取到数据'}</p>
        <button type="button" className="btn btn-ink btn-sm" onClick={load}>重新加载</button>
      </div>
    );
  }

  return (
    <div className="admin-page settings-admin">
      <div className="admin-page-head">
        <div className="admin-page-meta">
          <span className="admin-count-pill">品牌与联系方式</span>
          <span className="admin-page-note">保存后首页文案、图片与联系方式立即更新；已打开的页面刷新后可见。</span>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="btn btn-gold" onClick={saveSite} disabled={saving}>
            {saving ? <Loader2 size={17} className="spin" /> : <Save size={17} />}
            {saving ? '正在保存…' : '保存站点设置'}
          </button>
        </div>
      </div>

      {saveError ? <div className="admin-error-banner" role="alert"><strong>保存失败：</strong> {saveError}</div> : null}

      {SECTION_FIELDS.map((section) => (
        <section key={section.title} className="admin-card settings-card">
          <div className="admin-card-head">
            <div>
              <span className="eyebrow">{section.eyebrow}</span>
              <h3>{section.title}</h3>
              <p>{section.desc}</p>
            </div>
          </div>
          {section.images ? (
            <div className="settings-images">
              {section.images.map((img) => (
                <ImageField key={img.key} label={img.label} value={site[img.key] || ''} onChange={(v) => setField(img.key, v)} />
              ))}
            </div>
          ) : null}
          <div className="admin-form-grid cols-2">
            {section.fields.map((field) => (
              <label key={field.key} className={`admin-field ${field.full ? 'span-2' : ''}`}>
                <span>{field.label}{field.required ? ' *' : ''}</span>
                {field.type === 'textarea' ? (
                  <textarea
                    value={site[field.key] || ''}
                    onChange={(e) => setField(field.key, e.target.value)}
                    rows={field.rows || 3}
                    maxLength={field.max}
                  />
                ) : (
                  <input
                    value={site[field.key] || ''}
                    onChange={(e) => setField(field.key, e.target.value)}
                    maxLength={field.max}
                  />
                )}
              </label>
            ))}
          </div>
        </section>
      ))}

      <section className="admin-card settings-card password-card">
        <div className="admin-card-head">
          <div>
            <span className="eyebrow">SECURITY</span>
            <h3><KeyRound size={18} /> 修改登录密码</h3>
            <p>新密码至少 8 位且同时包含字母与数字；修改后其他设备上的登录会话会立即失效。</p>
          </div>
        </div>
        <form className="admin-form" onSubmit={changePassword}>
          <div className="admin-form-grid cols-3">
            <label className="admin-field">
              <span>当前密码 *</span>
              <input
                type="password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
                maxLength={72}
                autoComplete="current-password"
              />
            </label>
            <label className="admin-field">
              <span>新密码 *</span>
              <input
                type="password"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <label className="admin-field">
              <span>确认新密码 *</span>
              <input
                type="password"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
          </div>
          {pwError ? <div className="admin-form-error" role="alert">{pwError}</div> : null}
          <div className="password-actions">
            <button type="submit" className="btn btn-ink" disabled={pwSaving}>
              {pwSaving ? <Loader2 size={16} className="spin" /> : <KeyRound size={16} />}
              {pwSaving ? '正在修改…' : '修改密码'}
            </button>
          </div>
        </form>
      </section>

      <div className="admin-save-bar">
        <span>修改品牌文案、联系方式后，请点击保存。</span>
        <button type="button" className="btn btn-gold" onClick={saveSite} disabled={saving}>
          {saving ? <Loader2 size={17} className="spin" /> : <Save size={17} />}
          {saving ? '正在保存…' : '保存站点设置'}
        </button>
      </div>
    </div>
  );
}
