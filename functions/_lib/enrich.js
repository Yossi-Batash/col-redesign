import { fetchCol } from './fetch-col.js';
import { parseArticle } from './parse.js';

// Category enrichment reads only COL's own article metadata/markup. It never
// infers a category from the headline, excerpt, city, or subject matter.
export async function enrichSourceCategories(items = []) {
  return Promise.all(items.map(async (item) => {
    if (!item || item.categoryId) return item;
    try {
      const { html } = await fetchCol(`/news/${item.id}`);
      const article = parseArticle(html, item.id);
      const categoryId = article.categoryId || null;
      const category = article.category || null;
      return {
        ...item,
        categoryId,
        category,
        tag: item.tag || category || '',
        kind: item.kind || 'news',
      };
    } catch {
      return { ...item, category: item.category || null, categoryId: item.categoryId || null, kind: item.kind || 'news' };
    }
  }));
}
