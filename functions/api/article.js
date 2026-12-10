import { fetchCol, jsonResponse, errorResponse } from '../_lib/fetch-col.js';
import { parseArticle } from '../_lib/parse.js';

// GET /api/article?id=184820 — full article (title, body, image, video)
export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const id = url.searchParams.get('id');
    if (!id || !/^\d+$/.test(id)) {
      return errorResponse('מספר כתבה חסר או לא תקין.', 400);
    }
    const { html, cached } = await fetchCol(`/news/${id}`, context);
    const article = parseArticle(html, id);
    if (!article.title) {
      return errorResponse('הכתבה לא נמצאה.', 404);
    }
    return jsonResponse({ ...article, cached });
  } catch (err) {
    console.error('COL /api/article failed:', err);
    return errorResponse('לא הצלחנו לטעון את הכתבה כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
