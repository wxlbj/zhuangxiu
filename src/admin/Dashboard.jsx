import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CircleDollarSign,
  Inbox,
  Image as ImageIcon,
  Package,
  Quote,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate, formatMoney } from '../lib/format.js';
import { useAdmin } from './context.js';
import { AdminLoading } from './AdminUi.jsx';
import { STATUS_META, TYPE_LABEL } from './constants.js';

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', hour12: false }).format(new Date()));
  if (hour < 6) return '夜深了';
  if (hour < 12) return '上午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export default function Dashboard() {
  const { admin, site } = useAdmin();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    setError('');
    api('/api/admin/stats')
      .then(setStats)
      .catch((err) => setError(err.message || '加载失败'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <AdminLoading text="正在汇总数据…" />;
  if (error) {
    return (
      <div className="admin-error-box">
        <strong>数据加载失败</strong>
        <p>{error}</p>
        <button type="button" className="btn btn-ink btn-sm" onClick={load}><RefreshCw size={15} /> 重新加载</button>
      </div>
    );
  }

  const { counts, weekly, recent } = stats;
  const maxWeekly = Math.max(1, ...weekly.map((d) => d.count));
  const today = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());

  return (
    <div className="dash">
      <section className="dash-welcome">
        <div className="dash-welcome-copy">
          <span className="dash-date"><CalendarDays size={15} /> {today}</span>
          <h2>{greeting()}，{admin?.username}</h2>
          <p>
            {counts.newInquiries > 0
              ? `当前有 ${counts.newInquiries} 条新线索待跟进，记得及时联系客户。`
              : '目前没有待跟进的新线索，可以更新一下产品图片与场景，让官网保持新鲜。'}
          </p>
        </div>
        <div className="dash-welcome-actions">
          <Link to="/admin/inquiries" className="btn btn-gold">
            处理线索 <ArrowRight size={16} />
          </Link>
          <Link to="/admin/products" className="btn btn-ghost-light">
            更新产品
          </Link>
        </div>
        <Sparkles className="dash-welcome-deco" size={150} aria-hidden="true" />
      </section>

      <section className="dash-stats">
        <Link to="/admin/inquiries?status=new" className="dash-stat-card is-accent">
          <span className="dash-stat-icon"><Users size={20} /></span>
          <div>
            <small>新线索</small>
            <strong>{counts.newInquiries}</strong>
            <em>待跟进 · 共 {counts.inquiries} 条询盘</em>
          </div>
        </Link>
        <Link to="/admin/inquiries?type=quote" className="dash-stat-card">
          <span className="dash-stat-icon"><Quote size={20} /></span>
          <div>
            <small>报价单数量</small>
            <strong>{counts.quotes}</strong>
            <em>来自 3D 配置器的方案提交</em>
          </div>
        </Link>
        <Link to="/admin/inquiries?type=quote" className="dash-stat-card">
          <span className="dash-stat-icon"><CircleDollarSign size={20} /></span>
          <div>
            <small>报价单意向总额</small>
            <strong>{formatMoney(counts.quoteTotal)}</strong>
            <em>按客户提交时的方案预估总价合计</em>
          </div>
        </Link>
        <div className="dash-stat-card">
          <span className="dash-stat-icon"><Inbox size={20} /></span>
          <div>
            <small>在线留言</small>
            <strong>{counts.contacts}</strong>
            <em>预约量尺与产品咨询</em>
          </div>
        </div>
      </section>

      <div className="dash-grid">
        <section className="admin-card dash-chart-card">
          <div className="admin-card-head">
            <div>
              <span className="eyebrow">LAST 7 DAYS</span>
              <h3>近 7 天询盘趋势</h3>
            </div>
            <span className="dash-chip"><TrendingUp size={14} /> 实时统计</span>
          </div>
          <div className="dash-chart">
            {weekly.map((d, idx) => (
              <div key={d.date} className={`dash-bar-col ${idx === weekly.length - 1 ? 'is-today' : ''}`}>
                <span className="dash-bar-count">{d.count}</span>
                <div className="dash-bar-track">
                  <div className="dash-bar-fill" style={{ height: `${Math.max(5, (d.count / maxWeekly) * 100)}%` }} />
                </div>
                <span className="dash-bar-label">{idx === weekly.length - 1 ? '今天' : d.label}</span>
              </div>
            ))}
          </div>
          <div className="dash-chart-foot">
            <span>询盘包含「3D 方案报价单」与「预约量尺留言」</span>
            <strong>近 7 天共 {weekly.reduce((sum, d) => sum + d.count, 0)} 条</strong>
          </div>
        </section>

        <section className="admin-card dash-content-card">
          <div className="admin-card-head">
            <div>
              <span className="eyebrow">CONTENT</span>
              <h3>官网内容</h3>
            </div>
            <span className="dash-chip">{site?.brandName || '境筑门窗'}</span>
          </div>
          <div className="dash-content-links">
            <Link to="/admin/products">
              <span className="dash-content-icon"><Package size={20} /></span>
              <span>
                <strong>产品管理</strong>
                <small>{counts.products} 个产品 · 图片、卖点与价格</small>
              </span>
              <ArrowRight size={16} />
            </Link>
            <Link to="/admin/scenes">
              <span className="dash-content-icon"><ImageIcon size={20} /></span>
              <span>
                <strong>场景案例</strong>
                <small>{counts.scenes} 个场景 · 首页场景灵感</small>
              </span>
              <ArrowRight size={16} />
            </Link>
            <Link to="/admin/pricing">
              <span className="dash-content-icon"><CircleDollarSign size={20} /></span>
              <span>
                <strong>价格规则</strong>
                <small>型号、玻璃、颜色、五金与折扣</small>
              </span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      </div>

      <section className="admin-card">
        <div className="admin-card-head">
          <div>
            <span className="eyebrow">LATEST LEADS</span>
            <h3>最新询盘</h3>
          </div>
          <Link to="/admin/inquiries" className="admin-text-link">查看全部 <ArrowRight size={14} /></Link>
        </div>
        {recent.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>编号</th>
                  <th>客户</th>
                  <th>类型</th>
                  <th>方案 / 留言</th>
                  <th>金额</th>
                  <th>状态</th>
                  <th>提交时间</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((item) => {
                  const meta = STATUS_META[item.status] || STATUS_META.new;
                  return (
                    <tr key={item.id}>
                      <td><span className="mono">{item.quoteNo}</span></td>
                      <td>
                        <strong>{item.name}</strong>
                        <small className="td-sub">{item.phone}{item.city ? ` · ${item.city}` : ''}</small>
                      </td>
                      <td><span className={`type-pill is-${item.type}`}>{TYPE_LABEL[item.type]}</span></td>
                      <td>
                        <span className="td-clip">{item.quote?.summary || item.message || '—'}</span>
                      </td>
                      <td>{item.total != null ? <strong>{formatMoney(item.total)}</strong> : '—'}</td>
                      <td><span className={`status-pill ${meta.className}`}>{meta.label}</span></td>
                      <td className="td-nowrap">{formatDate(item.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-empty">
            <Inbox size={30} />
            <strong>还没有客户询盘</strong>
            <p>把官网链接分享出去，客户在前台提交 3D 方案或预约量尺后，会第一时间出现在这里。</p>
          </div>
        )}
      </section>
    </div>
  );
}
