import { useEffect, useRef, useState } from 'react';
import { createShowroom } from '../three/showroom.js';

/**
 * Showroom3D：Three.js 样板间的 React 封装。
 * 只有 config 变化才重建门窗；开合角度、自动演示、视角切换都走轻量命令，不重建网格。
 */
export default function Showroom3D({
  sceneConfig,
  open = 0.35,
  autoPlay = false,
  view = 'angle',
  interactive = true,
  className = '',
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const apiRef = useRef(null);
  const latestRef = useRef({ sceneConfig, open, autoPlay, view, interactive });
  latestRef.current = { sceneConfig, open, autoPlay, view, interactive };
  const [error, setError] = useState('');
  const didInit = useRef(false);

  useEffect(() => {
    if (didInit.current) return undefined;
    didInit.current = true;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    try {
      const api = createShowroom({
        canvas,
        container,
        interactive: latestRef.current.interactive,
        initialConfig: latestRef.current.sceneConfig,
        initialOpen: latestRef.current.open,
        initialView: latestRef.current.view,
        autoPlay: latestRef.current.autoPlay,
      });
      apiRef.current = api;
    } catch (err) {
      console.error('WebGL 初始化失败', err);
      setError('当前浏览器未开启 WebGL，3D 预览暂不可用，但报价计算不受影响。');
    }
    return () => {
      apiRef.current?.dispose();
      apiRef.current = null;
    };
  }, []);

  const signature = sceneConfig ? JSON.stringify(sceneConfig) : '';
  const firstConfig = useRef(true);
  useEffect(() => {
    if (!apiRef.current) return;
    if (firstConfig.current) {
      firstConfig.current = false;
      return;
    }
    if (sceneConfig) apiRef.current.updateConfig(sceneConfig);
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    apiRef.current?.setOpen(open);
  }, [open]);

  useEffect(() => {
    apiRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  useEffect(() => {
    apiRef.current?.setView(view, false);
  }, [view]);

  return (
    <div ref={containerRef} className={`showroom ${interactive ? 'is-interactive' : ''} ${className}`}>
      <canvas ref={canvasRef} aria-label="门窗 3D 实时预览" />
      {error ? (
        <div className="showroom-fallback" role="status">
          <strong>3D 预览暂不可用</strong>
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
