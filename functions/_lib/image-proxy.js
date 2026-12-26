const APPROVED_IMAGE_HOSTS = new Set([
  'media.col.org.il',
  'col.org.il',
  'lh3.googleusercontent.com',
  'collive.com',
]);

const IMAGE_FIELDS = new Set([
  'image', 'thumbnail', 'img', 'photo', 'poster', 'cover',
  'logo', 'gallery', 'images', 'photos', 'thumb', 'thumbnailUrl', 'imageUrl', 'image_url', 'backgroundImage',
]);

export function normalizeApprovedImageUrl(raw) {
  const value = String(raw || '').trim().replace(/&amp;/g, '&').replace(/&#38;/g, '&');
  if (!value || value.startsWith('data:') || value.startsWith('blob:')) return null;
  try {
    const url = new URL(value, 'https://col.org.il/');
    if (url.protocol !== 'https:' || !APPROVED_IMAGE_HOSTS.has(url.hostname.toLowerCase())) return null;
    if (url.username || url.password || (url.port && url.port !== '443')) return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

export function imageProxyUrl(raw) {
  let source = String(raw || '').trim().replace(/&amp;/g, '&').replace(/&#38;/g, '&');
  try {
    const parsed = new URL(source, 'https://col.org.il/');
    if (parsed.protocol === 'http:' && APPROVED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) {
      parsed.protocol = 'https:';
      source = parsed.href;
    }
  } catch {
    return '';
  }
  const url = normalizeApprovedImageUrl(source);
  return url ? '/api/img?url=' + encodeURIComponent(url.href) : '';
}

function rewriteImageTag(tag) {
  const source = tag.match(/\s(?:src|data-src|data-lazy-src|data-original)=(["'])(.*?)\1/i);
  if (!source) return tag.replace(/\s(?:data-src|data-lazy-src|data-original)=(["']).*?\1/gi, '');
  const proxied = imageProxyUrl(source[2]);
  let output = tag
    .replace(/\s(?:src|data-src|data-lazy-src|data-original)=(["']).*?\1/gi, '')
    .replace(/\sreferrerpolicy=(["']).*?\1/gi, '');
  if (proxied) output = output.replace(/\s*\/?>$/, match => ' src="' + proxied + '" referrerpolicy="no-referrer"' + match);
  else output = output.replace(/\s*\/?>$/, match => ' referrerpolicy="no-referrer"' + match);
  return output;
}

export function rewriteImageHtml(html) {
  return String(html || '').replace(/<img\b[^>]*>/gi, rewriteImageTag);
}

export function rewriteImageData(value, key = '') {
  if (Array.isArray(value)) return value.map(item => rewriteImageData(item, key));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => [
      childKey,
      rewriteImageData(childValue, childKey),
    ]));
  }
  if (typeof value !== 'string') return value;
  if (key === 'bodyHtml' || /html$/i.test(key)) return rewriteImageHtml(value);
  if (IMAGE_FIELDS.has(key)) {
    if (!value.trim()) return value;
    return imageProxyUrl(value);
  }
  return value;
}
