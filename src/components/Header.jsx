import { useEffect, useState } from 'react';
import { Menu, Phone, Sparkles, X } from 'lucide-react';
import Logo from './Logo.jsx';
import { formatPhoneHref } from '../lib/format.js';

const NAV = [
  { href: '#top', label: '首页' },
  { href: '#products', label: '产品系列' },
  { href: '#customize', label: '3D 定制' },
  { href: '#scenes', label: '场景案例' },
  { href: '#craft', label: '工艺细节' },
  { href: '#contact', label: '联系我们' },
];

export default function Header({ site }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    const onResize = () => window.innerWidth > 980 && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${menuOpen ? 'menu-open' : ''}`}>
      <div className="announce-bar">
        <div className="container announce-inner">
          <span className="announce-text">
            <Sparkles size={14} aria-hidden="true" />
            {site.announcement}
          </span>
          <a className="announce-phone" href={`tel:${formatPhoneHref(site.phone)}`}>
            <Phone size={13} aria-hidden="true" />
            {site.phone}
          </a>
        </div>
      </div>
      <div className="nav-bar">
        <div className="container nav-inner">
          <a href="#top" className="brand-link" aria-label={`${site.brandName} 首页`}>
            <Logo site={site} />
          </a>
          <nav className="desktop-nav" aria-label="主导航">
            {NAV.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>
          <div className="nav-actions">
            <a href="#customize" className="btn btn-gold btn-sm nav-cta">
              3D 在线报价
            </a>
            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>
      {menuOpen ? (
        <div className="mobile-menu" role="dialog" aria-label="移动端导航">
          <nav>
            {NAV.map((item, idx) => (
              <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)} style={{ '--i': idx }}>
                {item.label}
                <span>0{idx + 1}</span>
              </a>
            ))}
          </nav>
          <div className="mobile-menu-foot">
            <a href={`tel:${formatPhoneHref(site.phone)}`} className="mobile-phone">
              <Phone size={17} /> {site.phone}
            </a>
            <a href="#customize" className="btn btn-gold" onClick={() => setMenuOpen(false)}>
              立即 3D 定制
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
