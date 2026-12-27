// LocalStorage-backed Text Selection Annotations & Comments with Highlighting and Export
import { escapeHtml } from './ui.js';

const ANN_KEY = 'bil_annotations';
const TAGS = ['Question', 'Unclear', 'Go Deeper', 'Typo', 'Great'];

function loadAnnotations() {
  try {
    const raw = JSON.parse(localStorage.getItem(ANN_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveAnnotations(list) {
  try {
    localStorage.setItem(ANN_KEY, JSON.stringify(list));
  } catch {}
}

function getNearestHeading(node) {
  let el = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  while (el && el.id !== 'article') {
    let prev = el;
    while (prev) {
      if (prev.matches && prev.matches('h1, h2.section-heading, h3.sub-heading')) {
        return prev.textContent.trim();
      }
      prev = prev.previousElementSibling;
    }
    el = el.parentElement;
  }
  return '';
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function createAnnotationManager({ getCurrentChapter, getArticleEl, onJump }) {
  let items = loadAnnotations();
  let scope = 'chapter'; // 'chapter' | 'all'
  let pendingSelection = null; // { quote, section, chapterId, chapterNum, chapterTitle }

  // --- Floating "+ Annotate" pill near text selection ---
  const pill = document.createElement('button');
  pill.className = 'ann-float-pill';
  pill.type = 'button';
  pill.innerHTML = '✎ Comment';
  document.body.appendChild(pill);

  // --- Comment composer modal ---
  const modal = document.createElement('div');
  modal.className = 'ann-modal-backdrop';
  modal.innerHTML = `
    <div class="ann-modal" role="dialog" aria-modal="true" aria-label="Add annotation">
      <div class="ann-modal-head">
        <span>Add Annotation</span>
        <button class="ann-icon-btn" id="ann-modal-close" type="button" aria-label="Cancel">✕</button>
      </div>
      <blockquote class="ann-quote-preview" id="ann-quote-preview"></blockquote>
      <div class="ann-tags" id="ann-tags">
        ${TAGS.map((t, i) => `<button type="button" class="ann-tag-btn ${i === 0 ? 'active' : ''}" data-tag="${t}">${t}</button>`).join('')}
      </div>
      <textarea class="ann-textarea" id="ann-comment-input" rows="3" placeholder="What’s unclear, wrong, or worth expanding?"></textarea>
      <div class="ann-modal-actions">
        <button class="btn btn-sm" id="ann-cancel-btn" type="button">Cancel</button>
        <button class="btn btn-sm btn-primary" id="ann-save-btn" type="button">Save Annotation</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  // --- Slide-over Annotations Drawer ---
  const drawerBackdrop = document.createElement('div');
  drawerBackdrop.className = 'ann-drawer-backdrop';
  drawerBackdrop.innerHTML = `
    <aside class="ann-drawer" role="dialog" aria-label="Saved annotations">
      <div class="ann-drawer-head">
        <div>
          <div class="ann-drawer-title">Annotations</div>
          <div class="ann-drawer-sub" id="ann-drawer-count">0 saved locally</div>
        </div>
        <button class="ann-icon-btn" id="ann-drawer-close" type="button" aria-label="Close annotations">✕</button>
      </div>
      <div class="ann-drawer-controls">
        <div class="seg-group" id="ann-scope-group">
          <button class="seg-btn active" data-scope="chapter" type="button">This Chapter</button>
          <button class="seg-btn" data-scope="all" type="button">All Chapters</button>
        </div>
      </div>
      <div class="ann-list" id="ann-list"></div>
      <div class="ann-drawer-footer">
        <div class="ann-export-row">
          <button class="btn btn-sm btn-primary" id="ann-copy-md" type="button">Copy MD</button>
          <button class="btn btn-sm" id="ann-dl-md" type="button">Export .md</button>
          <button class="btn btn-sm" id="ann-dl-json" type="button">Export .json</button>
        </div>
        <button class="reset-progress-btn" id="ann-clear-all" type="button">Clear all annotations</button>
      </div>
    </aside>
  `;
  document.body.appendChild(drawerBackdrop);

  let selectedTag = TAGS[0];
  let toastTimer = null;
  const toast = document.createElement('div');
  toast.className = 'ann-toast';
  document.body.appendChild(toast);

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('open'), 2200);
  }

  function syncBadges() {
    const count = items.length;
    document.querySelectorAll('[data-ann-count]').forEach((el) => {
      el.textContent = count > 0 ? String(count) : '';
      el.style.display = count > 0 ? 'inline-flex' : 'none';
    });
  }

  // Safely clear previous inline <mark class="bil-mark"> wrappers
  function clearMarks(article) {
    if (!article) return;
    article.querySelectorAll('mark.bil-mark').forEach((m) => {
      const parent = m.parentNode;
      if (!parent) return;
      while (m.firstChild) parent.insertBefore(m.firstChild, m);
      parent.removeChild(m);
      parent.normalize();
    });
  }

  // Safely highlight saved annotations inside text nodes (never touches canvas/inputs/scripts)
  function applyHighlights() {
    const article = getArticleEl();
    const ch = getCurrentChapter();
    if (!article || !ch) return;
    clearMarks(article);

    const chItems = items.filter((it) => it.chapterId === ch.id && it.quote && it.quote.length >= 2);
    if (!chItems.length) return;

    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'SELECT', 'CANVAS', 'BUTTON', 'MARK', 'SVG']);

    for (const ann of chItems) {
      const needle = ann.quote.trim();
      if (!needle) continue;
      const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          let p = node.parentElement;
          while (p && p !== article) {
            if (SKIP_TAGS.has(p.tagName)) return NodeFilter.FILTER_REJECT;
            p = p.parentElement;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });

      let node;
      while ((node = walker.nextNode())) {
        const idx = node.nodeValue.indexOf(needle);
        if (idx !== -1) {
          try {
            const range = document.createRange();
            range.setStart(node, idx);
            range.setEnd(node, idx + needle.length);
            const mark = document.createElement('mark');
            mark.className = 'bil-mark';
            mark.dataset.annId = ann.id;
            mark.title = `[${ann.tag}] ${ann.comment || '(highlight)'}`;
            range.surroundContents(mark);
            mark.addEventListener('click', (e) => {
              e.stopPropagation();
              openDrawer(ann.id);
            });
          } catch {
            // Skip multi-element boundaries gracefully; comment still appears in drawer!
          }
          break;
        }
      }
    }
  }

  function renderMarkdown() {
    if (!items.length) return '# Browser Internals Handbook — Annotations\n\n_No annotations saved._\n';
    const byCh = new Map();
    for (const it of items) {
      const key = `${it.chapterNum} — ${it.chapterTitle} (#${it.chapterId})`;
      if (!byCh.has(key)) byCh.set(key, []);
      byCh.get(key).push(it);
    }
    let md = `# Browser Internals Handbook — Annotations\n\nExported: ${new Date().toISOString()} (${items.length} note${items.length === 1 ? '' : 's'})\n`;
    for (const [heading, list] of byCh) {
      md += `\n## Ch ${heading}\n`;
      for (const it of list) {
        const sec = it.section ? ` · _${it.section}_` : '';
        md += `\n- **[${it.tag}]**${sec}\n`;
        md += `  > ${it.quote.replace(/\n+/g, ' ')}\n`;
        if (it.comment) md += `  - **Comment:** ${it.comment.replace(/\n+/g, ' ')}\n`;
      }
    }
    return md;
  }

  function renderDrawer(focusId = null) {
    const ch = getCurrentChapter();
    const visible = scope === 'all' ? items : items.filter((it) => it.chapterId === ch?.id);
    drawerBackdrop.querySelector('#ann-drawer-count').textContent = `${items.length} total · ${visible.length} shown`;

    const listEl = drawerBackdrop.querySelector('#ann-list');
    if (!visible.length) {
      listEl.innerHTML = `<div class="ann-empty">
        <strong>No annotations here yet.</strong>
        <p>Select any text inside a chapter and tap <em>✎ Comment</em> to save feedback, questions, or ideas locally.</p>
      </div>`;
      return;
    }

    listEl.innerHTML = visible
      .slice()
      .reverse()
      .map(
        (it) => `
        <div class="ann-card ${it.id === focusId ? 'pulse' : ''}" data-card-id="${it.id}">
          <div class="ann-card-meta">
            <span class="ann-badge">${escapeHtml(it.tag)}</span>
            <span class="ann-ch-meta">Ch ${escapeHtml(it.chapterNum)}${it.section ? ` · ${escapeHtml(it.section.slice(0, 26))}` : ''}</span>
          </div>
          <blockquote class="ann-card-quote">“${escapeHtml(it.quote)}”</blockquote>
          ${it.comment ? `<div class="ann-card-comment">${escapeHtml(it.comment)}</div>` : ''}
          <div class="ann-card-actions">
            <button class="ann-link-btn" data-jump="${it.id}" type="button">Jump to text</button>
            <button class="ann-link-btn danger" data-del="${it.id}" type="button">Remove</button>
          </div>
        </div>`
      )
      .join('');

    listEl.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.del;
        items = items.filter((it) => it.id !== id);
        saveAnnotations(items);
        syncBadges();
        applyHighlights();
        renderDrawer();
        showToast('Annotation removed');
      });
    });

    listEl.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ann = items.find((it) => it.id === btn.dataset.jump);
        if (!ann) return;
        closeDrawer();
        onJump(ann.chapterId, () => {
          applyHighlights();
          const mark = getArticleEl()?.querySelector(`mark.bil-mark[data-ann-id="${ann.id}"]`);
          if (mark) {
            mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
            mark.classList.add('flash');
            setTimeout(() => mark.classList.remove('flash'), 1400);
          }
        });
      });
    });

    if (focusId) {
      requestAnimationFrame(() => {
        listEl.querySelector(`[data-card-id="${focusId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }

  function openDrawer(focusId = null) {
    renderDrawer(focusId);
    drawerBackdrop.classList.add('open');
  }

  function closeDrawer() {
    drawerBackdrop.classList.remove('open');
  }

  function hidePill() {
    pill.classList.remove('visible');
  }

  function checkSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) { hidePill(); return; }
    const text = sel.toString().replace(/\s+/g, ' ').trim();
    if (text.length < 3 || text.length > 600) { hidePill(); return; }
    const article = getArticleEl();
    if (!article || !article.contains(sel.anchorNode)) { hidePill(); return; }

    // Ignore selections inside inputs/textareas/modals
    const anchorEl = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
    if (anchorEl?.closest('input, textarea, select, .ann-modal, .ann-drawer, .cmd-dialog')) {
      hidePill();
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) { hidePill(); return; }

    const ch = getCurrentChapter();
    pendingSelection = {
      quote: text,
      section: getNearestHeading(sel.anchorNode),
      chapterId: ch?.id || 'home',
      chapterNum: ch?.num || '00',
      chapterTitle: ch?.title || 'Overview',
    };

    const left = Math.max(12, Math.min(window.innerWidth - 130, rect.left + rect.width / 2 - 54));
    const top = Math.max(12, rect.top - 42);
    pill.style.left = `${left}px`;
    pill.style.top = `${top}px`;
    pill.classList.add('visible');
  }

  let selTimer = null;
  document.addEventListener('mouseup', () => {
    clearTimeout(selTimer);
    selTimer = setTimeout(checkSelection, 20);
  });
  document.addEventListener('selectionchange', () => {
    clearTimeout(selTimer);
    selTimer = setTimeout(checkSelection, 160);
  });
  window.addEventListener('scroll', hidePill, { passive: true });

  pill.addEventListener('mousedown', (e) => e.preventDefault());
  pill.addEventListener('click', () => {
    if (!pendingSelection) return;
    hidePill();
    modal.querySelector('#ann-quote-preview').textContent = `“${pendingSelection.quote}”`;
    modal.querySelector('#ann-comment-input').value = '';
    modal.classList.add('open');
    requestAnimationFrame(() => modal.querySelector('#ann-comment-input').focus());
  });

  modal.querySelectorAll('.ann-tag-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      modal.querySelectorAll('.ann-tag-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedTag = btn.dataset.tag;
    });
  });

  function closeModal() {
    modal.classList.remove('open');
    pendingSelection = null;
  }

  modal.querySelector('#ann-modal-close').addEventListener('click', closeModal);
  modal.querySelector('#ann-cancel-btn').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  modal.querySelector('#ann-save-btn').addEventListener('click', () => {
    if (!pendingSelection) return;
    const comment = modal.querySelector('#ann-comment-input').value.trim();
    const rec = {
      id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...pendingSelection,
      tag: selectedTag,
      comment,
      createdAt: new Date().toISOString(),
    };
    items.push(rec);
    saveAnnotations(items);
    window.getSelection()?.removeAllRanges();
    closeModal();
    syncBadges();
    applyHighlights();
    showToast('Annotation saved locally');
  });

  // Drawer wiring
  drawerBackdrop.querySelector('#ann-drawer-close').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', (e) => { if (e.target === drawerBackdrop) closeDrawer(); });
  drawerBackdrop.querySelectorAll('#ann-scope-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      drawerBackdrop.querySelectorAll('#ann-scope-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      scope = btn.dataset.scope;
      renderDrawer();
    });
  });

  drawerBackdrop.querySelector('#ann-copy-md').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(renderMarkdown());
      showToast('Copied Markdown to clipboard!');
    } catch {
      downloadFile('browser-internals-annotations.md', renderMarkdown(), 'text/markdown;charset=utf-8');
      showToast('Downloaded Markdown file');
    }
  });
  drawerBackdrop.querySelector('#ann-dl-md').addEventListener('click', () => {
    downloadFile('browser-internals-annotations.md', renderMarkdown(), 'text/markdown;charset=utf-8');
    showToast('Exported annotations.md');
  });
  drawerBackdrop.querySelector('#ann-dl-json').addEventListener('click', () => {
    downloadFile('browser-internals-annotations.json', JSON.stringify(items, null, 2), 'application/json;charset=utf-8');
    showToast('Exported annotations.json');
  });

  let clearTimer = null;
  const clearBtn = drawerBackdrop.querySelector('#ann-clear-all');
  clearBtn.addEventListener('click', () => {
    if (clearBtn.dataset.armed === '1') {
      clearTimeout(clearTimer);
      clearBtn.dataset.armed = '0';
      clearBtn.textContent = 'Clear all annotations';
      clearBtn.classList.remove('confirm');
      items = [];
      saveAnnotations(items);
      syncBadges();
      applyHighlights();
      renderDrawer();
      showToast('All annotations cleared');
    } else {
      clearBtn.dataset.armed = '1';
      clearBtn.textContent = 'Click again to clear all';
      clearBtn.classList.add('confirm');
      clearTimer = setTimeout(() => {
        clearBtn.dataset.armed = '0';
        clearBtn.textContent = 'Clear all annotations';
        clearBtn.classList.remove('confirm');
      }, 3000);
    }
  });

  syncBadges();

  return {
    applyHighlights,
    openDrawer,
    closeDrawer,
    syncBadges,
    isOpen: () => modal.classList.contains('open') || drawerBackdrop.classList.contains('open'),
    closeAny: () => {
      closeModal();
      closeDrawer();
      hidePill();
    },
  };
}
