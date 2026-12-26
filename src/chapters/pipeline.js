import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'pipeline',
  num: '06',
  title: 'Event Loop & Frame Pipeline',
  subtitle: 'Microtasks, reflow thrashing & the 16.67 ms budget',
  cardDesc: 'Step through real Event Loop execution puzzles and trigger live GPU-composited vs. layout-thrashing animations on 120 DOM nodes.',
  readTime: '12 min read',
  labsCount: '2 Live Labs',
};

const EV_STEPS = [
  { desc: 'Start executing top-level synchronous <script>.', stack: ['<script>'], micro: [], macro: [], raf: [], log: [] },
  { desc: 'console.log("1: sync start") executes immediately on Call Stack.', stack: ['<script>', 'log("1")'], micro: [], macro: [], raf: [], log: ['1: sync start'] },
  { desc: 'setTimeout(..., 0) registers a macrotask timer with Web APIs.', stack: ['<script>'], micro: [], macro: ['timeout cb → "5"'], raf: [], log: ['1: sync start'] },
  { desc: 'Promise.resolve().then(...) queues a high-priority microtask.', stack: ['<script>'], micro: ['then cb → "3"'], macro: ['timeout cb → "5"'], raf: [], log: ['1: sync start'] },
  { desc: 'requestAnimationFrame schedules a paint-aligned callback before render.', stack: ['<script>'], micro: ['then cb → "3"'], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start'] },
  { desc: 'console.log("2: sync end") runs; Call Stack becomes empty.', stack: ['<script>', 'log("2")'], micro: ['then cb → "3"'], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start', '2: sync end'] },
  { desc: 'Microtask queue drains COMPLETELY before any render or macrotask!', stack: ['then cb', 'queueMicrotask()'], micro: ['nested → "3b"'], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start', '2: sync end', '3: microtask'] },
  { desc: 'Even newly queued microtasks run RIGHT NOW before paint or setTimeout.', stack: ['nested microtask'], micro: [], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start', '2: sync end', '3: microtask', '3b: nested microtask'] },
  { desc: 'Browser hits vsync frame opportunity → runs rAF → Style → Layout → Paint → Composite!', stack: ['rAF cb'], micro: [], macro: ['timeout cb → "5"'], raf: [], log: ['1: sync start', '2: sync end', '3: microtask', '3b: nested microtask', '4: rAF before paint'] },
  { desc: 'Finally, next event-loop turn pops the macrotask from Task Queue.', stack: ['timeout cb'], micro: [], macro: [], raf: [], log: ['1: sync start', '2: sync end', '3: microtask', '3b: nested microtask', '4: rAF before paint', '5: setTimeout(0)'] },
];

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 06</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">12 min read</span>
    </div>
    <h1 class="chapter-title">Event Loop &amp; Frame Pipeline</h1>
    <p class="chapter-lead">
      To hit silky <strong>60&nbsp;fps</strong>, the browser gets just <strong>16.67&nbsp;ms</strong> per frame—and only ~10&nbsp;ms of that is available to your JavaScript before Style, Layout, Paint, and Compositing consume the rest. Knowing exact queue priorities and avoiding forced synchronous layouts is the difference between fluid apps and jank.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>Exact execution ordering: Synchronous Call Stack → <strong>All</strong> Microtasks → <code>requestAnimationFrame</code> &amp; Render → Next Macrotask.</li>
        <li>The five rendering stages: JavaScript → Style → Layout (Reflow) → Paint → Composite.</li>
        <li>Why animating <code>transform</code>/<code>opacity</code> skips Layout and Paint entirely on the GPU compositor thread.</li>
        <li>What causes <strong>layout thrashing</strong> (interleaved DOM writes followed by geometry reads).</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">6.0 Starting from Basics: What Is the Event Loop?</h2>
      <p>
        JavaScript only executes <strong>one function at a time</strong> on the <strong>Call Stack</strong>—a last-in, first-out list of active function calls. So how can a web page simultaneously wait for a network <code>fetch()</code>, listen for clicks, tick a timer, and repaint animations without getting stuck?
      </p>
      <p>
        The browser runs an endless coordinator called the <strong>Event Loop</strong>. When your code sets a timer or awaits a Promise, the browser hands that waiting work to outside subsystems and drops the finished callback into a line (a <strong>queue</strong>). Every time the Call Stack becomes empty, the Event Loop checks the queues in strict priority order:
      </p>
      <ol>
        <li><strong>Microtask Queue (VIP lane):</strong> <code>Promise.then()</code>, <code>async/await</code> continuations, <code>queueMicrotask()</code>. The loop drains <em>every single microtask</em>—even new ones added while draining!</li>
        <li><strong>Rendering Step (every ~16.67&nbsp;ms on a 60&nbsp;Hz display):</strong> Runs <code>requestAnimationFrame</code> callbacks, then executes the pixel pipeline: <strong>Style</strong> (which CSS rules apply) → <strong>Layout</strong> (box sizes &amp; positions) → <strong>Paint</strong> (draw pixels into layers) → <strong>Composite</strong> (stack layers on the GPU).</li>
        <li><strong>Macrotask / Task Queue (Standard lane):</strong> <code>setTimeout</code>, clicks, scroll, network responses—picks just <em>one</em> task per loop turn so the browser stays responsive.</li>
      </ol>

      <h2 class="section-heading">6.1 Interactive Event Loop Stepper</h2>
      <p>
        Step forward through a classic multi-queue JavaScript snippet. Pay close attention to what happens when a microtask queues <em>another</em> microtask: the engine keeps draining the microtask queue until it is completely empty, starving both rendering and <code>setTimeout(0)</code> until done.
      </p>
    </div>

    ${codeWell(
      'Execution trace source',
      `console.log("1: sync start");
setTimeout(() => console.log("5: setTimeout(0)"), 0);
Promise.resolve().then(() => {
  console.log("3: microtask");
  queueMicrotask(() => console.log("3b: nested microtask"));
});
requestAnimationFrame(() => console.log("4: rAF before paint"));
console.log("2: sync end");`,
      'js'
    )}

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 6A · Runtime Queues</div>
          <div class="lab-title">Step-by-Step Event Loop Visualizer</div>
        </div>
        <div style="display:flex;gap:0.45rem">
          <button class="btn btn-sm" id="ev-prev-btn">← Prev</button>
          <button class="btn btn-sm btn-primary" id="ev-next-btn">Next Step →</button>
          <button class="btn btn-sm" id="ev-reset-btn">Reset</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="hex-detail" id="ev-desc" style="margin-top:0;margin-bottom:0.85rem"></div>
        <div class="ev-grid">
          <div class="ev-col"><div class="ev-col-title">Call Stack</div><div id="ev-stack"></div></div>
          <div class="ev-col"><div class="ev-col-title">Microtask Queue</div><div id="ev-micro"></div></div>
          <div class="ev-col"><div class="ev-col-title">rAF / Render</div><div id="ev-raf"></div></div>
          <div class="ev-col"><div class="ev-col-title">Task Queue (Macro)</div><div id="ev-macro"></div></div>
        </div>
        <div class="code-well" style="margin-top:0.85rem;margin-bottom:0">
          <div class="code-header"><span>Console Output</span><span id="ev-step-lbl">Step 1 / 10</span></div>
          <pre id="ev-log" style="min-height:48px;color:#9bc99b"></pre>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">6.2 Compositor-Only Motion vs. Layout Thrashing</h2>
      <p>
        Not all CSS properties cost the same to animate. Compare three live animation strategies driving <strong>120 DOM boxes</strong> simultaneously:
      </p>
      <ul>
        <li><strong><code>transform: translate()</code> (Fastest):</strong> Skips Style/Layout/Paint and hands a matrix directly to the GPU compositor thread.</li>
        <li><strong><code>top / left</code> (Medium):</strong> Dirties geometry every frame, forcing CPU Layout + Paint + Layer upload.</li>
        <li><strong>Forced Synchronous Reflow (Worst):</strong> Writing <code>style.left</code> and then immediately reading <code>offsetHeight</code> inside the same loop forces the browser to recompute layout <em>120 separate times in a single frame!</em></li>
      </ul>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 6B · Real DOM Stress Test</div>
          <div class="lab-title">Compositor vs. Layout vs. Forced Reflow Arena</div>
        </div>
        <div class="seg-group" id="thrash-mode-group">
          <button class="seg-btn active" data-mode="transform">transform (GPU)</button>
          <button class="seg-btn" data-mode="topleft">left/top (Layout)</button>
          <button class="seg-btn" data-mode="thrash">Forced Reflow (Thrash)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="thrash-arena" id="thrash-arena"></div>
        <div style="margin-top:0.75rem" class="lab-stage">
          <canvas id="thrash-graph" width="680" height="84"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">Frame JS+Layout Work</div>
            <div class="metric-value teal" id="thrash-work-val">— ms</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Estimated FPS</div>
            <div class="metric-value blue" id="thrash-fps-val">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Pipeline Stages Hit</div>
            <div class="metric-value" id="thrash-stages-val">Composite only</div>
          </div>
        </div>
      </div>
    </div>

    ${deepDive(
      'Wait — why shouldn’t I put will-change: transform on every element?',
      `<p><code>will-change: transform</code> promotes a DOM element into its own GPU compositor texture layer. That avoids re-painting, but every promoted layer consumes real <strong>VRAM</strong>: <code>width × height × 4 bytes × DPR²</code>. Putting it on hundreds of cards silently explodes GPU memory, especially on mobile GPUs—apply it sparingly only to elements actively animating.</p>`
    )}

    <div class="prose">
      <h2 class="section-heading">6.3 Concrete Frame Budgets &amp; Fixing Layout Thrashing</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Refresh Rate</th>
              <th>Total Frame Time</th>
              <th>Safe JS Budget</th>
              <th>Browser Overhead (Style/Layout/Paint/GPU)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>60 Hz</strong> (Desktop / Standard)</td>
              <td><code>16.67 ms</code></td>
              <td>~<code>10 ms</code></td>
              <td>~<code>6 ms</code></td>
            </tr>
            <tr>
              <td><strong>120 Hz</strong> (ProMotion / Gaming)</td>
              <td><code>8.33 ms</code></td>
              <td>~<code>4–5 ms</code></td>
              <td>~<code>3–4 ms</code></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        For long non-visual work, break it up with <code>scheduler.yield()</code> (or <code>requestIdleCallback</code>) so clicks never wait behind 200&nbsp;ms scripts. And whenever mutating DOM styles, <strong>batch every read first, then every write</strong>:
      </p>
    </div>

    ${codeWell(
      'Before (100× Forced Reflow) vs. After (1× Layout Pass)',
      `// ❌ BAD: interleaves write + read -> forces layout flush every iteration!
for (const el of cards) {
  el.style.width = el.offsetHeight * 1.5 + 'px';
}

// ✅ GOOD: phase 1 reads all geometry; phase 2 applies all writes!
const heights = cards.map((el) => el.offsetHeight);
cards.forEach((el, i) => {
  el.style.width = heights[i] * 1.5 + 'px';
});`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">6.4 Core Web Vitals, Containment &amp; Compositor Layer Traps</h2>
      <ul>
        <li><strong>INP (Interaction to Next Paint):</strong> Measures how fast a click or keystroke visibly paints its next frame (good: <strong>&lt; 200&nbsp;ms</strong>). Long synchronous JS tasks (&gt; 50&nbsp;ms) block input handling directly—break them up with <code>scheduler.yield()</code> or move crunching to a Web Worker.</li>
        <li><strong>CLS (Cumulative Layout Shift):</strong> Happens when images, fonts, or ads load late without reserved <code>aspect-ratio</code> / <code>width</code> + <code>height</code>, triggering surprise Layout passes that shove reading text downward.</li>
        <li><strong>CSS Containment (<code>content-visibility: auto</code>):</strong> Tells the browser it can <em>completely skip</em> Layout and Paint for offscreen sections until the user scrolls near them—cutting initial render cost on long docs by 5–10×!</li>
        <li><strong>Implicit Stacking &amp; GPU Layer Promotion:</strong> Properties like <code>opacity &lt; 1</code>, <code>filter: blur()</code>, <code>backdrop-filter</code>, and <code>transform: translate3d()</code> silently create new GPU compositor textures and stacking contexts (which changes how <code>z-index</code> and <code>position: fixed</code> behave!).</li>
        <li><strong>Microtask Starvation Warning:</strong> Writing <code>function loop() { Promise.resolve().then(loop); }</code> locks up the entire browser tab forever—because the Event Loop refuses to paint or run <code>setTimeout</code> until the microtask queue is <em>empty</em>!</li>
      </ul>
    </div>

    ${quizHtml(
      'pipe-q1',
      'Inside a loop of 100 DOM elements, what happens when you write el.style.width = ... and immediately read el.offsetHeight on the next line?',
      [
        'Nothing unusual — the browser caches offsetHeight until the next frame',
        'Forced synchronous reflow: the browser must recalculate layout 100 times in one frame',
        'offsetHeight is computed asynchronously on a Web Worker thread',
        'It automatically promotes every element to its own GPU compositor layer',
      ],
      1,
      'Interleaving style writes with geometric reads invalidates layout and forces the engine to flush pending layout calculations immediately on every iteration (layout thrashing). Batch all reads first, then all writes.'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 6A: Event Loop Stepper ---
  let stepIdx = 0;
  function renderEv() {
    const s = EV_STEPS[stepIdx];
    container.querySelector('#ev-desc').innerHTML = `<strong>Step ${stepIdx + 1}:</strong> ${s.desc}`;
    container.querySelector('#ev-step-lbl').textContent = `Step ${stepIdx + 1} / ${EV_STEPS.length}`;
    container.querySelector('#ev-stack').innerHTML = s.stack.map((x) => `<div class="ev-chip stack">${x}</div>`).join('');
    container.querySelector('#ev-micro').innerHTML = s.micro.map((x) => `<div class="ev-chip micro">${x}</div>`).join('');
    container.querySelector('#ev-raf').innerHTML = s.raf.map((x) => `<div class="ev-chip raf">${x}</div>`).join('');
    container.querySelector('#ev-macro').innerHTML = s.macro.map((x) => `<div class="ev-chip macro">${x}</div>`).join('');
    container.querySelector('#ev-log').textContent = s.log.length ? s.log.join('\n') : '// waiting...';
    container.querySelector('#ev-prev-btn').disabled = stepIdx === 0;
    container.querySelector('#ev-next-btn').disabled = stepIdx === EV_STEPS.length - 1;
  }
  container.querySelector('#ev-prev-btn').addEventListener('click', () => { if (stepIdx > 0) { stepIdx--; renderEv(); } });
  container.querySelector('#ev-next-btn').addEventListener('click', () => { if (stepIdx < EV_STEPS.length - 1) { stepIdx++; renderEv(); } });
  container.querySelector('#ev-reset-btn').addEventListener('click', () => { stepIdx = 0; renderEv(); });
  renderEv();

  // --- Lab 6B: DOM Thrash Arena ---
  const arena = container.querySelector('#thrash-arena');
  const graph = container.querySelector('#thrash-graph');
  const BOXES = 120;
  const boxes = [];
  for (let i = 0; i < BOXES; i++) {
    const el = document.createElement('div');
    el.className = 'thrash-box';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.background = i % 3 === 0 ? '#d4623d' : i % 3 === 1 ? '#4fb096' : '#6da8c9';
    arena.appendChild(el);
    boxes.push({ el, phase: i * 0.21, row: i % 8 });
  }

  let mode = 'transform';
  let alive = true;
  let rafId = 0;
  let hist = new Array(100).fill(1);
  let lastT = performance.now();

  const stagesEl = container.querySelector('#thrash-stages-val');
  const workEl = container.querySelector('#thrash-work-val');
  const fpsEl = container.querySelector('#thrash-fps-val');

  container.querySelectorAll('#thrash-mode-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#thrash-mode-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      boxes.forEach((b) => {
        b.el.style.transform = '';
        b.el.style.left = '0px';
        b.el.style.top = '0px';
      });
      if (mode === 'transform') {
        stagesEl.textContent = 'Composite only';
        stagesEl.className = 'metric-value teal';
      } else if (mode === 'topleft') {
        stagesEl.textContent = 'Layout → Paint → Composite';
        stagesEl.className = 'metric-value ochre';
      } else {
        stagesEl.textContent = '120× Forced Sync Reflow!';
        stagesEl.className = 'metric-value warn';
      }
    });
  });

  function tick(now) {
    if (!alive) return;
    const arenaW = Math.max(200, arena.clientWidth - 20);
    const t = now * 0.0022;
    const w0 = performance.now();

    let dummy = 0;
    for (let i = 0; i < BOXES; i++) {
      const b = boxes[i];
      const x = (0.5 + 0.46 * Math.sin(t + b.phase)) * arenaW;
      const y = 12 + b.row * 17 + Math.cos(t * 1.6 + b.phase) * 5;
      if (mode === 'transform') {
        b.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      } else if (mode === 'topleft') {
        b.el.style.left = `${x.toFixed(1)}px`;
        b.el.style.top = `${y.toFixed(1)}px`;
      } else {
        b.el.style.left = `${x.toFixed(1)}px`;
        b.el.style.top = `${y.toFixed(1)}px`;
        b.el.style.width = `${10 + (dummy % 3)}px`;
        dummy += b.el.offsetHeight; // forces immediate synchronous layout flush!
      }
    }
    const workMs = performance.now() - w0;
    const dt = Math.max(1, now - lastT);
    lastT = now;
    hist.push(Math.min(workMs, 40));
    if (hist.length > 100) hist.shift();

    const { ctx, w, h } = fitCanvas(graph, 680, 84);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);
    const bw = w / hist.length;
    const lineY = h - (16.67 / 40) * (h - 12);
    ctx.strokeStyle = 'rgba(79,176,150,0.4)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(0, lineY); ctx.lineTo(w, lineY); ctx.stroke();
    ctx.setLineDash([]);
    hist.forEach((v, idx) => {
      const bh = Math.max(2, (v / 40) * (h - 12));
      ctx.fillStyle = v < 4 ? '#4fb096' : v < 16.7 ? '#d9a441' : '#d45a35';
      ctx.fillRect(idx * bw, h - bh, Math.max(1.5, bw - 1), bh);
    });

    if (Math.floor(now / 180) !== Math.floor((now - dt) / 180)) {
      workEl.textContent = `${workMs.toFixed(2)} ms`;
      workEl.className = 'metric-value ' + (workMs < 4 ? 'teal' : workMs < 14 ? 'ochre' : 'warn');
      fpsEl.textContent = `${Math.min(60, Math.round(1000 / dt))} fps`;
    }

    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
