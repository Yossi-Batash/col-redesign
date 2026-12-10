import { jsonResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { CATEGORIES } from './category.js';

export const SECTIONS = [
  { id: 34, name: 'מגזין שבועי' },
  { id: 4, name: 'שיעורי וידאו' },
  { id: 13, name: 'זכרון להולכים' },
  { id: 7, name: 'היו ימים' },
  { id: 9, name: 'תורני' },
  { id: 10, name: 'דעות ואקטואליה' },
];

export async function onRequestGet(context) {
  return cachedEndpoint(context, async () => jsonResponse({
    categories: Object.entries(CATEGORIES).filter(([id]) => !['172', '173'].includes(id)).map(([id, name]) => ({ id: Number(id), name })),
    sections: SECTIONS, source: 'https://col.org.il',
  }), 300);
}
