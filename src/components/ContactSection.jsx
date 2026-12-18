import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { formatPhoneHref } from '../lib/format.js';

const EMPTY = { name: '', phone: '', city: '', interest: '', message: '' };

export default function ContactSection({ site, products = [], prefill }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const lastPrefill = useRef(null);

  const interestOptions = useMemo(() => {
    const names = products.map((p) => p.name);
    return ['全屋门窗定制', '免费上门量尺', ...names, '其他咨询'];
  }, [products]);

  useEffect(() => {
    if (!prefill?.id || prefill.id === lastPrefill.current) return;
    lastPrefill.current = prefill.id;
    setSuccess(null);
    setForm((prev) => ({
      ...prev,
      interest: prefill.interest && interestOptions.includes(prefill.interest) ? prefill.interest : prev.interest || interestOptions[0],
      message: prefill.message || prev.message,
    }));
  }, [prefill, interestOptions]);

  useEffect(() => {
    if (!form.interest && interestOptions.length) {
      setForm((prev) => ({ ...prev, interest: interestOptions[0] }));
    }
  }, [interestOptions]); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError('');
    const next = {};
    if (!form.name.trim()) next.name = '请填写您的称呼';
    if (!/^[0-9+\-\s()]{6,24}$/.test(form.phone.trim()) || form.phone.replace(/\D/g, '').length < 6) {
      next.phone = '请填写有效的联系电话';
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setSubmitting(true);
    try {
      const message = [form.interest ? `意向：${form.interest}` : '', form.message.trim()].filter(Boolean).join('\n');
      const res = await api('/api/inquiries', {
        method: 'POST',
        body: { type: 'contact', name: form.name, phone: form.phone, city: form.city, message },
      });
      setSuccess(res);
      setForm({ ...EMPTY, interest: interestOptions[0] });
    } catch (err) {
      setServerError(err.message || '提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="contact-section">
      <div className="contact-pattern" aria-hidden="true" />
      <div className="container contact-grid">
        <div className="contact-copy">
          <span className="eyebrow eyebrow-light">BOOK A VISIT · 预约量尺</span>
          <h2>{site.ctaTitle}</h2>
          <p className="contact-lead">{site.ctaText}</p>
          <div className="contact-cards">
            <a className="contact-item contact-item-main" href={`tel:${formatPhoneHref(site.phone)}`}>
              <span className="contact-icon"><Phone size={20} /></span>
              <span>
                <small>咨询热线 · 微信同号</small>
                <strong>{site.phone}</strong>
              </span>
            </a>
            <div className="contact-item">
              <span className="contact-icon"><MapPin size={19} /></span>
              <span>
                <small>展厅地址</small>
                <strong>{site.address}</strong>
              </span>
            </div>
            <div className="contact-item">
              <span className="contact-icon"><Clock size={19} /></span>
              <span>
                <small>营业时间</small>
                <strong>{site.hours}</strong>
              </span>
            </div>
            <div className="contact-item">
              <span className="contact-icon"><Mail size={19} /></span>
              <span>
                <small>商务邮箱</small>
                <strong>{site.email}</strong>
              </span>
            </div>
          </div>
          <div className="contact-wechat">
            <MessageCircle size={18} />
            <span>添加微信顾问：<strong>{site.wechat}</strong>，发送户型图即可获得初步搭配建议。</span>
          </div>
        </div>

        <div className="contact-form-card">
          {success ? (
            <div className="contact-success">
              <div className="success-icon"><CheckCircle2 size={34} /></div>
              <span className="eyebrow">MESSAGE SENT</span>
              <h3>预约信息已收到</h3>
              <p>
                顾问将在 30 分钟内（工作时间）与您联系，确认上门量尺时间。您的咨询编号为 <strong>{success.quoteNo}</strong>。
              </p>
              <div className="success-note">
                <ShieldCheck size={18} />
                <span>免费上门量尺，不满意不收取任何费用。</span>
              </div>
              <button type="button" className="btn btn-ink" onClick={() => setSuccess(null)}>
                再提交一条咨询
              </button>
            </div>
          ) : (
            <>
              <div className="contact-form-head">
                <span className="eyebrow">FREE MEASUREMENT</span>
                <h3>预约免费上门量尺</h3>
                <p>{site.contactNote}</p>
              </div>
              <form className="contact-form" onSubmit={submit} noValidate>
                <div className="form-row">
                  <label className="form-field">
                    <span>您的称呼 *</span>
                    <input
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
                      placeholder="手机号或座机"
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
                      placeholder="如：张家口 / 桥西区"
                      maxLength={40}
                    />
                  </label>
                  <label className="form-field">
                    <span>意向需求</span>
                    <select value={form.interest} onChange={(e) => setField('interest', e.target.value)}>
                      {interestOptions.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="form-field">
                  <span>补充需求</span>
                  <textarea
                    value={form.message}
                    onChange={(e) => setField('message', e.target.value)}
                    placeholder="简单描述您的户型、洞口尺寸或期望风格（选填）"
                    rows={4}
                    maxLength={500}
                  />
                </label>
                {serverError ? <div className="form-server-error" role="alert">{serverError}</div> : null}
                <button type="submit" className="btn btn-gold btn-block btn-lg" disabled={submitting}>
                  {submitting ? <Loader2 size={18} className="spin" /> : <Send size={17} />}
                  {submitting ? '正在提交…' : '提交预约 · 免费量尺'}
                </button>
                <p className="form-fine">信息仅用于本次方案沟通与上门预约，我们不会向任何第三方泄露。</p>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
