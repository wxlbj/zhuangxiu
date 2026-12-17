import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Download,
  Inbox,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatMoney } from '../lib/format.js';
import { useAdmin } from './context.js';
import { ConfirmDialog } from './AdminUi.jsx';
import { STATUS_META, STATUS_OPTIONS, TYPE_LABEL } from './constants.js';

const STATUS_TABS = [{ value: 'all', label: '全部' }, ...STATUS_OPTIONS];

function csvCell(value) {
  let text = String(value ?? '');
  // 防止表格软件把客户输入当作公式执行（CSV 注入）
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function buildCsv(rows) {
  const header = ['编号', '类型', '客户称呼', '联系电话', '城市', '方案摘要', '预估总价', '状态', '客户留言', '跟进备注', '提交时间'];
  const lines = rows.map((item) => [
    item.quoteNo,
    TYPE_LABEL[item.type] || item.type,
    item.name,
    item.phone,
    item.city,
    item.quote?.summary || item.message || '',
    item.total ?? '',
    STATUS_META[item.status]?.label || item.status,
    item.message || '',
    item.note || '',
    formatDate(item.createdAt),
  ]);
  return '\ufeff' + [header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n');
}

export default function InquiriesAdmin() {
  const { toast } = useAdmin();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || 'all';
  const type = searchParams.get('type') || 'all';

  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [note, setNote] = useState('');
  const [statusValue, setStatusValue] = useState('new');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(qInput.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (status !== 'all') params.set('status', status);
    if (type !== 'all') params.set('type', type);
    if (q) params.set('q', q);
    api(`/api/admin/inquiries${params.toString() ? `?${params.toString()}` : ''}`)
      .then((res) => {
        if (alive) setRows(res.inquiries);
      })
      .catch((err) => {
        if (alive) setError(err.message || '加载失败');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [status, type, q, reloadKey]);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('status');
    next.delete('type');
    setSearchParams(next, { replace: true });
    setQInput('');
    setQ('');
  };

  const openDetail = (item) => {
    setSelected(item);
    setNote(item.note || '');
    setStatusValue(item.status);
    setDetailOpen(true);
  };

  const saveDetail = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await api(`/api/admin/inquiries/${selected.id}`, {
        method: 'PATCH',
        body: { status: statusValue, note },
      });
      const updated = res.inquiry;
      setSelected(updated);
      setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setStatusValue(updated.status);
      setNote(updated.note || '');
      toast('跟进状态已保存');
    } catch (err) {
      toast(err.message || '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/inquiries/${deleteTarget.id}`, { method: 'DELETE' });
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      if (selected?.id === deleteTarget.id) {
        setDetailOpen(false);
        setSelected(null);
      }
      toast(`已删除记录 ${deleteTarget.quoteNo}`);
      setDeleteTarget(null);
    } catch (err) {
      toast(err.message || '删除失败', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const exportCsv = () => {
    if (!rows.length) {
      toast('当前列表没有可导出的数据', 'error');
      return;
    }
    const blob = new Blob([buildCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
    a.href = url;
    a.download = `境筑门窗-询盘列表-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`已导出 ${rows.length} 条记录`);
  };

  const hasFilter = status !== 'all' || type !== 'all' || Boolean(q);

  const detailInfo = useMemo(() => {
    if (!selected) return [];
    const q = selected.quote;
    const c = selected.config || q?.config;
    if (!q && !c) return [];
    return [
      ['产品型号', q?.model?.name || '—'],
      ['洞口尺寸', c ? `${c.width} × ${c.height} mm` : '—'],
      ['扇数 / 开向', q ? `${q.panelCount} 扇 / ${q.directionLabel}` : c ? `${c.panels} 扇` : '—'],
      ['轨道系统', q?.trackLabel || (c?.tracks ? `${c.tracks} 轨` : '—')],
      ['型材颜色', q?.color?.name || '—'],
      ['玻璃配置', q?.glass?.name || '—'],
      ['五金配置', q?.hardware?.name || '—'],
      ['纱窗配置', q?.screen?.name || '—'],
      ['安装服务', q ? (q.install ? '包含上门安装' : '不含安装') : '—'],
      ['计费面积', q ? `${q.billedArea} ㎡${q.minAreaApplied ? `（最低计费）` : ''}` : '—'],
    ];
  }, [selected]);

  return (
    <div className="admin-page inquiries-admin">
      <div className="admin-page-head inquiries-head">
        <div className="inquiry-tabs" role="tablist" aria-label="线索状态">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              className={`inquiry-tab ${status === tab.value ? 'is-active' : ''}`}
              onClick={() => setFilter('status', tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="inquiries-tools">
          <div className="admin-search">
            <Search size={16} />
            <input
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="搜索编号 / 称呼 / 电话 / 城市"
              aria-label="搜索询盘"
            />
          </div>
          <select className="admin-inline-select" value={type} onChange={(e) => setFilter('type', e.target.value)} aria-label="按类型筛选">
            <option value="all">全部类型</option>
            <option value="quote">3D 方案报价</option>
            <option value="contact">预约 / 留言</option>
          </select>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={exportCsv}>
            <Download size={15} /> 导出当前列表
          </button>
        </div>
      </div>

      <div className="admin-card">
        {loading ? (
          <div className="admin-loading"><Loader2 size={22} className="spin" /><span>正在加载询盘…</span></div>
        ) : error ? (
          <div className="admin-error-box is-inline">
            <strong>加载失败</strong>
            <p>{error}</p>
            <button type="button" className="btn btn-ink btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
              <RefreshCw size={15} /> 重新加载
            </button>
          </div>
        ) : rows.length ? (
          <>
            <div className="inquiry-summary-line">
              共 <strong>{rows.length}</strong> 条记录
              {hasFilter ? (
                <button type="button" className="admin-text-link" onClick={clearFilters}>
                  清除筛选
                </button>
              ) : null}
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table inquiries-table">
                <thead>
                  <tr>
                    <th>编号</th>
                    <th>客户</th>
                    <th>类型</th>
                    <th>方案 / 留言</th>
                    <th>预估金额</th>
                    <th>状态</th>
                    <th>提交时间</th>
                    <th className="td-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => {
                    const meta = STATUS_META[item.status] || STATUS_META.new;
                    return (
                      <tr key={item.id}>
                        <td><span className="mono">{item.quoteNo}</span></td>
                        <td>
                          <strong>{item.name}</strong>
                          <small className="td-sub">{item.phone}{item.city ? ` · ${item.city}` : ''}</small>
                        </td>
                        <td><span className={`type-pill is-${item.type}`}>{TYPE_LABEL[item.type] || item.type}</span></td>
                        <td><span className="td-clip">{item.quote?.summary || item.message || '—'}</span></td>
                        <td>{item.total != null ? <strong>{formatMoney(item.total)}</strong> : <span className="td-muted">—</span>}</td>
                        <td><span className={`status-pill ${meta.className}`}>{meta.label}</span></td>
                        <td className="td-nowrap">{formatDate(item.createdAt)}</td>
                        <td>
                          <div className="row-actions">
                            <button type="button" className="btn btn-outline-dark btn-xs" onClick={() => openDetail(item)}>
                              查看详情
                            </button>
                            <button type="button" className="icon-btn is-danger" title="删除记录" onClick={() => setDeleteTarget(item)}>
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="admin-empty">
            <Inbox size={32} />
            <strong>{hasFilter ? '没有符合条件的记录' : '还没有客户询盘'}</strong>
            <p>{hasFilter ? '试试切换状态、类型或更换搜索关键词。' : '当客户在官网提交 3D 方案报价或预约量尺后，记录会出现在这里。'}</p>
            {hasFilter ? (
              <button type="button" className="btn btn-outline-dark btn-sm" onClick={clearFilters}>
                清除全部筛选
              </button>
            ) : null}
          </div>
        )}
      </div>

      <Modal open={detailOpen && Boolean(selected)} onClose={() => !saving && setDetailOpen(false)} size="lg" className="inquiry-modal">
        {selected ? (
          <>
            <div className="inquiry-modal-head">
              <div>
                <span className="eyebrow">{selected.type === 'quote' ? 'QUOTE REQUEST' : 'CONTACT MESSAGE'}</span>
                <h2>{selected.name} 的{selected.type === 'quote' ? '方案报价' : '预约留言'}</h2>
                <p>
                  <span className="mono">{selected.quoteNo}</span> · {formatDate(selected.createdAt)} · {TYPE_LABEL[selected.type]}
                </p>
              </div>
              <span className={`status-pill ${STATUS_META[selected.status]?.className || ''}`}>
                {STATUS_META[selected.status]?.label || selected.status}
              </span>
            </div>

            <div className="inquiry-contact-row">
              <a href={`tel:${selected.phone}`} className="inquiry-contact-chip"><Phone size={15} /> {selected.phone}</a>
              {selected.city ? <span className="inquiry-contact-chip"><MapPin size={15} /> {selected.city}</span> : null}
              {selected.total != null ? <span className="inquiry-contact-chip is-strong">预估总价 {formatMoney(selected.total)}</span> : null}
            </div>

            <div className="inquiry-body">
              <div className="inquiry-block">
                <h4>客户留言</h4>
                <p className="inquiry-message">{selected.message || '客户未填写补充说明。'}</p>
              </div>

              {selected.quote || selected.config ? (
                <>
                  <div className="inquiry-block">
                    <h4>方案配置 <small>（客户提交时的方案快照）</small></h4>
                    <div className="inquiry-info-grid">
                      {detailInfo.map(([label, value]) => (
                        <div key={label}>
                          <span>{label}</span>
                          <strong>{value}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                  {selected.quote?.lines?.length ? (
                    <div className="inquiry-block">
                      <h4>报价明细</h4>
                      <div className="inquiry-lines">
                        {selected.quote.lines.map((line) => (
                          <div key={line.key} className="inquiry-line">
                            <div>
                              <strong>{line.label}</strong>
                              <small>{line.detail}</small>
                            </div>
                            <span>{formatMoney(line.amount)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="inquiry-total">
                        <span>小计 {formatMoney(selected.quote.subtotal)}</span>
                        {selected.quote.discountAmount > 0 ? (
                          <span className="is-discount">{selected.quote.discountPercent} 折优惠 -{formatMoney(selected.quote.discountAmount)}</span>
                        ) : null}
                        <strong>预估总价 {formatMoney(selected.quote.total)}</strong>
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}

              <div className="inquiry-block inquiry-followup">
                <h4>跟进记录</h4>
                <div className="inquiry-followup-grid">
                  <label className="admin-field">
                    <span>线索状态</span>
                    <select value={statusValue} onChange={(e) => setStatusValue(e.target.value)}>
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-field">
                    <span>内部备注（仅后台可见）</span>
                    <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} placeholder="记录沟通结果、上门量尺时间或客户偏好…" />
                  </label>
                </div>
              </div>
            </div>

            <div className="admin-modal-foot inquiry-modal-foot">
              <button type="button" className="btn btn-danger-outline" onClick={() => setDeleteTarget(selected)} disabled={saving}>
                <Trash2 size={16} /> 删除记录
              </button>
              <div className="inquiry-foot-right">
                <button type="button" className="btn btn-outline-dark" onClick={() => setDetailOpen(false)} disabled={saving}>关闭</button>
                <button type="button" className="btn btn-gold" onClick={saveDetail} disabled={saving}>
                  {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                  {saving ? '保存中…' : '保存跟进状态'}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="删除询盘记录"
        message={deleteTarget ? `确定要删除 ${deleteTarget.quoteNo}（${deleteTarget.name}）吗？删除后不可恢复。` : ''}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </div>
  );
}
