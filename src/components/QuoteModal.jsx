import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, PhoneCall, ShieldCheck, Sparkles } from 'lucide-react';
import Modal from './Modal.jsx';
import { api } from '../lib/api.js';
import { formatMoney } from '../lib/format.js';

const EMPTY_FORM = { name: '', phone: '', city: '', message: '' };

export default function QuoteModal({ open, onClose, quote, config, site }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (open) {
      setResult(null);
      setServerError('');
      setErrors({});
    }
  }, [open]);

  if (!quote) return null;

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = '请填写您的称呼';
    if (!/^[0-9+\-\s()]{6,24}$/.test(form.phone.trim()) || form.phone.replace(/\D/g, '').length < 6) {
      next.phone = '请填写有效的手机号或座机号';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const res = await api('/api/inquiries', {
        method: 'POST',
        body: { type: 'quote', ...form, config },
      });
      setResult(res);
    } catch (err) {
      setServerError(err.message || '提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const close = () => {
    if (submitting) return;
    onClose?.();
  };

  return (
    <Modal open={open} onClose={close} size="md" className="quote-modal">
      {result ? (
        <div className="success-state">
          <div className="success-icon">
            <CheckCircle2 size={34} />
          </div>
          <span className="eyebrow">QUOTE SAVED</span>
          <h3>方案已保存，顾问将尽快联系您</h3>
          <p>
            报价单编号 <strong>{result.quoteNo}</strong>，当前方案预估总价{' '}
            <strong>{formatMoney(result.total)}</strong>。我们会在 30 分钟内（工作时间）与您确认洞口条件与上门量尺时间。
          </p>
          <div className="success-note">
            <ShieldCheck size={18} />
            <span>本报价已锁定 7 天，期间价格调整不影响您的方案。</span>
          </div>
          <div className="success-actions">
            <button type="button" className="btn btn-ink" onClick={close}>
              完成
            </button>
            <a className="btn btn-outline-dark" href={`tel:${String(site?.phone || '').replace(/[^\d+]/g, '')}`}>
              <PhoneCall size={16} /> 致电顾问
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="quote-modal-head">
            <span className="eyebrow">GET YOUR QUOTE</span>
            <h3>获取专属方案与正式报价</h3>
            <p>提交后即可锁定当前配置，顾问会为您复核尺寸并安排免费上门量尺。</p>
          </div>
          <div className="quote-summary">
            <div className="quote-summary-main">
              <span>{quote.model.name}</span>
              <strong>{config.width} × {config.height} mm · {quote.panelText} · {quote.directionLabel}</strong>
              <small>
                {quote.color.name} / {quote.glass.name} / {quote.hardware.name}
                {!config.install ? ' / 不含安装' : ' / 含安装'}
              </small>
            </div>
            <div className="quote-summary-price">
              <small>预估总价</small>
              <strong>{formatMoney(quote.total)}</strong>
              {quote.discountAmount > 0 ? <em>已省 {formatMoney(quote.discountAmount)}</em> : null}
            </div>
          </div>
          <form className="quote-form" onSubmit={submit} noValidate>
            <div className="form-row">
              <label className="form-field">
                <span>您的称呼 *</span>
                <input
                  data-autofocus
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="如：王先生 / 李女士"
                  maxLength={40}
                  autoComplete="name"
                />
                {errors.name ? <em className="field-error">{errors.name}</em> : null}
              </label>
              <label className="form-field">
                <span>联系电话 *</span>
                <input
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  placeholder="用于接收报价与量尺预约"
                  maxLength={24}
                  inputMode="tel"
                  autoComplete="tel"
                />
                {errors.phone ? <em className="field-error">{errors.phone}</em> : null}
              </label>
            </div>
            <div className="form-row">
              <label className="form-field">
                <span>所在城市</span>
                <input
                  value={form.city}
                  onChange={(e) => setField('city', e.target.value)}
                  placeholder="如：佛山 / 广州 / 深圳"
                  maxLength={40}
                />
              </label>
              <label className="form-field">
                <span>期望上门时间</span>
                <input
                  value={form.message}
                  onChange={(e) => setField('message', e.target.value)}
                  placeholder="如：本周末上午方便"
                  maxLength={200}
                />
              </label>
            </div>
            {serverError ? (
              <div className="form-server-error" role="alert">
                {serverError}
              </div>
            ) : null}
            <button type="submit" className="btn btn-gold btn-block btn-lg" disabled={submitting}>
              {submitting ? <Loader2 size={18} className="spin" /> : <Sparkles size={17} />}
              {submitting ? '正在保存方案…' : '提交并锁定报价'}
            </button>
            <p className="form-fine">提交即表示同意顾问通过电话或短信与您沟通本次方案，信息仅用于报价与服务。</p>
          </form>
        </>
      )}
    </Modal>
  );
}
