import { fetchCol, jsonResponse, errorResponse, cachedEndpoint } from '../_lib/fetch-col.js';
import { parseEvents, parseUpcomingWeddings, parseHomepageDiary, dedupeDiaryText, diaryIdentity } from '../_lib/widgets.js';

export async function onRequestGet(context) {
  try {
    return await cachedEndpoint(context, async () => {
      const [eventsPage, homePage] = await Promise.all([fetchCol('/events'), fetchCol('/main')]);
      const parsed = parseEvents(eventsPage.html);
      const homepageSections = parseHomepageDiary(homePage.html);
      for (const section of homepageSections) {
        const existing = parsed.sections.find((item) => item.key === section.key);
        if (existing) {
          const unique=new Map();
          for(const paragraph of [existing.text,section.text].filter(Boolean).join('\n').split(/\n+/)){
            const value=paragraph.trim();
            if(!value)continue;
            const key=diaryIdentity(value,section.key);
            if(key&&!unique.has(key))unique.set(key,value);
          }
          existing.text=dedupeDiaryText(existing.title,[...unique.values()].join('\n\n'),existing.key);
        } else parsed.sections.push(section);
      }
      for(const section of parsed.sections){
        const seenParagraphs=new Set();
        section.text=dedupeDiaryText(section.title,String(section.text||''),section.key).split(/\n+/).map(value=>value.trim()).filter(value=>{
          if(!value)return false;
          const key=diaryIdentity(value,section.key);
          if(!key||seenParagraphs.has(key))return false;
          seenParagraphs.add(key);return true;
        }).join('\n\n');
      }
      const paragraphSeen=new Map();
      for(const section of parsed.sections){
        const kept=[];
        for(const paragraph of String(section.text||'').split(/\n+/).map(value=>value.trim()).filter(Boolean)){
          const identity=diaryIdentity(paragraph,section.key);
          if(!identity)continue;
          const globalIdentity=identity.normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\([^)]*\)/g,' ').replace(/[·,;:–—-]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
          const previous=paragraphSeen.get(globalIdentity);
          if(previous)continue;
          paragraphSeen.set(globalIdentity,section.title);
          kept.push(paragraph);
        }
        section.text=kept.join('\n\n');
      }
      const sectionSeen=new Set(),bodySeen=new Map();
      parsed.sections=parsed.sections.filter(section=>{
        const title=String(section.title||'').normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
        let body=String(section.text||'').normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
        // COL repeats the same customs content once under "לוח מנהגים"
        // and again under its actual day heading. Compare the body after removing
        // the source's wrapper labels, and keep the more specific day card.
        body=body.replace(/^מנהגי היום\s*/,'').replace(/^יום ז דחנוכה\s*/,'').trim();
        const identity=title+'|'+body;
        if(!title||!body||sectionSeen.has(identity))return false;
        const previous=bodySeen.get(body);
        if(body.length>30&&previous){
          if(/יום\s+ז\s+דחנוכה/.test(title)&&/לוח מנהגים/.test(previous.title)){
            parsed.sections[previous.index]=section;
            sectionSeen.add(identity);
            return false;
          }
          return false;
        }
        sectionSeen.add(identity);
        if(body.length>30)bodySeen.set(body,{title,index:parsed.sections.indexOf(section)});
        return true;
      });
      const upcoming = parseUpcomingWeddings(homePage.html);
      const weddingKey = (w) => {
        const normalize = (value) => String(value || '').normalize('NFKC').replace(/[׳״'’]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
        const name=normalize(w.couple || w.title).replace(/\([^)]*\)/g,' ').replace(/\s*[·,–-]\s*(?:לוד|קרית אתא|קריית אתא|הר המנוחות|ירושלים|כפר חב[״\"]ד)\s*$/,' ').replace(/\s+/g,' ').trim(); return name;
      };
      const weddings = new Map();
      const normalizeBody = value => String(value||'').normalize('NFKC').replace(/[׳״'’]/g,'').replace(/\([^)]*\)/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
      for (const wedding of [...upcoming, ...(parsed.weddings || [])]) {
        const titleKey = weddingKey(wedding);
        if (!titleKey || titleKey === '|') continue;
        const bodyKey = [wedding.date,wedding.hall,wedding.city].map(normalizeBody).filter(Boolean).join('|');
        const key = titleKey+'|'+bodyKey;
        const previous = weddings.get(key);
        if (!previous || (!previous.hall && wedding.hall) || (!previous.city && wedding.city) || (!previous.date && wedding.date) || (String(previous.title||'').length < String(wedding.title||'').length)) {
          weddings.set(key, { ...previous, ...wedding, date: wedding.date || previous?.date || '', hall: wedding.hall || previous?.hall || '', city: wedding.city || previous?.city || '' });
        }
      }
      parsed.weddings = [...weddings.values()];
      return jsonResponse({ ...parsed, cached: false, source: 'https://col.org.il/events' });
    }, 300);
  } catch (err) {
    console.error('COL /api/events failed:', err);
    return errorResponse('לא הצלחנו לטעון את יומן חב״ד כרגע. נא לנסות שוב.');
  }
}
