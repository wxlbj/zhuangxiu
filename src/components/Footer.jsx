import { ArrowUpRight, Clock, Mail, MapPin, Phone } from 'lucide-react';
import Logo from './Logo.jsx';
import { formatPhoneHref } from '../lib/format.js';

export default function Footer({ site, products = [] }) {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div className="footer-brand">
          <Logo site={site} />
          <p>{site.footerText}</p>
          <div className="footer-badges">
            <span>系统门窗</span>
            <span>整屋定制</span>
            <span>免费量尺</span>
          </div>
        </div>
        <div className="footer-col">
          <h4>产品系列</h4>
          <ul>
            {products.slice(0, 5).map((p) => (
              <li key={p.id}>
                <a href="#products">{p.name}</a>
              </li>
            ))}
            <li>
              <a href="#customize" className="footer-highlight">
                3D 在线定制报价 <ArrowUpRight size={14} />
              </a>
            </li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>快速导航</h4>
          <ul>
            <li><a href="#products">产品中心</a></li>
            <li><a href="#customize">3D 配置器</a></li>
            <li><a href="#scenes">场景案例</a></li>
            <li><a href="#craft">工艺细节</a></li>
            <li><a href="#contact">预约量尺</a></li>
          </ul>
        </div>
        <div className="footer-col footer-contact">
          <h4>联系我们</h4>
          <ul>
            <li><Phone size={15} aria-hidden="true" /><a href={`tel:${formatPhoneHref(site.phone)}`}>{site.phone}</a></li>
            <li><Mail size={15} aria-hidden="true" /><a href={`mailto:${site.email}`}>{site.email}</a></li>
            <li><MapPin size={15} aria-hidden="true" /><span>{site.address}</span></li>
            <li><Clock size={15} aria-hidden="true" /><span>{site.hours}</span></li>
          </ul>
          <p className="footer-wechat">微信顾问：{site.wechat}</p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>{site.copyright?.replace('2026', String(year)) || `© ${year} ${site.brandName}`}</span>
        <span className="footer-legal">
          <span>{site.icp}</span>
          <a href="/admin">管理后台</a>
        </span>
      </div>
    </footer>
  );
}
