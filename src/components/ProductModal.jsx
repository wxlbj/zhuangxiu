import { ArrowRight, Check, Ruler, ShieldCheck, Sparkles } from 'lucide-react';
import Modal from './Modal.jsx';
import SmartImage from './SmartImage.jsx';
import { formatMoney } from '../lib/format.js';

export default function ProductModal({ product, onClose, onConfigure, onInquiry }) {
  if (!product) return null;
  const configurable = Boolean(product.configModelId);
  return (
    <Modal open={Boolean(product)} onClose={onClose} size="lg" className="product-modal">
      <div className="product-modal-grid">
        <div className="product-modal-media">
          <SmartImage src={product.image} alt={product.name} loading="eager" />
          <div className="product-modal-media-tags">
            <span>{product.category}</span>
            {product.badge ? <span className="is-gold">{product.badge}</span> : null}
          </div>
          <div className="product-modal-price">
            <small>参考价</small>
            <strong>{formatMoney(product.priceFrom)}<em> /{product.priceUnit || '㎡'} 起</em></strong>
          </div>
        </div>
        <div className="product-modal-body">
          <span className="eyebrow">PRODUCT DETAILS</span>
          <h2>{product.name}</h2>
          <p className="product-modal-tagline">{product.tagline}</p>
          <p className="product-modal-desc">{product.description}</p>

          {product.features?.length ? (
            <ul className="feature-list">
              {product.features.map((f) => (
                <li key={f}>
                  <span><Check size={13} /></span>
                  {f}
                </li>
              ))}
            </ul>
          ) : null}

          {product.specs?.length ? (
            <div className="spec-grid">
              {product.specs.map((s) => (
                <div key={`${s.label}-${s.value}`} className="spec-item">
                  <small>{s.label}</small>
                  <strong>{s.value}</strong>
                </div>
              ))}
            </div>
          ) : null}

          <div className="product-modal-actions">
            {configurable ? (
              <button type="button" className="btn btn-gold" onClick={() => onConfigure(product)}>
                <Sparkles size={17} /> 3D 定制此系列 <ArrowRight size={16} />
              </button>
            ) : null}
            <button type="button" className="btn btn-outline-dark" onClick={() => onInquiry(product)}>
              <Ruler size={16} /> 预约免费量尺
            </button>
          </div>
          <div className="product-modal-trust">
            <span><ShieldCheck size={15} /> 10 年质保</span>
            <span><Ruler size={15} /> 免费上门量尺</span>
            <span><Sparkles size={15} /> 专属方案设计</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
