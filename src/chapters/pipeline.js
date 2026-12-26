import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';
import { getFrameBudgetMs, getTargetHz } from '../components/refreshRate.js';

export const meta = {
  id: 'pipeline',
  num: '01',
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
      <span>Chapter 01</span>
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
      <h2 class="section-heading first">1.0 Starting from Basics: What Is the Event Loop?</h2>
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

      <h2 class="section-heading">1.1 Interactive Event Loop Stepper</h2>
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
          <div class="lab-kicker">Lab 1A · Runtime Queues</div>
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
      <h2 class="section-heading">1.2 Compositor-Only Motion vs. Layout Thrashing</h2>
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
          <div class="lab-kicker">Lab 1B · Real DOM Stress Test</div>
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
      <h2 class="section-heading">1.3 Concrete Frame Budgets &amp; Fixing Layout Thrashing</h2>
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
      <h2 class="section-heading">1.4 Core Web Vitals, Containment &amp; Compositor Layer Traps</h2>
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

    <div class="prose">
      <h2 class="section-heading">1.5 Full Anatomy of a Single Browser Frame (VSync → Scanout)</h2>
      <p>
        Earlier we summarized the pixel pipeline as <em>Style → Layout → Paint → Composite</em>. Under the hood inside Chromium/Blink, WebKit, and Gecko, a single frame is actually a choreographed relay race spanning <strong>four separate thread pools and processes</strong>—designed so that even if your JavaScript stalls, scrolling and GPU-composited animations can often stay silky smooth at 60–120&nbsp;Hz.
      </p>
    </div>

    <div class="diagram-card">
      <svg viewBox="0 0 840 245" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Multi-thread browser frame pipeline diagram">
        <g font-family="JetBrains Mono, monospace" font-size="10">
          <!-- Swimlane labels -->
          <text x="12" y="42" fill="#1b4d6b" font-weight="600">MAIN THREAD</text>
          <text x="12" y="55" fill="#767066" font-size="8.5">(JS + DOM + Layout)</text>
          <line x1="12" y1="74" x2="828" y2="74" stroke="#e2ddd2"/>

          <text x="12" y="106" fill="#9a6510" font-weight="600">COMPOSITOR</text>
          <text x="12" y="119" fill="#767066" font-size="8.5">(Scroll + Layers)</text>
          <line x1="12" y1="138" x2="828" y2="138" stroke="#e2ddd2"/>

          <text x="12" y="168" fill="#1f6e5c" font-weight="600">RASTER / TILES</text>
          <text x="12" y="181" fill="#767066" font-size="8.5">(Worker Pool)</text>
          <line x1="12" y1="198" x2="828" y2="198" stroke="#e2ddd2"/>

          <text x="12" y="224" fill="#b84a27" font-weight="600">GPU PROCESS</text>

          <!-- VSync ticks -->
          <line x1="150" y1="12" x2="150" y2="236" stroke="#b84a27" stroke-dasharray="3,3" stroke-opacity="0.5"/>
          <text x="150" y="10" text-anchor="middle" fill="#b84a27" font-size="8.5">VSync N (0 ms)</text>
          <line x1="812" y1="12" x2="812" y2="236" stroke="#b84a27" stroke-dasharray="3,3" stroke-opacity="0.5"/>
          <text x="772" y="10" text-anchor="middle" fill="#b84a27" font-size="8.5">VSync N+1 (8.3 / 16.7 ms)</text>

          <!-- Main Thread Stages -->
          <rect x="158" y="26" width="68" height="36" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="192" y="42" text-anchor="middle" fill="#1b4d6b" font-weight="600">Input</text>
          <text x="192" y="54" text-anchor="middle" fill="#4a463f" font-size="8">coalesced</text>

          <rect x="232" y="26" width="68" height="36" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="266" y="42" text-anchor="middle" fill="#1b4d6b" font-weight="600">rAF</text>
          <text x="266" y="54" text-anchor="middle" fill="#4a463f" font-size="8">callbacks</text>

          <rect x="306" y="26" width="76" height="36" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="344" y="42" text-anchor="middle" fill="#1b4d6b" font-weight="600">Style</text>
          <text x="344" y="54" text-anchor="middle" fill="#4a463f" font-size="8">CSS match</text>

          <rect x="388" y="26" width="78" height="36" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="427" y="42" text-anchor="middle" fill="#1b4d6b" font-weight="600">Layout</text>
          <text x="427" y="54" text-anchor="middle" fill="#4a463f" font-size="8">box tree</text>

          <rect x="472" y="26" width="90" height="36" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="517" y="42" text-anchor="middle" fill="#1b4d6b" font-weight="600">Paint</text>
          <text x="517" y="54" text-anchor="middle" fill="#4a463f" font-size="8">display list</text>

          <!-- Commit arrow down to Compositor -->
          <path d="M562 44 H582 V104 H588" fill="none" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="586,100 594,104 586,108" fill="#4a463f"/>
          <text x="576" y="88" text-anchor="middle" fill="#4a463f" font-size="8">Commit</text>

          <!-- Compositor Lane -->
          <rect x="596" y="88" width="92" height="36" rx="4" fill="#f6efe0" stroke="#9a6510"/>
          <text x="642" y="104" text-anchor="middle" fill="#9a6510" font-weight="600">Tile &amp; Cull</text>
          <text x="642" y="116" text-anchor="middle" fill="#4a463f" font-size="8">256×256 tiles</text>

          <rect x="708" y="88" width="92" height="36" rx="4" fill="#f6efe0" stroke="#9a6510"/>
          <text x="754" y="104" text-anchor="middle" fill="#9a6510" font-weight="600">Draw Quads</text>
          <text x="754" y="116" text-anchor="middle" fill="#4a463f" font-size="8">active tree</text>

          <!-- Compositor to Raster -->
          <path d="M642 124 V148" stroke="#1f6e5c" stroke-width="1.5"/>
          <polygon points="638,146 642,153 646,146" fill="#1f6e5c"/>

          <!-- Raster Lane -->
          <rect x="578" y="154" width="128" height="32" rx="4" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="642" y="174" text-anchor="middle" fill="#1f6e5c" font-weight="600">Skia → GPU Textures</text>

          <path d="M706 170 H754 V127" fill="none" stroke="#1f6e5c" stroke-width="1.4"/>
          <polygon points="750,129 754,123 758,129" fill="#1f6e5c"/>

          <!-- Draw Quads to GPU -->
          <path d="M754 124 V206" stroke="#b84a27" stroke-width="1.5"/>
          <polygon points="750,204 754,210 758,204" fill="#b84a27"/>

          <!-- GPU Lane -->
          <rect x="652" y="210" width="152" height="24" rx="4" fill="#f7eae4" stroke="#b84a27"/>
          <text x="728" y="226" text-anchor="middle" fill="#b84a27" font-weight="600">Composite → Swap Buffer</text>
        </g>
      </svg>
      <div class="diagram-caption">In real browsers, the Compositor and GPU process run pipelined—drawing frame N−1 onto the monitor while the Main Thread builds frame N!</div>
    </div>

    <div class="prose">
      <h3 class="sub-heading">Stage-by-Stage Breakdown (All 9 Steps)</h3>
      <ol>
        <li>
          <strong>VSync Hardware Interrupt &amp; <code>BeginMainFrame</code>:</strong> Your monitor emits a periodic heartbeat (<strong>VSync</strong>)—every <code>16.67&nbsp;ms</code> on 60&nbsp;Hz panels, or every <strong><code>8.33&nbsp;ms</code> on 120&nbsp;Hz ProMotion/gaming panels</strong>. The browser's frame scheduler sends a <code>BeginMainFrame</code> signal at the start of the interval. If the frame misses the deadline, the monitor simply re-displays the previous buffer—what your eyes perceive as stutter or <em>jank</em>. (This handbook automatically detects 120&nbsp;Hz displays and falls back to 60&nbsp;Hz on standard monitors!)
        </li>
        <li>
          <strong>Input Event Coalescing:</strong> Gaming mice and Apple Pencils report positions at 240–1000&nbsp;Hz. Rather than firing <code>pointermove</code> 8 times inside one frame and wasting layout work, the browser <em>coalesces</em> continuous events into a single frame-aligned callback just before <code>rAF</code>. Drawing apps that need every raw sample can still call <code>event.getCoalescedEvents()</code>.
        </li>
        <li>
          <strong>The Spec's "Update the Rendering" Order:</strong> Inside the frame step, the browser executes callbacks in a strict order:
          <em>input events → <code>requestAnimationFrame</code> callbacks → Style &amp; Layout → <code>ResizeObserver</code> notifications (re-runs Layout if an observer changes sizes!) → <code>IntersectionObserver</code> callbacks → Paint</em>.
        </li>
        <li>
          <strong>Style Recalculation (Selector Matching):</strong> The engine walks dirty DOM subtrees and evaluates CSS selectors <strong>from right to left</strong>! A selector like <code>.nav .card ul li a</code> first grabs <em>every</em> <code>&lt;a&gt;</code> element, then walks up its ancestors to verify the chain. Engines bucket rules by rightmost tag/class/ID into a fast hash table (<code>RuleSet</code>), and compute final resolved values (converting <code>em</code>, <code>rem</code>, <code>%</code>, and CSS variables) into a <code>ComputedStyle</code> tree.
        </li>
        <li>
          <strong>Layout / Reflow (Geometry &amp; Constraint Solving):</strong> Walks the Layout Tree (excluding <code>display: none</code>, including <code>::before</code>/<code>::after</code>!) and runs formatting contexts—Block (BFC), Inline (IFC), Flex, Grid, and Table—to compute exact <code>x, y, width, height</code> boxes and line-wrapped text runs. Modern engines like Chromium's <strong>LayoutNG</strong> build <em>immutable fragment trees</em> so unchanged subtrees can be cached and reused across frames. Notice: changing <code>width</code> of one parent box propagates dirty bits down to children and sometimes up to siblings!
        </li>
        <li>
          <strong>Pre-Paint &amp; Paint (Display Lists, <em>Not</em> Pixels!):</strong> Here is the biggest misconception in web engineering: <strong>Paint does NOT draw pixels!</strong> Instead, Paint builds four tiny <strong>Property Trees</strong> (<em>Transform, Clip, Effect, Scroll</em>) and records a lightweight vector command log (called a <em>Display List</em> / <code>SkPicture</code>)—essentially instructions like <code>drawRect(10, 20, 100, 40, #1b4d6b)</code> and <code>drawTextRun("Hello", font)</code>. Recording vector commands is orders of magnitude faster than shading millions of pixels on the CPU.
        </li>
        <li>
          <strong>Commit (Main Thread → Compositor Thread):</strong> The Main Thread freezes a copy of the Display Lists, Layer List, and Property Trees and hands them atomically to the <strong>Compositor Thread</strong> (a <em>Commit</em>). Once committed, the Main Thread is immediately free to start executing JavaScript for the <em>next</em> frame!
        </li>
        <li>
          <strong>Tiling &amp; Rasterization (Thread Pool):</strong> A web page can be 20,000 pixels tall—far too big to rasterize into one VRAM texture. The Compositor splits each layer into fixed squares (typically <strong><code>256×256</code> or <code>512×512</code> tiles</strong>), sorts them by distance from the visible viewport, and sends their Display List slices to raster worker threads. Using Skia (on CPU or GPU via Ganesh/Graphite), those threads turn vector draw commands into actual RGBA bitmap textures. Scroll faster than raster threads can keep up and you briefly see white/blank rectangles—known as <em>checkerboarding</em>!
        </li>
        <li>
          <strong>Draw Quads, GPU Composite &amp; Double/Triple Buffering:</strong> The Compositor emits a flat list of <code>DrawQuad</code> structs referencing finished tile textures, plus each layer's current transform matrix and opacity. The <strong>GPU Process</strong> replays those quads via Metal / Vulkan / Direct3D&nbsp;12 into a hidden <strong>Back Buffer</strong>. At the exact VSync instant, the display swaps the Back Buffer and Front Buffer atomically so the user never sees a half-drawn screen (<em>screen tearing</em>). Many browsers use <strong>triple buffering</strong> (1 front + 2 back buffers) so the GPU stays busy without waiting idle for scanout.
        </li>
      </ol>

      <h3 class="sub-heading">Why Scrolling &amp; <code>transform</code> Stay 120&nbsp;fps When JS Freezes</h3>
      <p>
        Because the Compositor Thread owns its own copy of the <strong>Transform</strong>, <strong>Scroll</strong>, and <strong>Effect</strong> property trees plus already-rasterized GPU tiles, scrolling a page or running a CSS <code>transform</code> / <code>opacity</code> animation <strong>never waits for the Main Thread!</strong> The Compositor simply updates one matrix number on its own thread and tells the GPU process to re-composite existing textures—zero Style, zero Layout, zero Paint, zero Raster!
      </p>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Change Made in CSS/JS</th>
              <th>Stages Triggered</th>
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong><code>transform</code>, <code>opacity</code>, <code>clip-path</code> (composited)</strong></td>
              <td>Commit → Composite only</td>
              <td>Just mutates a Property Tree node on the Compositor—reuses existing rasterized tiles!</td>
            </tr>
            <tr>
              <td><strong><code>color</code>, <code>background</code>, <code>box-shadow</code></strong></td>
              <td>Style → Paint → Raster → Composite</td>
              <td>Box size didn't change, so Layout is skipped; only Display List &amp; affected tiles re-raster.</td>
            </tr>
            <tr>
              <td><strong><code>width</code>, <code>height</code>, <code>top</code>, <code>left</code>, <code>font-size</code></strong></td>
              <td>Style → <strong>Layout</strong> → Paint → Raster → Composite</td>
              <td>Changes box geometry, forcing recalculation of neighboring elements and text wraps.</td>
            </tr>
            <tr>
              <td><strong>Read <code>offsetHeight</code> right after write</strong></td>
              <td><strong>Immediate Synchronous Layout</strong></td>
              <td>Flushes Style + Layout inline right inside your JS function instead of batching at frame end.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    ${quizHtml(
      'pipe-q2',
      'What does the browser’s Paint stage actually produce on the Main Thread?',
      [
        'Final RGBA bitmap pixels copied straight onto the physical monitor',
        'A vector Display List of drawing commands (plus Property Trees) that Raster threads later turn into tile textures',
        'Compiled GLSL vertex and fragment shader source code',
        'A fresh clone of the entire HTML DOM tree',
      ],
      1,
      'Paint records lightweight vector instructions (like drawRect and drawTextRun) into a Display List. Separate Raster threads turn visible 256×256/512×512 tile slices into actual GPU bitmap textures later.'
    )}

    <div class="prose">
      <h2 class="section-heading">1.6 Frame Pacing, GC Pauses, Web Animations &amp; Real-User Profiling</h2>
      <p>
        Even if every single frame finishes in <code>7&nbsp;ms</code>, modern displays still care about <strong>latency and variance</strong>:
      </p>
      <ul>
        <li><strong>Input-to-Photon Latency &amp; Triple Buffering:</strong> Pipelining lets the Main Thread prepare Frame <em>N</em> while the Compositor draws Frame <em>N−1</em>—boosting throughput, but adding 1–2 frames of visual lag (<code>16–33&nbsp;ms</code> at 60&nbsp;Hz, vs. only <code>8–16&nbsp;ms</code> at 120&nbsp;Hz!). That's why low-latency drawing apps use <code>desynchronized: true</code> on Canvas contexts (front-buffer rendering on supported OSes) to bypass the compositor queue.</li>
        <li><strong>Garbage Collection (GC) Inside 120&nbsp;Hz Loops:</strong> Allocating fresh objects/arrays every <code>rAF</code> (e.g. <code>const pos = { x, y }</code> × 1,000 particles) fills V8's Young Generation (Nursery). Minor GC (<em>Scavenge</em>) costs ~0.5–2&nbsp;ms—fine at 60&nbsp;Hz, devastating at <strong>120&nbsp;Hz (8.33&nbsp;ms total!)</strong>. Pre-allocate typed arrays (<code>Float32Array</code>) outside the loop so frame allocations drop to <strong>zero bytes</strong>.</li>
        <li><strong>CSS &amp; Web Animations API vs. <code>rAF</code>:</strong> A JavaScript <code>rAF</code> loop stops the moment the main thread runs a heavy task. Calling <code>el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(200px)' }], { duration: 400 })</code> delegates interpolation directly to the <strong>Compositor Thread</strong>—staying 120&nbsp;fps even while JS is blocked!</li>
      </ul>
    </div>

    ${codeWell(
      'Detecting real-user frame jank in production with Long Animation Frames (LoAF)',
      `// Supported in Chromium — tells you WHICH exact script/function missed a frame!
const observer = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    console.warn(\`Slow frame: \${entry.duration.toFixed(1)} ms (blocking: \${entry.blockingDuration.toFixed(1)} ms)\`);
    for (const script of entry.scripts) {
      console.log('  culprit:', script.sourceURL, script.sourceFunctionName, script.duration.toFixed(1) + 'ms');
    }
  }
});
observer.observe({ type: 'long-animation-frame', buffered: true });`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 1A: Event Loop Stepper ---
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

  // --- Lab 1B: DOM Thrash Arena ---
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

  let smoothDt = getFrameBudgetMs();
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
    smoothDt = smoothDt * 0.88 + Math.min(dt, 60) * 0.12;
    const targetHz = getTargetHz();
    const budgetMs = getFrameBudgetMs();

    hist.push(Math.min(workMs, 40));
    if (hist.length > 100) hist.shift();

    const { ctx, w, h } = fitCanvas(graph, 680, 84);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);
    const bw = w / hist.length;
    const lineY = h - (budgetMs / 40) * (h - 12);
    ctx.strokeStyle = 'rgba(79,176,150,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(0, lineY); ctx.lineTo(w, lineY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6db8a3';
    ctx.font = '9.5px "JetBrains Mono", monospace';
    ctx.fillText(`${budgetMs.toFixed(2)}ms (${targetHz}Hz)`, 6, Math.max(11, lineY - 4));
    hist.forEach((v, idx) => {
      const bh = Math.max(2, (v / 40) * (h - 12));
      ctx.fillStyle = v < budgetMs * 0.45 ? '#4fb096' : v < budgetMs ? '#d9a441' : '#d45a35';
      ctx.fillRect(idx * bw, h - bh, Math.max(1.5, bw - 1), bh);
    });

    if (Math.floor(now / 180) !== Math.floor((now - dt) / 180)) {
      workEl.textContent = `${workMs.toFixed(2)} ms`;
      workEl.className = 'metric-value ' + (workMs < budgetMs * 0.45 ? 'teal' : workMs < budgetMs ? 'ochre' : 'warn');
      fpsEl.textContent = `${Math.round(1000 / Math.max(smoothDt, 1))} fps (${targetHz}Hz)`;
    }

    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
