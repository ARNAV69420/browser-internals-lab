import { codeWell, deepDive, escapeHtml, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'jsengine',
  num: '06',
  title: 'JS Engine Internals (V8 & JIT)',
  subtitle: 'Hidden classes, inline caches, tiered JIT & Orinoco GC',
  readTime: '18 min',
  cardDesc:
    'Look inside V8, SpiderMonkey, and JSC: how dynamic objects get C++-speed offsets via Hidden Classes, Inline Caches, speculative TurboFan compilation, pointer compression, and generational GC.',
  labsCount: '2 Interactive Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 06</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">18 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">V8 · SpiderMonkey · JSC</span>
    </div>
    <h1 class="chapter-title">JS Engine Internals (V8, JIT &amp; GC)</h1>
    <p class="chapter-lead">
      JavaScript looks hopelessly dynamic—objects gain and lose properties at runtime, variables hold any type—yet modern engines routinely run tight loops within 2× of compiled C++. The secret is a bet: <em>most dynamic code behaves statically</em>.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll learn</div>
      <ul>
        <li>How <strong>Hidden Classes (Maps / Shapes)</strong> turn hash-map lookups into single-instruction byte offsets.</li>
        <li>How <strong>Inline Caches (ICs)</strong> transition from <em>Uninitialized → Monomorphic → Polymorphic → Megamorphic</em>.</li>
        <li>The 4-tier V8 pipeline: <strong>Ignition</strong> (bytecode) → <strong>Sparkplug</strong> → <strong>Maglev</strong> → <strong>TurboFan</strong> (plus deoptimization traps).</li>
        <li>Value representation: <strong>Smi tagging</strong>, <strong>NaN-boxing</strong>, and V8's 4-bit <strong>Pointer Compression</strong> (32-bit offsets inside 4&nbsp;GiB cages).</li>
        <li>How <strong>Orinoco GC</strong> uses a generational young-space Cheney Scavenger + incremental concurrent Mark-Sweep-Compact.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">6.0 First Principles: Why Dynamic Languages Are Normally Slow</h2>
      <p>
        In C or Rust, <code>point.x</code> compiles to a single machine load: <code>mov eax, [rdi + 0]</code>—because the compiler knows at build time that <code>x</code> sits at byte offset 0. In JavaScript, any function can receive <code>{ x: 1, y: 2 }</code> on call one and <code>{ y: 2, x: 1, z: 3 }</code> on call two. A naive engine would have to do a string hash lookup on every property access—<strong>50–100× slower</strong>.
      </p>
      <p>
        Modern JS engines escape that trap with two cooperating ideas invented in Self and Smalltalk: <strong>Hidden Classes</strong> (called <em>Maps</em> in V8, <em>Shapes</em> in SpiderMonkey, <em>Structures</em> in JSC) and <strong>Inline Caches (ICs)</strong>.
      </p>

      <h2 class="section-heading">6.1 V8's Four-Tier Execution Pipeline</h2>
      <p>
        Compiling every function with a heavy optimizing compiler up front would stall page load for hundreds of milliseconds. Instead, V8 starts fast and promotes only <em>hot</em> functions:
      </p>
    </div>

    <div class="diagram-card">
      <svg viewBox="0 0 820 156" width="100%" aria-label="V8 tiered execution pipeline">
        <defs>
          <marker id="v8-arr" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
            <polygon points="0 0, 8 3, 0 6" fill="#4a463f"/>
          </marker>
        </defs>
        <rect x="12" y="34" width="110" height="62" rx="6" fill="#ede9df" stroke="#bab2a2"/>
        <text x="67" y="60" text-anchor="middle" font-family="IBM Plex Sans" font-size="12" font-weight="600" fill="#181715">Parser / AST</text>
        <text x="67" y="78" text-anchor="middle" font-family="JetBrains Mono" font-size="9.5" fill="#767066">Lazy pre-parse</text>

        <line x1="122" y1="65" x2="148" y2="65" stroke="#4a463f" stroke-width="1.5" marker-end="url(#v8-arr)"/>

        <rect x="150" y="34" width="116" height="62" rx="6" fill="#e6eff4" stroke="#1b4d6b"/>
        <text x="208" y="60" text-anchor="middle" font-family="IBM Plex Sans" font-size="12" font-weight="600" fill="#1b4d6b">Ignition</text>
        <text x="208" y="78" text-anchor="middle" font-family="JetBrains Mono" font-size="9.5" fill="#4a463f">Bytecode + ICs</text>

        <line x1="266" y1="65" x2="292" y2="65" stroke="#4a463f" stroke-width="1.5" marker-end="url(#v8-arr)"/>

        <rect x="294" y="34" width="116" height="62" rx="6" fill="#f6efe0" stroke="#9a6510"/>
        <text x="352" y="60" text-anchor="middle" font-family="IBM Plex Sans" font-size="12" font-weight="600" fill="#9a6510">Sparkplug</text>
        <text x="352" y="78" text-anchor="middle" font-family="JetBrains Mono" font-size="9.5" fill="#4a463f">Baseline JIT</text>

        <line x1="410" y1="65" x2="436" y2="65" stroke="#4a463f" stroke-width="1.5" marker-end="url(#v8-arr)"/>

        <rect x="438" y="34" width="116" height="62" rx="6" fill="#e4f1ed" stroke="#1f6e5c"/>
        <text x="496" y="60" text-anchor="middle" font-family="IBM Plex Sans" font-size="12" font-weight="600" fill="#1f6e5c">Maglev</text>
        <text x="496" y="78" text-anchor="middle" font-family="JetBrains Mono" font-size="9.5" fill="#4a463f">Mid-tier SSA JIT</text>

        <line x1="554" y1="65" x2="580" y2="65" stroke="#4a463f" stroke-width="1.5" marker-end="url(#v8-arr)"/>

        <rect x="582" y="34" width="136" height="62" rx="6" fill="#181715" stroke="#181715"/>
        <text x="650" y="60" text-anchor="middle" font-family="IBM Plex Sans" font-size="12" font-weight="600" fill="#f2efe9">TurboFan</text>
        <text x="650" y="78" text-anchor="middle" font-family="JetBrains Mono" font-size="9.5" fill="#9b9589">Speculative Mach. Code</text>

        <path d="M 650 96 L 650 128 L 208 128 L 208 99" fill="none" stroke="#b84a27" stroke-width="1.5" stroke-dasharray="5 3" marker-end="url(#v8-arr)"/>
        <rect x="330" y="116" width="198" height="22" rx="4" fill="#f7eae4" stroke="#b84a27"/>
        <text x="429" y="131" text-anchor="middle" font-family="JetBrains Mono" font-size="9.5" font-weight="600" fill="#b84a27">Deoptimize (type guard failed)</text>

        <text x="730" y="60" font-family="IBM Plex Sans" font-size="10.5" font-weight="600" fill="#1f6e5c">Fastest</text>
        <text x="730" y="74" font-family="JetBrains Mono" font-size="9" fill="#767066">exec speed</text>
      </svg>
      <div class="diagram-caption"><strong>Fig 5.1 —</strong> V8 runs cold code almost instantly in Ignition bytecode, collecting IC type feedback. Hot loops step up to Sparkplug, Maglev, and TurboFan. If a speculated type changes (e.g. a number becomes a string), execution bails out safely back to Ignition.</div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 06A · Interactive Shape Engine</span>
          <span class="lab-title">Hidden Class Transition Tree &amp; Inline Cache State</span>
        </div>
        <div class="seg-group" id="js-ic-mode">
          <button class="seg-btn active" data-mode="mono">Consistent Order (Monomorphic)</button>
          <button class="seg-btn" data-mode="poly">2 Shapes (Polymorphic)</button>
          <button class="seg-btn" data-mode="mega">5+ Shapes (Megamorphic)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div style="display:flex;flex-direction:column;gap:0.65rem">
            <div style="font-size:0.84rem;color:var(--ink-secondary)">Build objects and observe how the engine assigns Hidden Class IDs and updates the <code>obj.x</code> call-site Inline Cache:</div>
            <div id="js-shape-objects" style="display:flex;flex-direction:column;gap:0.45rem;font-family:var(--font-mono);font-size:0.78rem"></div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.25rem">
              <button class="btn btn-sm btn-primary" id="js-add-same">Add { x, y }</button>
              <button class="btn btn-sm" id="js-add-flip">Add { y, x }</button>
              <button class="btn btn-sm" id="js-add-extra">Add { x, y, extra }</button>
              <button class="btn btn-sm" id="js-shape-reset">Reset</button>
            </div>
          </div>
          <div class="lab-stage" style="padding:1rem;color:#ece8df;font-family:var(--font-mono);font-size:0.76rem;line-height:1.55">
            <div style="color:#9b9589;font-size:0.68rem;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.45rem">Call Site: function readX(o) { return o.x; }</div>
            <div id="js-ic-readout"></div>
          </div>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Unique Shapes</div><div class="metric-value blue" id="js-shape-count">1</div></div>
          <div class="metric-box"><div class="metric-label">IC State</div><div class="metric-value teal" id="js-ic-state">Monomorphic</div></div>
          <div class="metric-box"><div class="metric-label">Lookup Cost</div><div class="metric-value" id="js-ic-cost">~1 CPU op</div></div>
          <div class="metric-box"><div class="metric-label">TurboFan Inlines?</div><div class="metric-value teal" id="js-ic-inline">Yes (direct offset)</div></div>
        </div>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 06B · Live Browser Benchmark</span>
          <span class="lab-title">Monomorphic vs. Megamorphic Property Access</span>
        </div>
        <button class="btn btn-sm btn-primary" id="js-bench-run">Run 8M-Lookup Benchmark</button>
      </div>
      <div class="lab-body">
        <p style="font-size:0.86rem;color:var(--ink-secondary);margin:0 0 0.85rem">
          This runs real JavaScript inside your browser's JS engine right now—executing the exact same <code>sum += o.x</code> loop over an array of uniform shapes versus an array containing 6 different property-insertion orders.
        </p>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Monomorphic (1 Shape)</div><div class="metric-value teal" id="js-mono-ms">—</div></div>
          <div class="metric-box"><div class="metric-label">Polymorphic (3 Shapes)</div><div class="metric-value ochre" id="js-poly-ms">—</div></div>
          <div class="metric-box"><div class="metric-label">Megamorphic (6 Shapes)</div><div class="metric-value warn" id="js-mega-ms">—</div></div>
          <div class="metric-box"><div class="metric-label">Slowdown Ratio</div><div class="metric-value blue" id="js-mega-ratio">—</div></div>
        </div>
        <div class="lab-caption">Note: Some engines partially optimize small arrays or hoist invariant checks; rerun once or twice after JIT warm-up to see steady-state IC behavior.</div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">6.2 Value Representation: Smi Tagging, NaN-Boxing &amp; Pointer Compression</h2>
      <p>
        How does a single 64-bit register hold <em>either</em> an integer, a floating-point number, <code>null</code>, or a heap object pointer without allocating every integer on the heap?
      </p>
      <ul>
        <li><strong>V8 Pointer Tagging (LSB Tag Bit):</strong> Every heap-allocated object is aligned, so its lowest bit is always <code>0</code>. V8 sets bit&nbsp;0 to <strong><code>0</code> for Small Integers (Smi)</strong> (31-bit signed ints stored directly inline!) and <strong><code>1</code> for HeapObject pointers</strong> (subtract 1 when dereferencing).</li>
        <li><strong>V8 Pointer Compression (Half the Heap!):</strong> On 64-bit machines, storing 8-byte pointers everywhere wastes ~40% of heap RAM. V8 places the entire isolate heap inside a single aligned <strong>4&nbsp;GiB virtual cage</strong> and stores only <strong>32-bit offsets</strong> relative to the cage base register—cutting JS heap memory by 30–40% and improving L1/L2 cache hit rates!</li>
        <li><strong>SpiderMonkey &amp; JSC NaN-Boxing:</strong> IEEE 754 reserves <code>2⁵¹</code> bit patterns for quiet <code>NaN</code>. Engines hide 48-bit pointers, booleans, ints, and <code>undefined</code> inside those unused NaN payloads—every JS value fits in one exact 64-bit slot.</li>
      </ul>

      <h2 class="section-heading">6.3 Orinoco GC: Generational Hypothesis &amp; Write Barriers</h2>
      <p>
        Most objects die young (iterators, temp arrays, closures). V8 splits the heap into two worlds:
      </p>
      <ul>
        <li><strong>New Space (Nursery, ~1–16&nbsp;MB):</strong> Divided into two semi-spaces (<em>From-space</em> and <em>To-space</em>). When full, the <strong>Scavenger</strong> copies only live objects to <em>To-space</em> and flips roles—cost is proportional to <em>survivors</em>, not total garbage! (If 98% of temp objects died, collecting 8&nbsp;MB takes &lt;1&nbsp;ms.)</li>
        <li><strong>Old Space (Long-Lived Objects):</strong> Objects surviving two scavenges are promoted here. Collected using <strong>Concurrent Marking</strong> (background threads trace object graphs while JS keeps running), <strong>Sweeping</strong> (free-list reclamation), and occasional <strong>Compaction</strong> to eliminate fragmentation.</li>
        <li><strong>Why Mutating Old → New Needs a Write Barrier:</strong> When an old object points to a new object, the Scavenger can't scan the entire 500&nbsp;MB Old Space on every minor GC. A tiny injected <strong>write barrier</strong> records the old slot in a <em>Remembered Set</em> so minor GCs stay fast.</li>
      </ul>
    </div>

    ${codeWell(
      'Writing JIT-friendly JS: consistent shapes, avoiding delete & holey arrays',
      `// GOOD: Every instance shares Map #1; constructor initializes every field
class Vec2 {
  constructor(x = 0, y = 0) {
    this.x = x; // offset +0 (double / Smi)
    this.y = y; // offset +8
  }
}

// BAD: Dictionary mode + transition explosion
function bad(obj) {
  delete obj.x;   // turns fast Hidden Class into a slow hash dictionary!
}

// BAD: Holey array vs PACKED_SMI_ELEMENTS
const holey = new Array(100); // HOLEY_ELEMENTS — checks prototype chain on holes!
const packed = [];
for (let i = 0; i < 100; i++) packed.push(i); // PACKED_SMI_ELEMENTS (fastest)`,
      'js'
    )}

    ${deepDive(
      'Wait: What about Arguments Objects, eval(), and try/catch in Modern V8?',
      `<p>Old folklore says "never put <code>try/catch</code> inside hot functions." Since V8's TurboFan rewrite (2017+), <code>try/catch</code> no longer disables optimization on its own! What <em>still</em> hurts JIT performance today: (1) mixing integer/float/string/object types in the same variable or array slot (<code>HOLEY_ELEMENTS</code>), (2) mutating shapes after creation with <code>delete</code>, (3) passing leaked <code>arguments</code> objects directly instead of <code>...rest</code> params, and (4) creating polymorphic call sites receiving 5+ unrelated class instances.</p>`
    )}

    ${quizHtml(
      'jsengine-q1',
      'Why does initializing { x: 1, y: 2 } on some objects and { y: 2, x: 1 } on others hurt property-access speed in V8?',
      [
        'JavaScript forbids reversing property order inside JSON',
        'Each insertion order builds a distinct Hidden Class (Map), turning monomorphic Inline Caches polymorphic or megamorphic',
        'V8 compresses keys alphabetically at runtime',
        'Reversed objects cannot be garbage collected by the Scavenger',
      ],
      1,
      'Hidden Class transition trees depend on insertion order. Different orders yield different Maps with different field offsets, defeating single-offset Inline Caches.'
    )}
  `;
}

export function mount(container, cleanup) {
  let shapes = [];
  let objId = 1;
  const shapesEl = container.querySelector('#js-shape-objects');
  const readoutEl = container.querySelector('#js-ic-readout');
  const countEl = container.querySelector('#js-shape-count');
  const stateEl = container.querySelector('#js-ic-state');
  const costEl = container.querySelector('#js-ic-cost');
  const inlineEl = container.querySelector('#js-ic-inline');

  function sigOf(keys) {
    return keys.join(' → ');
  }

  function renderShapes() {
    const unique = [...new Set(shapes.map((s) => sigOf(s.keys)))];
    const mapId = new Map(unique.map((sig, i) => [sig, `Map#${i + 1}`]));

    shapesEl.innerHTML = shapes
      .map((o) => {
        const sig = sigOf(o.keys);
        const mid = mapId.get(sig);
        const xOff = o.keys.indexOf('x') * 8;
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.4rem 0.65rem;background:var(--bg-page);border:1px solid var(--border-light);border-radius:4px">
          <span>obj${o.id} { ${o.keys.join(', ')} }</span>
          <span style="color:var(--accent-blue);font-weight:600">${mid} · x@+${xOff}</span>
        </div>`;
      })
      .join('');

    const n = unique.length;
    countEl.textContent = String(n);
    if (n <= 1) {
      stateEl.textContent = 'Monomorphic';
      stateEl.className = 'metric-value teal';
      costEl.textContent = '~1 CPU op';
      inlineEl.textContent = 'Yes (direct offset)';
      inlineEl.className = 'metric-value teal';
      readoutEl.innerHTML = `<div style="color:#52ba9f;margin-bottom:0.4rem">● MONOMORPHIC (1 cached Map)</div>
<div>if (o.map === <span style="color:#78b7d4">${unique[0] ? 'Map#1' : '—'}</span>)</div>
<div>&nbsp;&nbsp;return *(o + <span style="color:#e0b973">+0</span>);  <span style="color:#6e737c">// single load!</span></div>
<div>else deopt();</div>`;
    } else if (n <= 4) {
      stateEl.textContent = `Polymorphic (${n})`;
      stateEl.className = 'metric-value ochre';
      costEl.textContent = `${n} Map checks`;
      inlineEl.textContent = 'Branch chain';
      inlineEl.className = 'metric-value ochre';
      const branches = unique
        .map((sig, i) => {
          const xOff = sig.split(' → ').indexOf('x') * 8;
          return `<div>${i === 0 ? 'if' : 'else if'} (o.map === <span style="color:#78b7d4">Map#${i + 1}</span>) return *(o + <span style="color:#e0b973">+${xOff}</span>);</div>`;
        })
        .join('');
      readoutEl.innerHTML = `<div style="color:#e0b45c;margin-bottom:0.4rem">◐ POLYMORPHIC (${n} cached Maps)</div>${branches}<div style="color:#6e737c">else goto runtime_lookup();</div>`;
    } else {
      stateEl.textContent = `Megamorphic (${n})`;
      stateEl.className = 'metric-value warn';
      costEl.textContent = 'Hash stub lookup';
      inlineEl.textContent = 'No (generic stub)';
      inlineEl.className = 'metric-value warn';
      readoutEl.innerHTML = `<div style="color:#e0724c;margin-bottom:0.4rem">▲ MEGAMORPHIC (&gt;4 Maps — IC overflow!)</div>
<div>// Call site abandoned specialization.</div>
<div>return <span style="color:#e28767">KeyedLoadIC_Megamorphic</span>(o, "x");</div>
<div style="color:#6e737c">// Probes global stub cache / dictionary every call.</div>`;
    }
  }

  function applyPreset(mode) {
    objId = 1;
    if (mode === 'mono') {
      shapes = [
        { id: objId++, keys: ['x', 'y'] },
        { id: objId++, keys: ['x', 'y'] },
        { id: objId++, keys: ['x', 'y'] },
      ];
    } else if (mode === 'poly') {
      shapes = [
        { id: objId++, keys: ['x', 'y'] },
        { id: objId++, keys: ['y', 'x'] },
        { id: objId++, keys: ['x', 'y'] },
      ];
    } else {
      shapes = [
        { id: objId++, keys: ['x', 'y'] },
        { id: objId++, keys: ['y', 'x'] },
        { id: objId++, keys: ['x', 'y', 'z'] },
        { id: objId++, keys: ['a', 'x', 'y'] },
        { id: objId++, keys: ['x', 'b', 'y'] },
      ];
    }
    renderShapes();
  }

  container.querySelectorAll('#js-ic-mode .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#js-ic-mode .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyPreset(btn.dataset.mode);
    });
  });
  container.querySelector('#js-add-same').addEventListener('click', () => {
    if (shapes.length < 8) shapes.push({ id: objId++, keys: ['x', 'y'] });
    renderShapes();
  });
  container.querySelector('#js-add-flip').addEventListener('click', () => {
    if (shapes.length < 8) shapes.push({ id: objId++, keys: ['y', 'x'] });
    renderShapes();
  });
  container.querySelector('#js-add-extra').addEventListener('click', () => {
    const extras = ['z', 'w', 'id', 'tag', 'vx'];
    const pick = extras[shapes.length % extras.length];
    if (shapes.length < 8) shapes.push({ id: objId++, keys: ['x', 'y', pick] });
    renderShapes();
  });
  container.querySelector('#js-shape-reset').addEventListener('click', () => applyPreset('mono'));
  applyPreset('mono');

  // --- Lab 06B: Live IC Micro-Benchmark ---
  const benchBtn = container.querySelector('#js-bench-run');
  function sumMono(arr, iters) {
    let s = 0;
    const len = arr.length;
    for (let k = 0; k < iters; k++) {
      for (let i = 0; i < len; i++) s += arr[i].x;
    }
    return s;
  }
  function sumPoly(arr, iters) {
    let s = 0;
    const len = arr.length;
    for (let k = 0; k < iters; k++) {
      for (let i = 0; i < len; i++) s += arr[i].x;
    }
    return s;
  }
  function sumMega(arr, iters) {
    let s = 0;
    const len = arr.length;
    for (let k = 0; k < iters; k++) {
      for (let i = 0; i < len; i++) s += arr[i].x;
    }
    return s;
  }

  function makeObjects(shapeCount, count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const m = i % shapeCount;
      const o = {};
      if (m === 0) { o.x = i & 7; o.y = 1; }
      else if (m === 1) { o.y = 1; o.x = i & 7; }
      else if (m === 2) { o.a = 0; o.x = i & 7; o.y = 1; }
      else if (m === 3) { o.x = i & 7; o.b = 0; o.y = 1; }
      else if (m === 4) { o.c = 0; o.d = 0; o.x = i & 7; }
      else { o.e = 0; o.y = 1; o.f = 0; o.x = i & 7; }
      out.push(o);
    }
    return out;
  }

  benchBtn.addEventListener('click', () => {
    benchBtn.disabled = true;
    benchBtn.textContent = 'Running…';
    setTimeout(() => {
      const arrMono = makeObjects(1, 1024);
      const arrPoly = makeObjects(3, 1024);
      const arrMega = makeObjects(6, 1024);
      const iters = 8000; // 8.19M reads each

      // Warm up
      sumMono(arrMono, 80);
      sumPoly(arrPoly, 80);
      sumMega(arrMega, 80);

      let t0 = performance.now();
      const s1 = sumMono(arrMono, iters);
      const monoMs = performance.now() - t0;

      t0 = performance.now();
      const s2 = sumPoly(arrPoly, iters);
      const polyMs = performance.now() - t0;

      t0 = performance.now();
      const s3 = sumMega(arrMega, iters);
      const megaMs = performance.now() - t0;

      if (s1 === -1 && s2 === -1 && s3 === -1) console.log(s1, s2, s3);

      container.querySelector('#js-mono-ms').textContent = `${monoMs.toFixed(1)} ms`;
      container.querySelector('#js-poly-ms').textContent = `${polyMs.toFixed(1)} ms`;
      container.querySelector('#js-mega-ms').textContent = `${megaMs.toFixed(1)} ms`;
      container.querySelector('#js-mega-ratio').textContent = `${(megaMs / Math.max(monoMs, 0.1)).toFixed(2)}×`;
      benchBtn.disabled = false;
      benchBtn.textContent = 'Run 8M-Lookup Benchmark';
    }, 20);
  });

  cleanup.add(() => {});
}
