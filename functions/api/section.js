import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseList } from '../_lib/parse.js';
import { SECTIONS } from './meta.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const url = new URL(context.request.url);
      const id = Number(url.searchParams.get('id'));
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const section = SECTIONS.find((item) => item.id === id);
      if (!section) return errorResponse('מדור לא מוכר.', 400);
      const path = \`/feed?type=sections&id=\${id}\${page > 1 ? \`&page=\${page}\` : ''}\`;
      const { html } = await fetchCol(path);
      const { items } = parseList(html);
      const unique = items.filter((item, index, list) => list.findIndex((x) => x.id === item.id) === index);
      return jsonResponse({ id, name: section.name, page, items: unique, count: unique.length, hasMore: unique.length >= 20, source: 'https://col.org.il' + path });
    }, 60);
  } catch (err) {
    console.error('COL /api/section failed:', err);
    return errorResponse('לא הצלחנו לטעון את המדור כרגע. נא לנסות שוב.', err.status === 404 ? 404 : 502);
  }
}
