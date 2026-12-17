import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { api } from '../lib/api.js';
import { AdminContext } from './context.js';

const NAV = [
  { to: '/admin', end: true, label: '概览', icon: LayoutDashboard, title: '工作台概览', subtitle: '快速了解网站内容与最新客户线索' },
  { to: '/admin/products', label: '产品管理', icon: Package, title: '产品管理', subtitle: '维护产品系列、图片、卖点与关联的计价型号' },
  { to: '/admin/scenes', label: '场景案例', icon: ImageIcon, title: '场景案例', subtitle: '管理首页的场景灵感图片与文案' },
  { to: '/admin/pricing', label: '价格规则', icon: SlidersHorizontal, title: '价格规则', subtitle: '配置计价型号、基础单价、玻璃、颜色、五金与活动折扣' },
  { to: '/admin/inquiries', label: '询盘与报价', icon: Inbox, title: '询盘与报价', subtitle: '查看客户提交的 3D 方案报价单与预约留言' },
  { to: '/admin/settings', label: '站点设置', icon: Settings, title: '站点设置', subtitle: '编辑品牌信息、首屏文案、联系方式与登录密码' },
];

function titleForPath(pathname) {
  const found = NAV.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)));
  return found || NAV[0];
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [authState, setAuthState] = useState('checking');
  const [admin, setAdmin] = useState(null);
  const [site, setSite] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const toast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshSite = useCallback(async () => {
    try {
      const data = await api('/api/site');
      setSite(data.site);
    } catch {
      /* 仅用于展示品牌名，失败不打断后台操作 */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await api('/api/auth/me');
        if (!alive) return;
        setAdmin(me.admin);
        setAuthState('ok');
        refreshSite();
      } catch {
        if (!alive) return;
        setAuthState('unauthorized');
        navigate('/admin/login', { replace: true });
      }
    })();
    return () => {
      alive = false;
    };
  }, [navigate, refreshSite]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const logout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      /* 即使接口失败也回到登录页 */
    }
    navigate('/admin/login', { replace: true });
  };

  const meta = titleForPath(location.pathname);
  const ctx = useMemo(() => ({ admin, site, toast, refreshSite }), [admin, site, toast, refreshSite]);

  if (authState !== 'ok') {
    return (
      <div className="admin-boot">
        <div className="admin-boot-spinner" />
        <span>{authState === 'unauthorized' ? '正在前往登录页…' : '正在进入管理后台…'}</span>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={ctx}>
      <div className={`admin-shell ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <aside className="admin-sidebar">
          <div className="admin-sidebar-head">
            <NavLink to="/admin" className="admin-brand">
              <Logo site={site || { brandName: '境筑门窗', brandEn: 'JINGZHU', tagline: '系统门窗 · 整屋定制' }} compact={false} />
            </NavLink>
            <button type="button" className="admin-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="关闭菜单">
              <X size={20} />
            </button>
          </div>
          <nav className="admin-nav" aria-label="后台导航">
            <span className="admin-nav-label">工作台</span>
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `admin-nav-item ${isActive ? 'is-active' : ''}`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
          <div className="admin-sidebar-foot">
            <a href="/" target="_blank" rel="noreferrer" className="admin-side-link">
              <ExternalLink size={16} /> 查看官网
            </a>
            <button type="button" className="admin-side-link is-danger" onClick={logout}>
              <LogOut size={16} /> 退出登录
            </button>
            <div className="admin-side-account">
              <span className="admin-avatar">{admin?.username?.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>{admin?.username}</strong>
                <small>管理员</small>
              </div>
            </div>
          </div>
        </aside>

        <div className="admin-sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />

        <div className="admin-main">
          <header className="admin-topbar">
            <div className="admin-topbar-left">
              <button type="button" className="admin-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="打开菜单">
                <Menu size={22} />
              </button>
              <div>
                <h1>{meta.title}</h1>
                <p>{meta.subtitle}</p>
              </div>
            </div>
            <div className="admin-topbar-right">
              <span className="admin-secure"><ShieldCheck size={15} /> 安全会话</span>
              <span className="admin-user-chip">
                <span className="admin-avatar">{admin?.username?.slice(0, 1).toUpperCase()}</span>
                {admin?.username}
              </span>
            </div>
          </header>
          <div className="admin-content">
            <Outlet />
          </div>
        </div>

        <div className="admin-toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`admin-toast is-${t.type}`}>
              {t.message}
            </div>
          ))}
        </div>
      </div>
    </AdminContext.Provider>
  );
}
