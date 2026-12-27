// Full-text Command Palette Search (⌘K / Ctrl+K / /) across all handbook chapters
import { escapeHtml } from './ui.js';

export function createSearchPalette({ modules, onSelect }) {
  // Build lightweight search index lazily on first open so initial boot stays instant
  let index = null;
  let activeIdx = 0;
  let currentMatches = [];

  function ensureIndex() {
    if (index) return index;
    const parser = new DOMParser();
    index = modules.map((mod) => {
      let text = '';
      let headings = [];
      try {
        const html = mod.render(modules.map((m) => m.meta));
        const doc = parser.parseFromString(html, 'text/html');
        headings = [...doc.querySelectorAll('h1, h2, h3, .lab-title')]
          .map((el) => el.textContent.trim())
          .filter(Boolean);
        text = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
      } catch {
        text = `${mod.meta.title} ${mod.meta.subtitle}`;
      }
      return {
        id: mod.meta.id,
        num: mod.meta.num,
        title: mod.meta.title,
        subtitle: mod.meta.subtitle,
        headings,
        text,
        lower: `${mod.meta.title} ${mod.meta.subtitle} ${text}`.toLowerCase(),
      };
    });
    return index;
  }

  const backdrop = document.createElement('div');
  backdrop.className = 'cmd-backdrop';
  backdrop.id = 'cmd-backdrop';
  backdrop.innerHTML = `
    <div class="cmd-dialog" role="dialog" aria-modal="true" aria-label="Search handbook">
      <div class="cmd-input-row">
        <span class="cmd-icon">⌕</span>
        <input class="cmd-input" id="cmd-input" type="text" placeholder="Search 19 chapters, concepts, APIs, errors…" autocomplete="off" spellcheck="false" />
        <kbd class="cmd-kbd">ESC</kbd>
      </div>
      <div class="cmd-results" id="cmd-results"></div>
      <div class="cmd-footer">
        <span>↑↓ select</span>
        <span>↵ jump</span>
        <span>⌘K / / search</span>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const input = backdrop.querySelector('#cmd-input');
  const resultsEl = backdrop.querySelector('#cmd-results');

  function snippetFor(entry, query) {
    if (!query) return entry.subtitle;
    const pos = entry.text.toLowerCase().indexOf(query);
    if (pos === -1) return entry.subtitle;
    const start = Math.max(0, pos - 42);
    const end = Math.min(entry.text.length, pos + query.length + 78);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < entry.text.length ? '…' : '';
    const slice = entry.text.slice(start, end);
    const rel = pos - start;
    return (
      prefix +
      escapeHtml(slice.slice(0, rel)) +
      `<mark class="cmd-hl">${escapeHtml(slice.slice(rel, rel + query.length))}</mark>` +
      escapeHtml(slice.slice(rel + query.length)) +
      suffix
    );
  }

  function renderResults(rawQ) {
    const q = rawQ.trim().toLowerCase();
    const docs = ensureIndex();
    if (!q) {
      currentMatches = docs.slice(0, 10).map((d) => ({ entry: d, heading: d.headings[0] || d.title, score: 1 }));
    } else {
      const terms = q.split(/\s+/).filter(Boolean);
      currentMatches = docs
        .map((d) => {
          let score = 0;
          const titleL = d.title.toLowerCase();
          const subL = d.subtitle.toLowerCase();
          let matchedHeading = '';
          for (const term of terms) {
            if (!d.lower.includes(term)) return null;
            if (titleL.includes(term)) score += 30;
            if (subL.includes(term)) score += 12;
            const h = d.headings.find((hd) => hd.toLowerCase().includes(term));
            if (h) {
              score += 18;
              if (!matchedHeading) matchedHeading = h;
            }
            const occurrences = d.lower.split(term).length - 1;
            score += Math.min(occurrences, 12);
          }
          return { entry: d, heading: matchedHeading || d.headings[0] || d.title, score };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);
    }

    if (activeIdx >= currentMatches.length) activeIdx = 0;
    if (!currentMatches.length) {
      resultsEl.innerHTML = `<div class="cmd-empty">No matches for “${escapeHtml(rawQ.trim())}”</div>`;
      return;
    }

    resultsEl.innerHTML = currentMatches
      .map(
        ({ entry, heading }, i) => `
        <button class="cmd-item ${i === activeIdx ? 'active' : ''}" data-idx="${i}" type="button">
          <div class="cmd-item-top">
            <span class="cmd-num">${entry.num}</span>
            <span class="cmd-title">${escapeHtml(entry.title)}</span>
            ${heading && heading !== entry.title ? `<span class="cmd-sec">${escapeHtml(heading.slice(0, 40))}</span>` : ''}
          </div>
          <div class="cmd-snippet">${snippetFor(entry, q)}</div>
        </button>`
      )
      .join('');

    resultsEl.querySelectorAll('.cmd-item').forEach((btn) => {
      btn.addEventListener('click', () => pick(Number(btn.dataset.idx)));
    });
  }

  function pick(i) {
    const match = currentMatches[i];
    if (!match) return;
    const q = input.value.trim();
    close();
    onSelect(match.entry.id, q);
  }

  function open() {
    ensureIndex();
    backdrop.classList.add('open');
    activeIdx = 0;
    renderResults(input.value);
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  }

  function close() {
    backdrop.classList.remove('open');
    input.blur();
  }

  function isOpen() {
    return backdrop.classList.contains('open');
  }

  input.addEventListener('input', () => {
    activeIdx = 0;
    renderResults(input.value);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentMatches.length) {
        activeIdx = (activeIdx + 1) % currentMatches.length;
        renderResults(input.value);
        resultsEl.querySelector('.cmd-item.active')?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentMatches.length) {
        activeIdx = (activeIdx - 1 + currentMatches.length) % currentMatches.length;
        renderResults(input.value);
        resultsEl.querySelector('.cmd-item.active')?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(activeIdx);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  return { open, close, isOpen };
}
