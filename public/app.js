// COL — חב״ד און ליין. SPA: hash routing, live data from /api/* (Cloudflare
// Pages Functions proxying col.org.il). Vanilla JS, no dependencies.

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nav = $('#mainNav');
const strip = $('#catStrip');
const footerCats = $('#footerCats');

const IMAGE_PROXY_PREFIX = '/api/img?url=';
const APPROVED_IMAGE_HOSTS = new Set(['media.col.org.il','col.org.il','lh3.googleusercontent.com','collive.com']);

function imageProxySource(raw) {
  const value=String(raw||'').trim();
  if(!value||value.startsWith(IMAGE_PROXY_PREFIX)||value.startsWith('data:')||value.startsWith('blob:'))return value;
  if(value.startsWith('/')&&!value.startsWith('//')&&!value.startsWith('/files/'))return value;
  try{
    const url=new URL(value,'https://col.org.il/');
    if(url.protocol==='http:'&&APPROVED_IMAGE_HOSTS.has(url.hostname.toLowerCase()))url.protocol='https:';
    if(url.protocol!=='https:'||!APPROVED_IMAGE_HOSTS.has(url.hostname.toLowerCase())||url.username||url.password||(url.port&&url.port!=='443'))return (value.startsWith('http://')||value.startsWith('https://')||value.startsWith('//'))?'':value;
    url.hash='';
    return IMAGE_PROXY_PREFIX+encodeURIComponent(url.href);
  }catch{return value;}
}

function originalImageSource(image) {
  try{
    const source=new URL(image.getAttribute('src')||image.src,location.href);
    return source.pathname==='/api/img'?source.searchParams.get('url')||'':'';
  }catch{return '';}
}

function prepareImageElement(image) {
  if(!(image instanceof HTMLImageElement))return;
  image.referrerPolicy='no-referrer';
  image.setAttribute('referrerpolicy','no-referrer');
  if(image.dataset.imageFallback==='1')return;
  const current=image.getAttribute('src')||'';
  if(!current)return;
  const proxied=imageProxySource(current);
  if(proxied!==current){
    image.dataset.imageOriginal=current;
    if(proxied)image.setAttribute('src',proxied);else image.removeAttribute('src');
  }
}

document.addEventListener('error',event=>{
  const image=event.target;
  if(!(image instanceof HTMLImageElement))return;
  image.referrerPolicy='no-referrer';
  if(image.dataset.imageFallback==='1')return;
  const original=originalImageSource(image);
  if(!original)return;
  image.dataset.imageFallback='1';
  image.src=original;
},true);

const imageObserver=new MutationObserver(records=>{
  for(const record of records){
    if(record.type==='attributes'){prepareImageElement(record.target);continue;}
    for(const node of record.addedNodes){
      if(node instanceof HTMLImageElement)prepareImageElement(node);
      else if(node.querySelectorAll)node.querySelectorAll('img').forEach(prepareImageElement);
    }
  }
});
if(document.documentElement){
  document.querySelectorAll('img').forEach(prepareImageElement);
  imageObserver.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});
}

const esc = (s = '') =>
  s.replace(/קריית מלאכי/g, 'קרית מלאכי').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;');

/* ---------- inline SVG icons (currentColor, no emoji in the UI) ---------- */
const IC = {
  clock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/></svg>',
  pen: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>',
  link: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  share: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  whatsapp: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3 20l.9-4.7a8.5 8.5 0 1 1 16.6-3.6Z"/><path d="M8.2 8.1c.3-.6.6-.6 1-.6h.4c.2 0 .4.1.5.4l.8 1.8c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .7.5.9 1.3 1.6 2.2 2.1.3.2.5.2.7-.1l.8-.9c.2-.2.4-.3.7-.2l1.7.8c.3.1.4.3.4.5 0 .4-.2 1-.6 1.3-.5.5-1.2.7-2 .6-1.1-.2-2.5-.9-3.8-2.1-1.1-1-2-2.4-2.2-3.4-.2-.8 0-1.6.4-2.2Z"/></svg>',
  x: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.1L5.7 22H2.5l7.3-8.4L1.9 2h6.5l4.5 6.5L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.6L17.8 20Z"/></svg>',
  facebook: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.4 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.2V13H10v8h3.4z"/></svg>',
  mail: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  external: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>',
  alert: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4.5 12.5 10 18 19.5 6.5"/></svg>',
  sparkle: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1z"/></svg>',
};

let CATEGORIES = [];
let SECTIONS = [];
let latestCache = {}; // page -> data
let sitemapCache = null;

async function api(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const message=data.error||''; throw new Error(/[א-ת]/.test(message)?message:'לא הצלחנו לטעון את המידע כרגע. נא לנסות שוב בעוד רגע.'); }
  return data;
}

/* ---------- Hebrew date / relative time ---------- */
function hebrewNumber(value) {
  let n=Number(value); if(!Number.isFinite(n)||n<=0)return '';
  const values=[[400,'ת'],[300,'ש'],[200,'ר'],[100,'ק'],[90,'צ'],[80,'פ'],[70,'ע'],[60,'ס'],[50,'נ'],[40,'מ'],[30,'ל'],[20,'כ'],[10,'י'],[9,'ט'],[8,'ח'],[7,'ז'],[6,'ו'],[5,'ה'],[4,'ד'],[3,'ג'],[2,'ב'],[1,'א']];
  let out=''; if(n>=1000){out+='ה׳';n%=1000;} if(n===15){out+='טו';n=0;}else if(n===16){out+='טז';n=0;}
  for(const [v,ch] of values)while(n>=v){out+=ch;n-=v;}
  return out.length===1?out+'׳':out.slice(0,-1)+'״'+out.slice(-1);
}
function hebrewDate(iso) {
 const source=iso?new Date(iso):new Date(); if(Number.isNaN(source.getTime()))return '';
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(source);
 const get=(t)=>p.find((x)=>x.type===t)?.value||'';
 const localNoon=new Date(get('year')+'-'+get('month')+'-'+get('day')+'T12:00:00+02:00');
 try {
  const parts=new Intl.DateTimeFormat('he-IL-u-ca-hebrew-nu-latn',{timeZone:'Asia/Jerusalem',weekday:'long',day:'numeric',month:'long',year:'numeric'}).formatToParts(localNoon);
  const val=(t)=>parts.find((x)=>x.type===t)?.value||'';
  return val('weekday')+', '+hebrewNumber(val('day'))+' ב'+val('month')+' '+hebrewNumber(val('year'));
 } catch { return ''; }
}
function displayHebrewDate(value){
 const raw=String(value||'').trim();if(!raw)return '';if(!/\d/.test(raw))return raw;
 const parsed=new Date(raw);if(!Number.isNaN(parsed.getTime()))return hebrewDate(parsed);
 const n=raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);if(n){const d=new Date(+n[3],+n[2]-1,+n[1],12);return Number.isNaN(d.getTime())?'':hebrewDate(d);}
 const months={'בינואר':0,'בפברואר':1,'במרץ':2,'באפריל':3,'במאי':4,'ביוני':5,'ביולי':6,'באוגוסט':7,'בספטמבר':8,'באוקטובר':9,'בנובמבר':10,'בדצמבר':11};
 const m=raw.match(/^(\d{1,2})\s+(בינואר|בפברואר|במרץ|באפריל|במאי|ביוני|ביולי|באוגוסט|בספטמבר|באוקטובר|בנובמבר|בדצמבר)\s+(\d{4})$/);if(m){const d=new Date(+m[3],months[m[2]],+m[1],12);return Number.isNaN(d.getTime())?'':hebrewDate(d);}return '';
}
function hebrewToday(){return hebrewDate(new Date());}
function relTime(iso){const d=new Date(iso);if(Number.isNaN(d.getTime()))return '';const mins=Math.max(0,Math.round((Date.now()-d)/60000));if(mins<1)return 'עכשיו';if(mins===1)return 'לפני דקה';if(mins<60)return `לפני ${mins} דקות`;const h=Math.floor(mins/60);if(h===1)return 'לפני שעה';if(h<24)return `לפני ${h} שעות`;const days=Math.floor(h/24);if(days===1)return 'אתמול';if(days<7)return `לפני ${days} ימים`;return hebrewDate(iso);}
function fmtDate(iso){return hebrewDate(iso);}
/* ---------- shared bits ---------- */
function toast(msg, icon) {
  const t = $('#toast');
  t.innerHTML = `${icon || ''}<span>${esc(msg)}</span>`;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

function clipText(value='',limit=170){
  const text=String(value).replace(/\s+/g,' ').trim();
  if(text.length<=limit)return text;
  const punctuation=/[.!?׃](?=\s|$|[”״׳»)]|…)/g;
  const matches=[...text.slice(0,Math.max(limit+500,limit*2)).matchAll(punctuation)];
  const before=matches.filter((m)=>m.index<limit);
  const chosen=before.filter((m)=>m.index>=limit*.55).pop()||matches.find((m)=>m.index>=limit);
  if(!chosen)return text;
  return text.slice(0,chosen.index+1).trimEnd()+(chosen.index+1<text.length?'…':'');
}
function clipTitleAtWord(value='',limit=88){
 const text=String(value||'').replace(/\s+/g,' ').trim();
 if(text.length<=limit)return text;
 const cut=text.slice(0,limit+1),space=cut.lastIndexOf(' ');
 return (cut.slice(0,space>0?space:limit).trimEnd().replace(/[,:;\s]+$/,'')+'…');
}
function shortSidebarText(value='',limit=118){const text=String(value||'').replace(/\s+/g,' ').trim();if(text.length<=limit){if(text.length>=80&&!/[.!?…׃]$/.test(text))return text.replace(/[,:;\s]+$/,'')+'…';return text;}const cut=text.slice(0,limit+1),space=cut.lastIndexOf(' ');return cut.slice(0,space>limit*.65?space:limit).trimEnd().replace(/[,:;\s]+$/,'')+'…';}
function mazalTextHTML(item){
  let html=esc(String(item.text||''));
  for(const phrase of item.emphasis||[]){
    const safe=esc(phrase);
    if(safe)html=html.replace(safe,'<strong>'+safe+'</strong>');
  }
  return html;
}

function mazalShidduchMarkup(items,loading=false,counts=null){
 const list=(items||[]).filter(x=>x.type==='shidduch'&&x.image),countMarkup=counts?'<span class="mazal-widget-count">'+counts.total+' ברכות · '+counts.withImage+' עם תמונה</span>':'';
 const heading='<h3>מזל טוב '+countMarkup+'</h3>';
 if(!list.length)return '<section class="sidebar-widget mazal-shidduch-widget" data-mazal-loading="'+(loading?'true':'false')+'">'+heading+(loading?'<div class="mazal-shidduch-loading" role="status" aria-label="טוען כרטיסי מזל טוב" style="display:grid!important;visibility:visible!important;opacity:1!important;min-height:205px!important;gap:10px!important"><div class="mazal-shidduch-skeleton-image" aria-hidden="true" style="display:block!important;width:100%!important;height:164px!important;min-height:164px!important;border-radius:9px!important;background:linear-gradient(100deg,#d7dce2 20%,#eef1f4 40%,#d7dce2 60%)!important"></div><div class="mazal-shidduch-skeleton-line" aria-hidden="true" style="display:block!important;width:78%!important;height:16px!important;border-radius:9px!important;background:linear-gradient(100deg,#d7dce2 20%,#eef1f4 40%,#d7dce2 60%)!important"></div><div class="mazal-shidduch-skeleton-line short" aria-hidden="true" style="display:block!important;width:48%!important;height:12px!important;border-radius:9px!important;background:linear-gradient(100deg,#d7dce2 20%,#eef1f4 40%,#d7dce2 60%)!important"></div></div>':'<p class="source-note">כרטיסי שידוכים יופיעו כאן כאשר יפורסמו במקור.</p>')+'</section>';
 return '<section class="sidebar-widget mazal-shidduch-widget">'+heading+'<div class="mazal-shidduch-frame"><button type="button" data-mazal-prev aria-label="הקודם">‹</button><button type="button" class="mazal-card-open" data-mazal-open aria-label="פתיחת כרטיס מזל טוב"><img data-mazal-image src="'+esc(list[0].image)+'" alt="כרטיס שידוכים" loading="lazy" referrerpolicy="no-referrer"></button><button type="button" data-mazal-next aria-label="הבא">›</button></div><div class="mazal-shidduch-dots">'+list.map((_,i)=>'<button type="button" data-mazal-dot="'+i+'" class="'+(i===0?'active':'')+'" aria-label="כרטיס '+(i+1)+'"></button>').join('')+'</div><a href="#/mazal-tov">לכל הברכות ←</a></section>';
}
function wireMazalShidduch(items){
 const root=$('.mazal-shidduch-widget');if(!root)return;
 const list=(items||[]).filter(item=>item.type==='shidduch'&&item.image);if(!list.length)return;
 if(root.__mazalController)root.__mazalController.destroy();
 list.forEach(item=>{const image=new Image();image.decoding='async';image.src=imageProxySource(item.image);});
 let index=0;
 const draw=()=>{const item=list[index],img=root.querySelector('[data-mazal-image]'),open=root.querySelector('[data-mazal-open]');if(img){img.src=item.image;img.dataset.cardIndex=String(index);img.dataset.cardId=String(item.id||index);img.alt='כרטיס שידוכים '+(index+1);}if(open)open.dataset.cardId=String(item.id||index);root.dataset.currentCardIndex=String(index);root.querySelectorAll('[data-mazal-dot]').forEach((dot,i)=>dot.classList.toggle('active',i===index));};
 const move=delta=>{index=(index+delta+list.length)%list.length;draw();};
 const click=event=>{const next=event.target.closest('[data-mazal-next]'),prev=event.target.closest('[data-mazal-prev]'),dot=event.target.closest('[data-mazal-dot]'),open=event.target.closest('[data-mazal-open]');if(!next&&!prev&&!dot&&!open)return;event.preventDefault();event.stopPropagation();if(next)move(1);else if(prev)move(-1);else if(dot){index=Math.max(0,Math.min(list.length-1,Number(dot.dataset.mazalDot)||0));draw();}else openMazalCardModal(list[index]);};
 root.addEventListener('click',click,true);root.__mazalController={destroy:()=>root.removeEventListener('click',click,true)};draw();
}
function openMazalCardModal(item){
 if(!item)return;document.querySelector('.mazal-card-modal')?.remove();
 const modal=document.createElement('div');modal.className='mazal-card-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','פרטי ברכת מזל טוב');
 modal.innerHTML='<div class="mazal-card-dialog"><button type="button" class="mazal-card-close" aria-label="סגירה">×</button>'+(item.image?'<img src="'+esc(item.image)+'" alt="" referrerpolicy="no-referrer">':'')+(item.city?'<span class="mazal-city">'+esc(item.city)+'</span>':'')+'<p>'+mazalTextHTML(item)+'</p><small>תאריך: '+esc(displayHebrewDate(item.dateText)||'לא צוין במקור')+'</small>'+(item.url?'<a href="'+esc(item.url)+'" target="_blank" rel="noopener">למקור ב-COL ←</a>':'')+'</div>';
 document.body.append(modal);const close=()=>{modal.remove();document.removeEventListener('keydown',keyHandler);},keyHandler=event=>{if(event.key==='Escape')close();};
 modal.querySelector('.mazal-card-close').addEventListener('click',close);modal.addEventListener('click',event=>{if(event.target===modal)close();});document.addEventListener('keydown',keyHandler);
}
function newsTimestamp(item){const published=Date.parse(item.datePublished||'');if(Number.isFinite(published))return published;const label=String(item.dateText||'').trim(),now=Date.now();if(/עכשיו|לפני רגע/.test(label))return now;if(/לפני שעה/.test(label))return now-3600000;const m=label.match(/לפני\s+(\d+)\s+(דקות|שעות|ימים|שבועות)/);if(m){const unit=m[2]==='דקות'?60000:m[2]==='שעות'?3600000:m[2]==='שבועות'?604800000:86400000;return now-Number(m[1])*unit;}if(/אתמול|לפני יום(?!יים)/.test(label))return now-86400000;if(/לפני יומיים/.test(label))return now-2*86400000;const words={'שלושה ימים':3,'שלוש ימים':3,'ארבעה ימים':4,'ארבע ימים':4,'חמישה ימים':5,'חמש ימים':5,'שישה ימים':6,'שש ימים':6,'שבוע':7,'שבועיים':14};for(const [word,days] of Object.entries(words))if(label.includes(word))return now-days*86400000;return Number(item.id||0);}
function cardHTML(it, i = 0) {
  const img = it.image ? '<img src="'+esc(it.image)+'" alt="" loading="'+(i<6?'eager':'lazy')+'"'+(i<6?' fetchpriority="high"':'')+' decoding="async" referrerpolicy="no-referrer">' : '<div class="shimmer" style="width:100%;height:100%"></div>';
  const tag = it.tag ? '<span class="tag-chip">'+esc(it.tag)+'</span>' : '';
  const when = it.datePublished ? relTime(it.datePublished) : (/לפני|אתמול|עכשיו/.test(String(it.dateText||'')) ? it.dateText : (displayHebrewDate(it.dateText) || 'זמן הפרסום לא צוין'));
  return '<article class="news-card reveal"><div class="thumb"><a href="/article/'+it.id+'">'+img+'</a>'+tag+'</div><div class="body"><h3><a href="/article/'+it.id+'">'+esc(clipTitleAtWord(it.title||'',54))+'</a></h3>'+(it.excerpt?'<p class="excerpt">'+esc(clipText(it.excerpt,340))+'</p>':'')+'<div class="meta"><span>'+IC.clock+' '+esc(when)+'</span><span class="dot"></span><span>col.org.il</span></div><button type="button" class="share-btn card-share" data-share-id="'+it.id+'" data-share-title="'+esc(it.title||'')+'">שיתוף '+IC.link+'</button></div></article>';
}

function feedPageCardHTML(it,i=0){
 const img=it.image?'<img src="'+esc(it.image)+'" alt="" loading="'+(i<6?'eager':'lazy')+'"'+(i<6?' fetchpriority="high"':'')+' decoding="async" referrerpolicy="no-referrer">':'';
 const date=it.datePublished?hebrewDate(it.datePublished):(displayHebrewDate(it.dateText)||'');
 return '<article class="news-card"><a class="thumb" href="/article/'+it.id+'">'+img+'</a><div class="body"><small class="feed-category">חדשות »</small><p class="feed-title"><a href="/article/'+it.id+'">'+esc(it.title||'')+'</a></p>'+(it.excerpt?'<p class="excerpt">'+esc(it.excerpt)+'</p>':'')+'<div class="meta"><span>'+esc(date)+'</span></div><button type="button" class="share-btn card-share" data-share-id="'+it.id+'" data-share-title="'+esc(it.title||'')+'">שיתוף '+IC.link+'</button></div></article>';
}
function skeletonHTML(n = 8) {
  return `<div class="grid">${Array.from({ length: n }, () => `
    <div class="skel"><div class="sk-img shimmer"></div>
      <div class="sk-line shimmer" style="width:82%"></div>
      <div class="sk-line shimmer" style="width:64%"></div>
      <div class="sk-line shimmer" style="width:40%"></div>
    </div>`).join('')}</div>`;
}

function observeReveals() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
  document.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
}

async function shareCurrentArticle(id,title='') {
 const url=new URL('/article/'+encodeURIComponent(id),location.origin).href;
 try{if(navigator.share){await navigator.share({title:title||'חדשות חב״ד',text:title||'חדשות חב״ד',url});return;}if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);toast('הקישור הועתק',IC.check);return;}}catch(error){if(error?.name==='AbortError')return;}
 try{const field=document.createElement('textarea');field.value=url;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();document.execCommand('copy');field.remove();toast('הקישור הועתק',IC.check);}catch{toast(url);}
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-share-id]');if(button){event.preventDefault();shareCurrentArticle(button.dataset.shareId,button.dataset.shareTitle||'');}});
function errorHTML(msg) {
  return `<div class="state"><span class="big">${IC.alert}</span>
    <p><strong>לא הצלחנו לטעון את החדשות כרגע</strong></p>
    <p>${esc(msg)}</p>
    <button class="btn" onclick="location.reload()">נסו שוב</button></div>`;
}

function setActiveNav(href) {
  document.querySelectorAll('.main-nav a, .cat-strip a').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('href') === href);
  });
  document.querySelectorAll('[data-mobile-nav]').forEach((a) => {
    const target=a.getAttribute('data-mobile-nav');
    a.classList.toggle('active', (href==='#/'&&target==='/') || (href==='#/feed'&&target==='/feed'));
  });
}

/* ---------- ticker ---------- */
async function loadTicker() {
  try {
    const data=await api('/api/feed'),items=(data.items||[]).slice(0,24);
    if(!items.length){$('#ticker').style.display='none';return;}
    tickerTrack.innerHTML=items.map(it=>`<a href="#/article/${it.id}">${esc(it.title)}</a>`).join('');
  } catch { $('#ticker').style.display='none'; }
}

/* ---------- home ---------- */
function feedItemImages(item){const clean=url=>{try{const parsed=new URL(String(url||''),location.href),source=parsed.pathname==='/api/img'?parsed.searchParams.get('url')||url:url;return String(source).split('#')[0].split('?')[0].toLowerCase();}catch{return String(url||'').split('#')[0].split('?')[0].toLowerCase();}};const primary=String(item.image||'');return [...new Map([primary,...(item.gallery||[])].filter(Boolean).map(url=>[clean(url),url])).values()];}
function feedSlotMarkup(item,slot,imageIndex=0){
 const images=feedItemImages(item),image=images[imageIndex]||item.image||'';
 const when=item.datePublished?relTime(item.datePublished):(String(item.dateText||'').match(/לפני|אתמול|עכשיו/)?item.dateText:(displayHebrewDate(item.dateText)||''));
 const segments=images.map((_,i)=>'<i data-gallery-index="'+i+'" class="'+(i===imageIndex?'active':'')+'"></i>').join('');
 return '<article class="feed-slide" data-article-id="'+esc(String(item.id))+'" data-feed-slot="'+slot+'" data-image-index="'+imageIndex+'"><a class="feed-slide-link" href="/article/'+encodeURIComponent(String(item.id))+'"><div class="feed-slide-image">'+(image?'<img src="'+esc(image)+'" alt="" loading="eager" fetchpriority="high" decoding="async" referrerpolicy="no-referrer">':'<span class="feed-image-fallback">COL</span>')+'</div><div class="feed-slide-progress" aria-label="'+images.length+' תמונות">'+segments+'</div><div class="feed-slide-meta"><span>'+(item.city?'<b>📍 '+esc(item.city)+'</b>':'')+'</span><time>'+esc(when)+'</time></div><p>'+esc(clipText(item.excerpt||item.title||'',220))+'</p></a></article>';
}
function uniqueFeedSlides(items){
 const seenIds=new Set(),out=[];
 const placeholder=url=>/(?:placeholder|no[-_]?image|blank|share_arrow|sprite|blurhash|loading|default[-_]?image|blur|lowres|lazy|transparent|pixel|tiny|1x1|banners?_payed_links|whats?app|wa[_-]?logo|advert|promo)/i.test(String(url||''))||/^data:image/i.test(String(url||''));
 for(const item of (items||[])){
  if(!item||item.id==null||seenIds.has(String(item.id)))continue;
  const images=feedItemImages(item).filter(url=>!placeholder(url));
  seenIds.add(String(item.id));
  out.push({...item,image:images[0]||'',gallery:images.slice(1)});
  if(out.length>=28)break;
 }
 return out;
}
function feedCarouselMarkup(items){
 const slides=uniqueFeedSlides(items),pages=slides.length;
 if(!slides.length)return '<section class="home-feed"><div class="section-head"><span aria-hidden="true"></span><a href="#/feed">לכל הפיד ←</a></div><div class="feed-empty" aria-live="polite">לא נמצאו עדכונים כרגע.</div></section>';
 const visible=window.matchMedia('(min-width: 901px)').matches?3:1;
 return '<section class="home-feed"><div class="section-head"><span aria-hidden="true"></span><a href="#/feed">לכל הפיד ←</a></div><div class="feed-carousel"><button class="carousel-arrow feed-arrow feed-next" data-feed-next aria-label="הבא">‹</button><div class="feed-carousel-viewport" id="feedCarouselViewport"><div class="feed-carousel-track" id="feedCarouselTrack" data-feed-validating="true">'+slides.slice(0,visible).map((item,i)=>feedSlotMarkup(item,i,0)).join('')+'</div></div><button class="carousel-arrow feed-arrow feed-prev" data-feed-prev aria-label="הקודם">›</button><div class="feed-carousel-dots" id="feedCarouselDots">'+Array.from({length:pages},(_,i)=>'<button data-feed-dot="'+i+'" class="'+(i===0?'active':'')+'" aria-label="עמוד '+(i+1)+'"></button>').join('')+'</div><span class="feed-carousel-page" id="feedCarouselPage">1 / '+pages+'</span></div></section>';
}
async function wireFeedCarousel(items){
 window.__colFeedController?.destroy();
 const track=$('#feedCarouselTrack'),viewport=$('#feedCarouselViewport'),dots=[...document.querySelectorAll('[data-feed-dot]')];
 if(!track||!viewport||!dots.length)return;
 const slides=uniqueFeedSlides(items);if(!slides.length)return;
 const events=new AbortController();let index=0,imageIndex=0,disposed=false,tickCount=0,timer=null,down=null,suppressClick=false,pressedHref='',moving=false;
 const failed=new Set(),loaded=new Set();
 const preload=url=>new Promise(resolve=>{
  if(!url||failed.has(url)){resolve(false);return;}
  if(loaded.has(url)){resolve(true);return;}
  const image=new Image();image.decoding='async';
  image.onload=()=>{loaded.add(url);resolve(true);};
  image.onerror=()=>{const fallback=originalImageSource(image);if(fallback&&image.dataset.imageFallback!=='1'){image.dataset.imageFallback='1';image.src=fallback;return;}failed.add(url);resolve(false);};
  image.src=imageProxySource(url);
 });
 const prepare=async()=>{await Promise.all(slides.map(async item=>{const urls=feedItemImages(item),results=await Promise.all(urls.map(url=>preload(url)));const valid=urls.filter((_,i)=>results[i]);item.image=valid[0]||'';item.gallery=valid.slice(1);}));};
 const visibleCount=()=>window.matchMedia('(min-width: 901px)').matches?3:1;
 const controller={destroy(){disposed=true;if(timer!==null)clearTimeout(timer);timer=null;events.abort();}};
 window.__colFeedController=controller;
 const render=(direction=0)=>{
  if(disposed||window.__colFeedController!==controller)return;
  const count=visibleCount(),visible=Array.from({length:count},(_,slot)=>slides[(index+slot)%slides.length]);
  track.innerHTML=visible.map((item,slot)=>feedSlotMarkup(item,slot,slot===0?imageIndex:0)).join('');
  if(direction)track.style.setProperty('transition','none','important');else track.style.removeProperty('transition');
  const shift=(100/count).toFixed(3)+'%';track.style.setProperty('transform',direction?(direction>0?'translateX('+shift+')':'translateX(-'+shift+')'):'translateX(0)','important');
  const imgs=[...track.querySelectorAll('.feed-slide-image img')];
  imgs.forEach(img=>{const mark=()=>img.parentElement?.classList.add('is-loaded');if(img.complete&&img.naturalWidth)mark();else img.addEventListener('load',mark,{once:true});});
  dots.forEach((dot,i)=>dot.classList.toggle('active',i===index));
  const page=$('#feedCarouselPage');if(page)page.textContent=(index+1)+' / '+slides.length;
  track.dataset.carouselIndex=String(index);track.dataset.carouselArticleId=String(slides[index].id);
  track.dataset.carouselImageIndex=String(imageIndex);track.dataset.carouselImageCount=String(feedItemImages(slides[index]).length);
  track.dataset.carouselTickCount=String(tickCount);
  if(direction){requestAnimationFrame(()=>requestAnimationFrame(()=>{if(disposed)return;track.style.setProperty('transition','transform .42s cubic-bezier(.22,.61,.36,1)','important');track.style.setProperty('transform','translateX(0)','important');}));}
 };
 const schedule=()=>{
  if(disposed||window.__colFeedController!==controller)return;
  if(timer!==null)clearTimeout(timer);
  timer=setTimeout(()=>{
   timer=null;track.dataset.carouselLastAdvanceAt=String(Date.now());
   const count=feedItemImages(slides[index]).length;
   if(imageIndex+1<count){imageIndex++;tickCount++;render();schedule();}
   else{index=(index+1)%slides.length;imageIndex=0;tickCount++;render(1);schedule();}
  },4000);
  track.dataset.carouselIntervalMs='4000';track.dataset.carouselTimerCount='1';
 };
 const move=(delta,automatic=false)=>{
  if(moving)return;
  if(timer!==null)clearTimeout(timer);timer=null;
  index=(index+delta+slides.length)%slides.length;imageIndex=0;
  if(automatic)tickCount++;
  render(delta);schedule();
 };
 const goTo=next=>{
  if(timer!==null)clearTimeout(timer);timer=null;
  index=(next%slides.length+slides.length)%slides.length;imageIndex=0;render();schedule();
 };
 $('[data-feed-prev]')?.addEventListener('click',()=>move(-1),{signal:events.signal});
 $('[data-feed-next]')?.addEventListener('click',()=>move(1),{signal:events.signal});
 dots.forEach(dot=>dot.addEventListener('click',()=>goTo(Number(dot.dataset.feedDot)),{signal:events.signal}));
 viewport.addEventListener('pointerdown',event=>{
  if(event.pointerType==='mouse'&&event.button!==0)return;
  if(timer!==null)clearTimeout(timer);timer=null;
  down={id:event.pointerId,x:event.clientX,y:event.clientY};suppressClick=false;
  pressedHref=event.target.closest?.('.feed-slide-link')?.href||'';
  try{viewport.setPointerCapture(event.pointerId);}catch{}
 },{signal:events.signal});
 viewport.addEventListener('pointerup',event=>{
  if(!down||down.id!==event.pointerId)return;
  const dx=event.clientX-down.x,dy=event.clientY-down.y;down=null;
  if(Math.abs(dx)>=35&&Math.abs(dx)>Math.abs(dy)*1.15){suppressClick=true;pressedHref='';move(dx<0?-1:1);}else schedule();
 },{signal:events.signal});
 viewport.addEventListener('focusin',()=>{if(timer!==null)clearTimeout(timer);timer=null;},{signal:events.signal});
 viewport.addEventListener('focusout',()=>schedule(),{signal:events.signal});
 viewport.addEventListener('pointercancel',()=>{down=null;pressedHref='';schedule();},{signal:events.signal});
 viewport.addEventListener('click',event=>{
  if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();return;}
  const link=event.target.closest?.('.feed-slide-link');
  const href=link?.href||pressedHref;pressedHref='';
  if(!href)return;
  event.preventDefault();window.location.assign(href);
 },{capture:true,signal:events.signal});
 viewport.addEventListener('lostpointercapture',()=>{if(down){down=null;pressedHref='';schedule();}},{signal:events.signal});
 window.addEventListener('resize',()=>{render();schedule();},{signal:events.signal});
 await prepare();
 if(disposed||window.__colFeedController!==controller)return;
 track.removeAttribute('data-feed-validating');render();schedule();
}
function storyPlayerMarkup(item,className='',withControls=true){
 let url=String(item.video||'');const cls=className?' class="'+className+'"':'';
 const yt=url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
 if(yt)url='https://www.youtube-nocookie.com/embed/'+yt[1];
 const vm=url.match(/(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d+)/i);
 if(vm)url='https://player.vimeo.com/video/'+vm[1];
 if(/\.m3u8(?:[?#]|$)/i.test(url))return '<video'+cls+(withControls?' controls':'')+' data-hls-src="'+esc(url)+'" poster="'+esc(item.image||'')+'" muted playsinline preload="metadata"></video>';
 if(/\.(?:mp4|webm)(?:[?#]|$)/i.test(url))return '<video'+cls+(withControls?' controls':'')+' src="'+esc(url)+'" poster="'+esc(item.image||'')+'" muted playsinline preload="metadata"></video>';
 return '<iframe'+cls+' src="'+esc(url)+'" title="שלוחים סטורי" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe>';
}
function wireStoryHls(root=document){
 root.querySelectorAll('video[data-hls-src]:not([data-hls-ready])').forEach(video=>{
  const src=video.dataset.hlsSrc;video.dataset.hlsReady='1';
  if(video.canPlayType('application/vnd.apple.mpegurl'))video.src=src;
  else if(window.Hls&&window.Hls.isSupported()){const hls=new window.Hls();hls.loadSource(src);hls.attachMedia(video);video.__colHls=hls;}
 });
}
function storyWidgetMarkup(items){const episodes=(items||[]).filter(item=>item&&item.id!=null).sort((a,b)=>Number(b.number||0)-Number(a.number||0));return '<section class="sidebar-widget story-widget" id="storyWidget"><div class="story-widget-head"><strong>שלוחים story</strong><span>פרקים '+(episodes.length?esc(String(episodes[episodes.length-1].number||1))+'–'+esc(String(episodes[0].number||episodes.length)):'')+'</span></div><p class="story-series-counts"><span>טומסק <b>(11)</b></span><span>נובוסיבירסק <b>(10)</b></span><span>אומסק <b>(6)</b></span></p><div class="story-widget-controls"><button type="button" data-story-prev aria-label="הפרק הקודם">‹</button><span data-story-counter>1 / '+episodes.length+'</span><button type="button" data-story-next aria-label="הפרק הבא">›</button></div><div class="story-episode-rail" aria-label="פרקי שלוחים סטורי">'+episodes.map((item,index)=>'<a class="story-episode-thumb" data-story-episode="'+index+'" href="#/shluchim-story/'+encodeURIComponent(item.id)+'" aria-label="פרק '+esc(String(item.number||''))+'" style="box-sizing:border-box!important;flex:0 0 180px!important;width:180px!important;min-width:180px!important;max-width:180px!important"><img src="'+esc(item.image||'')+'" alt="" loading="'+(index<4?'eager':'lazy')+'"'+(index<4?' fetchpriority="high"':'')+' decoding="async" referrerpolicy="no-referrer" style="box-sizing:border-box!important;display:block!important;flex:0 0 180px!important;width:180px!important;min-width:180px!important;max-width:180px!important;height:112px!important;min-height:112px!important;max-height:112px!important;object-fit:cover!important"><strong>פרק '+esc(String(item.number||''))+'</strong></a>').join('')+'</div><button type="button" class="story-view-large" data-story-view-large>צפייה בגדול</button><a class="story-all" href="#/shluchim-story">לכל פרקי שלוחים סטורי ‹</a></section>';}
function openStoryModal(items,startIndex=0){const list=(items||[]).filter(item=>item&&(item.video||item.image));if(!list.length)return;let index=Math.max(0,Math.min(list.length-1,Number(startIndex)||0));document.querySelector('.story-modal')?.remove();const modal=document.createElement('div');modal.className='story-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','צפייה בפרק בגדול');modal.innerHTML='<button type="button" class="story-modal-close" aria-label="סגירה">×</button><div class="story-modal-counter"></div><button type="button" class="story-modal-prev" aria-label="הפרק הקודם">‹</button><div class="story-modal-player"></div><button type="button" class="story-modal-next" aria-label="הפרק הבא">›</button>';document.body.append(modal);const player=modal.querySelector('.story-modal-player'),counter=modal.querySelector('.story-modal-counter');const draw=()=>{const item=list[index];counter.textContent=(index+1)+' / '+list.length;player.innerHTML=storyPlayerMarkup(item,'',true);wireStoryHls(player);};const close=()=>{modal.remove();document.removeEventListener('keydown',keyHandler);};const move=delta=>{index=(index+delta+list.length)%list.length;draw();};const keyHandler=event=>{if(event.key==='Escape')close();if(event.key==='ArrowLeft')move(1);if(event.key==='ArrowRight')move(-1);};modal.querySelector('.story-modal-close').addEventListener('click',close);modal.querySelector('.story-modal-prev').addEventListener('click',()=>move(-1));modal.querySelector('.story-modal-next').addEventListener('click',()=>move(1));modal.addEventListener('click',event=>{if(event.target===modal)close();});document.addEventListener('keydown',keyHandler);draw();}
function wireStoryWidget(items){const root=$('#storyWidget');if(!root)return;const episodes=(items||[]).filter(item=>item&&item.id!=null).sort((a,b)=>Number(b.number||0)-Number(a.number||0)),counter=root.querySelector('[data-story-counter]');let index=0;const draw=(shouldScroll=false)=>{const cards=[...root.querySelectorAll('[data-story-episode]')];cards.forEach((card,i)=>card.classList.toggle('active',i===index));if(counter)counter.textContent=(index+1)+' / '+episodes.length;if(shouldScroll)cards[index]?.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});};const move=delta=>{index=(index+delta+episodes.length)%episodes.length;draw(true);};root.querySelector('[data-story-prev]')?.addEventListener('click',()=>move(-1));root.querySelector('[data-story-next]')?.addEventListener('click',()=>move(1));root.querySelectorAll('[data-story-episode]').forEach(card=>card.addEventListener('click',()=>{index=Number(card.dataset.storyEpisode)||0;draw();}));root.querySelector('[data-story-view-large]')?.addEventListener('click',()=>openStoryModal(episodes,index));draw();}

async function renderHome() {
  setActiveNav('#/');app.style.minHeight='';document.body.classList.add('home-loading-state');
  app.innerHTML = '<div class="home-cold-shell"><div class="home-cold-hero"><div class="home-cold-image"></div><div class="home-cold-copy"><i></i><i></i><i></i></div></div><div class="home-layout"><main class="home-main"><div class="grid">'+Array.from({length:6},()=>'<div class="home-cold-card"><div></div><i></i><i></i></div>').join('')+'</div></main><aside class="home-sidebar"><div class="home-cold-widget"></div>'+mazalShidduchMarkup([],true)+'</aside></div></div>';
  try {
    const cacheKey='col-home-latest-v2';
    let cachedLatest=null;
    try{cachedLatest=JSON.parse(localStorage.getItem(cacheKey)||'null');}catch{}
    const cachedFeedKey='col-home-feed-v1';
    let cachedFeed=null;try{cachedFeed=JSON.parse(localStorage.getItem(cachedFeedKey)||'null');}catch{}
    const latestPromise=api('/api/latest?page=1&fast=1&fresh='+Date.now());
    const feedPromise = api('/api/feed?page=1&fresh=1').catch(()=>cachedFeed||({items:[]}));
    const mazalPromise = api('/api/mazlat').catch(() => ({items:[]}));
    const eventsPromise = api('/api/events').catch(() => ({weddings:[],sections:[]}));
    const storyPromise = api('/api/shluchim-story').catch(() => ({items:[]}));
    const latest=cachedLatest?.items?.length?cachedLatest:await latestPromise;
    latestPromise.then(data=>{if(data?.items?.length)try{localStorage.setItem(cacheKey,JSON.stringify(data));}catch{}});
    const feed = await feedPromise;
    if(feed?.items?.length)try{localStorage.setItem(cachedFeedKey,JSON.stringify(feed));}catch{}
    const mazal={items:[]},events={weddings:[],sections:[]},storyData=await storyPromise;
    const items = (latest.items || []).filter((item) => item && item.id != null).sort((a, b) => newsTimestamp(b) - newsTimestamp(a));
    if (!items.length) { document.body.classList.remove('home-loading-state');app.innerHTML = errorHTML('אין כרגע כתבות זמינות מהמקור.'); return; }
    const hero = latest.hero && latest.hero.id != null ? latest.hero : items[0];
    const storyItems = (storyData.items || latest.shluchimStory || []).slice(0, 27).sort((a,b)=>Number(b.number||0)-Number(a.number||0));
    const story = storyItems[0];
    const mazalItems = (mazal.items || []).filter(item=>item.type==='shidduch'&&item.image);
    const weddings = (events.weddings || []).slice(0, 6);
    const sidebar = latest.sidebar || [];
    const widgetItems = (prefix) => sidebar.filter((item) => {const label=String(item.label||'');if(prefix==='הכי נצפים')return /^הכי נצפים:|^הכי נצפות:/.test(label);if(prefix==='סרטונים')return /^סרטונים אחרונים:|^וידאו אחרונים:/.test(label);if(prefix==='היום בהיסטוריה')return /היום בהיסטוריה|היום לפני/.test(label);return label.includes(prefix);});
    const mediaWidget = (title, list) => '<section class="sidebar-widget"><h3>' + title + '</h3>' +
      list.slice(0, title==='הכי נצפים'?9:9).map((item) => {
        const articleId = String(item.url || '').match(/\/news\/(\d+)/);
        const href = articleId ? '/article/' + articleId[1] : item.url;
        const sourceId=articleId?.[1]||String(item.id||'');
        const sourceItem=[...(latest.items||[]),...(feed.items||[])].find(candidate=>String(candidate.id||'')===sourceId);
        const thumbnail=String(item.image||item.thumbnail||item.img||item.photo||item.media?.image||item.article?.image||sourceItem?.image||'').trim();
        const mediaTitle=String(sourceItem?.title||item.title||item.label||'').replace(/^(?:הכי נצפים|הכי נצפות|סרטונים אחרונים|וידאו אחרונים|היום בהיסטוריה|היום לפני):\s*/, '');
        return '<a class="sidebar-media-link" data-sidebar-image-id="' + esc(sourceId) + '" href="' + esc(href) + '"' + (articleId ? '' : ' target="_blank" rel="noopener"') + '>' + (thumbnail ? '<img src="' + esc(thumbnail) + '" alt="" loading="eager" decoding="async" referrerpolicy="no-referrer">' : '') + '<span>' + esc(mediaTitle) + '</span></a>';
      }).join('') + (list.length ? '' : '') + '</section>';
    const storyWidget = storyWidgetMarkup(storyItems);
    const mazalWidget = mazalShidduchMarkup([],true); // Always paint real skeleton blocks on the first homepage render; replace after mazalPromise resolves.
    const eventRecords = weddings;
    const eventWidget = '<section class="sidebar-widget"><h3>לוח אירועים</h3>' +
      (eventRecords.length ? eventRecords.map((item) => '<article class="sidebar-event"><strong>' + esc(item.date || '') + '</strong><span>' + esc(item.couple || item.title || '') + '</span><small>' + esc(item.hall || item.text || '') + '</small></article>').join('') : '<p class="source-note">לא נמצאו אירועים קרובים במקור.</p>') + '<a href="#/diary">ללוח המלא ←</a></section>';
    const diarySections = (events.sections || []).slice(0, 3);
    const diaryWidget = '<section class="sidebar-widget"><h3>יומן חב״ד</h3>' +
      (diarySections.length ? diarySections.map((item) => '<article class="sidebar-diary"><strong>' + esc(item.title) + '</strong><p>' + esc(shortSidebarText(item.text, 140)) + '</p></article>').join('') : '<p class="source-note">אין כרגע פרטי יומן זמינים במקור.</p>') + '<a href="#/diary">לפתיחת היומן ←</a></section>';
    const excludedStoryText = /טומסק|קמינסקי|שלוחים\s*סטורי/i;
    const excludedHeroIds = new Set([hero.id, latest.hero && latest.hero.id, feed.hero && feed.hero.id].filter((id) => id != null).map(String));
    const isStoryDuplicate = (item) => story && (String(item.id) === String(story.id) || excludedStoryText.test([item.title,item.excerpt].join(' ')));
    const orderedFeed = (feed.items || []).filter((item) => item && item.id != null);
    const heroFeed = orderedFeed.slice(0,28);
    const carouselIds = new Set(heroFeed.map(item=>String(item.id)));
    let gridItems = orderedFeed.filter(item=>!carouselIds.has(String(item.id))).slice(0,20);
    if(gridItems.length<20){
      const gridIds=new Set(gridItems.map(item=>String(item.id)));
      for(const item of items){if(gridItems.length>=20)break;if(item?.id!=null&&!excludedHeroIds.has(String(item.id))&&!isStoryDuplicate(item)&&!carouselIds.has(String(item.id))&&!gridIds.has(String(item.id))){gridItems.push(item);gridIds.add(String(item.id));}}
    }
    const mazalWidgetRenderedAt=performance.now();
    document.body.classList.remove('home-loading-state');app.style.minHeight='';app.innerHTML =
      feedCarouselMarkup(heroFeed) +
      '<section class="home-hero" aria-label="כתבה אחרונה">' + (hero.image ? '<a class="home-hero-image" href="/article/' + hero.id + '"><img src="' + esc(hero.image) + '" alt="" fetchpriority="high" referrerpolicy="no-referrer"></a>' : '') +
      '<div class="home-hero-copy"><h1><a href="/article/' + hero.id + '">' + esc(clipTitleAtWord(hero.title,88)) + '</a></h1>' +
      (hero.excerpt ? '<p>' + esc(clipText(hero.excerpt, 250)) + '</p>' : '') + '<a class="hero-read" href="/article/' + hero.id + '">לכתבה המלאה ←</a><button class="share-btn native-share hero-share" type="button" data-share-id="'+hero.id+'">שיתוף</button></div></section>' +
      '<div class="home-layout"><main class="home-main"><div class="section-head"><h2>כל החדשות</h2></div><div class="grid" id="homeGrid">' + gridItems.map(cardHTML).join('') + '</div><div class="load-more-wrap"><button class="btn" id="loadMore">טען עוד</button></div></main>' +
      '<aside class="home-sidebar" aria-label="תוכן נוסף">' + storyWidget + mazalWidget +
      '<section class="sidebar-widget sidebar-zmanim-widget"><h3>זמני היום</h3><div id="sidebarZmanim">' + sidebarZmanimMarkup() + '</div><a href="#/zmanim">לכל זמני היום ←</a></section>' +
      eventWidget + diaryWidget +
      mediaWidget('הכי נצפים', widgetItems('הכי נצפים')) +
      mediaWidget('סרטונים אחרונים', widgetItems('סרטונים')) +
      mediaWidget('היום בהיסטוריה', widgetItems('היום בהיסטוריה')) + '</aside></div>';
    document.querySelector('.hero-share')?.addEventListener('click',()=>shareCurrentArticle(hero.id,hero.title));
    const heroImage=document.querySelector('.home-hero-image img');if(heroImage){const markHeroLoaded=()=>heroImage.parentElement?.classList.add('is-loaded');if(heroImage.complete&&heroImage.naturalWidth)markHeroLoaded();else heroImage.addEventListener('load',markHeroLoaded,{once:true});}
    wireFeedCarousel(heroFeed);
    wireStoryWidget(storyItems);
     wireMazalShidduch(mazalItems);
    wireSidebarZmanim();
    // Secondary panels load after the first screen is interactive.
    mazalPromise.then(async(data)=>{
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,1100-(performance.now()-mazalWidgetRenderedAt))));
      const section=[...document.querySelectorAll('.home-sidebar .sidebar-widget')].find((node)=>node.querySelector('h3')?.textContent.trim()==='מזל טוב');
      if(!section)return;
      const list=(data.items||[]).filter(item=>item.type==='shidduch'&&item.image);
      const all=(data.items||[]).filter(item=>item.text&&item.text.length>24&&!item.text.includes('@media')&&!item.text.includes('ראשי רדיו'));section.outerHTML=mazalShidduchMarkup(list,false,{total:all.length,withImage:all.filter(item=>item.image).length});wireMazalShidduch(list);
    });
    eventsPromise.then((data)=>{
      const sections=[...document.querySelectorAll('.home-sidebar .sidebar-widget')];
      const eventSection=sections.find((node)=>node.querySelector('h3')?.textContent.trim()==='לוח אירועים');
      const diarySection=sections.find((node)=>node.querySelector('h3')?.textContent.trim()==='יומן חב״ד');
      const weddings=(data.weddings||[]).slice(0,6), diary=(data.sections||[]).slice(0,3);
      const eventRecords=weddings;
      if(eventSection)eventSection.innerHTML='<h3>לוח אירועים</h3>'+(eventRecords.length?eventRecords.map((item)=>'<article class="sidebar-event"><strong>'+esc(item.date||'')+'</strong><span>'+esc(item.couple||item.title||'')+'</span><small>'+esc(item.hall||item.text||'')+'</small></article>').join(''):'<p class="source-note">לא נמצאו אירועים קרובים במקור.</p>')+'<a href="#/diary">ללוח המלא ←</a>';
      if(diarySection)diarySection.innerHTML='<h3>יומן חב״ד</h3>'+(diary.length?diary.map((item)=>'<article class="sidebar-diary"><strong>'+esc(item.title)+'</strong><p>'+esc(shortSidebarText(item.text,140))+'</p></article>').join(''):'<p class="source-note">אין כרגע פרטי יומן זמינים במקור.</p>')+'<a href="#/diary">לפתיחת היומן ←</a>';
    });


    const known = new Set([...items, ...(feed.items || [])].map((item) => String(item.id)));
    let latestPage=1,feedPage=3,loadingMore=false,noMorePages=false;
    $('#loadMore')?.addEventListener('click',async event=>{
      const button=event.currentTarget;
      if(loadingMore||noMorePages)return;
      loadingMore=true;button.disabled=true;button.textContent='טוען…';
      try{
        let candidates=[];
        try{const latestNext=await api('/api/latest?page='+(latestPage+1));latestPage++;candidates=latestNext.items||[];}catch{}
        let unique=candidates.filter(item=>item&&item.id!=null&&!known.has(String(item.id)));
        if(!unique.length){
          const feedNext=await api('/api/feed?page='+(feedPage+1));feedPage++;candidates=feedNext.items||[];
          unique=candidates.filter(item=>item&&item.id!=null&&!known.has(String(item.id)));
        }
        unique.sort((a,b)=>newsTimestamp(b)-newsTimestamp(a)).forEach(item=>known.add(String(item.id)));
        if(unique.length){$('#homeGrid')?.insertAdjacentHTML('beforeend',unique.map(cardHTML).join(''));observeReveals();}
        noMorePages=!unique.length;
        if(noMorePages)button.closest('.load-more-wrap')?.remove();
      }catch(err){toast(err.message);}
      finally{loadingMore=false;if(button.isConnected){button.disabled=false;button.textContent='טען עוד';}}
    });
    observeReveals();
  } catch (err) { document.body.classList.remove('home-loading-state');app.style.minHeight='';app.innerHTML = errorHTML(err.message); }
}

async function renderFeed(){
 setActiveNav('#/feed');
 app.style.minHeight='';
 let cached=null;try{cached=JSON.parse(localStorage.getItem('col-feed-page1-v1')||localStorage.getItem('col-home-feed-v1')||'null');}catch{}
 const cachedItems=(cached?.items||[]).filter(item=>item&&item.id!=null&&String(item.id)!=='184637').slice(0,28);
 app.innerHTML='<div class="feed-page"><div class="section-head"><h1>הפיד</h1><span>חדשות »</span></div><div class="feed-news-list" id="feedNewsGrid">'+cachedItems.map(feedPageCardHTML).join('')+'</div><div id="feedMoreSentinel" class="feed-more-sentinel">'+(cachedItems.length?'':'')+'</div></div>';
 try{
  const first=await api('/api/feed?page=1&fresh=1').catch(()=>cached||({items:[],hasMore:false}));
  let items=(first.items||[]).filter(item=>item&&item.id!=null&&String(item.id)!=='184637').slice(0,28),usingFeed=items.length>0;
  if(items.length){try{localStorage.setItem('col-feed-page1-v1',JSON.stringify(first));}catch{}}
  const known=new Set(items.map(item=>String(item.id)));
  const feedGrid=$('#feedNewsGrid');
  if(feedGrid)feedGrid.innerHTML=items.map(feedPageCardHTML).join('');
  const sentinelNode=$('#feedMoreSentinel');if(sentinelNode)sentinelNode.textContent='טוען עוד כתבות…';
  if(!items.length){$('#feedNewsGrid')?.insertAdjacentHTML('beforeend','<div class="state">לא נמצאו פריטי פיד כרגע.</div>');}
  let page=1,loading=false,done=Boolean(usingFeed&&!first.hasMore);
  const loadMore=async()=>{
   if(loading||done)return;
   loading=true;page++;
   try{
    const next=usingFeed?await api('/api/feed?page='+page):await api('/api/latest?page='+page);
    const unique=(next.items||[]).filter(item=>item&&item.id!=null&&!known.has(String(item.id)));
    unique.forEach(item=>known.add(String(item.id)));
    if(unique.length)$('#feedNewsGrid')?.insertAdjacentHTML('beforeend',unique.map(feedPageCardHTML).join(''));
    if(!unique.length||!next.hasMore){done=true;$('#feedMoreSentinel')?.remove();}
   }catch(err){toast(err.message);done=true;$('#feedMoreSentinel')?.remove();}
   finally{loading=false;}
  };
  $('#feedMoreSentinel')?.remove();
 }catch(err){app.style.minHeight='';app.innerHTML=errorHTML(err.message);}
}


/* ---------- category page ---------- */
async function renderCategory(id) {
  const cat = CATEGORIES.find((c) => c.id === Number(id));
  const name = cat ? cat.name : `מדור ${id}`;
  setActiveNav(`#/category/${id}`);
  app.innerHTML = `<div class="page-head"><h1>${esc(name)}</h1><p>טוען כתבות…</p></div>` + skeletonHTML(8);
  try {
    const data=await api(`/api/category?id=${id}&fast=1`);
    app.innerHTML = `
      <div class="page-head"><h1>${esc(data.name)} <span class="count">${data.count} כתבות</span></h1>
      <p>מתוך col.org.il — <a href="${esc(data.source)}" target="_blank" rel="noopener" style="color:var(--red);font-weight:700">col.org.il ←</a></p></div>
      <div class="grid category-grid" id="catGrid">${data.items.map(cardHTML).join('')}</div>
      ${data.items.length >= 12 ? `<div class="load-more-wrap"><button class="btn" id="catMore">טען עוד</button></div>` : (!data.items.length ? '<div class="state">' + (data.stale ? 'הפיד המקורי של המדור לא עודכן לאחרונה. לא מוצגות כאן כתבות ישנות.' + (data.lastUpdated ? ' עדכון אחרון: ' + esc(hebrewDate(data.lastUpdated)) : '') : 'אין כתבות במדור זה כרגע.') + '</div>' : '')}`;
    observeReveals();
    const more = $('#catMore');
    if (more) {
      let page = 1; const known = new Set(data.items.map((it) => String(it.id)));
      more.addEventListener('click', async (e) => {
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'טוען…';
        try {
          const next = await api(`/api/category?id=${id}&page=${page + 1}`);
          page += 1;
          const unique = next.items.filter((it) => !known.has(String(it.id))); unique.forEach((it) => known.add(String(it.id)));
          if (unique.length) $('#catGrid').insertAdjacentHTML('beforeend', unique.map((it, i) => cardHTML(it, i)).join(''));
          const count=$('.page-head .count'); if(count)count.textContent=known.size+' כתבות';
          observeReveals();
          if (!unique.length || !next.items.length) btn.remove();
        } catch (err) { toast('לא הצלחנו לטעון עוד: ' + err.message); }
        if(btn.isConnected){btn.disabled = false; btn.textContent = 'טען עוד';}
      });
    }
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

async function renderSection(id) {
  const section=SECTIONS.find(x=>x.id===Number(id)),name=section?section.name:'מדור';
  setActiveNav(`#/section/${id}`);
  app.innerHTML=`<div class="page-head"><h1>${esc(name)}</h1><p>טוען כתבות…</p></div>`+skeletonHTML(8);
  try{
    const data=await api(`/api/section?id=${id}&page=1`);
    app.innerHTML=`<div class="page-head"><h1>${esc(data.name)} <span class="count">${data.count} כתבות</span></h1><p>מתוך col.org.il — <a href="${esc(data.source)}" target="_blank" rel="noopener">col.org.il ←</a></p></div><div class="grid category-grid" id="sectionGrid">${data.items.map(cardHTML).join('')}</div>${data.hasMore?'<div class="load-more-wrap"><button class="btn" id="sectionMore">טען עוד</button></div>':''}`;
    observeReveals();const more=$('#sectionMore');if(more){let page=1;const known=new Set(data.items.map(x=>String(x.id)));more.addEventListener('click',async e=>{const btn=e.currentTarget;btn.disabled=true;btn.textContent='טוען…';try{const next=await api(`/api/section?id=${id}&page=${page+1}`);page++;const unique=(next.items||[]).filter(x=>!known.has(String(x.id)));unique.forEach(x=>known.add(String(x.id)));if(unique.length)$('#sectionGrid').insertAdjacentHTML('beforeend',unique.map(cardHTML).join(''));if(!unique.length||!next.hasMore)btn.remove();}catch(err){toast(err.message);}if(btn.isConnected){btn.disabled=false;btn.textContent='טען עוד';}});}
  }catch(err){app.innerHTML=errorHTML(err.message);}
}

/* ---------- article page ---------- */
async function renderArticle(id) {
  setActiveNav('');
  app.innerHTML = `<div class="article-wrap"><div class="spin" style="margin-top:80px"></div><p class="state">טוען כתבה…</p></div>`;
  window.scrollTo({ top: 0 });
  try {
    const a = await api(`/api/article?id=${id}`);
    const related = Array.isArray(a.related) ? a.related.filter(item => String(item.id) !== String(a.id)).slice(0, 4) : [];
    app.innerHTML = `
    <article class="article-wrap">
      ${a.image ? `<figure class="article-hero"><img src="${esc(a.image)}" alt="${esc(a.title)}" referrerpolicy="no-referrer"><figcaption>${a.caption?esc(a.caption)+' · ':''}התוכן והתמונה: col.org.il</figcaption></figure>` : ''}
      <header class="article-head">
        ${a.tag ? `<span class="tag-chip">מדור: ${esc(a.tag)}</span>` : ''}
        <div class="article-title-row"><h1>${esc(a.title)}</h1><button class="share-btn article-share-icon" id="shareArticle" type="button" data-share-id="${esc(String(a.id ?? ''))}" data-share-title="${esc(a.title||'')}" aria-label="שיתוף כתבה" title="שיתוף כתבה">${IC.share}</button></div>
        <div class="article-meta">${a.author?`<span>מאת: ${esc(a.author)}</span>`:'' }${a.datePublished ? `<span>${IC.clock} ${hebrewDate(a.datePublished)}</span>` : ''}</div>
      </header>
      ${a.excerpt && !(a.bodyHtml || '').includes(a.excerpt) ? `<p class="lead">${esc(a.excerpt)}</p>` : ''}
      ${a.video ? (/\.(?:mp4|webm)(?:\?|$)/i.test(a.video) ? '<video class="article-video" controls preload="metadata" src="'+esc(a.video)+'">'+(a.media?.find(m=>m.type==='subtitle')?'<track kind="subtitles" srclang="he" label="עברית" src="'+esc(a.media.find(m=>m.type==='subtitle').url)+'" default>':'')+'</video>' : '<div class="video-wrap"><iframe src="'+esc(a.video)+'" title="וידאו" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe></div>') : ''}
      ${a.media?.filter(m=>(m.type==='video'&&m.url!==a.video)||(m.type==='audio'&&m.url!==a.audio)).map(m=>m.type==='video'?'<video class="article-video" controls preload="metadata" src="'+esc(m.url)+'"></video>':'<audio class="article-audio" controls preload="none" src="'+esc(m.url)+'"></audio>').join('') || ''}
      ${a.audioEmbed ? `<div class="audio-embed"><iframe src="${esc(a.audioEmbed)}" title="נגן שמע" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe></div>` : ''}
      ${a.audio ? `<audio class="article-audio" controls preload="none" src="${esc(a.audio)}"></audio>` : ''}
      ${a.gallery?.length ? '<div class="article-gallery">'+a.gallery.map(src=>'<img src="'+esc(src)+'" alt="" loading="lazy" referrerpolicy="no-referrer">').join('')+'</div>' : ''}
      ${a.media?.filter(m=>m.type==='pdf').map(m=>'<a class="article-pdf" href="'+esc(m.url)+'" target="_blank" rel="noopener">📄 '+esc(m.title||'פתיחת מסמך PDF')+'</a>').join('') || ''}
      <div class="article-body">${a.bodyHtml || ''}</div>
      ${a.series?.length ? '<section class="article-series"><h2>'+esc(a.seriesTitle||'פרקי הסדרה')+' — '+a.series.length+' פרקים</h2><div class="article-series-carousel" style="display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center;width:100%;min-width:0;overflow:hidden"><button type="button" class="article-series-arrow article-series-next" aria-label="הפרקים הבאים">‹</button><div class="article-series-rail" style="display:flex!important;flex:1 1 0!important;flex-direction:row!important;flex-wrap:nowrap!important;gap:12px;min-width:0;width:0;overflow-x:auto!important;overflow-y:hidden!important;scroll-snap-type:x mandatory;direction:rtl;-webkit-overflow-scrolling:touch">'+a.series.map(item=>'<a class="article-series-item" style="display:flex!important;flex:0 0 180px!important;width:180px!important;min-width:180px!important;max-width:180px!important;flex-direction:column!important" href="'+esc(item.url)+'"><img style="display:block!important;width:180px!important;height:112px!important;object-fit:cover!important" src="'+esc(item.image||'')+'" alt="" loading="lazy" referrerpolicy="no-referrer"><strong>'+esc(item.title||('פרק '+item.number))+'</strong></a>').join('')+'</div><button type="button" class="article-series-arrow article-series-prev" aria-label="הפרקים הקודמים">›</button></div>'+(a.previousSeries?.length?'<p class="article-series-previous"><strong>סדרות קודמות:</strong> '+a.previousSeries.map(item=>'<a href="'+esc(item.url)+'">'+esc(item.title)+(item.count?' ('+item.count+')':'')+'</a>').join(' · ')+'</p>':'')+'</section>' : ''}
      <nav class="article-utility-links" aria-label="קישורי כתבה">
        <a class="article-source-link" target="_blank" rel="noopener" href="${esc(a.url)}">מקור: col.org.il ${IC.external}</a>
        <a class="article-back-link" href="#/">חזרה לכל החדשות ←</a>
      </nav>
    </article>
    <div id="relatedWrap">${related.length ? `
      <div class="section-head"><h2>עוד חדשות</h2></div>
      <div class="grid related-news-grid">${related.map(cardHTML).join('')}</div>` : ''}</div>`;
    observeReveals();
    const episodeRail=$('.article-series-rail');
    $('.article-series-next')?.addEventListener('click',()=>episodeRail?.scrollBy({left:episodeRail.clientWidth*.8,behavior:'smooth'}));
    $('.article-series-prev')?.addEventListener('click',()=>episodeRail?.scrollBy({left:-episodeRail.clientWidth*.8,behavior:'smooth'}));
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

async function renderPodcast() {
  setActiveNav('#/podcast');
  app.innerHTML = '<section class="page-head"><h1>פודקאסט COL</h1><p>פרקים והקלטות מתוך התוכן המקורי של COL.</p></section>' + skeletonHTML(4);
  try {
    const data = await api('/api/podcast');
    const items = data.items || [];
    if (!items.length) {
      app.innerHTML = '<section class="page-head"><h1>פודקאסט COL</h1></section><div class="state">לא נמצאו כרגע פרקי פודקאסט זמינים בפיד המקור.</div>';
      return;
    }
    app.innerHTML = '<section class="page-head"><h1>פודקאסט COL</h1><p>' + items.length + ' פרקים מתוך הפיד המקורי.</p></section><div class="podcast-list">' + items.map((item) => {
      const videoPlayer = item.video ? (/\.(?:mp4|webm)(?:\?|$)/i.test(item.video) ? '<video class="article-video" controls preload="metadata" src="' + esc(item.video) + '"></video>' : '<div class="video-wrap"><iframe src="' + esc(item.video) + '" title="' + esc(item.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe></div>') : '';
      const spotifyPlayer = item.audioEmbed ? '<div class="audio-embed"><iframe src="' + esc(item.audioEmbed) + '" title="נגן שמע" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe></div>' : '';
      const audioPlayer = item.audio ? '<audio controls preload="metadata" src="' + esc(item.audio) + '"></audio>' : '';
      const player = audioPlayer || spotifyPlayer || videoPlayer || '<a class="podcast-source-link" href="/article/' + item.id + '">לפתיחת הפרק באתר COL ←</a>';
      const fallbackPlayer = audioPlayer && (spotifyPlayer || videoPlayer) ? '<div class="podcast-fallback" hidden>' + (spotifyPlayer || videoPlayer) + '</div>' : '';
      return '<article class="podcast-card">' + (item.image ? '<img src="' + esc(item.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') + '<div><span class="tag-chip">' + esc(item.series) + '</span><h2>' + esc(item.title) + '</h2>' + (item.excerpt ? '<p>' + esc(clipText(item.excerpt, 220)) + '</p>' : '') + player + fallbackPlayer + '<a href="' + '/article/' + item.id + '">לפרק המלא באתר ←</a></div></article>';
    }).join('') + '</div>';
    document.querySelectorAll('.podcast-card audio').forEach((audio) => {
      const removeBroken = () => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
          const card=audio.closest('.podcast-card');
          audio.remove();
          const fallback=card?.querySelector('.podcast-fallback');
          if(fallback)fallback.hidden=false;
        }
      };
      audio.addEventListener('error', removeBroken, { once: true });
      audio.addEventListener('loadedmetadata', removeBroken, { once: true });
    });
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- search ---------- */
async function renderSearch(q) {
  setActiveNav('');
  app.innerHTML = `<div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}”</h1><p>מחפש בכל ארכיון החדשות…</p></div>` + skeletonHTML(4);
  try {
    let page=1;const seen=new Set();
    const data=await api(`/api/search/news?q=${encodeURIComponent(q)}&page=1`),items=data.items||[];
    app.innerHTML=`<div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}” <span class="count">${data.total||items.length} נמצאו</span></h1><p>תוצאות מכל ארכיון COL, לפי תאריך.</p></div><div class="grid" id="searchGrid">${items.map(cardHTML).join('')}</div>${data.hasMore?'<div class="load-more-wrap"><button class="btn" id="searchMore">טען עוד</button></div>':''}`;
    items.forEach(x=>seen.add(String(x.id)));observeReveals();
    const more=$('#searchMore');if(more)more.addEventListener('click',async(e)=>{const btn=e.currentTarget;btn.disabled=true;btn.textContent='טוען…';try{const next=await api(`/api/search/news?q=${encodeURIComponent(q)}&page=${page+1}`);page+=1;const unique=(next.items||[]).filter(x=>!seen.has(String(x.id)));unique.forEach(x=>seen.add(String(x.id)));if(unique.length)$('#searchGrid').insertAdjacentHTML('beforeend',unique.map(cardHTML).join(''));observeReveals();if(!next.hasMore||!unique.length)btn.remove();}catch(err){toast(err.message);}if(btn.isConnected){btn.disabled=false;btn.textContent='טען עוד';}});
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- router ---------- */

/* ---------- original COL widgets ---------- */
const ZMAN_CITIES = [
{name:'ירושלים',lat:31.778,lon:35.235,tz:'Asia/Jerusalem'},{name:'כפר חב״ד',lat:31.989,lon:34.851,tz:'Asia/Jerusalem'},{name:'קרית מלאכי',lat:31.729,lon:34.745,tz:'Asia/Jerusalem'},
{name:'צפת',lat:32.964,lon:35.496,tz:'Asia/Jerusalem'},{name:'חיפה',lat:32.794,lon:34.989,tz:'Asia/Jerusalem'},{name:'באר שבע',lat:31.252,lon:34.791,tz:'Asia/Jerusalem'},
{name:'תל אביב',lat:32.085,lon:34.782,tz:'Asia/Jerusalem'},{name:'ברוקלין',lat:40.678,lon:-73.944,tz:'America/New_York'},{name:'מיאמי',lat:25.762,lon:-80.192,tz:'America/New_York'},
{name:'פריז',lat:48.857,lon:2.352,tz:'Europe/Paris'},{name:'מוסקבה',lat:55.756,lon:37.617,tz:'Europe/Moscow'},{name:'לוס אנג׳לס',lat:34.052,lon:-118.244,tz:'America/Los_Angeles'},
{name:'מלבורן',lat:-37.814,lon:144.963,tz:'Australia/Melbourne'},{name:'מילאנו',lat:45.464,lon:9.19,tz:'Europe/Rome'},{name:'בואנוס איירס',lat:-34.604,lon:-58.382,tz:'America/Argentina/Buenos_Aires'},
{name:'קייב',lat:50.45,lon:30.523,tz:'Europe/Kyiv'},{name:'יוהנסבורג',lat:-26.204,lon:28.047,tz:'Africa/Johannesburg'},{name:'לונדון',lat:51.507,lon:-0.128,tz:'Europe/London'},
{name:'מונטריאול',lat:45.502,lon:-73.567,tz:'America/Toronto'},{name:'אנטוורפן',lat:51.219,lon:4.402,tz:'Europe/Brussels'}
];
const ZMAN_ROWS = [['עלות השחר','Alos16Point1Degrees'],['טלית ותפילין','Misheyakir11Point5Degrees'],['הנץ החמה','Sunrise'],['סוף זמן קריאת שמע (מג״א)','SofZmanShmaMGA72Minutes'],['סוף זמן קריאת שמע (גר״א)','SofZmanShmaGRA'],['סוף זמן תפילה (מג״א)','SofZmanTfilaMGA72Minutes'],['סוף זמן תפילה (גר״א)','SofZmanTfilaGRA'],['חצות היום','Chatzos'],['מנחה גדולה','MinchaGedola'],['מנחה קטנה','MinchaKetana'],['פלג המנחה','PlagHamincha'],['שקיעת החמה','Sunset'],['צאת הכוכבים','TzaisGeonim8Point5Degrees']];
function sidebarZmanimMarkup() {
 return '<div class="sidebar-zmanim-place" id="sidebarZmanimPlace"></div><div class="sidebar-zmanim-controls"><label>עיר<select id="homeZmanCity">'+ZMAN_CITIES.map(c=>'<option value="'+esc(c.name)+'">'+esc(c.name)+'</option>').join('')+'</select></label><div class="zmanim-tabs"><button type="button" class="active" data-home-zman-day="0">היום</button><button type="button" data-home-zman-day="1">מחר</button></div></div><div id="homeZmanDate" class="sidebar-zmanim-date"></div><div id="homeZmanResult" class="sidebar-zmanim-grid"></div>';
}
function wireSidebarZmanim(){
 const select=$('#homeZmanCity'),result=$('#homeZmanResult');if(!select||!result)return;let city=cityByName(select.value),offset=0;
 const draw=()=>{const date=dateInZone(city.tz,offset),nowLabel=new Intl.DateTimeFormat('he-IL',{timeZone:city.tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()),zoneLabel=new Intl.DateTimeFormat('en',{timeZone:city.tz,timeZoneName:'short'}).formatToParts(new Date()).find(x=>x.type==='timeZoneName')?.value||'';$('#sidebarZmanimPlace').textContent=city.name+' · '+nowLabel+' · '+(zoneLabel.includes('GMT+2')||zoneLabel.includes('UTC+2')?'שעון חורף':'שעון קיץ');$('#homeZmanDate').textContent=hebrewDate(date);if(!window.KosherZmanim?.getZmanimJson){result.textContent='ספריית זמני היום לא נטענה.';return;}
 try{const get=day=>window.KosherZmanim.getZmanimJson({date:day,timeZoneId:city.tz,locationName:city.name,latitude:city.lat,longitude:city.lon,elevation:0,complexZmanim:true}),data=get(date),times=data.Zmanim||data.BasicZmanim||{},rows=[['הנץ החמה','Sunrise'],['שקיעה','Sunset'],['צאת הכוכבים','TzaisGeonim8Point5Degrees']];result.innerHTML=rows.map(r=>'<div><span>'+r[0]+'</span><strong>'+zmanTime(times[r[1]],city.tz)+'</strong></div>').join('');const day=date.getDay(),toFriday=day===5?0:(5-day+7)%7,shabbatDate=dateInZone(city.tz,offset+toFriday),shabbat=get(shabbatDate),st=shabbat.Zmanim||shabbat.BasicZmanim||{};result.insertAdjacentHTML('beforeend','<div class="sidebar-shabbat"><strong>השבת הקרובה</strong><span>הדלקת נרות · '+zmanTime(st.CandleLighting,city.tz)+'</span><span>צאת השבת · '+zmanTime(st.TzaisGeonim8Point5Degrees||st.Tzais,city.tz)+'</span></div>');}catch{result.textContent='לא ניתן לחשב זמני יום למיקום זה.';}};
 select.addEventListener('change',()=>{city=cityByName(select.value);draw();});
 document.querySelectorAll('[data-home-zman-day]').forEach(b=>b.addEventListener('click',()=>{offset=Number(b.dataset.homeZmanDay);document.querySelectorAll('[data-home-zman-day]').forEach(x=>x.classList.toggle('active',x===b));draw();}));draw();
}

function cityByName(name){return ZMAN_CITIES.find(c=>c.name===name)||ZMAN_CITIES[0];}
function dateInZone(zone,offset){const p=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const g=k=>p.find(x=>x.type===k)?.value;const d=new Date(g('year')+'-'+g('month')+'-'+g('day')+'T12:00:00');d.setDate(d.getDate()+offset);return d;}
function zmanTime(value,zone){if(!value||value==='N/A')return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('he-IL',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);}
async function renderZmanim(){
 setActiveNav('#/zmanim');window.scrollTo({top:0});
 app.innerHTML='<section class="page-head"><h1>זמני היום</h1><p>חישוב מקומי בדפדפן לפי מיקום ותאריך.</p></section><section class="zmanim-panel"><div class="zmanim-controls"><label>מיקום<select id="zmanCity">'+ZMAN_CITIES.map(c=>'<option value="'+esc(c.name)+'">'+esc(c.name)+'</option>').join('')+'</select></label><button class="btn ghost" id="useLocation">לפי המיקום שלי</button></div><div class="zmanim-tabs"><button class="active" data-day="0">היום</button><button data-day="1">מחר</button></div><div id="zmanimDate" class="zmanim-date"></div><div id="zmanimResult" class="zmanim-grid"></div><p class="zmanim-disclaimer">הזמנים מחושבים באמצעות KosherZmanim בדפדפן בלבד. יש לוודא זמני שבת וחג מול לוח מוסמך.</p></section>';
 let city=ZMAN_CITIES[0],offset=0;
 const calculate=()=>{
  const result=$('#zmanimResult'),date=dateInZone(city.tz,offset);
  $('#zmanimDate').textContent=hebrewDate(date)+' · '+city.name;
  if(!window.KosherZmanim?.getZmanimJson){result.innerHTML='<div class="state">ספריית חישוב הזמנים לא נטענה. בדקו חיבור לאינטרנט ונסו לרענן.</div>';return;}
  try{
   const data=window.KosherZmanim.getZmanimJson({date,timeZoneId:city.tz,locationName:city.name,latitude:city.lat,longitude:city.lon,elevation:0,complexZmanim:true});
   const times=data.Zmanim||data.BasicZmanim||{};
   result.innerHTML=ZMAN_ROWS.map(r=>'<div class="zman-card"><span>'+r[0]+'</span><strong>'+zmanTime(times[r[1]],city.tz)+'</strong></div>').join('');
    const sunrise=new Date(times.Sunrise),sunset=new Date(times.Sunset);if(!Number.isNaN(sunrise.getTime())&&!Number.isNaN(sunset.getTime())){const shaah=Math.round((sunset-sunrise)/12/60000);result.insertAdjacentHTML('beforeend','<div class="zman-card"><span>שעה זמנית</span><strong>'+shaah+' דקות</strong></div>');}
   const day=new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:city.tz}).format(date);
   if(day==='Friday')result.insertAdjacentHTML('beforeend','<div class="shabbat-times"><strong>זמני שבת</strong><span>הדלקת נרות: '+zmanTime(times.CandleLighting,city.tz)+'</span><span>כניסת שבת: '+zmanTime(times.Sunset,city.tz)+'</span></div>');else if(day==='Saturday')result.insertAdjacentHTML('beforeend','<div class="shabbat-times"><strong>צאת השבת</strong><span>הבדלה: '+zmanTime(times.TzaisGeonim8Point5Degrees||times.Tzais,city.tz)+'</span><span>רבינו תם: '+zmanTime(times.Tzais72Minutes||times.Tzais72||times.Tzais,city.tz)+'</span></div>');
  }catch(err){console.error('KosherZmanim failed:',err);result.innerHTML='<div class="state">לא הצלחנו לחשב את הזמנים למיקום הזה.</div>';}
 };
 $('#zmanCity').addEventListener('change',e=>{city=cityByName(e.target.value);calculate();});
 document.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>{offset=Number(b.dataset.day);document.querySelectorAll('[data-day]').forEach(x=>x.classList.toggle('active',x===b));calculate();}));
 $('#useLocation').addEventListener('click',()=>{const btn=$('#useLocation');if(!navigator.geolocation){toast('הדפדפן אינו תומך בזיהוי מיקום');return;}btn.disabled=true;btn.textContent='מאתר…';navigator.geolocation.getCurrentPosition(pos=>{city={name:'המיקום שלי',lat:pos.coords.latitude,lon:pos.coords.longitude,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Jerusalem'};calculate();btn.disabled=false;btn.textContent='לפי המיקום שלי';},()=>{toast('לא ניתן לקבל מיקום. אפשר לבחור עיר מהרשימה.');btn.disabled=false;btn.textContent='לפי המיקום שלי';},{timeout:10000,maximumAge:300000});});
 calculate();
}
async function renderMazalTov(){
 setActiveNav('#/mazal-tov');const mazalLoadingStarted=performance.now();app.innerHTML='<section class="page-head"><h1>מזל טוב</h1><p>טוען שמחות…</p></section><div class="mazal-loading-grid" role="status" aria-label="טוען שמחות">'+Array.from({length:6},()=>'<div class="skel mazal-skeleton-card" aria-hidden="true"><div class="sk-img shimmer"></div><div class="sk-line shimmer" style="width:72%"></div><div class="sk-line shimmer" style="width:88%"></div><div class="sk-line shimmer" style="width:48%"></div></div>').join('')+'</div>';
 try{
  const data=await api('/api/mazlat');await new Promise(resolve=>setTimeout(resolve,Math.max(0,900-(performance.now()-mazalLoadingStarted))));const items=(data.items||[]).filter(x=>x.text&&x.text.length>24&&!x.text.includes('@media')&&!x.text.includes('ראשי רדיו')),cities=[...new Set(items.map(x=>x.city).filter(Boolean))].sort();
  app.innerHTML='<section class="page-head"><h1>מזל טוב <span class="count" id="mazalCount">'+items.length+' ברכות · '+items.filter(x=>x.image).length+' עם תמונה</span></h1><p>שמחות אנ״ש ועדכונים מהקהילות.</p></section><div class="widget-toolbar"><label>סינון לפי עיר<select id="mazalCity"><option value="">כל הערים</option>'+cities.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><div class="widget-tabs"><button class="active" data-type="all">הכל</button><button data-type="shidduch">בקשרי שידוכין</button><button data-type="born">נולדו</button></div></div><div class="mazal-grid" id="mazalGrid"></div><div class="load-more-wrap"><button class="btn" id="mazalMore" hidden>טען עוד</button></div><div class="state" id="mazalEmpty" hidden>לא נמצאו שמחות בסינון שבחרתם.</div><p class="source-note">המידע מוצג עם קישור למקור באתר COL.</p>';
  let type='all',limit=20;const draw=()=>{const city=$('#mazalCity').value,visible=items.filter(x=>(type==='all'||x.type===type)&&(!city||x.city===city));$('#mazalGrid').innerHTML=visible.slice(0,limit).map((x,index)=>'<article class="mazal-card" data-mazal-card data-mazal-index="'+index+'" tabindex="0" role="button" aria-label="פתיחת ברכה">'+(x.image?'<img src="'+esc(x.image)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'')+'<div>'+(x.city?'<span class="mazal-city">'+esc(x.city)+'</span>':'')+'<p>'+mazalTextHTML(x)+'</p>'+('<small>תאריך: '+esc(displayHebrewDate(x.dateText)||'לא צוין במקור')+'</small>')+'</div></article>').join('');$('#mazalEmpty').hidden=visible.length>0;$('#mazalCount').textContent=visible.length+' ברכות · '+visible.filter(x=>x.image).length+' עם תמונה';$('#mazalMore').hidden=visible.length<=limit;};
  $('#mazalGrid').addEventListener('click',event=>{if(event.target.closest('a'))return;const card=event.target.closest('[data-mazal-card]');if(!card)return;const visible=items.filter(x=>(type==='all'||x.type===type)&&(!$('#mazalCity').value||x.city===$('#mazalCity').value));openMazalCardModal(visible[Number(card.dataset.mazalIndex)]);});$('#mazalGrid').addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('[data-mazal-card]')){event.preventDefault();event.target.click();}});$('#mazalCity').addEventListener('change',()=>{limit=20;draw();});document.querySelectorAll('[data-type]').forEach(b=>b.addEventListener('click',()=>{type=b.dataset.type;limit=20;document.querySelectorAll('[data-type]').forEach(x=>x.classList.toggle('active',x===b));draw();}));$('#mazalMore').addEventListener('click',()=>{limit+=20;draw();});draw();
 }catch(err){app.innerHTML=errorHTML(err.message);}
}
async function renderShluchimStory(selectedId=''){
 window.__colStoryEvents?.abort();const storyEvents=new AbortController();window.__colStoryEvents=storyEvents;window.scrollTo({top:0,behavior:'instant'});
 setActiveNav('#/shluchim-story');app.innerHTML='<div class="state">טוען פרקי שלוחים סטורי…</div>';
 try{
  const data=await api('/api/shluchim-story');if(storyEvents.signal.aborted)return;const items=(data.items||[]).filter(item=>item.video||item.image).sort((x,y)=>Number(y.number||0)-Number(x.number||0));
  if(!items.length){app.innerHTML='<div class="state">לא נמצאו פרקים זמינים במקור.</div>';return;}
  const requested=String(selectedId||'').trim();
  const selectedById=requested?items.findIndex(item=>String(item.id)===requested):-1;
  const selectedByNumber=requested?items.findIndex(item=>String(item.number||'')===requested):-1;
  const initial=selectedById>=0?selectedById:(selectedByNumber>=0?selectedByNumber:0);
  app.innerHTML='<section class="story-feed-page"><header class="story-feed-top"><a class="story-feed-logo" href="/" aria-label="דף הבית"><img src="'+imageProxySource('https://col.org.il/files/website/img/col/logo_temp.jpg')+'" alt="COL" referrerpolicy="no-referrer"></a><span class="story-feed-counter" id="storyFeedCounter">'+(initial+1)+' / '+items.length+'</span><button class="story-feed-prev" type="button" aria-label="הפרק הקודם">‹</button><button class="story-feed-next" type="button" aria-label="הפרק הבא">›</button><button type="button" class="story-feed-view-large" data-story-view-large>צפייה בגדול</button><a class="story-feed-back" href="/">← חזרה</a></header><nav class="story-episode-nav" aria-label="ניווט בין פרקים">'+items.map((item,index)=>'<button type="button" data-story-jump="'+index+'" class="'+(index===initial?'active':'')+'" aria-label="פרק '+esc(String(item.number||index+1))+'"><img src="'+esc(item.image||'')+'" alt="" loading="'+(index<4?'eager':'lazy')+'"'+(index<4?' fetchpriority="high"':'')+' decoding="async" referrerpolicy="no-referrer"><span>פרק '+esc(String(item.number||index+1))+'</span></button>').join('')+'</nav><div class="story-feed-scroll" id="storyFeedScroll">'+items.map((item,index)=>'<article class="story-feed-item" data-story-index="'+index+'">'+(item.video&&/\.(?:mp4|webm)(?:[?#]|$)/i.test(item.video)?'<video src="'+esc(item.video)+'" muted playsinline loop preload="metadata"></video>':item.video?'<video data-hls-src="'+esc(item.video)+'" muted playsinline loop preload="metadata"></video>':(item.image?'<img src="'+esc(item.image)+'" alt="" referrerpolicy="no-referrer">':''))+'<div class="story-feed-caption"><span>'+esc(item.city||'שלוחים סטורי')+' · פרק '+esc(String(item.number||index+1))+'</span><h2>'+esc(item.title||'')+'</h2><a href="'+esc(item.url||'/article/'+item.id)+'">לכתבה המלאה ←</a></div></article>').join('')+'</div></section>';
  app.querySelectorAll('.story-feed-item').forEach((card,index)=>{const media=card.querySelector('video, img');if(media){media.setAttribute('role','button');media.setAttribute('tabindex','0');media.setAttribute('aria-label','צפייה בפרק בגדול');let pointerStart=null,suppressClick=false,resetClickGuard=null;media.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'&&event.button!==0)return;pointerStart={x:event.clientX,y:event.clientY};suppressClick=false;try{media.setPointerCapture(event.pointerId);}catch{}},{passive:true});media.addEventListener('pointerup',event=>{if(!pointerStart)return;const dx=event.clientX-pointerStart.x,dy=event.clientY-pointerStart.y;pointerStart=null;if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)){suppressClick=true;goTo(activeIndex+(dx<0?1:-1));clearTimeout(resetClickGuard);resetClickGuard=setTimeout(()=>{suppressClick=false;},500);}else if(Math.abs(dx)>10||Math.abs(dy)>10){suppressClick=true;clearTimeout(resetClickGuard);resetClickGuard=setTimeout(()=>{suppressClick=false;},500);}},{passive:true});media.addEventListener('pointercancel',()=>{pointerStart=null;suppressClick=true;clearTimeout(resetClickGuard);resetClickGuard=setTimeout(()=>{suppressClick=false;},500);},{passive:true});media.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopPropagation();return;}openStoryModal(items,index);});media.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openStoryModal(items,index);}});}});
  const scroller=$('#storyFeedScroll'),cards=[...scroller.querySelectorAll('.story-feed-item')],episodeRail=app.querySelector('.story-episode-nav');
  let activeIndex=initial;
  const syncActive=index=>{
   activeIndex=Math.max(0,Math.min(cards.length-1,index));
   const counter=document.querySelector('#storyFeedCounter');if(counter)counter.textContent=(activeIndex+1)+' / '+cards.length;
   cards.forEach((card,i)=>{card.hidden=i!==activeIndex;card.classList.toggle('active',i===activeIndex);});
   app.querySelectorAll('[data-story-jump]').forEach(button=>button.classList.toggle('active',Number(button.dataset.storyJump)===activeIndex));
   const selected=app.querySelector('[data-story-jump="'+activeIndex+'"]');
   if(selected&&episodeRail){
    const railRect=episodeRail.getBoundingClientRect(),buttonRect=selected.getBoundingClientRect();
    selected.focus({preventScroll:true});
    if(buttonRect.left<railRect.left)episodeRail.scrollBy({left:buttonRect.left-railRect.left,behavior:'smooth'});
    else if(buttonRect.right>railRect.right)episodeRail.scrollBy({left:buttonRect.right-railRect.right,behavior:'smooth'});
   }
  };
  cards.forEach((card,index)=>{card.hidden=index!==activeIndex;});
  const goTo=index=>{const next=Math.max(0,Math.min(cards.length-1,index));if(next===activeIndex)return;cards[activeIndex]?.querySelector('video')?.pause();syncActive(next);};
  app.querySelector('.story-feed-view-large')?.addEventListener('click',()=>openStoryModal(items,activeIndex));app.querySelector('.story-feed-prev')?.addEventListener('click',()=>goTo(activeIndex-1));app.querySelector('.story-feed-next')?.addEventListener('click',()=>goTo(activeIndex+1));app.querySelectorAll('[data-story-jump]').forEach(button=>button.addEventListener('click',()=>goTo(Number(button.dataset.storyJump))));
  requestAnimationFrame(()=>{const selected=app.querySelector('[data-story-jump="'+initial+'"]');selected?.focus({preventScroll:true});if(selected&&episodeRail){const railRect=episodeRail.getBoundingClientRect(),buttonRect=selected.getBoundingClientRect();if(buttonRect.left<railRect.left)episodeRail.scrollBy({left:buttonRect.left-railRect.left,behavior:'instant'});else if(buttonRect.right>railRect.right)episodeRail.scrollBy({left:buttonRect.right-railRect.right,behavior:'instant'});}});
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{const video=entry.target.querySelector('video');if(entry.isIntersecting&&entry.intersectionRatio>=.35){cards.forEach(card=>{const other=card.querySelector('video');if(other&&other!==video){other.pause();other.currentTime=0;}});if(video){video.muted=true;video.play().catch(()=>{});}}else if(video)video.pause();}),{root:null,threshold:[0,.35,.65,1]});
  storyEvents.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});cards.forEach(card=>observer.observe(card));wireStoryHls(app);
 }catch(err){if(!storyEvents.signal.aborted)app.innerHTML=errorHTML(err.message);}
}


async function renderDiary(){
 setActiveNav('#/diary');app.innerHTML='<div class="state">טוען יומן חב״ד…</div>';
 try{
  const data=await api('/api/events'),sections=data.sections||[];
   if(!sections.some(x=>x.key==='chabad'))sections.push({key:'chabad',title:'ימי חב״ד',text:'לא נמצאו ימי חב״ד מיוחדים לתאריך זה.'});
  const ribbon=(data.dateRibbon||[]).map((x,i)=>{const raw=String(x.label||'').replace(/\s+/g,' ').trim(),label=/\d/.test(raw)?(displayHebrewDate(raw)||''):raw;if(!label)return '';return '<a class="'+(x.today||/היום/.test(label)||i===0?'today':'')+'" href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(label)+'</a>';}).join('');
  const weddings=data.weddings||[];
  app.innerHTML='<section class="page-head"><h1>'+esc(data.title||'יומן חב״ד')+'</h1><p>'+esc(displayHebrewDate(data.day)||data.day||'לוח היום ומועדי חב״ד.')+'</p></section><div class="diary-date-ribbon"><strong class="today">היום</strong>'+ribbon+'</div><div class="diary-layout"><aside class="diary-sidebar"><h3>יומן חב״ד</h3><div class="diary-ribbon">'+ribbon+'</div><h3>אירועים קרובים</h3>'+(weddings.map(w=>'<div class="wedding-mini">'+esc(w.title)+'</div>').join('')||'<p>אין אירועים נוספים להצגה.</p>')+'</aside><div class="diary-main"><div class="diary-tabs"><button class="active" data-diary="all">הכל</button><button data-diary="daf">דף גמרא יומי</button><button data-diary="customs">לוח מנהגים</button><button data-diary="chabad">ימי חב״ד</button><button data-diary="memorial">זכרון להולכים</button></div><div id="diarySections">'+(sections.map(x=>'<section class="diary-section" data-section="'+esc(x.key)+'"><h2>'+esc(x.title)+'</h2><div>'+esc(x.text).replace(/\n/g,'<br>')+'</div></section>').join('')||'<p>לא נמצאו פרטי יומן.</p>')+'</div><section class="weddings" data-section="events"><h2>לוח אירועים ושמחות</h2>'+(weddings.map(w=>'<article class="wedding-card"><p>'+esc(w.couple||w.title)+'</p>'+(w.date?'<strong>'+esc(w.date)+'</strong>':'')+(w.hall?'<p>אולם: '+esc(w.hall)+'</p>':'')+(w.city?'<p>עיר: '+esc(w.city)+'</p>':'')+ '<div><a href="https://wa.me/?text='+encodeURIComponent(w.couple||w.title)+'" target="_blank" rel="noopener">שיתוף בוואטסאפ</a></div></article>').join('')||'<p>אין כרגע חתונות קרובות שמופיעות ביומן.</p>')+'</section></div></div>';
  document.querySelectorAll('[data-diary]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.diary;document.querySelectorAll('[data-diary]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-section]').forEach(x=>{x.hidden=key!=='all'&&x.dataset.section!==key;});}));
 }catch(err){app.innerHTML=errorHTML(err.message);}
}

function route() {
  window.__colFeedController?.destroy();window.__colStoryEvents?.abort();window.__colStoryEvents=null;
  if (/^\/podcast\/?$/.test(location.pathname)) return renderPodcast();
  const directCategory = location.pathname.match(/^\/category\/(\d+)\/?$/);
  if (directCategory) return renderCategory(directCategory[1]);
  if (/^\/feed\/?$/.test(location.pathname)) return renderFeed();
  const directStory=location.pathname.match(/^\/story\/(\d+)\/?$/);if(directStory)return renderShluchimStory(directStory[1]);
  const direct=location.pathname.match(/^\/(?:article|news)\/(\d+)\/?$/);
  const isHome=!direct&&(!location.hash||location.hash==='#/');
  if(direct){return renderArticle(direct[1]);}
  const hash = location.hash || '#/';
  const [, path, param] = hash.match(/^#\/([^/]*)\/?(.*)$/) || [];
  document.getElementById('progress').style.width = '0%';
  if (path === 'article') return param ? renderArticle(param) : renderHome();
  if (path === 'category') return param ? renderCategory(param) : renderHome();
   if (path === 'section') return param ? renderSection(param) : renderHome();
  if (path === 'feed') return renderFeed();
  if (path === 'podcast') return renderPodcast();
  if (path === 'zmanim') return renderZmanim();
  if (path === 'mazal-tov') return renderMazalTov();
  if (path === 'shluchim-story') return renderShluchimStory(param);
  if (path === 'story') return renderShluchimStory(param);
  if (path === 'diary') return renderDiary();
  if (path === 'search') {
    let q = param || '';
    try { q = decodeURIComponent(q); } catch { /* keep raw */ }
    return renderSearch(q);
  }
  return renderHome();
}

/* ---------- chrome: nav, theme, clock, scroll ---------- */
async function initChrome() {
  const updateHebrewClock = () => {
    const now = new Date();
    const date = hebrewDate(now);
    const time = new Intl.DateTimeFormat('he-IL', {timeZone:'Asia/Jerusalem', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(now);
    if ($('#headerHebrewDate')) $('#headerHebrewDate').textContent = date;
    if ($('#headerClock')) $('#headerClock').textContent = time;
    if ($('#hebrewDate')) $('#hebrewDate').textContent = date;
  };
  updateHebrewClock();
  setInterval(updateHebrewClock, 30000);
  try {
    const meta = await api('/api/meta');
    CATEGORIES = meta.categories;
    SECTIONS = meta.sections || [];
    nav.innerHTML = '<a href="#/">ראשי</a><a href="#/feed">פיד</a>';
    if (strip) strip.innerHTML = '';
    if (footerCats) footerCats.innerHTML = '<a href="/#/podcast">פודקאסט</a><a href="/#/diary">יומן חב״ד</a><a href="/#/zmanim">זמני היום</a><a href="/#/mazal-tov">מזל טוב</a>';

    setActiveNav(location.hash || '#/');
  } catch { /* nav stays empty; pages still work via API */ }

  // Theme
  const saved = localStorage.getItem('col-theme');
  if (saved) document.documentElement.setAttribute('data-theme', saved);
  $('#themeToggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? '' : 'dark';
    if (cur) document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('col-theme', cur);
  });

  // Search
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#searchInput').value.trim();
    if (q) location.hash = `#/search/${encodeURIComponent(q)}`;
  });

  // Reading progress + back-to-top
  const toTop = $('#toTop');
  const header=$('.site-header');
  let lastScrollY=window.scrollY;
  window.addEventListener('scroll', () => {
    const h = document.documentElement;
    const current=h.scrollTop||window.scrollY;
    const max = h.scrollHeight - h.clientHeight;
    const p = max > 0 ? (current / max) * 100 : 0;
    $('#progress').style.width = p + '%';
    toTop.classList.toggle('show', current > 700);
    const delta=current-lastScrollY;
    if(header){
      if(current<90||delta<-5)header.classList.remove('header-hidden');
      else if(current>150&&delta>7)header.classList.add('header-hidden');
    }
    lastScrollY=current;
  }, { passive: true });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  $('#navSearch')?.addEventListener('click',(e)=>{e.preventDefault();$('#searchInput')?.focus();});
}

let deferredInstallPrompt=null;
const installButton=$('#installApp');
const isInstalledDisplay=()=>window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true;
if(installButton)installButton.hidden=true;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();if(isInstalledDisplay())return;deferredInstallPrompt=event;if(installButton)installButton.hidden=false;});
window.addEventListener('appinstalled',()=>{deferredInstallPrompt=null;if(installButton)installButton.hidden=true;});
if('serviceWorker' in navigator){const hadController=Boolean(navigator.serviceWorker.controller);navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController)location.reload();});window.addEventListener('load',async()=>{try{const registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});await registration.update();}catch{}});}
window.addEventListener('hashchange', route);
route();
initChrome().catch(()=>{});
document.addEventListener('click',async event=>{if(!event.target.closest('#installApp'))return;const b=$('#installApp');if(!deferredInstallPrompt){toast('להתקנה: פתחו את תפריט הדפדפן ובחרו ״התקנה״ או ״הוספה למסך הבית״. ב־iPhone: לחצו על שיתוף ואז ״הוספה למסך הבית״.');if(b)b.hidden=true;return;}const promptEvent=deferredInstallPrompt;deferredInstallPrompt=null;try{await promptEvent.prompt();const choice=await promptEvent.userChoice;if(choice?.outcome==='accepted'&&b)b.hidden=true;else if(b&&!isInstalledDisplay())b.hidden=false;}catch{if(b)b.hidden=true;toast('להתקנה: פתחו את תפריט הדפדפן ובחרו ״התקנה״ או ״הוספה למסך הבית״.');}});
