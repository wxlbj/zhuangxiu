import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { makeDefaultConfig } from '../../shared/pricing.js';
import Showroom3D from '../components/Showroom3D.jsx';
import { toSceneConfig, readRenderPreset } from '../lib/visuals.js';
import { api } from '../lib/api.js';

/**
 * 内部渲染页：/render?preset=hero
 * 用于批量生成官网占位渲染图（不再出现在导航中）。
 */
export default function RenderLab() {
  const [params] = useSearchParams();
  const [pricing, setPricing] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/site')
      .then((d) => setPricing(d.pricing))
      .catch((err) => setError(err.message || '加载失败'));
  }, []);

  const result = useMemo(() => {
    if (!pricing) return null;
    const preset = params.get('preset') || 'hero';
    const { p } = readRenderPreset(preset, pricing);
    const pick = (key, parser) => (params.has(key) ? parser(params.get(key)) : p[key]);
    const overrides = {
      ...p,
      modelId: params.get('model') || p.modelId,
      width: pick('w', Number) || p.width,
      height: pick('h', Number) || p.height,
      panels: pick('panels', Number) || p.panels,
      direction: params.get('direction') || p.direction,
      tracks: pick('tracks', Number) || p.tracks,
      colorId: params.get('color') || p.colorId,
      glassId: params.get('glass') || p.glassId,
      hardwareId: params.get('hardware') || p.hardwareId,
    };
    const open = params.has('open') ? Number(params.get('open')) : p.open;
    const view = params.get('view') || p.view;
    const config = makeDefaultConfig(pricing, overrides.modelId, overrides);
    return { config, open, view, sceneConfig: toSceneConfig(pricing, config) };
  }, [pricing, params]);

  if (error) {
    return <div className="render-error">{error}</div>;
  }
  if (!result?.sceneConfig) {
    return <div className="render-loading">正在渲染…</div>;
  }

  return (
    <div className="render-lab">
      <Showroom3D
        sceneConfig={result.sceneConfig}
        open={Number.isFinite(result.open) ? result.open : 0.35}
        view={result.view}
        interactive={false}
      />
    </div>
  );
}
