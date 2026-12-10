import { jsonResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { CATEGORIES } from './category.js';

// All original COL categories, with no invented content sections.
export const SECTIONS = [];

export async function onRequestGet(context) {
  return cachedEndpoint(context, async () => jsonResponse({
    categories: Object.entries(CATEGORIES).map(([id, name]) => ({ id: Number(id), name })),
    sections: SECTIONS, source: 'https://col.org.il',
  }), 300);
}
