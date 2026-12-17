import { ArrowRight, ArrowUpRight } from 'lucide-react';
import SmartImage from './SmartImage.jsx';
import { formatMoney } from '../lib/format.js';

export default function ProductCard({ product, onDetail, onConfigure }) {
  const configurable = Boolean(product.configModelId);
  return (
    <article className="product-card">
      <button type="button" className="product-media" onClick={() => onDetail(product)} aria-label={`查看 ${product.name} 详情`}>
        <SmartImage src={product.image} alt={product.name} />
        <span className="product-shade" aria-hidden="true" />
        {product.badge ? <span className="product-badge">{product.badge}</span> : null}
        <span className="product-category">{product.category}</span>
        <span className="product-view">
          查看详情 <ArrowUpRight size={15} />
        </span>
      </button>
      <div className="product-body">
        <div className="product-title-row">
          <h3>{product.name}</h3>
        </div>
        <p className="product-tagline">{product.tagline}</p>
        <div className="product-foot">
          <div className="product-price">
            <span>参考价</span>
            <strong>{formatMoney(product.priceFrom)}</strong>
            <em>/{product.priceUnit || '㎡'} 起</em>
          </div>
          <button
            type="button"
            className="btn btn-ink btn-sm"
            onClick={() => (configurable ? onConfigure(product) : onDetail(product))}
          >
            {configurable ? '3D 定制' : '获取方案'}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
