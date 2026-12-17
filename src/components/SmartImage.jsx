import { useEffect, useState } from 'react';
import { PLACEHOLDER_IMAGE } from '../lib/format.js';

/** 图片加载失败时回退到内置占位图，避免破图 */
export default function SmartImage({ src, alt = '', className = '', loading = 'lazy', ...rest }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  return (
    <img
      src={failed || !src ? PLACEHOLDER_IMAGE : src}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      onError={() => setFailed(true)}
      {...rest}
    />
  );
}
