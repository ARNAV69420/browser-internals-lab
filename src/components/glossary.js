// Safe inline glossary decorator: wraps the FIRST occurrence of key technical terms
// inside .prose text nodes with an accessible hover/tap definition popover.
import { GLOSSARY } from '../data/glossary.js';
import { escapeHtml } from './ui.js';

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'CODE', 'PRE', 'INPUT', 'TEXTAREA', 'SELECT',
  'BUTTON', 'A', 'MARK', 'SVG', 'CANVAS', 'H1', 'H2', 'H3', 'SUMMARY', 'KBD',
]);

// Sort longest first so "Inline Cache" matches before shorter substrings
const SORTED = GLOSSARY.slice().sort((a, b) => b.term.length - a.term.length);
const TERM_MAP = new Map(SORTED.map((g) => [g.term.toLowerCase(), g]));
const ESCAPED = SORTED.map((g) => g.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const COMBINED_RE = new RegExp(`\\b(${ESCAPED.join('|')})\\b`, 'i');

export function createGlossaryController({ onNavigate }) {
  const pop = document.createElement('div');
  pop.className = 'gloss-popover';
  pop.setAttribute('role', 'tooltip');
  document.body.appendChild(pop);

  let hideTimer = null;
  let activeEl = null;

  function showFor(el) {
    const entry = TERM_MAP.get((el.dataset.gloss || '').toLowerCase());
    if (!entry) return;
    clearTimeout(hideTimer);
    activeEl = el;
    pop.innerHTML = `
      <div class="gloss-head">
        <strong>${escapeHtml(entry.term)}</strong>
        <button type="button" class="gloss-ch-link" data-jump-ch="${entry.ch}">Ch ${entry.num} →</button>
      </div>
      <div class="gloss-body">${escapeHtml(entry.def)}</div>
    `;
    pop.querySelector('[data-jump-ch]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      hide();
      onNavigate(entry.ch);
    });

    pop.classList.add('open');
    const r = el.getBoundingClientRect();
    const pw = Math.min(310, window.innerWidth - 24);
    pop.style.width = `${pw}px`;
    const left = Math.max(12, Math.min(window.innerWidth - pw - 12, r.left + r.width / 2 - pw / 2));
    const above = r.top > 130;
    const top = above ? r.top - pop.offsetHeight - 8 : r.bottom + 8;
    pop.style.left = `${left}px`;
    pop.style.top = `${Math.max(10, top)}px`;
  }

  function hide() {
    clearTimeout(hideTimer);
    pop.classList.remove('open');
    activeEl = null;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 180);
  }

  pop.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  pop.addEventListener('mouseleave', scheduleHide);
  document.addEventListener('click', (e) => {
    if (activeEl && !pop.contains(e.target) && !e.target.closest?.('.gloss-term')) hide();
  });
  window.addEventListener('scroll', hide, { passive: true });

  function decorate(article, currentChapterId) {
    if (!article || currentChapterId === 'home') return;
    const seen = new Set();
    const proseBlocks = article.querySelectorAll('.prose p, .prose li, .takeaways li');

    for (const block of proseBlocks) {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || node.nodeValue.trim().length < 3) return NodeFilter.FILTER_REJECT;
          let p = node.parentElement;
          while (p && p !== block) {
            if (SKIP_TAGS.has(p.tagName) || p.classList?.contains('gloss-term')) return NodeFilter.FILTER_REJECT;
            p = p.parentElement;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });

      const nodes = [];
      let n;
      while ((n = walker.nextNode())) nodes.push(n);

      for (const textNode of nodes) {
        const val = textNode.nodeValue;
        const m = COMBINED_RE.exec(val);
        if (!m) continue;
        const key = m[1].toLowerCase();
        if (seen.has(key)) continue;
        const entry = TERM_MAP.get(key);
        if (!entry) continue;
        seen.add(key);

        try {
          const range = document.createRange();
          range.setStart(textNode, m.index);
          range.setEnd(textNode, m.index + m[1].length);
          const span = document.createElement('span');
          span.className = 'gloss-term';
          span.tabIndex = 0;
          span.dataset.gloss = entry.term;
          range.surroundContents(span);

          span.addEventListener('mouseenter', () => showFor(span));
          span.addEventListener('mouseleave', scheduleHide);
          span.addEventListener('focus', () => showFor(span));
          span.addEventListener('blur', scheduleHide);
          span.addEventListener('click', (e) => {
            e.stopPropagation();
            if (activeEl === span && pop.classList.contains('open')) hide();
            else showFor(span);
          });
        } catch {
          // Skip safely on complex DOM boundaries
        }
        break;
      }
    }
  }

  return { decorate, hide };
}
