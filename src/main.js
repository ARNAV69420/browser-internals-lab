import './styles/tokens.css';
import './styles/layout.css';
import './styles/labs.css';

import { bindQuizzes, createCleanupRegistry } from './components/ui.js';
import { detectRefreshRate } from './components/refreshRate.js';
import * as home from './chapters/home.js';
import * as pipeline from './chapters/pipeline.js';
import * as workers from './chapters/workers.js';
import * as wasm from './chapters/wasm.js';
import * as canvas from './chapters/canvas.js';
import * as webgl from './chapters/webgl.js';
import * as webgpu from './chapters/webgpu.js';
import * as gpui from './chapters/gpui.js';
import * as procedural from './chapters/procedural.js';
import * as audio from './chapters/audio.js';
import * as storage from './chapters/storage.js';
import * as crdt from './chapters/crdt.js';
import * as websockets from './chapters/websockets.js';

const MODULES = [
  home,
  pipeline,
  workers,
  wasm,
  canvas,
  webgl,
  webgpu,
  gpui,
  procedural,
  audio,
  storage,
  crdt,
  websockets,
];
const CHAPTER_MAP = new Map(MODULES.map((m) => [m.meta.id, m]));
const METAS = MODULES.map((m) => m.meta);

const STORAGE_KEY = 'bil_visited_chapters';
const THEME_KEY = 'bil_theme';

function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function setTheme(theme) {
  if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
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
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function markVisited(id) {
  if (id === 'home') return;
  const set = getVisited();
  set.add(id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {}
}

function resetAllProgress() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('bil_quizzes');
  } catch {}
  const cur = location.hash.replace(/^#/, '') || 'home';
  navigate(cur, false);
}

function buildShell() {
  return `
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
        <button class="theme-btn" id="theme-toggle-mobile" aria-label="Toggle dark mode" style="min-height:40px;padding:0.45rem 0.65rem;font-size:0.95rem">☾</button>
        <button class="menu-btn" id="mobile-menu-btn" aria-label="Toggle chapter menu">Chapters ☰</button>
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

          <div class="progress-box">
            <div class="progress-meta">
              <span>Progress · <button class="reset-progress-btn" id="reset-progress-btn" type="button" title="Clear visited chapters and quiz answers">Reset</button></span>
              <span id="progress-label">0 / 12</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" id="progress-fill" style="width:0%"></div>
            </div>
          </div>
        </div>

        <nav class="sidebar-nav" id="sidebar-nav"></nav>

        <div class="sidebar-footer">
          <span>← / → navigate</span>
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
  const doneCount = [...visited].filter((id) => id !== 'home' && CHAPTER_MAP.has(id)).length;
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
    <div class="nav-section-label" style="margin-top:0.65rem">Chapters</div>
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

let activeCleanup = createCleanupRegistry();

function closeDrawer() {
  document.querySelector('#sidebar')?.classList.remove('open');
  document.querySelector('#sidebar-backdrop')?.classList.remove('open');
}

function navigate(id, pushHash = true) {
  const target = CHAPTER_MAP.has(id) ? id : 'home';
  if (pushHash && location.hash !== `#${target}`) {
    history.pushState(null, '', `#${target}`);
  }

  activeCleanup.flush();
  activeCleanup = createCleanupRegistry();

  markVisited(target);
  renderSidebar(target);
  closeDrawer();

  const mod = CHAPTER_MAP.get(target);
  const article = document.querySelector('#article');
  article.innerHTML = mod.render(METAS) + buildPager(target);

  // Re-trigger subtle entrance animation
  article.style.animation = 'none';
  void article.offsetWidth;
  article.style.animation = '';

  bindNavButtons(article);
  bindQuizzes(article);
  mod.mount(article, activeCleanup);

  document.title = `${mod.meta.title} — The Browser Internals Handbook`;
  window.scrollTo({ top: 0, behavior: 'instant' });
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

// Two-click inline Reset Progress button (no ugly browser confirm dialog)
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

window.addEventListener('hashchange', () => {
  const id = location.hash.replace(/^#/, '') || 'home';
  navigate(id, false);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeDrawer(); return; }
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  const cur = location.hash.replace(/^#/, '') || 'home';
  const idx = METAS.findIndex((m) => m.id === cur);
  if (e.key === 'ArrowRight' && idx < METAS.length - 1) navigate(METAS[idx + 1].id);
  if (e.key === 'ArrowLeft' && idx > 0) navigate(METAS[idx - 1].id);
});

detectRefreshRate();
const initial = location.hash.replace(/^#/, '') || 'home';
navigate(initial, false);
