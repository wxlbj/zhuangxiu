import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, UploadCloud, X } from 'lucide-react';
import Modal from '../components/Modal.jsx';
import SmartImage from '../components/SmartImage.jsx';
import { uploadImage } from '../lib/api.js';
import { useAdmin } from './context.js';

/** 数字输入：失焦时夹取范围，输入合法数值时即时回写 */
export function NumberInput({ value, onChange, min = 0, max = 999999, step = 1, integer = false, suffix, className = '', disabled = false }) {
  const [text, setText] = useState(String(value ?? 0));
  useEffect(() => {
    setText(String(value ?? 0));
  }, [value]);

  const clampValue = (n) => {
    let next = Math.min(max, Math.max(min, n));
    if (integer) next = Math.round(next);
    return next;
  };

  const commit = () => {
    if (text === '' || !Number.isFinite(Number(text))) {
      setText(String(value ?? 0));
      return;
    }
    const n = clampValue(Number(text));
    setText(String(n));
    if (n !== value) onChange(n);
  };

  const change = (raw) => {
    setText(raw);
    if (raw === '' || raw === '-' || raw === '.') return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    if (n >= min && n <= max) onChange(integer ? Math.round(n) : n);
  };

  return (
    <div className={`num-input ${disabled ? 'is-disabled' : ''} ${className}`.trim()}>
      <input
        inputMode={integer ? 'numeric' : 'decimal'}
        value={text}
        disabled={disabled}
        onChange={(e) => change(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      {suffix ? <span>{suffix}</span> : null}
    </div>
  );
}

/** 图片字段：支持上传本地图片或直接填写 URL */
export function ImageField({ label = '图片', value = '', onChange, hint = '支持 JPG / PNG / WebP / GIF，单张不超过 6MB' }) {
  const { toast } = useAdmin();
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      toast('仅支持 JPG、PNG、WebP、GIF 图片', 'error');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast('图片不能超过 6MB', 'error');
      return;
    }
    setUploading(true);
    try {
      const res = await uploadImage(file);
      onChange(res.url);
      toast('图片上传成功');
    } catch (err) {
      toast(err.message || '图片上传失败', 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="image-field">
      <label className="admin-label">{label}</label>
      <div className="image-field-body">
        <div className="image-field-preview">
          {value ? <SmartImage src={value} alt={label} /> : <span><ImagePlus size={24} /><small>暂无图片</small></span>}
          {value ? (
            <button type="button" className="image-clear" onClick={() => onChange('')} aria-label="清空图片">
              <X size={14} />
            </button>
          ) : null}
        </div>
        <div className="image-field-controls">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="图片地址，如 /uploads/xxx.jpg 或 https://..."
          />
          <div className="image-field-actions">
            <button type="button" className="btn btn-outline-dark btn-sm" disabled={uploading} onClick={() => inputRef.current?.click()}>
              {uploading ? <Loader2 size={15} className="spin" /> : <UploadCloud size={15} />}
              {uploading ? '上传中…' : '上传本地图片'}
            </button>
            <span className="image-field-hint">{hint}</span>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title = '确认删除', message, confirmText = '确认删除', onConfirm, onCancel, loading = false, danger = true }) {
  return (
    <Modal open={open} onClose={() => !loading && onCancel?.()} size="sm">
      <div className="confirm-dialog">
        <span className="eyebrow">{danger ? 'DELETE' : 'CONFIRM'}</span>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="confirm-actions">
          <button type="button" className="btn btn-outline-dark" onClick={onCancel} disabled={loading}>
            取消
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-gold'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <Loader2 size={15} className="spin" /> : null}
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function AdminLoading({ text = '正在加载…' }) {
  return (
    <div className="admin-loading">
      <Loader2 size={22} className="spin" />
      <span>{text}</span>
    </div>
  );
}
