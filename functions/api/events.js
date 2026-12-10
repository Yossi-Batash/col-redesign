import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseEvents, parseUpcomingWeddings, parseHomepageDiary } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const { html } = await fetchCol('/events');
      const data = parseEvents(html);
      return jsonResponse({ ...data, cached: false, source: 'https://col.org.il/events' });
    }, 300);
  } catch (err) {
    console.error('COL /api/events failed:', err);
    return errorResponse('לא הצלחנו לטעון את יומן חב״ד כרגע. נא לנסות שוב.');
  }
}
