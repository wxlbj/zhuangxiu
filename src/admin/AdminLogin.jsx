import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck, Sparkles, User } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { api } from '../lib/api.js';

const HIGHLIGHTS = [
  '产品、场景与图片素材集中管理，官网即时更新',
  '价格规则、玻璃与五金加价项灵活调整',
  '报价单与预约线索统一跟进，不漏掉每一位客户',
];

export default function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let alive = true;
    api('/api/auth/me')
      .then(() => alive && navigate('/admin', { replace: true }))
      .catch(() => alive && setChecking(false));
    return () => {
      alive = false;
    };
  }, [navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('请输入管理员账号与密码');
      return;
    }
    setSubmitting(true);
    try {
      await api('/api/auth/login', { method: 'POST', body: { username: username.trim(), password } });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || '登录失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="admin-login-loading">
        <Loader2 size={22} className="spin" />
        <span>正在验证登录状态…</span>
      </div>
    );
  }

  return (
    <div className="admin-login">
      <aside className="admin-login-aside">
        <div className="admin-login-aside-bg" aria-hidden="true" />
        <Link to="/" className="admin-login-brand">
          <Logo site={{ brandName: '境筑门窗', brandEn: 'JINGZHU', tagline: '系统门窗 · 整屋定制' }} />
        </Link>
        <div className="admin-login-copy">
          <span className="eyebrow eyebrow-light">CONTENT & PRICING STUDIO</span>
          <h1>把每一扇好窗，<br />讲给对的人听。</h1>
          <p>境筑门窗内容管理后台。在这里更新产品、场景与价格，官网前台实时同步。</p>
          <ul>
            {HIGHLIGHTS.map((item) => (
              <li key={item}>
                <span><Sparkles size={14} /></span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="admin-login-foot">
          <ShieldCheck size={16} />
          <span>后台仅限授权管理员访问，所有写操作均记录会话。</span>
        </div>
      </aside>

      <main className="admin-login-main">
        <Link to="/" className="admin-login-back">
          <ArrowLeft size={16} /> 返回官网
        </Link>
        <form className="admin-login-card" onSubmit={submit} noValidate>
          <span className="eyebrow">ADMIN LOGIN</span>
          <h2>管理员登录</h2>
          <p className="admin-login-hint">使用部署时设置的管理员账号登录。首次登录后请尽快修改初始密码。</p>

          <label className="admin-login-field">
            <span>管理员账号</span>
            <div className="admin-login-input">
              <User size={17} />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入账号"
                maxLength={40}
                autoComplete="username"
                autoFocus
              />
            </div>
          </label>
          <label className="admin-login-field">
            <span>登录密码</span>
            <div className="admin-login-input">
              <Lock size={17} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                maxLength={72}
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? '隐藏密码' : '显示密码'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          {error ? <div className="admin-login-error" role="alert">{error}</div> : null}

          <button type="submit" className="btn btn-gold btn-lg btn-block" disabled={submitting}>
            {submitting ? <Loader2 size={18} className="spin" /> : <Lock size={16} />}
            {submitting ? '正在登录…' : '进入管理后台'}
          </button>
          <p className="admin-login-tip">
            初始账号 <code>admin</code>，初始密码见项目 README 或部署人员提供的凭据。
          </p>
        </form>
      </main>
    </div>
  );
}
