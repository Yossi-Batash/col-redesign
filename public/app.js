// COL — חב״ד און ליין. SPA: hash routing, live data from /api/* (Cloudflare
// Pages Functions proxying col.org.il). Vanilla JS, no dependencies.

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nav = $('#mainNav');
const strip = $('#catStrip');
const footerCats = $('#footerCats');
const tickerTrack = $('#tickerTrack');

const esc = (s = '') =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- inline SVG icons (currentColor, no emoji in the UI) ---------- */
const IC = {
  clock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/></svg>',
  pen: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>',
  link: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  external: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>',
  alert: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4.5 12.5 10 18 19.5 6.5"/></svg>',
  sparkle: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1z"/></svg>',
};

let CATEGORIES = [];
let latestCache = {}; // page -> data
let sitemapCache = null;

async function api(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `שגיאה ${res.status}`);
  return data;
}

/* ---------- Hebrew date / relative time ---------- */
function hebrewToday() {
  try {
    return new Intl.DateTimeFormat('he-IL-u-ca-hebrew', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }).format(new Date());
  } catch { return ''; }
}
function relTime(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const mins = Math.max(0, Math.round((Date.now() - d) / 60000));
  if (mins < 1) return 'עכשיו';
  if (mins < 60) return `לפני ${mins} דק׳`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `לפני ${h} שעות`;
  const days = Math.floor(h / 24);
  if (days === 1) return 'אתמול';
  if (days < 7) return `לפני ${days} ימים`;
  return d.toLocaleDateString('he-IL');
}
function fmtDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
}

/* ---------- shared bits ---------- */
function toast(msg, icon) {
  const t = $('#toast');
  t.innerHTML = `${icon || ''}<span>${esc(msg)}</span>`;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

function cardHTML(it, i = 0) {
  const img = it.image
    ? `<img src="${esc(it.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : `<div class="shimmer" style="width:100%;height:100%"></div>`;
  const tag = it.tag ? `<span class="tag-chip">${esc(it.tag)}</span>` : '';
  const when = it.datePublished ? relTime(it.datePublished) : (it.dateText || '');
  return `
  <article class="news-card reveal">
    <a class="thumb" href="#/article/${it.id}" aria-label="${esc(it.title)}">${img}${tag}</a>
    <div class="body">
      <h3><a href="#/article/${it.id}">${esc(it.title)}</a></h3>
      ${it.excerpt ? `<p class="excerpt">${esc(it.excerpt)}</p>` : ''}
      <div class="meta">
        <span>${IC.clock} ${esc(when)}</span><span class="dot"></span>
        <a href="${esc(it.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">col.org.il ${IC.external}</a>
      </div>
    </div>
  </article>`;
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
}

/* ---------- ticker ---------- */
async function loadTicker() {
  try {
    if (!sitemapCache) sitemapCache = await api('/api/sitemap');
    const items = sitemapCache.items.slice(0, 14);
    if (!items.length) { $('#ticker').style.display = 'none'; return; }
    const half = items.map((it) => {
      const when = relTime(it.dateText);
      return `<a href="#/article/${it.id}">${esc(it.title)}${when ? ` <span>• ${when}</span>` : ''}</a>`;
    }).join('');
    tickerTrack.innerHTML = half + half; // duplicated for a seamless loop
  } catch { $('#ticker').style.display = 'none'; }
}

/* ---------- home ---------- */
async function renderHome() {
  setActiveNav('#/');
  app.innerHTML = skeletonHTML(8);
  try {
    const data = latestCache[1] || (latestCache[1] = await api('/api/latest?page=1'));
    const hero = data.hero || data.items[0];
    if (!hero) {
      app.innerHTML = `<div class="state"><span class="big">${IC.alert}</span><p>אין חדשות כרגע — נסו לרענן בעוד כמה דקות.</p></div>`;
      return;
    }
    const rest = data.items.filter((i) => i.id !== hero.id);
    app.innerHTML = `
    <section class="hero">
      <a class="hero-card" href="#/article/${hero.id}">
        ${hero.image ? `<img class="hero-img" src="${esc(hero.image)}" alt="" referrerpolicy="no-referrer">` : ''}
        <div class="hero-overlay">
          ${hero.tag ? `<span class="hero-tag">${IC.sparkle} ${esc(hero.tag)}</span>` : ''}
          <h2 class="hero-title">${esc(hero.title)}</h2>
          ${hero.excerpt ? `<p class="hero-excerpt">${esc(hero.excerpt)}</p>` : ''}
          <div class="hero-meta"><span>${IC.clock} ${esc(hero.dateText || '')}</span><span>מקור: col.org.il</span></div>
          <span class="hero-cta">לכתבה המלאה ←</span>
        </div>
      </a>
    </section>

    <div class="section-head"><h2>החדשות האחרונות</h2><a class="more" href="#/feed">לכל הפיד ←</a></div>
    <div class="grid" id="homeGrid">${rest.map(cardHTML).join('')}</div>
    <div class="load-more-wrap"><button class="btn" id="loadMore">טענו עוד חדשות ↓</button></div>

    <div class="section-head"><h2>מהפיד של COL</h2><span class="section-sub">תמונות ורגעים מהשטח</span></div>
    <div class="rail" id="feedRail"><div class="spin"></div></div>
    `;
    observeReveals();

    let page = 1;
    $('#loadMore').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = 'טוען…';
      try {
        const next = latestCache[page + 1] || (latestCache[page + 1] = await api(`/api/latest?page=${page + 1}`));
        page += 1;
        const grid = $('#homeGrid');
        const html = next.items.map((it, i) => cardHTML(it, i)).join('');
        grid.insertAdjacentHTML('beforeend', html);
        observeReveals();
        if (!next.items.length) btn.remove();
      } catch (err) { toast('לא הצלחנו לטעון עוד: ' + err.message); }
      btn.disabled = false; btn.textContent = 'טענו עוד חדשות ↓';
    });

    // Feed rail (lazy, non-blocking)
    try {
      const feed = await api('/api/feed');
      const rail = $('#feedRail');
      if (rail) {
        rail.innerHTML = feed.items.slice(0, 12).map((it, i) => cardHTML(it, i)).join('') ||
          '<p class="state">אין פריטים כרגע</p>';
        observeReveals();
      }
    } catch { const r = $('#feedRail'); if (r) r.innerHTML = '<p class="state">הפיד לא נטען כרגע</p>'; }
  } catch (err) {
    app.innerHTML = errorHTML(err.message);
  }
}

/* ---------- feed page ---------- */
async function renderFeed() {
  setActiveNav('#/feed');
  app.innerHTML = `<div class="page-head"><h1>הפיד של COL</h1><p>כל העדכונים האחרונים, בזמן אמת.</p></div>` + skeletonHTML(8);
  try {
    const data = await api('/api/feed');
    app.innerHTML = `
      <div class="page-head"><h1>הפיד של COL <span class="count">${data.count} פריטים</span></h1>
      <p>כל העדכונים האחרונים, בזמן אמת.</p></div>
      <div class="grid">${data.items.map(cardHTML).join('')}</div>`;
    observeReveals();
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- category page ---------- */
async function renderCategory(id) {
  const cat = CATEGORIES.find((c) => c.id === Number(id));
  const name = cat ? cat.name : `מדור ${id}`;
  setActiveNav(`#/category/${id}`);
  app.innerHTML = `<div class="page-head"><h1>${esc(name)}</h1><p>טוען כתבות…</p></div>` + skeletonHTML(8);
  try {
    const data = await api(`/api/category?id=${id}`);
    app.innerHTML = `
      <div class="page-head"><h1>${esc(data.name)} <span class="count">${data.count} כתבות</span></h1>
      <p>מתוך col.org.il — <a href="${esc(data.source)}" target="_blank" rel="noopener" style="color:var(--red);font-weight:700">col.org.il ←</a></p></div>
      <div class="grid" id="catGrid">${data.items.map(cardHTML).join('')}</div>
      ${data.items.length ? `<div class="load-more-wrap"><button class="btn" id="catMore">טענו עוד ↓</button></div>` : '<div class="state">אין כתבות במדור זה כרגע.</div>'}`;
    observeReveals();
    const more = $('#catMore');
    if (more) {
      let page = 1;
      more.addEventListener('click', async (e) => {
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'טוען…';
        try {
          const next = await api(`/api/category?id=${id}&page=${page + 1}`);
          page += 1;
          $('#catGrid').insertAdjacentHTML('beforeend', next.items.map((it, i) => cardHTML(it, i)).join(''));
          observeReveals();
          if (!next.items.length) btn.remove();
        } catch (err) { toast('לא הצלחנו לטעון עוד: ' + err.message); }
        btn.disabled = false; btn.textContent = 'טענו עוד ↓';
      });
    }
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- article page ---------- */
async function renderArticle(id) {
  setActiveNav('');
  app.innerHTML = `<div class="article-wrap"><div class="spin" style="margin-top:80px"></div><p class="state">טוען כתבה…</p></div>`;
  window.scrollTo({ top: 0 });
  try {
    const a = await api(`/api/article?id=${id}`);
    let related = (latestCache[1] ? latestCache[1].items : []).filter((i) => i.id !== a.id).slice(0, 4);
    app.innerHTML = `
    <article class="article-wrap">
      <header class="article-head">
        <h1>${esc(a.title)}</h1>
        <div class="article-meta">
          <span>${IC.pen} ${esc(a.author)}</span>
          ${a.datePublished ? `<span>${IC.clock} ${fmtDate(a.datePublished)} • ${relTime(a.datePublished)}</span>` : ''}
          <span>מקור: <a href="${esc(a.url)}" target="_blank" rel="noopener" style="color:var(--red);font-weight:700">col.org.il ${IC.external}</a></span>
        </div>
      </header>
      ${a.image ? `<figure class="article-hero"><img src="${esc(a.image)}" alt="${esc(a.title)}" referrerpolicy="no-referrer">${a.caption ? `<figcaption>${esc(a.caption)}</figcaption>` : ''}</figure>` : ''}
      ${a.excerpt ? `<p class="lead">${esc(a.excerpt)}</p>` : ''}
      ${a.video ? `<div class="video-wrap"><iframe src="${esc(a.video)}" title="וידאו" allowfullscreen loading="lazy"></iframe></div>` : ''}
      <div class="article-body">${a.bodyHtml || '<p>לכתבה זו אין טקסט מלא — ניתן לקרוא אותה ב־col.org.il.</p>'}</div>
      <div class="article-actions">
        <span class="lbl">שיתוף:</span>
        <button class="share-btn" id="copyLink">${IC.link} העתקת קישור</button>
        <a class="share-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(a.title + ' — ' + a.url)}">וואטסאפ</a>
        <a class="share-btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(a.title)}&url=${encodeURIComponent(a.url)}">איקס / טוויטר</a>
        <a class="btn ghost orig-link" target="_blank" rel="noopener" href="${esc(a.url)}">לכתבה ב־col.org.il ←</a>
      </div>
      <a class="btn ghost" href="#/">← חזרה לכל החדשות</a>
    </article>
    <div id="relatedWrap">${related.length ? `
      <div class="section-head"><h2>עוד חדשות</h2></div>
      <div class="grid">${related.map(cardHTML).join('')}</div>` : ''}</div>`;
    observeReveals();
    $('#copyLink').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(a.url); toast('הקישור הועתק', IC.check); }
      catch { toast(a.url); }
    });
    // Direct article links have no cached homepage — fetch it for "more news".
    if (!related.length && !latestCache[1]) {
      try {
        latestCache[1] = await api('/api/latest?page=1');
        related = latestCache[1].items.filter((i) => i.id !== a.id).slice(0, 4);
        const wrap = $('#relatedWrap');
        if (wrap && related.length) {
          wrap.innerHTML = `<div class="section-head"><h2>עוד חדשות</h2></div>
            <div class="grid">${related.map(cardHTML).join('')}</div>`;
          observeReveals();
        }
      } catch { /* related news is optional */ }
    }
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- search ---------- */
async function renderSearch(q) {
  setActiveNav('');
  app.innerHTML = `<div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}”</h1><p>מחפש בחדשות האחרונות…</p></div>` + skeletonHTML(4);
  try {
    const data = latestCache[1] || (latestCache[1] = await api('/api/latest?page=1'));
    const data2 = await api('/api/latest?page=2').catch(() => ({ items: [] }));
    const all = [...data.items, ...data2.items];
    const hits = all.filter((i) => ((i.title || '') + ' ' + (i.excerpt || '')).includes(q));
    app.innerHTML = `
      <div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}” <span class="count">${hits.length} נמצאו</span></h1>
      <p>חיפוש ב־${all.length} הכתבות האחרונות.</p></div>
      ${hits.length ? `<div class="grid">${hits.map(cardHTML).join('')}</div>` : '<div class="state"><span class="big">' + IC.search + '</span><p>לא נמצאו כתבות עם המילים האלו בחדשות האחרונות.</p></div>'}`;
    observeReveals();
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- router ---------- */
function route() {
  const hash = location.hash || '#/';
  const [, path, param] = hash.match(/^#\/([^/]*)\/?(.*)$/) || [];
  document.getElementById('progress').style.width = '0%';
  if (path === 'article') return param ? renderArticle(param) : renderHome();
  if (path === 'category') return param ? renderCategory(param) : renderHome();
  if (path === 'feed') return renderFeed();
  if (path === 'search') {
    let q = param || '';
    try { q = decodeURIComponent(q); } catch { /* keep raw */ }
    return renderSearch(q);
  }
  return renderHome();
}

/* ---------- chrome: nav, theme, clock, scroll ---------- */
async function initChrome() {
  $('#hebrewDate').textContent = hebrewToday();
  try {
    const meta = await api('/api/meta');
    CATEGORIES = meta.categories;
    const main = CATEGORIES.slice(0, 5);
    nav.innerHTML = `<a href="#/">ראשי</a>` + main.map((c) => `<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('') + `<a href="#/feed">הפיד</a>`;
    strip.innerHTML = CATEGORIES.map((c) => `<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('');
    footerCats.innerHTML = CATEGORIES.map((c) => `<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('');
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
  window.addEventListener('scroll', () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const p = max > 0 ? (h.scrollTop / max) * 100 : 0;
    $('#progress').style.width = p + '%';
    toTop.classList.toggle('show', h.scrollTop > 700);
  }, { passive: true });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  loadTicker();
}

window.addEventListener('hashchange', route);
initChrome();
route();
