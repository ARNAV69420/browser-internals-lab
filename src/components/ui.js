// Shared UI & Canvas utilities for Browser Internals Lab

export function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Lightweight token highlighter for code wells (JS, GLSL, WAT)
export function highlightCode(code, lang = 'js') {
  let out = escapeHtml(code);
  const comments = [];
  const strings = [];

  // Shield comments
  if (lang === 'wat') {
    out = out.replace(/;;.*$/gm, (m) => {
      comments.push(m);
      return `\x00C${comments.length - 1}\x00`;
    });
  } else if (lang === 'sh' || lang === 'bash' || lang === 'toml') {
    out = out.replace(/#.*$/gm, (m) => {
      comments.push(m);
      return `\x00C${comments.length - 1}\x00`;
    });
  } else {
    out = out.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, (m) => {
      comments.push(m);
      return `\x00C${comments.length - 1}\x00`;
    });
  }

  // Shield strings
  out = out.replace(/("(?:\\.|[^"])*"|'(?:\\.|[^'])*')/g, (m) => {
    strings.push(m);
    return `\x00S${strings.length - 1}\x00`;
  });

  if (lang === 'glsl') {
    out = out.replace(/\b(uniform|attribute|varying|in|out|const|return|if|else|for|while|break|continue|precision|highp|mediump|lowp|void|struct)\b/g, '<span class="tok-kw">$1</span>');
    out = out.replace(/\b(float|int|bool|vec2|vec3|vec4|mat2|mat3|mat4|sampler2D)\b/g, '<span class="tok-type">$1</span>');
    out = out.replace(/\b(sin|cos|tan|abs|sqrt|pow|exp|log|min|max|clamp|mix|smoothstep|step|fract|floor|dot|cross|normalize|length|reflect|distance)\b(?=\s*\()/g, '<span class="tok-fn">$1</span>');
  } else if (lang === 'rust') {
    out = out.replace(/\b(pub|fn|let|mut|const|static|unsafe|extern|use|mod|struct|impl|enum|match|if|else|for|while|loop|return|as|in|true|false|where|type)\b/g, '<span class="tok-kw">$1</span>');
    out = out.replace(/\b(usize|isize|u8|u16|u32|u64|i8|i16|i32|i64|f32|f64|bool|str|String|Vec|Option|Result|Box)\b/g, '<span class="tok-type">$1</span>');
    out = out.replace(/\b([a-z_][a-z0-9_]*)(?=\s*\()/g, '<span class="tok-fn">$1</span>');
  } else if (lang === 'toml') {
    out = out.replace(/^(\[[^\]]+\])/gm, '<span class="tok-fn">$1</span>');
    out = out.replace(/^([a-z0-9_-]+)(?=\s*=)/gm, '<span class="tok-type">$1</span>');
    out = out.replace(/\b(true|false)\b/g, '<span class="tok-kw">$1</span>');
  } else if (lang === 'css') {
    out = out.replace(/([a-z-]+)(?=\s*:)/g, '<span class="tok-type">$1</span>');
    out = out.replace(/(\.[a-zA-Z_-][a-zA-Z0-9_-]*)/g, '<span class="tok-fn">$1</span>');
    out = out.replace(/\b(auto|isolate|none|block|flex|grid|absolute|relative|fixed)\b/g, '<span class="tok-kw">$1</span>');
  } else if (lang === 'wat') {
    out = out.replace(/\b(module|func|param|result|local|global|mut|memory|data|table|elem|type|export|import|loop|block|if|then|else|end|br|br_if|br_table|return|call|call_indirect|drop|select|funcref|externref)\b/g, '<span class="tok-kw">$1</span>');
    out = out.replace(/\b(i32|i64|f32|f64|v128|local|global|memory)(?:\.[a-z0-9_]+)?\b/g, '<span class="tok-type">$&</span>');
    out = out.replace(/(\$[a-zA-Z0-9_.-]+)/g, '<span class="tok-fn">$1</span>');
  } else {
    out = out.replace(/\b(const|let|var|function|async|await|return|if|else|for|while|new|class|import|export|from|of|in|true|false|null|undefined|try|catch)\b/g, '<span class="tok-kw">$1</span>');
    out = out.replace(/\b(WebAssembly|Float32Array|Float64Array|Uint8Array|Uint8ClampedArray|Uint32Array|Int32Array|ArrayBuffer|SharedArrayBuffer|Atomics|Worker|OffscreenCanvas|ImageData|AudioContext|Promise|Math)\b/g, '<span class="tok-type">$1</span>');
  }

  // Numbers
  out = out.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');

  // Restore strings & comments
  out = out.replace(/\x00S(\d+)\x00/g, (_, i) => `<span class="tok-str">${strings[i]}</span>`);
  out = out.replace(/\x00C(\d+)\x00/g, (_, i) => `<span class="tok-com">${comments[i]}</span>`);
  return out;
}

export function codeWell(title, code, lang = 'js') {
  return `
    <div class="code-well">
      <div class="code-header">
        <span>${escapeHtml(title)}</span>
        <span>${lang.toUpperCase()}</span>
      </div>
      <pre><code>${highlightCode(code.trim(), lang)}</code></pre>
    </div>
  `;
}

export function deepDive(title, bodyHtml) {
  return `
    <details class="deep-dive">
      <summary>${escapeHtml(title)}</summary>
      <div class="dd-content">${bodyHtml}</div>
    </details>
  `;
}

export function liveCodeDrawer(title, code, lang = 'js') {
  return `
    <details class="deep-dive live-code-drawer">
      <summary><span class="live-code-badge">&lt;/&gt; LIVE SOURCE</span> ${escapeHtml(title)}</summary>
      <div class="dd-content" style="padding:0">
        <div class="code-well" style="margin:0;border:none;border-radius:0 0 var(--radius-md) var(--radius-md)">
          <div class="code-header">
            <span>${escapeHtml(title)}</span>
            <span style="display:flex;align-items:center;gap:0.55rem">
              <span>${lang.toUpperCase()}</span>
              <button class="copy-code-btn" type="button" data-copy-code>Copy</button>
            </span>
          </div>
          <pre><code>${highlightCode(code.trim(), lang)}</code></pre>
        </div>
      </div>
    </details>
  `;
}

export function bindCopyButtons(container) {
  container.querySelectorAll('[data-copy-code]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.closest('.code-well')?.querySelector('pre code')?.textContent || '';
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = 'Copied!';
      } catch {
        btn.textContent = 'Select manually';
      }
      setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
    });
  });
}

export function quizHtml(id, question, options, correctIdx, explanation) {
  const saved = getQuizState()[id];
  const optsHtml = options
    .map((opt, idx) => {
      let cls = 'quiz-opt';
      if (saved !== undefined) {
        if (idx === correctIdx) cls += ' correct';
        else if (idx === saved && saved !== correctIdx) cls += ' wrong';
      }
      return `<button class="${cls}" data-quiz-id="${id}" data-opt-idx="${idx}" ${saved !== undefined ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
    })
    .join('');

  return `
    <div class="quiz-box" data-quiz-box="${id}" data-correct="${correctIdx}" data-explanation="${escapeHtml(explanation)}">
      <div class="quiz-kicker">Check your intuition</div>
      <div class="quiz-q">${escapeHtml(question)}</div>
      <div class="quiz-options">${optsHtml}</div>
      <div class="quiz-feedback" style="${saved === undefined ? 'display:none' : ''}">
        ${saved !== undefined ? (saved === correctIdx ? '<strong>Spot on.</strong> ' : '<strong>Not quite.</strong> ') + escapeHtml(explanation) : ''}
      </div>
    </div>
  `;
}

function getQuizState() {
  try {
    return JSON.parse(localStorage.getItem('bil_quizzes') || '{}');
  } catch {
    return {};
  }
}

export function bindQuizzes(container) {
  container.querySelectorAll('.quiz-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.quizId;
      const idx = Number(btn.dataset.optIdx);
      const box = container.querySelector(`[data-quiz-box="${id}"]`);
      const correctIdx = Number(box.dataset.correct);
      const explanation = box.dataset.explanation;

      const state = getQuizState();
      state[id] = idx;
      try {
        localStorage.setItem('bil_quizzes', JSON.stringify(state));
      } catch {}

      box.querySelectorAll('.quiz-opt').forEach((b, i) => {
        b.disabled = true;
        if (i === correctIdx) b.classList.add('correct');
        else if (i === idx && idx !== correctIdx) b.classList.add('wrong');
      });

      const fb = box.querySelector('.quiz-feedback');
      fb.style.display = 'block';
      fb.innerHTML = (idx === correctIdx ? '<strong>Spot on.</strong> ' : '<strong>Not quite.</strong> ') + explanation;
    });
  });
}

// Configure a canvas backing store for sharp HiDPI rendering
export function fitCanvas(canvas, logicalW, logicalH) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(logicalW * dpr) || canvas.height !== Math.round(logicalH * dpr)) {
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, dpr, w: logicalW, h: logicalH };
}

// Register cleanup callbacks tied to chapter lifecycle
export function createCleanupRegistry() {
  const fns = [];
  return {
    add(fn) {
      fns.push(fn);
    },
    addRaf(id) {
      fns.push(() => cancelAnimationFrame(id));
    },
    flush() {
      while (fns.length) {
        try {
          fns.pop()();
        } catch {}
      }
    },
  };
}
