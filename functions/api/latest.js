import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { parseSidebar, parseShluchimStory } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const { html } = await fetchCol(page > 1 ? '/?page=' + page : '/');
      const parsed = parseList(html);
      return jsonResponse({
        page, hero: parsed.hero || parsed.items[0] || null, items: parsed.items,
        count: parsed.items.length, cached: false,
        sidebar: parseSidebar(html), shluchimStory: parseShluchimStory(html),
        source: 'https://col.org.il',
      });
    }, 45);
  } catch (err) {
    console.error('COL /api/latest failed:', err);
    return errorResponse('לא הצלחנו לטעון את החדשות כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
