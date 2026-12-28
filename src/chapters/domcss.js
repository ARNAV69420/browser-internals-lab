import { codeWell, deepDive, escapeHtml, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'domcss',
  num: '04',
  title: 'DOM, CSS Layout & Compositor',
  subtitle: 'Right-to-left selectors, LayoutNG, stacking contexts & tiles',
  readTime: '17 min',
  cardDesc:
    'Trace how HTML & CSS become pixels inside Blink/Gecko/WebKit: tokenization, Bloom-filtered right-to-left selector matching, BFC/IFC/Flexbox layout, stacking contexts, and tiled layer compositing.',
  labsCount: '2 Interactive Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 04</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">17 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Blink · Gecko · WebKit</span>
    </div>
    <h1 class="chapter-title">DOM, CSS Layout &amp; Compositor Engine</h1>
    <p class="chapter-lead">
      Chapter 01 showed <em>when</em> frames run. Chapter 09 will show how GPU-native engines like GPUI bypass HTML entirely. This chapter opens the hood on the classic browser engine itself: turning arbitrary HTML and CSS strings into GPU-composited screen tiles.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll learn</div>
      <ul>
        <li>How streaming HTML tokenization builds the <strong>DOM</strong> and why <strong>right-to-left CSS selector matching</strong> + ancestor Bloom filters make styling fast.</li>
        <li>How <strong>LayoutNG</strong> solves BFC, IFC, Flexbox, and Grid constraints in one clean immutable fragment-tree pass.</li>
        <li>Why <strong>Stacking Contexts</strong> trap <code>z-index: 99999</code> children inside a lower parent!</li>
        <li>Paint Display Lists, GPU <strong>Tile Rasterization</strong>, and how abusing <code>will-change: transform</code> triggers <strong>layer explosion</strong> &amp; VRAM OOM.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">4.0 First Principles: Why Styling Is Harder Than It Looks</h2>
      <p>
        Every time you toggle a single CSS class on <code>&lt;body&gt;</code>, the browser has to ask thousands of DOM nodes: "Which of these 5,000 CSS rules match you? If two rules set <code>color</code>, who wins? How big is your box? Do you overlap someone else? Which pixels must be redrawn on the GPU?"
      </p>
      <p>
        Doing all of that in under <strong>8.33&nbsp;ms</strong> (120&nbsp;Hz) requires ruthless data-structure engineering at every stage: <strong>DOM → CSSOM → Style → Layout → Paint → Layerize → Raster → Composite</strong>.
      </p>

      <h2 class="section-heading">4.1 Right-to-Left Selector Matching &amp; Ancestor Bloom Filters</h2>
      <p>
        Consider the selector <code>main .card ul li a.active</code>. Humans read it left-to-right starting from <code>main</code>. If a browser did that, it would have to explore every subtree under <code>main</code>—most of which don't even contain an <code>&lt;a&gt;</code>!
      </p>
      <p>
        Instead, browsers index rules into hash buckets by their <strong>rightmost key selector</strong> (here: class <code>.active</code>). When styling an element, the engine only checks rules in its own tag/id/class buckets and walks <em>upward</em> through parents—and rejects most dead-end ancestor chains in <strong>O(1)</strong> using a compact <strong>Counting Bloom Filter</strong> summarizing every tag/class/ID above the element!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 04A · Selector Engine Stepper</span>
          <span class="lab-title">Right-to-Left CSS Matching &amp; Bloom Filter Check</span>
        </div>
        <div class="seg-group" id="dc-sel-pick">
          <button class="seg-btn active" data-sel="match">Match: article .card span.badge</button>
          <button class="seg-btn" data-sel="fail">Reject: footer .card span.badge</button>
        </div>
      </div>
      <div class="lab-body">
        <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;margin-bottom:0.9rem">
          <button class="btn btn-sm btn-primary" id="dc-sel-step">Next Match Step →</button>
          <button class="btn btn-sm" id="dc-sel-reset">Reset</button>
          <span id="dc-sel-status" style="font-family:var(--font-mono);font-size:0.78rem;color:var(--ink-secondary);margin-left:0.35rem">Click Next to start at the rightmost key selector</span>
        </div>
        <div id="dc-dom-tree" style="display:flex;flex-direction:column;gap:0.4rem;font-family:var(--font-mono);font-size:0.8rem"></div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Hash Bucket Lookup</div><div class="metric-value blue" id="dc-sel-bucket">.badge</div></div>
          <div class="metric-box"><div class="metric-label">Steps Executed</div><div class="metric-value" id="dc-sel-steps">0</div></div>
          <div class="metric-box"><div class="metric-label">Bloom Fast-Reject</div><div class="metric-value teal" id="dc-sel-bloom">Standby</div></div>
          <div class="metric-box"><div class="metric-label">Result</div><div class="metric-value" id="dc-sel-result">Pending</div></div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">4.2 LayoutNG: Formatting Contexts &amp; Immutable Fragment Trees</h2>
      <p>
        Legacy browser layout mutated live box objects in place, causing subtle quadratic bugs where changing one child forced re-measuring the world. Chromium's <strong>LayoutNG</strong> (and modern Gecko/WebKit architectures) treat layout as a cleaner pure function:
      </p>
      <ul>
        <li><strong>Inputs:</strong> A DOM node + a <code>ConstraintSpace</code> (available width/height, percentage resolution size, writing mode).</li>
        <li><strong>Outputs:</strong> An immutable <code>PhysicalFragment</code> (size + positioned children + baseline) that can be cached and reused across frames when constraints haven't changed!</li>
        <li><strong>Formatting Contexts:</strong> Elements participate in a <strong>BFC</strong> (Block Formatting Context — vertical stacking, floats &amp; margin collapsing), <strong>IFC</strong> (Inline Formatting Context — line boxes, wrapping, BiDi), <strong>Flex</strong>, or <strong>Grid</strong>. Putting <code>contain: layout style paint</code> creates an isolated boundary so mutations inside never trigger full-page reflow.</li>
      </ul>

      <h2 class="section-heading">4.3 Stacking Contexts &amp; Compositor Layer Explosion</h2>
      <p>
        New developers are constantly surprised when a tooltip with <code>z-index: 99999</code> renders <em>behind</em> a sibling modal with <code>z-index: 2</code>. That happens because <code>z-index</code> is <strong>never global</strong>—it only compares siblings inside the same <strong>Stacking Context</strong>. Properties like <code>opacity &lt; 1</code>, <code>transform</code>, <code>filter</code>, <code>isolation: isolate</code>, <code>backdrop-filter</code>, or <code>position: fixed</code> quietly mint a brand-new stacking context that traps all descendants!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 04B · Interactive Visual Trap</span>
          <span class="lab-title">Stacking Context Trap &amp; GPU Layer Promotion</span>
        </div>
        <div class="seg-group" id="dc-stack-toggle">
          <button class="seg-btn active" data-trap="on">Parent has transform (Trapped!)</button>
          <button class="seg-btn" data-trap="off">Parent transform removed</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div style="position:relative;height:210px;background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-md);padding:1rem;overflow:hidden" id="dc-stack-stage">
            <div id="dc-parent-a" style="position:relative;z-index:1;transform:translateZ(0);width:68%;padding:0.9rem;background:#e6eff4;border:2px solid #1b4d6b;border-radius:6px;color:#181715;font-size:0.8rem">
              <div style="font-family:var(--font-mono);font-size:0.7rem;color:#1b4d6b;font-weight:600">Parent A · z-index: 1</div>
              <div id="dc-parent-a-lbl" style="font-size:0.72rem;margin-bottom:0.4rem">Creates stacking context (transform)</div>
              <div style="position:relative;z-index:99999;left:42%;top:10px;width:95%;padding:0.75rem;background:#f7eae4;border:2px solid #b84a27;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,0.18)">
                <div style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;color:#b84a27">Tooltip · z-index: 99999</div>
                <div style="font-size:0.74rem;color:#4a463f">Child of Parent A</div>
              </div>
            </div>
            <div style="position:absolute;z-index:2;right:16px;bottom:20px;width:54%;padding:0.85rem;background:#181715;color:#f2efe9;border:2px solid #52ba9f;border-radius:6px;box-shadow:0 6px 18px rgba(0,0,0,0.3)">
              <div style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;color:#52ba9f">Sibling Modal · z-index: 2</div>
              <div style="font-size:0.74rem;color:#b9b3a7">Root stacking context</div>
            </div>
          </div>
          <div style="font-size:0.85rem;color:var(--ink-secondary);line-height:1.6">
            <div id="dc-stack-explain"></div>
            <div class="metrics-row" style="margin-top:0.8rem">
              <div class="metric-box"><div class="metric-label">Tooltip Winner?</div><div class="metric-value warn" id="dc-stack-win">No (loses to Modal)</div></div>
              <div class="metric-box"><div class="metric-label">Extra GPU Layer?</div><div class="metric-value ochre" id="dc-stack-layer">Yes (~1 texture)</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">4.4 Paint Display Lists, Tile Rasterization &amp; Layer Explosion</h2>
      <p>
        After LayoutNG calculates exact coordinates, the <strong>Paint</strong> stage does <em>not</em> draw pixels yet! It records an ordered <strong>Display List</strong> of vector commands (<code>drawRect</code>, <code>drawTextBlob</code>, <code>clipRRect</code>)—just like GPUI's scene list.
      </p>
      <ul>
        <li><strong>Why Tiles (256×256 or 512×512)?</strong> Scrolling a 20,000&nbsp;px page should never rasterize off-screen pixels. The Compositor slices each promoted layer into fixed square <strong>GPU tiles</strong>, rasterizing visible tiles first (via Skia/Ganesh/Graphite) and keeping a thin margin buffer for instant scrolling.</li>
        <li><strong>Implicit Layer Promotion &amp; Squashing:</strong> Adding <code>will-change: transform</code> promotes a node to its own GPU texture. Even worse: if 200 elements accidentally overlap a promoted animating element, Blink may promote <em>all 200</em> so paint order stays right—burning tens or hundreds of megabytes of mobile VRAM! (<em>Layer squashing</em> merges compatible non-scrolling siblings to contain the damage.)</li>
        <li><strong><code>content-visibility: auto</code>:</strong> The single easiest modern CSS perf win for long feeds or docs: skips Layout + Paint completely for off-screen subtrees until scrolled near the viewport.</li>
      </ul>
    </div>

    ${codeWell(
      'Modern CSS containment & off-screen rendering skip',
      `/* Skip style/layout/paint work for off-screen cards in long feeds */
.feed-card {
  content-visibility: auto;
  contain-intrinsic-size: auto 320px; /* prevents scrollbar jump! */
}

/* Prefer isolation over z-index hacks to create clean stacking boundaries */
.widget-root {
  isolation: isolate;
}`,
      'css'
    )}

    ${quizHtml(
      'domcss-q1',
      'Why do browser CSS engines evaluate a selector like "main .card a.active" from right to left?',
      [
        'HTML tags are stored in reverse order in memory',
        'It immediately filters to elements matching the rightmost key (.active) and quickly rejects non-matching ancestor chains via Bloom filters',
        'Left-to-right matching cannot handle CSS specificity',
        'CSS animations run faster in reverse order',
      ],
      1,
      'Matching from the target element upward lets the engine skip the vast majority of the DOM using hash buckets and O(1) ancestor Bloom filters.'
    )}

    <div class="prose">
      <h2 class="section-heading">4.5 Deep Rendering Mechanics: Boxes, Margins, Containing Blocks &amp; Text</h2>
      <p>
        Even if you have never read a browser spec before, four subtle layout/paint rules explain 90% of the "weird CSS" developers run into daily:
      </p>
      <ul>
        <li><strong>DOM Tree ≠ Layout Box Tree:</strong> A single DOM node can generate <em>zero</em> layout boxes (<code>display: none</code>), <em>one</em> box (<code>&lt;div&gt;</code>), or <em>multiple</em> boxes (<code>&lt;span&gt;</code> wrapped across 3 lines creates 3 separate inline line-box fragments!). Meanwhile, mixing raw text next to a <code>&lt;div&gt;</code> forces the engine to invent an invisible <strong>anonymous block box</strong> around the text so every sibling inside a BFC obeys uniform rules.</li>
        <li><strong>Vertical Margin Collapsing (BFC Quirks):</strong> Inside a normal Block Formatting Context, two stacked siblings with <code>margin-bottom: 24px</code> and <code>margin-top: 16px</code> do <em>not</em> sit 40&nbsp;px apart—they collapse to <strong><code>max(24, 16) = 24px</code></strong>! Creating a new BFC (<code>display: flow-root</code>, <code>overflow: hidden</code>, or switching to Flex/Grid) immediately disables margin collapse.</li>
        <li><strong>Containing Blocks (The <code>position: fixed</code> Surprise):</strong> Everyone expects <code>position: fixed</code> to anchor to the browser window. In reality, placing <code>transform</code>, <code>filter</code>, or <code>backdrop-filter</code> on <em>any ancestor</em> turns that ancestor into the new <strong>containing block</strong>—trapping the fixed modal inside that card!</li>
        <li><strong>Font Rasterization, Subpixel AA &amp; Hit-Testing:</strong> Straight vector curves become pixels via <strong>hinting</strong> (nudging stems onto integer pixel edges so small text looks crisp), <strong>grayscale or LCD subpixel antialiasing</strong> (lighting individual R/G/B sub-stripes—disabled on transparent GPU layers because background color is unknown!), and <strong>glyph atlas caching</strong>. When you click at <code>(x, y)</code>, the engine runs <strong>hit-testing</strong> backward through the exact same stacking/paint order and inverse-transforms your click through every CSS <code>transform</code> matrix!</li>
      </ul>
    </div>
  `;
}

export function mount(container, cleanup) {
  // --- Lab 04A: Right-to-Left Selector Stepper ---
  const scenarios = {
    match: {
      selector: 'article .card span.badge',
      bloom: 'Pass (all tags present)',
      bloomCls: 'metric-value teal',
      result: 'MATCH',
      resCls: 'metric-value teal',
      nodes: [
        { tag: '<article>', depth: 0, step: 3, ok: true, note: 'Step 3: matches "article" ancestor!' },
        { tag: '  <div class="card">', depth: 1, step: 2, ok: true, note: 'Step 2: matches ".card" ancestor!' },
        { tag: '    <div class="meta">', depth: 2, step: null, ok: null, note: 'skipped (descendant combinator)' },
        { tag: '      <span class="badge">', depth: 3, step: 1, ok: true, note: 'Step 1 (key): bucket ".badge" hit!' },
      ],
    },
    fail: {
      selector: 'footer .card span.badge',
      bloom: 'FAST REJECT ("footer" absent)',
      bloomCls: 'metric-value warn',
      result: 'NO MATCH',
      resCls: 'metric-value warn',
      nodes: [
        { tag: '<article>', depth: 0, step: 2, ok: false, note: 'Step 2: Bloom filter proves no <footer> exists above!' },
        { tag: '  <div class="card">', depth: 1, step: null, ok: null, note: 'never walked (aborted early)' },
        { tag: '    <div class="meta">', depth: 2, step: null, ok: null, note: 'never walked' },
        { tag: '      <span class="badge">', depth: 3, step: 1, ok: true, note: 'Step 1 (key): bucket ".badge" hit!' },
      ],
    },
  };

  let activeSel = 'match';
  let stepIdx = 0;

  function renderSel() {
    const sc = scenarios[activeSel];
    const tree = container.querySelector('#dc-dom-tree');
    tree.innerHTML = sc.nodes
      .map((n) => {
        const hit = n.step !== null && n.step <= stepIdx;
        const bg = !hit ? 'var(--bg-page)' : n.ok ? 'var(--accent-teal-soft)' : 'var(--accent-vermilion-soft)';
        const bd = !hit ? 'var(--border-light)' : n.ok ? 'var(--accent-teal)' : 'var(--accent-vermilion)';
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.48rem 0.7rem;background:${bg};border:1px solid ${bd};border-radius:4px;flex-wrap:wrap">
          <span style="white-space:pre">${escapeHtml(n.tag)}</span>
          <span style="font-size:0.72rem;color:${!hit ? 'var(--ink-muted)' : n.ok ? 'var(--accent-teal)' : 'var(--accent-vermilion)'}">${hit ? n.note : 'waiting'}</span>
        </div>`;
      })
      .join('');
    container.querySelector('#dc-sel-steps').textContent = String(stepIdx);
    const maxStep = Math.max(...sc.nodes.map((n) => n.step || 0));
    const bloomEl = container.querySelector('#dc-sel-bloom');
    const resEl = container.querySelector('#dc-sel-result');
    const statusEl = container.querySelector('#dc-sel-status');
    if (stepIdx >= maxStep) {
      bloomEl.textContent = sc.bloom;
      bloomEl.className = sc.bloomCls;
      resEl.textContent = sc.result;
      resEl.className = sc.resCls;
      statusEl.textContent = `Done matching "${sc.selector}" in ${stepIdx} steps.`;
    } else if (stepIdx === 0) {
      bloomEl.textContent = 'Standby';
      bloomEl.className = 'metric-value teal';
      resEl.textContent = 'Pending';
      resEl.className = 'metric-value';
      statusEl.textContent = 'Click Next to start at the rightmost key selector';
    } else {
      bloomEl.textContent = 'Checking…';
      bloomEl.className = 'metric-value ochre';
      resEl.textContent = 'In progress';
      resEl.className = 'metric-value';
      statusEl.textContent = `Step ${stepIdx}/${maxStep} — walking upward from target node`;
    }
  }

  container.querySelectorAll('#dc-sel-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#dc-sel-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeSel = btn.dataset.sel;
      stepIdx = 0;
      renderSel();
    });
  });
  container.querySelector('#dc-sel-step').addEventListener('click', () => {
    const maxStep = Math.max(...scenarios[activeSel].nodes.map((n) => n.step || 0));
    if (stepIdx < maxStep) stepIdx++;
    renderSel();
  });
  container.querySelector('#dc-sel-reset').addEventListener('click', () => {
    stepIdx = 0;
    renderSel();
  });
  renderSel();

  // --- Lab 04B: Stacking Context Trap ---
  function setTrap(on) {
    const pa = container.querySelector('#dc-parent-a');
    const lbl = container.querySelector('#dc-parent-a-lbl');
    const exp = container.querySelector('#dc-stack-explain');
    const win = container.querySelector('#dc-stack-win');
    const lyr = container.querySelector('#dc-stack-layer');
    if (on) {
      pa.style.transform = 'translateZ(0)';
      pa.style.zIndex = '1';
      lbl.textContent = 'Creates stacking context (transform: translateZ(0))';
      exp.innerHTML = '<strong>Why the Tooltip loses:</strong> Because Parent A has <code>transform: translateZ(0)</code> and <code>z-index: 1</code>, the browser compares Parent A (<strong>1</strong>) against the Modal (<strong>2</strong>) at the root level. The Tooltip’s <code>99999</code> is trapped inside Parent A!';
      win.textContent = 'No (loses to Modal)';
      win.className = 'metric-value warn';
      lyr.textContent = 'Yes (GPU texture)';
      lyr.className = 'metric-value ochre';
    } else {
      pa.style.transform = 'none';
      pa.style.zIndex = 'auto';
      lbl.textContent = 'No stacking context (z-index: auto)';
      exp.innerHTML = '<strong>Now the Tooltip wins!</strong> Without <code>transform</code> and with <code>z-index: auto</code>, Parent A no longer traps descendants. The Tooltip (<strong>99999</strong>) compares directly against the Modal (<strong>2</strong>) in the root stacking context.';
      win.textContent = 'Yes (above Modal)';
      win.className = 'metric-value teal';
      lyr.textContent = 'No (merged)';
      lyr.className = 'metric-value teal';
    }
  }

  container.querySelectorAll('#dc-stack-toggle .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#dc-stack-toggle .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      setTrap(btn.dataset.trap === 'on');
    });
  });
  setTrap(true);

  cleanup.add(() => {});
}
