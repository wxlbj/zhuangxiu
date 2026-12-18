import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Factory,
  Headphones,
  Layers,
  PencilRuler,
  Quote,
  Ruler,
  ShieldCheck,
  Sparkles,
  Star,
  Thermometer,
  Volume2,
} from 'lucide-react';
import { makeDefaultConfig, calculateQuote } from '../../shared/pricing.js';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import Reveal from '../components/Reveal.jsx';
import SmartImage from '../components/SmartImage.jsx';
import ProductCard from '../components/ProductCard.jsx';
import ProductModal from '../components/ProductModal.jsx';
import Configurator from '../components/Configurator.jsx';
import ContactSection from '../components/ContactSection.jsx';
import Modal from '../components/Modal.jsx';
import { api } from '../lib/api.js';
import { formatMoney } from '../lib/format.js';

const TRUST_ITEMS = [
  { icon: ShieldCheck, title: '10 年质保', text: '整窗质保 · 终身维护' },
  { icon: Ruler, title: '免费上门量尺', text: '专业设计师 1 对 1 服务' },
  { icon: Layers, title: '2.0mm 原生铝型材', text: '更高强度 · 更耐候' },
  { icon: Sparkles, title: '3D 实时定制', text: '先看见效果，再决定' },
];

const CRAFT_POINTS = [
  { title: '2.0mm 型材壁厚', text: '6063-T5 原生铝，多腔体结构，抗风压可达 9 级。' },
  { title: '三道 EPDM 密封', text: '等压腔设计 + 汽车级胶条，水密、气密更稳定。' },
  { title: '10 万次启闭测试', text: '每一套滑轮与五金都经过耐久测试，推拉依旧顺滑。' },
];

const PROCESS = [
  {
    icon: PencilRuler,
    title: '预约免费量尺',
    text: '顾问 1 对 1 沟通需求，设计师上门精准复尺，确认洞口条件与安装环境。',
    meta: 'STEP 01',
  },
  {
    icon: Layers,
    title: '方案与透明报价',
    text: '48 小时内输出 3D 方案、配置清单与逐项报价，确认后锁定价格。',
    meta: 'STEP 02',
  },
  {
    icon: Factory,
    title: '工厂精工智造',
    text: '原生铝型材、整窗注胶与多道质检，常规生产周期 15–25 天。',
    meta: 'STEP 03',
  },
  {
    icon: Headphones,
    title: '专业安装与质保',
    text: '标准化安装施工，交付验收后享 10 年质保与终身维护服务。',
    meta: 'STEP 04',
  },
];

const TESTIMONIALS = [
  {
    name: '林女士',
    city: '张家口 · 云境极窄推拉门',
    text: '客厅和阳台打通后，整面城市景观都进来了。线上选好双向对开，报价和后来签的合同几乎一致，没有隐形增项。',
    tone: 'a',
  },
  {
    name: '周先生',
    city: '桥西区 · 星河系统平开窗',
    text: '临街的房子最怕吵，换了内开内倒窗之后，晚上终于能睡个整觉。下雨天也能开一条缝通风，很实用。',
    tone: 'b',
  },
  {
    name: '陈女士',
    city: '张家口 · 揽境重型推拉门',
    text: '6 米宽的阳台门，本来担心很重，实际推起来很顺。设计师上门复尺很细，安装师傅也很专业。',
    tone: 'c',
  },
];

function PageLoader() {
  return (
    <div className="page-loading">
      <svg viewBox="0 0 64 64" className="loader-mark" aria-hidden="true">
        <rect x="15" y="13" width="34" height="38" rx="2" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <path d="M32 15v34M17 33h30" stroke="currentColor" strokeWidth="2" opacity=".7" />
        <path d="M22 45l7-9 5 6 4-5 6 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p>正在打开境筑门窗…</p>
    </div>
  );
}

export default function Home() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [productModal, setProductModal] = useState(null);
  const [productFilter, setProductFilter] = useState('全部');
  const [sceneFilter, setSceneFilter] = useState('全部');
  const [lightbox, setLightbox] = useState(null);
  const [preset, setPreset] = useState(null);
  const [contactPrefill, setContactPrefill] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoadError('');
    api('/api/site')
      .then((d) => {
        if (!alive) return;
        setData(d);
        document.title = `${d.site.brandName} ${d.site.brandEn} — ${d.site.tagline} · 3D 在线定制`;
      })
      .catch((err) => {
        if (alive) setLoadError(err.message || '页面加载失败');
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const products = data?.products || [];
  const scenes = data?.scenes || [];
  const site = data?.site;

  const productCategories = useMemo(
    () => ['全部', ...Array.from(new Set(products.map((p) => p.category)))],
    [products],
  );
  const sceneCategories = useMemo(
    () => ['全部', ...Array.from(new Set(scenes.map((s) => s.category)))],
    [scenes],
  );
  const filteredProducts = productFilter === '全部' ? products : products.filter((p) => p.category === productFilter);
  const filteredScenes = sceneFilter === '全部' ? scenes : scenes.filter((s) => s.category === sceneFilter);

  const exampleQuote = useMemo(() => {
    if (!data?.pricing?.models?.length) return null;
    const model = data.pricing.models.find((m) => m.id === 'yunjing') || data.pricing.models[0];
    const result = calculateQuote(data.pricing, makeDefaultConfig(data.pricing, model.id));
    return result.ok ? result.quote : null;
  }, [data]);

  const scrollToId = (id) => {
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleConfigure = (product) => {
    setProductModal(null);
    const configurable = product.configModelId && data.pricing.models.some((m) => m.id === product.configModelId);
    if (!configurable) {
      handleInquiry(product);
      return;
    }
    setPreset({ modelId: product.configModelId, nonce: Date.now() });
    scrollToId('customize');
  };

  const handleInquiry = (product, customMessage) => {
    setProductModal(null);
    setLightbox(null);
    setPreset(null);
    setContactPrefill({
      id: Date.now(),
      interest: product?.name || '全屋门窗定制',
      message: customMessage || (product ? `我想了解「${product.name}」，请帮我安排量尺与方案。` : ''),
    });
    scrollToId('contact');
  };

  const handleSceneInquiry = (scene) => {
    handleInquiry(
      null,
      `我很喜欢「${scene.title}」的风格（${scene.style}），想预约同款门窗方案，请安排设计师与我联系。`,
    );
  };

  if (loadError) {
    return (
      <div className="page-error">
        <strong>页面加载遇到问题</strong>
        <p>{loadError}</p>
        <button type="button" className="btn btn-gold" onClick={() => setReloadKey((k) => k + 1)}>
          重新加载
        </button>
      </div>
    );
  }
  if (!data) return <PageLoader />;

  const titleParts = String(site.heroTitle || '').split('，');
  const heroFirst = titleParts[0] || site.heroTitle;
  const heroRest = titleParts.slice(1).join('，');

  const heroStats = [
    { value: site.statYears, suffix: '年', label: '行业深耕' },
    { value: Number(site.statHomes).toLocaleString('zh-CN'), suffix: '+', label: '家庭选择' },
    { value: site.statProjects, suffix: '+', label: '工程项目' },
    { value: site.statWarranty, suffix: '年', label: '质保承诺' },
  ];

  return (
    <div className="site" id="top">
      <Header site={site} />

      <main>
        {/* ------------------------------------------------------------ HERO */}
        <section className="hero" aria-label="品牌首屏">
          <div className="hero-bg" style={{ backgroundImage: `url(${site.heroImage})` }} aria-hidden="true" />
          <div className="hero-shade" aria-hidden="true" />
          <div className="container hero-inner">
            <div className="hero-copy">
              <Reveal>
                <span className="eyebrow eyebrow-light hero-eyebrow">{site.heroEyebrow}</span>
              </Reveal>
              <Reveal delay={80}>
                <h1>
                  {heroFirst}
                  {heroRest ? (
                    <>
                      ，<br />
                      <em>{heroRest}</em>
                    </>
                  ) : null}
                </h1>
              </Reveal>
              <Reveal delay={160}>
                <p className="hero-sub">{site.heroSubtitle}</p>
              </Reveal>
              <Reveal delay={240}>
                <div className="hero-actions">
                  <a className="btn btn-gold btn-lg" href="#customize">
                    <Sparkles size={18} /> 3D 定制我的门窗
                  </a>
                  <a className="btn btn-ghost-light btn-lg" href="#products">
                    浏览产品系列 <ArrowRight size={17} />
                  </a>
                </div>
              </Reveal>
              <Reveal delay={320}>
                <div className="hero-perks">
                  <span><Check size={15} /> 免费上门量尺</span>
                  <span><Check size={15} /> 逐项透明报价</span>
                  <span><Check size={15} /> 整窗 10 年质保</span>
                </div>
              </Reveal>
            </div>

            <div className="hero-side" aria-hidden={!exampleQuote}>
              <Reveal delay={260} className="hero-card-wrap">
                <div className="hero-spec-card">
                  <span className="hero-spec-icon"><ShieldCheck size={20} /></span>
                  <div>
                    <small>标配玻璃</small>
                    <strong>5 + 20A + 5</strong>
                    <em>中空钢化 · 隔音约 35dB</em>
                  </div>
                </div>
              </Reveal>
              {exampleQuote ? (
                <Reveal delay={380} className="hero-card-wrap">
                  <a className="hero-quote-card" href="#customize">
                    <span className="hero-quote-tag">在线报价 · 示例方案</span>
                    <strong className="hero-quote-title">{exampleQuote.model.name}</strong>
                    <span className="hero-quote-spec">
                      {exampleQuote.config.width} × {exampleQuote.config.height} mm · {exampleQuote.panelCount} 扇 · {exampleQuote.directionLabel}
                    </span>
                    <span className="hero-quote-price">
                      <small>预估总价</small>
                      <b>{formatMoney(exampleQuote.total)}</b>
                      <i>去定制 <ArrowRight size={15} /></i>
                    </span>
                  </a>
                </Reveal>
              ) : null}
            </div>
          </div>

          <div className="container hero-bottom">
            <div className="hero-stats">
              {heroStats.map((s) => (
                <div key={s.label} className="hero-stat">
                  <strong>{s.value}<em>{s.suffix}</em></strong>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
            <a href="#products" className="hero-scroll" aria-label="向下浏览产品">
              <span>向下探索</span>
              <i aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* ------------------------------------------------------------ TRUST */}
        <section className="trust-strip" aria-label="服务优势">
          <div className="container">
            <div className="trust-grid">
              {TRUST_ITEMS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.title} delay={idx * 70} className="trust-item-wrap">
                    <div className="trust-item">
                      <span className="trust-icon"><Icon size={22} /></span>
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.text}</small>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ PRODUCTS */}
        <section id="products" className="section products-section">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">OUR COLLECTION · 产品系列</span>
                <h2>为每一种生活尺度，<br className="desktop-br" />定制一扇好窗</h2>
              </div>
              <p>
                从极窄推拉门到系统平开窗，每一款都以真实居住体验为起点：更安静的密封、更通透的视野、更耐久的五金。
              </p>
            </div>

            <div className="filter-row" role="tablist" aria-label="产品分类">
              {productCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={productFilter === cat}
                  className={`filter-pill ${productFilter === cat ? 'is-active' : ''}`}
                  onClick={() => setProductFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredProducts.length ? (
              <div className="product-grid">
                {filteredProducts.map((p, idx) => (
                  <Reveal key={p.id} delay={(idx % 3) * 90} className="product-cell">
                    <ProductCard product={p} onDetail={setProductModal} onConfigure={handleConfigure} />
                  </Reveal>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <strong>该分类暂无产品</strong>
                <p>可以在后台添加产品，或切换其他分类查看。</p>
              </div>
            )}
          </div>
        </section>

        {/* ------------------------------------------------------------ CONFIGURATOR */}
        <Configurator pricing={data.pricing} site={site} preset={preset} />

        {/* ------------------------------------------------------------ SCENES */}
        <section id="scenes" className="section scenes-section">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">SCENES · 场景灵感</span>
                <h2>真实生活里的<br className="desktop-br" />门窗答案</h2>
              </div>
              <p>
                不只是型材与玻璃，更是光线进来的方式、风穿过房间的路径。挑一个喜欢的场景，预约同款设计。
              </p>
            </div>
            <div className="filter-row" role="tablist" aria-label="场景分类">
              {sceneCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={sceneFilter === cat}
                  className={`filter-pill ${sceneFilter === cat ? 'is-active' : ''}`}
                  onClick={() => setSceneFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredScenes.length ? (
              <div className="scene-grid">
                {filteredScenes.map((s, idx) => (
                  <Reveal key={s.id} delay={(idx % 3) * 80} className="scene-cell">
                    <button type="button" className="scene-card" onClick={() => setLightbox(s)}>
                      <SmartImage src={s.image} alt={s.title} />
                      <span className="scene-overlay" aria-hidden="true" />
                      <span className="scene-top">
                        <span className="scene-cat">{s.category}</span>
                        <span className="scene-arrow"><ArrowUpRight size={18} /></span>
                      </span>
                      <span className="scene-info">
                        <span className="scene-style">{s.style}</span>
                        <strong>{s.title}</strong>
                        <small>{s.description}</small>
                      </span>
                    </button>
                  </Reveal>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <strong>该分类暂无场景</strong>
                <p>切换其他分类，或到后台添加新的场景图片。</p>
              </div>
            )}
          </div>
        </section>

        {/* ------------------------------------------------------------ CRAFT */}
        <section id="craft" className="section craft-section">
          <div className="container craft-grid">
            <div className="craft-copy">
              <Reveal>
                <span className="eyebrow">CRAFT · 工艺细节</span>
                <h2>看不见的地方，<br />更见功力。</h2>
                <p className="craft-lead">
                  一扇窗的寿命，藏在型材壁厚、密封结构与五金的每一次咬合里。我们把预算花在看不见的地方，让安静与安全成为日常。
                </p>
              </Reveal>
              <div className="craft-points">
                {CRAFT_POINTS.map((pt, idx) => (
                  <Reveal key={pt.title} delay={idx * 90} className="craft-point">
                    <span className="craft-point-mark"><Check size={15} /></span>
                    <div>
                      <strong>{pt.title}</strong>
                      <p>{pt.text}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
              <Reveal delay={260}>
                <a className="btn btn-ink" href="#customize">
                  亲手配置一扇窗 <ArrowRight size={16} />
                </a>
              </Reveal>
            </div>

            <Reveal delay={120} className="craft-visual-wrap">
              <div className="glass-lab">
                <div className="glass-lab-glow" aria-hidden="true" />
                <div className="glass-lab-head">
                  <span>GLASS STRUCTURE</span>
                  <strong>5 <i>+</i> 20A <i>+</i> 5</strong>
                  <em>中空钢化玻璃 · 标准配置</em>
                </div>
                <div className="glass-stack" aria-hidden="true">
                  <div className="glass-pane-layer">
                    <span>5mm 钢化玻璃</span>
                    <i />
                  </div>
                  <div className="glass-gap-layer">
                    <span>20mm 暖边间隔层</span>
                    <span className="gap-dots"><b /><b /><b /><b /><b /></span>
                  </div>
                  <div className="glass-pane-layer">
                    <span>5mm 钢化玻璃</span>
                    <i />
                  </div>
                </div>
                <div className="glass-lab-metrics">
                  <div>
                    <Volume2 size={18} />
                    <strong>约 35dB</strong>
                    <small>隔音表现</small>
                  </div>
                  <div>
                    <Thermometer size={18} />
                    <strong>更低结露</strong>
                    <small>暖边间隔条</small>
                  </div>
                  <div>
                    <ShieldCheck size={18} />
                    <strong>3C 钢化</strong>
                    <small>安全玻璃</small>
                  </div>
                  <div>
                    <Factory size={18} />
                    <strong>{site.statQc} 道</strong>
                    <small>出厂质检</small>
                  </div>
                </div>
                <div className="glass-lab-foot">
                  可选升级：Low-E 隔热 · 夹胶静音 · 三玻两腔保温
                </div>
                <div className="craft-float craft-float-a">
                  <span>型材壁厚</span>
                  <strong>2.0 <em>mm</em></strong>
                </div>
                <div className="craft-float craft-float-b">
                  <span>启闭测试</span>
                  <strong>100,000 <em>次</em></strong>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------------ PROCESS */}
        <section className="section process-section">
          <div className="container">
            <div className="section-head section-head-center">
              <div>
                <span className="eyebrow">SERVICE PROCESS · 服务流程</span>
                <h2>从一把卷尺，到一扇好窗</h2>
              </div>
              <p>四个步骤，全程有专属顾问跟进。你只需要确认喜欢的方案，其余交给我们。</p>
            </div>
            <div className="process-grid">
              {PROCESS.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <Reveal key={step.title} delay={idx * 90} className="process-step-wrap">
                    <div className="process-step">
                      <span className="process-meta">{step.meta}</span>
                      <span className="process-icon"><Icon size={24} /></span>
                      <h3>{step.title}</h3>
                      <p>{step.text}</p>
                      {idx < PROCESS.length - 1 ? <span className="process-arrow" aria-hidden="true"><ArrowRight size={17} /></span> : null}
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ TESTIMONIALS */}
        <section className="section testimonials-section">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">TESTIMONIALS · 业主说</span>
                <h2>住进去之后，<br className="desktop-br" />他们这样说</h2>
              </div>
              <p>门窗是要用十几年的东西。比起参数，我们更在意交付之后，你每天推开它时的那一下手感。</p>
            </div>
            <div className="testimonial-grid">
              {TESTIMONIALS.map((t, idx) => (
                <Reveal key={t.name} delay={idx * 90} className="testimonial-wrap">
                  <figure className="testimonial-card">
                    <Quote size={30} className="testimonial-quote" aria-hidden="true" />
                    <div className="testimonial-stars" aria-label="五星好评">
                      {[0, 1, 2, 3, 4].map((i) => <Star key={i} size={15} fill="currentColor" />)}
                    </div>
                    <blockquote>{t.text}</blockquote>
                    <figcaption>
                      <span className={`testimonial-avatar tone-${t.tone}`}>{t.name.slice(0, 1)}</span>
                      <span>
                        <strong>{t.name}</strong>
                        <small>{t.city}</small>
                      </span>
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ CONTACT */}
        <ContactSection site={site} products={products} prefill={contactPrefill} />
      </main>

      <Footer site={site} products={products} />

      {/* 产品详情弹窗 */}
      <ProductModal
        product={productModal}
        onClose={() => setProductModal(null)}
        onConfigure={handleConfigure}
        onInquiry={handleInquiry}
      />

      {/* 场景大图 */}
      <Modal open={Boolean(lightbox)} onClose={() => setLightbox(null)} size="xl" className="scene-modal">
        {lightbox ? (
          <div className="scene-modal-grid">
            <div className="scene-modal-media">
              <SmartImage src={lightbox.image} alt={lightbox.title} loading="eager" />
            </div>
            <div className="scene-modal-body">
              <span className="eyebrow">SCENE · {lightbox.category}</span>
              <h2>{lightbox.title}</h2>
              <p className="scene-modal-style">{lightbox.style}</p>
              <p className="scene-modal-desc">{lightbox.description}</p>
              <div className="scene-modal-note">
                <span><Check size={14} /> 支持按现场尺寸 1:1 定制</span>
                <span><Check size={14} /> 可选同色系型材与玻璃</span>
                <span><Check size={14} /> 设计师免费上门复尺</span>
              </div>
              <button type="button" className="btn btn-gold btn-lg" onClick={() => handleSceneInquiry(lightbox)}>
                预约同款设计 <ArrowRight size={17} />
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
