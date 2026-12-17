import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** 通用弹窗：Portal、ESC 关闭、锁定页面滚动、点击遮罩关闭 */
export default function Modal({ open, onClose, title, children, size = 'md', className = '', hideClose = false }) {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    const timer = setTimeout(() => {
      const target = panelRef.current?.querySelector('[data-autofocus], input, button');
      target?.focus?.();
    }, 60);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      clearTimeout(timer);
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="modal-root" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div
        ref={panelRef}
        className={`modal-panel modal-${size} ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : '弹窗'}
      >
        {!hideClose ? (
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
            <X size={20} />
          </button>
        ) : null}
        {children}
      </div>
    </div>,
    document.body,
  );
}
