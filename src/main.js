import './styles/tokens.css';
import './styles/layout.css';
import './styles/labs.css';
import './styles/features.css';

import { bindCopyButtons, bindQuizzes, createCleanupRegistry, escapeHtml, highlightCode } from './components/ui.js';
import { detectRefreshRate } from './components/refreshRate.js';
import { createSearchPalette } from './components/search.js';
import { createAnnotationManager } from './components/annotations.js';
import { createGlossaryController } from './components/glossary.js';
import { CHAPTER_METAS } from './data/chapterMeta.js';
import { LIVE_SOURCE_INDEX } from './data/liveSourceIndex.js';

// Per-chapter lazy dynamic imports so initial load drops ~10× (no monolithic chunk!)
const CHAPTER_LOADERS = {
  home: () => import('./chapters/home.js'),
  'browser-arch': () => import('./chapters/browser-arch.js'),
  pipeline: () => import('./chapters/pipeline.js'),
  'frame-pipeline': () => import('./chapters/frame-pipeline.js'),
  domcss: () => import('./chapters/domcss.js'),
  renderingng: () => import('./chapters/renderingng.js'),
  jsengine: () => import('./chapters/jsengine.js'),
  workers: () => import('./chapters/workers.js'),
  wasm: () => import('./chapters/wasm.js'),
  canvas: () => import('./chapters/canvas.js'),
  webgl: () => import('./chapters/webgl.js'),
  webgpu: () => import('./chapters/webgpu.js'),
  gpui: () => import('./chapters/gpui.js'),
  procedural: () => import('./chapters/procedural.js'),
  audio: () => import('./chapters/audio.js'),
  webcodecs: () => import('./chapters/webcodecs.js'),
  ai: () => import('./chapters/ai.js'),
  storage: () => import('./chapters/storage.js'),
  security: () => import('./chapters/security.js'),
  crdt: () => import('./chapters/crdt.js'),
  networking: () => import('./chapters/networking.js'),
  websockets: () => import('./chapters/websockets.js'),
  architecture: () => import('./chapters/architecture.js'),
};

// Honest classification per chapter: which labs run REAL browser APIs vs visual simulations
const LAB_REAL_IDS = new Set([
  'jsengine',      // Lab 6B executes real 8M JS property-lookup benchmark
  'workers',       // real OS Web Worker pool + structured clone/transferable bench
  'wasm',          // real compiled 1,743-byte renderer.wasm binary
  'canvas',        // real Canvas 2D Context & ImageData pixel manipulation
  'webgl',         // real GPU WebGL shader compilation & rasterizer
  'audio',         // real AudioContext + BiquadFilter + AnalyserNode FFT
  'storage',       // real localStorage / sessionStorage / IndexedDB / StorageManager
  'frame-pipeline', // real 120-DOM-node reflow thrashing loop (Lab 3B)
]);
const LAB_REAL_OVERRIDES = {
  'Lab 1A': 'sim', 'Lab 1B': 'sim',
  'Lab 2A': 'sim', 'Lab 2B': 'real',
  'Lab 3A': 'sim', 'Lab 3B': 'real',
  'Lab 4A': 'sim', 'Lab 4B': 'real',
  'Lab 04A': 'sim', 'Lab 04B': 'sim', 'Lab 04C': 'real', 'Lab 04D': 'real',
  'Lab 05A': 'sim', 'Lab 05B': 'sim', 'Lab 05C': 'sim',
  'Lab 6A': 'sim', 'Lab 6B': 'real',
  'Lab 7A': 'real', 'Lab 7B': 'real', 'Lab 7C': 'sim',
  'Lab 8A': 'real', 'Lab 8B': 'real', 'Lab 8C': 'sim',
  'Lab 9A': 'real', 'Lab 9B': 'real', 'Lab 9C': 'real',
  'Lab 10A': 'real', 'Lab 10B': 'sim', 'Lab 10C': 'real',
  'Lab 11A': 'sim', 'Lab 11B': 'sim',
  'Lab 12A': 'sim', 'Lab 12B': 'sim',
  'Lab 13A': 'real',
  'Lab 14A': 'real', 'Lab 14B': 'sim',
  'Lab 15A': 'real', 'Lab 15B': 'sim',
  'Lab 16A': 'real', 'Lab 16B': 'sim',
  'Lab 17A': 'real', 'Lab 17B': 'sim',
  'Lab 18A': 'sim', 'Lab 18B': 'sim', 'Lab 18C': 'sim',
  'Lab 19A': 'sim',
  'Lab 20A': 'sim', 'Lab 20B': 'sim',
  'Lab 21A': 'real', 'Lab 21B': 'sim',
  'Lab 22A': 'sim', 'Lab 22B': 'sim',
};

const METAS = CHAPTER_METAS;
const META_MAP = new Map(METAS.map((m) => [m.id, m]));
const CHAPTER_CACHE = new Map();

const STORAGE_KEY = 'bil_visited_chapters';
const THEME_KEY = 'bil_theme';

function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function setTheme(theme) {
  if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  try { localStorage.setItem(THEME_KEY, theme); } catch {}
  syncThemeButtons();
}

function syncThemeButtons() {
  const isDark = getTheme() === 'dark';
  const sidebarBtn = document.querySelector('#theme-toggle-sidebar');
  if (sidebarBtn) sidebarBtn.textContent = isDark ? '☀ Light' : '☾ Dark';
  const mobileBtn = document.querySelector('#theme-toggle-mobile');
  if (mobileBtn) {
    mobileBtn.textContent = isDark ? '☀' : '☾';
    mobileBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  }
}

function getVisited() {
  try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); }
  catch { return new Set(); }
}

function markVisited(id) {
  if (id === 'home') return;
  const set = getVisited();
  set.add(id);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...set])); } catch {}
}

function resetAllProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('bil_quizzes');
  } catch {}
  navigate(currentChapterId, false);
}

function buildShell() {
  const totalChapters = METAS.length - 1;
  return `
    <div class="reading-progress" aria-hidden="true">
      <div class="reading-progress-fill" id="reading-progress-fill"></div>
    </div>

    <div class="mobile-bar">
      <button class="mobile-brand" data-nav="home" style="background:none;padding:0;cursor:pointer;">
        <span class="brand-mark" style="width:26px;height:26px">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <path d="M5 17L12 5L19 17H5Z" stroke="#F7F5F0" stroke-width="2" stroke-linejoin="round"/>
            <circle cx="12" cy="14" r="2.2" fill="#B84A27"/>
          </svg>
        </span>
        <span>Browser Internals</span>
      </button>
      <div class="mobile-actions">
        <button class="theme-btn" id="mobile-search-btn" aria-label="Search handbook" style="min-height:40px;padding:0.45rem 0.6rem;font-size:0.95rem">⌕</button>
        <button class="theme-btn" id="mobile-ann-btn" aria-label="Open annotations" style="min-height:40px;padding:0.45rem 0.6rem;font-size:0.88rem;gap:0.25rem">✎<span class="ann-badge-count" data-ann-count></span></button>
        <button class="theme-btn" id="theme-toggle-mobile" aria-label="Toggle dark mode" style="min-height:40px;padding:0.45rem 0.6rem;font-size:0.95rem">☾</button>
        <button class="menu-btn" id="mobile-menu-btn" aria-label="Toggle chapter menu">Menu ☰</button>
      </div>
    </div>

    <div class="sidebar-backdrop" id="sidebar-backdrop"></div>

    <div class="app-shell">
      <aside class="sidebar" id="sidebar" aria-label="Handbook Navigation">
        <div class="sidebar-header">
          <button class="brand-link" data-nav="home" style="background:none;padding:0;cursor:pointer;text-align:left;width:100%">
            <div class="brand-mark">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                <path d="M5 17L12 5L19 17H5Z" stroke="#F7F5F0" stroke-width="2" stroke-linejoin="round"/>
                <circle cx="12" cy="14" r="2.2" fill="#B84A27"/>
                <path d="M5 20.5H19" stroke="#6DA8C9" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
            </div>
            <div>
              <div class="brand-title">Browser Internals</div>
              <div class="brand-sub">Engineering Handbook</div>
            </div>
          </button>

          <div class="sidebar-tools">
            <button class="tool-pill-btn" id="sidebar-search-btn" type="button">
              <span>⌕ Search</span>
              <span class="tool-kbd">⌘K</span>
            </button>
            <button class="tool-pill-btn" id="sidebar-ann-btn" type="button" title="Saved highlights & comments">
              <span>✎ Notes</span>
              <span class="ann-badge-count" data-ann-count></span>
            </button>
          </div>

          <div class="progress-box">
            <div class="progress-meta">
              <span>Progress · <button class="reset-progress-btn" id="reset-progress-btn" type="button" title="Clear visited chapters and quiz answers">Reset</button></span>
              <span id="progress-label">0 / ${totalChapters}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" id="progress-fill" style="width:0%"></div>
            </div>
          </div>
        </div>

        <nav class="sidebar-nav" id="sidebar-nav"></nav>

        <div class="sidebar-footer">
          <span>← / → · ⌘K</span>
          <button class="theme-btn" id="theme-toggle-sidebar" type="button">☾ Dark</button>
        </div>
      </aside>

      <main class="main-stage" id="main-stage">
        <article class="article" id="article"></article>
      </main>
    </div>
  `;
}

function renderSidebar(activeId) {
  const visited = getVisited();
  const totalChapters = METAS.length - 1;
  const doneCount = [...visited].filter((id) => id !== 'home' && META_MAP.has(id)).length;
  document.querySelector('#progress-label').textContent = `${doneCount} / ${totalChapters}`;
  document.querySelector('#progress-fill').style.width = `${Math.round((doneCount / totalChapters) * 100)}%`;

  const nav = document.querySelector('#sidebar-nav');
  nav.innerHTML = `
    <div class="nav-section-label">Start</div>
    ${METAS.filter((m) => m.id === 'home')
      .map(
        (m) => `
      <button class="nav-item ${activeId === m.id ? 'active' : ''}" data-nav="${m.id}">
        <span class="nav-num">${m.num}</span>
        <span class="nav-item-text">
          <span class="nav-item-title">${m.title}</span>
          <span class="nav-item-sub">${m.subtitle}</span>
        </span>
      </button>`
      )
      .join('')}
    <div class="nav-section-label" style="margin-top:0.65rem">Chapters (${totalChapters})</div>
    ${METAS.filter((m) => m.id !== 'home')
      .map(
        (m) => `
      <button class="nav-item ${activeId === m.id ? 'active' : ''} ${visited.has(m.id) ? 'visited' : ''}" data-nav="${m.id}">
        <span class="nav-num">${m.num}</span>
        <span class="nav-item-text">
          <span class="nav-item-title">${m.title}</span>
          <span class="nav-item-sub">${m.readTime}</span>
        </span>
        <span class="nav-check" aria-hidden="true">${visited.has(m.id) ? '✓' : ''}</span>
      </button>`
      )
      .join('')}
  `;
  bindNavButtons(nav);
}

function buildPager(activeId) {
  const idx = METAS.findIndex((m) => m.id === activeId);
  if (activeId === 'home') return '';
  const prev = idx > 0 ? METAS[idx - 1] : null;
  const next = idx < METAS.length - 1 ? METAS[idx + 1] : null;
  return `
    <div class="chapter-pager">
      ${
        prev
          ? `<button class="pager-btn prev" data-nav="${prev.id}">
               <span class="pager-dir">← Previous</span>
               <span class="pager-title">${prev.num} · ${prev.title}</span>
             </button>`
          : '<div></div>'
      }
      ${
        next
          ? `<button class="pager-btn next" data-nav="${next.id}">
               <span class="pager-dir">Next chapter →</span>
               <span class="pager-title">${next.num} · ${next.title}</span>
             </button>`
          : `<button class="pager-btn next" data-nav="home">
               <span class="pager-dir">Back to start →</span>
               <span class="pager-title">Overview &amp; Atlas</span>
             </button>`
      }
    </div>
  `;
}

function buildLazyLiveSourceShell(id) {
  const entry = LIVE_SOURCE_INDEX[id];
  if (!entry) return '';
  return `
    <div style="margin-top:2.4rem">
      <div class="chapter-kicker" style="margin-bottom:1.25rem">Full Unminified Live Rendering Code (Lazy-Loaded)</div>
      <details class="deep-dive live-code-drawer" data-lazy-source="${id}">
        <summary><span class="live-code-badge">&lt;/&gt; LIVE SOURCE</span> Complete exact mount() source — ${escapeHtml(entry.file)} (${entry.lines} lines)</summary>
        <div class="dd-content" style="padding:0">
          <div class="code-well" style="margin:0;border:none;border-radius:0 0 var(--radius-md) var(--radius-md)">
            <div class="code-header">
              <span>${escapeHtml(entry.file)}</span>
              <span style="display:flex;align-items:center;gap:0.55rem">
                <span>JS</span>
                <button class="copy-code-btn" type="button" data-copy-code>Copy</button>
              </span>
            </div>
            <pre><code data-lazy-code>// Loading source chunk on demand…</code></pre>
          </div>
        </div>
      </details>
    </div>
  `;
}

function bindLazySourceDrawers(article) {
  article.querySelectorAll('details[data-lazy-source]').forEach((details) => {
    let loaded = false;
    details.addEventListener('toggle', async () => {
      if (!details.open || loaded) return;
      loaded = true;
      const id = details.dataset.lazySource;
      const codeEl = details.querySelector('[data-lazy-code]');
      const entry = LIVE_SOURCE_INDEX[id];
      if (!entry || !codeEl) return;
      try {
        const mod = await entry.load();
        codeEl.innerHTML = highlightCode(String(mod.default || '').trim(), 'js');
      } catch {
        codeEl.textContent = '// Failed to load live source chunk.';
      }
    });
  });
}

function applyLabBadges(article, chapterId) {
  article.querySelectorAll('.lab-kicker').forEach((el) => {
    if (el.querySelector('.lab-badge')) return;
    const m = el.textContent.match(/Lab\s+(\d+[A-Z])/);
    const key = m ? `Lab ${m[1]}` : '';
    const kind = LAB_REAL_OVERRIDES[key] || (LAB_REAL_IDS.has(chapterId) ? 'real' : 'sim');
    const badge = document.createElement('span');
    badge.className = `lab-badge ${kind}`;
    badge.textContent = kind === 'real' ? 'REAL API' : 'SIMULATION';
    badge.title = kind === 'real'
      ? 'Runs live against real browser engine / hardware APIs'
      : 'Interactive visual simulation designed for universal compatibility';
    el.appendChild(badge);
  });
}

let activeCleanup = createCleanupRegistry();
let currentChapterId = 'home';
let navSeq = 0;
let annotations = null;
let search = null;
let glossary = null;

function closeDrawer() {
  document.querySelector('#sidebar')?.classList.remove('open');
  document.querySelector('#sidebar-backdrop')?.classList.remove('open');
}

function updateReadingProgress() {
  const fill = document.querySelector('#reading-progress-fill');
  if (!fill) return;
  const docH = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docH > 0 ? Math.max(0, Math.min(100, (window.scrollY / docH) * 100)) : 0;
  fill.style.width = `${pct.toFixed(1)}%`;
}

function scrollToText(query) {
  if (!query || query.length < 2) return;
  const article = document.querySelector('#article');
  if (!article) return;
  const q = query.toLowerCase();
  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue && node.nodeValue.toLowerCase().includes(q)) {
      const target = node.parentElement;
      if (target && target.offsetParent !== null) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        break;
      }
    }
  }
}

async function navigate(id, pushHash = true, afterMount = null) {
  const target = META_MAP.has(id) ? id : 'home';
  const mySeq = ++navSeq;
  currentChapterId = target;
  if (pushHash && location.hash !== `#${target}`) {
    history.pushState(null, '', `#${target}`);
  }

  activeCleanup.flush();
  activeCleanup = createCleanupRegistry();

  markVisited(target);
  renderSidebar(target);
  closeDrawer();
  glossary?.hide();

  const article = document.querySelector('#article');
  let mod = CHAPTER_CACHE.get(target);
  if (!mod) {
    article.innerHTML = `<div class="chapter-loading">Loading Chapter ${META_MAP.get(target)?.num || ''}…</div>`;
    mod = await CHAPTER_LOADERS[target]();
    CHAPTER_CACHE.set(target, mod);
    if (mySeq !== navSeq) return; // superseded by a newer click
  }

  article.innerHTML = mod.render(METAS) + buildLazyLiveSourceShell(target) + buildPager(target);

  // Re-trigger subtle entrance animation
  article.style.animation = 'none';
  void article.offsetWidth;
  article.style.animation = '';

  bindNavButtons(article);
  bindQuizzes(article);
  bindCopyButtons(article);
  bindLazySourceDrawers(article);
  applyLabBadges(article, target);
  mod.mount(article, activeCleanup);

  const homeSearchBtn = article.querySelector('#home-open-search');
  if (homeSearchBtn) homeSearchBtn.addEventListener('click', () => search?.open());

  glossary?.decorate(article, target);
  annotations?.applyHighlights();

  document.title = `${mod.meta.title} — The Browser Internals Handbook`;
  window.scrollTo({ top: 0, behavior: 'instant' });
  updateReadingProgress();

  if (afterMount) setTimeout(afterMount, 60);
}

function bindNavButtons(root) {
  root.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.nav);
    });
  });
}

// Bootstrap
const app = document.querySelector('#app');
app.innerHTML = buildShell();

search = createSearchPalette({
  onSelect: (id, q) => navigate(id, true, () => scrollToText(q)),
});

glossary = createGlossaryController({
  onNavigate: (id) => navigate(id),
});

annotations = createAnnotationManager({
  getCurrentChapter: () => META_MAP.get(currentChapterId),
  getArticleEl: () => document.querySelector('#article'),
  onJump: (chapterId, cb) => {
    if (chapterId === currentChapterId) cb();
    else navigate(chapterId, true, cb);
  },
});

document.querySelector('#sidebar-search-btn').addEventListener('click', () => { closeDrawer(); search.open(); });
document.querySelector('#mobile-search-btn').addEventListener('click', () => search.open());
document.querySelector('#sidebar-ann-btn').addEventListener('click', () => { closeDrawer(); annotations.openDrawer(); });
document.querySelector('#mobile-ann-btn').addEventListener('click', () => annotations.openDrawer());

document.querySelector('#mobile-menu-btn').addEventListener('click', () => {
  document.querySelector('#sidebar').classList.toggle('open');
  document.querySelector('#sidebar-backdrop').classList.toggle('open');
});
document.querySelector('#sidebar-backdrop').addEventListener('click', closeDrawer);
bindNavButtons(document.querySelector('.mobile-bar'));
bindNavButtons(document.querySelector('.sidebar-header'));

// Dark / light theme toggles
const onToggleTheme = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark');
document.querySelector('#theme-toggle-sidebar').addEventListener('click', onToggleTheme);
document.querySelector('#theme-toggle-mobile').addEventListener('click', onToggleTheme);
syncThemeButtons();

// Two-click inline Reset Progress button (preserves user annotations!)
let resetTimer = null;
const resetBtn = document.querySelector('#reset-progress-btn');
resetBtn.addEventListener('click', () => {
  if (resetBtn.dataset.armed === '1') {
    clearTimeout(resetTimer);
    resetBtn.dataset.armed = '0';
    resetBtn.textContent = 'Reset';
    resetBtn.classList.remove('confirm');
    resetAllProgress();
  } else {
    resetBtn.dataset.armed = '1';
    resetBtn.textContent = 'Sure?';
    resetBtn.classList.add('confirm');
    resetTimer = setTimeout(() => {
      resetBtn.dataset.armed = '0';
      resetBtn.textContent = 'Reset';
      resetBtn.classList.remove('confirm');
    }, 3000);
  }
});

window.addEventListener('scroll', updateReadingProgress, { passive: true });
window.addEventListener('resize', updateReadingProgress, { passive: true });

window.addEventListener('hashchange', () => {
  const id = location.hash.replace(/^#/, '') || 'home';
  navigate(id, false);
});

window.addEventListener('keydown', (e) => {
  const isMod = e.metaKey || e.ctrlKey;
  if (isMod && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (search.isOpen()) search.close();
    else { annotations.closeAny(); glossary.hide(); closeDrawer(); search.open(); }
    return;
  }
  if (e.key === 'Escape') {
    if (search.isOpen()) { search.close(); return; }
    if (annotations.isOpen()) { annotations.closeAny(); return; }
    glossary.hide();
    closeDrawer();
    return;
  }
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (search.isOpen() || annotations.isOpen()) return;
  if (e.key === '/' && !isMod && !e.altKey) {
    e.preventDefault();
    search.open();
    return;
  }
  if (isMod || e.altKey) return;
  const cur = location.hash.replace(/^#/, '') || 'home';
  const idx = METAS.findIndex((m) => m.id === cur);
  if (e.key === 'ArrowRight' && idx < METAS.length - 1) navigate(METAS[idx + 1].id);
  if (e.key === 'ArrowLeft' && idx > 0) navigate(METAS[idx - 1].id);
});

detectRefreshRate();
const initial = location.hash.replace(/^#/, '') || 'home';
navigate(initial, false);
