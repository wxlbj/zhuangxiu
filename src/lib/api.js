export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const opts = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...headers },
    signal,
  };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, opts);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('网络连接异常，请检查网络后重试', 0);
  }
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const message = data?.error || `请求失败（${res.status}）`;
    throw new ApiError(message, res.status, data);
  }
  return data;
}

export async function uploadImage(file) {
  if (!file) throw new ApiError('请选择图片', 0);
  const form = new FormData();
  form.append('image', file);
  let res;
  try {
    res = await fetch('/api/admin/upload', { method: 'POST', credentials: 'same-origin', body: form });
  } catch {
    throw new ApiError('图片上传失败，请检查网络', 0);
  }
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!res.ok) throw new ApiError(data?.error || '图片上传失败', res.status);
  return data;
}
