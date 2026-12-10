// COL מחדש — SPA: hash routing, live data from /api/* (Cloudflare Pages Functions
// proxying col.org.il). Vanilla JS, no dependencies.

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nav = $('#mainNav');
const strip = $('#catStrip');
const footerCats = $('#footerCats');
const tickerTrack = $('#tickerTrack');

const esc = (s = '') =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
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
  <article class="news-card reveal" style="transition-delay:${Math.min(i, 7) * 55}ms">
    <a class="thumb" href="#/article/${it.id}" aria-label="${esc(it.title)}">${img}${tag}</a>
    <div class="body">
      <h3><a href="#/article/${it.id}">${esc(it.title)}</a></h3>
      ${it.excerpt ? `<p class="excerpt">${esc(it.excerpt)}</p>` : ''}
      <div class="meta">
        <span>🕐 ${esc(when)}</span><span class="dot"></span>
        <a href="${esc(it.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">col.org.il ↗</a>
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
  return `<div class="state"><span class="big">📡</span>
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
    const half = items.map((it) => `<a href="#/article/${it.id}">${esc(it.title)} <span>• ${relTime(it.dateText)}</span></a>`).join('');
    tickerTrack.innerHTML = half + half; // duplicated for a seamless loop
  } catch { $('#ticker').style.display = 'none'; }
}

/* ---------- home ---------- */
async function renderHome() {
  setActiveNav('#/');
  app.innerHTML = skeletonHTML(4) + `<div style="height:18px"></div>` + skeletonHTML(8);
  try {
    const data = latestCache[1] || (latestCache[1] = await api('/api/latest?page=1'));
    const hero = data.hero || data.items[0];
    const rest = data.items.filter((i) => i.id !== hero.id);
    const words = hero.title.split(' ');
    app.innerHTML = `
    <section class="hero">
      <a class="hero-card" href="#/article/${hero.id}">
        ${hero.image ? `<img class="hero-img" src="${esc(hero.image)}" alt="" referrerpolicy="no-referrer">` : ''}
        <div class="hero-overlay">
          ${hero.tag ? `<span class="hero-tag">✦ ${esc(hero.tag)}</span>` : ''}
          <h2 class="hero-title">${words.map((w, i) => `<span class="w" style="animation-delay:${120 + i * 55}ms">${esc(w)}</span>`).join(' ')}</h2>
          ${hero.excerpt ? `<p class="hero-excerpt">${esc(hero.excerpt)}</p>` : ''}
          <div class="hero-meta"><span>🕐 ${esc(hero.dateText || '')}</span><span>מקור: col.org.il</span></div>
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
        page += 1;
        const next = latestCache[page] || (latestCache[page] = await api(`/api/latest?page=${page}`));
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
  app.innerHTML = `<div class="page-head"><h1>הפיד של COL</h1><p>כל העדכונים האחרונים מהאתר המקורי, בזמן אמת.</p></div>` + skeletonHTML(8);
  try {
    const data = await api('/api/feed');
    app.innerHTML = `
      <div class="page-head"><h1>הפיד של COL <span class="count">${data.count} פריטים</span></h1>
      <p>כל העדכונים האחרונים מהאתר המקורי, בזמן אמת.</p></div>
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
      <p>מתוך האתר המקורי — <a href="${esc(data.source)}" target="_blank" rel="noopener" style="color:var(--red);font-weight:700">col.org.il ←</a></p></div>
      <div class="grid" id="catGrid">${data.items.map(cardHTML).join('')}</div>
      ${data.items.length ? `<div class="load-more-wrap"><button class="btn" id="catMore">טענו עוד ↓</button></div>` : '<div class="state">אין כתבות במדור זה כרגע.</div>'}`;
    observeReveals();
    const more = $('#catMore');
    if (more) {
      let page = 1;
      more.addEventListener('click', async (e) => {
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'טוען…';
        try {
          page += 1;
          const next = await api(`/api/category?id=${id}&page=${page}`);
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
    const related = (latestCache[1] ? latestCache[1].items : []).filter((i) => i.id !== a.id).slice(0, 4);
    app.innerHTML = `
    <article class="article-wrap">
      <header class="article-head">
        ${a.excerpt ? '' : ''}
        <h1>${esc(a.title)}</h1>
        <div class="article-meta">
          <span>✍️ ${esc(a.author)}</span>
          ${a.datePublished ? `<span>🕐 ${fmtDate(a.datePublished)} • ${relTime(a.datePublished)}</span>` : ''}
          <span>מקור: <a href="${esc(a.url)}" target="_blank" rel="noopener" style="color:var(--red);font-weight:700">col.org.il ↗</a></span>
        </div>
      </header>
      ${a.image ? `<figure class="article-hero"><img src="${esc(a.image)}" alt="${esc(a.title)}" referrerpolicy="no-referrer">${a.caption ? `<figcaption>${esc(a.caption)}</figcaption>` : ''}</figure>` : ''}
      ${a.excerpt ? `<p class="lead">${esc(a.excerpt)}</p>` : ''}
      ${a.video ? `<div class="video-wrap"><iframe src="${esc(a.video)}" title="וידאו" allowfullscreen loading="lazy"></iframe></div>` : ''}
      <div class="article-body">${a.bodyHtml || '<p>לכתבה זו אין טקסט מלא בגרסה זו — ניתן לקרוא אותה באתר המקורי.</p>'}</div>
      <div class="article-actions">
        <span class="lbl">שיתוף:</span>
        <button class="share-btn" id="copyLink">🔗 העתקת קישור</button>
        <a class="share-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(a.title + ' — ' + a.url)}">וואטסאפ</a>
        <a class="share-btn" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(a.title)}&url=${encodeURIComponent(a.url)}">איקס / טוויטר</a>
        <a class="btn ghost orig-link" target="_blank" rel="noopener" href="${esc(a.url)}">לכתבה המקורית ב־col.org.il ←</a>
      </div>
      <a class="btn ghost" href="#/">← חזרה לכל החדשות</a>
    </article>
    ${related.length ? `
      <div class="section-head"><h2>עוד חדשות</h2></div>
      <div class="grid">${related.map(cardHTML).join('')}</div>` : ''}`;
    observeReveals();
    $('#copyLink').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(a.url); toast('הקישור הועתק ✓'); }
      catch { toast(a.url); }
    });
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
    const hits = all.filter((i) => (i.title + ' ' + i.excerpt).includes(q));
    app.innerHTML = `
      <div class="page-head"><h1>תוצאות חיפוש: “${esc(q)}” <span class="count">${hits.length} נמצאו</span></h1>
      <p>חיפוש ב־${all.length} הכתבות האחרונות מהאתר המקורי.</p></div>
      ${hits.length ? `<div class="grid">${hits.map(cardHTML).join('')}</div>` : '<div class="state"><span class="big">🔍</span><p>לא נמצאו כתבות עם המילים האלו בחדשות האחרונות.</p></div>'}`;
    observeReveals();
  } catch (err) { app.innerHTML = errorHTML(err.message); }
}

/* ---------- router ---------- */
function route() {
  const hash = location.hash || '#/';
  const [, path, param] = hash.match(/^#\/([^/]*)\/?(.*)$/) || [];
  document.getElementById('progress').style.width = '0%';
  if (path === 'article') return renderArticle(param);
  if (path === 'category') return renderCategory(param);
  if (path === 'feed') return renderFeed();
  if (path === 'search') return renderSearch(decodeURIComponent(param || ''));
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
