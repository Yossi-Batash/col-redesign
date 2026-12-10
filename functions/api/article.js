import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseArticle } from '../_lib/parse.js';
import { parseBanners } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const id = url.searchParams.get('id');
      if (!id || !/^[0-9]+$/.test(id)) return errorResponse('מספר כתבה חסר או לא תקין.', 400);
      const { html } = await fetchCol(`/news/${id}`);
      const article = parseArticle(html, id);
      if (!article.title) return errorResponse('הכתבה לא נמצאה.', 404);
      return jsonResponse({ ...article, banners: parseBanners(html), cached: false });
    }, 300);
  } catch (err) {
    console.error('COL /api/article failed:', err);
    return errorResponse('לא הצלחנו לטעון את הכתבה כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
