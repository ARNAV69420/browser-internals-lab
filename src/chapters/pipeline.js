import { codeWell, deepDive, fitCanvas, liveCodeDrawer, quizHtml } from '../components/ui.js';
import { getFrameBudgetMs, getTargetHz } from '../components/refreshRate.js';

export const meta = {
  id: 'pipeline',
  num: '02',
  title: 'The Event Loop & Queues',
  subtitle: 'Call Stack, microtasks, rAF, tasks & yielding long work',
  cardDesc: 'Built strictly from plain JavaScript: step through 2 real Event Loop puzzles and see live why synchronous loops freeze frames while yielding keeps animations smooth.',
  readTime: '14 min',
  labsCount: '2 Live Labs',
};

const PUZZLES = {
  basic: {
    title: 'Promise vs. rAF vs. setTimeout(0)',
    code: `console.log("1: sync start");
setTimeout(() => console.log("5: setTimeout(0)"), 0);
Promise.resolve().then(() => {
  console.log("3: microtask");
  queueMicrotask(() => console.log("3b: nested microtask"));
});
requestAnimationFrame(() => console.log("4: rAF before paint"));
console.log("2: sync end");`,
    steps: [
      { desc: 'Start executing top-level synchronous <script>.', stack: ['<script>'], micro: [], macro: [], raf: [], log: [] },
      { desc: 'console.log("1: sync start") executes immediately on Call Stack.', stack: ['<script>', 'log("1")'], micro: [], macro: [], raf: [], log: ['1: sync start'] },
      { desc: 'setTimeout(..., 0) registers a timer in the host; callback goes to Task Queue later.', stack: ['<script>'], micro: [], macro: ['timeout cb → "5"'], raf: [], log: ['1: sync start'] },
      { desc: 'Promise.resolve().then(...) queues a high-priority Microtask.', stack: ['<script>'], micro: ['then cb → "3"'], macro: ['timeout cb → "5"'], raf: [], log: ['1: sync start'] },
      { desc: 'requestAnimationFrame asks the browser: "call me right before the next screen paint!"', stack: ['<script>'], micro: ['then cb → "3"'], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start'] },
      { desc: 'console.log("2: sync end") runs; Call Stack is now empty.', stack: ['<script>', 'log("2")'], micro: ['then cb → "3"'], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start', '2: sync end'] },
      { desc: 'Microtask queue drains COMPLETELY before any render or setTimeout!', stack: ['then cb', 'queueMicrotask()'], micro: ['nested → "3b"'], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start', '2: sync end', '3: microtask'] },
      { desc: 'Even nested microtasks cut ahead of BOTH painting and setTimeout(0).', stack: ['nested microtask'], micro: [], macro: ['timeout cb → "5"'], raf: ['rAF cb → "4"'], log: ['1: sync start', '2: sync end', '3: microtask', '3b: nested microtask'] },
      { desc: 'Next VSync arrives → browser runs rAF, then Style → Layout → Paint → Composite!', stack: ['rAF cb'], micro: [], macro: ['timeout cb → "5"'], raf: [], log: ['1: sync start', '2: sync end', '3: microtask', '3b: nested microtask', '4: rAF before paint'] },
      { desc: 'Next event-loop turn pops ONE macrotask from the Task Queue.', stack: ['timeout cb'], micro: [], macro: [], raf: [], log: ['1: sync start', '2: sync end', '3: microtask', '3b: nested microtask', '4: rAF before paint', '5: setTimeout(0)'] },
    ],
  },
  async: {
    title: 'async / await Is Just Microtasks',
    code: `async function work() {
  console.log("A: inside async (sync!)");
  await Promise.resolve();
  console.log("C: after await (microtask!)");
}
work();
console.log("B: right after calling work()");`,
    steps: [
      { desc: 'Calling work() starts executing synchronously—it does NOT wait yet!', stack: ['<script>', 'work()'], micro: [], macro: [], raf: [], log: [] },
      { desc: 'Everything BEFORE the first "await" runs immediately on the Call Stack.', stack: ['<script>', 'work()', 'log("A")'], micro: [], macro: [], raf: [], log: ['A: inside async (sync!)'] },
      { desc: 'Hits "await": JS pauses work(), returns a pending Promise, and schedules the rest as a Microtask.', stack: ['<script>'], micro: ['resume work() → "C"'], macro: [], raf: [], log: ['A: inside async (sync!)'] },
      { desc: 'Back in caller: console.log("B") runs right away before work() resumes!', stack: ['<script>', 'log("B")'], micro: ['resume work() → "C"'], macro: [], raf: [], log: ['A: inside async (sync!)', 'B: right after calling work()'] },
      { desc: 'Call Stack is empty → Event Loop drains Microtasks → resumes work() after await!', stack: ['resume work()', 'log("C")'], micro: [], macro: [], raf: [], log: ['A: inside async (sync!)', 'B: right after calling work()', 'C: after await (microtask!)'] },
    ],
  },
};

const YIELD_LIVE_SRC = `// Rolling frame-time bar chart + spinning indicator
function tick(now) {
  const dt = Math.max(1, now - lastT);
  lastT = now;
  angle += dt * 0.004; // smooth spinner reveals ANY main-thread stall immediately!

  hist.push(Math.min(dt, 140));
  if (hist.length > 90) hist.shift();

  // Draw rolling bar graph vs green 16.67ms / 8.33ms budget line
  const budgetMs = getFrameBudgetMs();
  hist.forEach((frameMs, i) => {
    const bh = Math.max(2, (frameMs / 140) * (h - 14));
    ctx.fillStyle = frameMs <= budgetMs * 1.15 ? '#52ba9f'
                  : frameMs <= 40 ? '#e0b45c' : '#e0724c';
    ctx.fillRect(i * bw, h - bh, Math.max(1.5, bw - 1), bh);
  });

  rafId = requestAnimationFrame(tick);
}

// Blocking button: stalls the single JS Call Stack for 110ms synchronously!
function blockMainThread() {
  const end = performance.now() + 110;
  while (performance.now() < end) {} // browser CANNOT paint or click!
}

// Chunked button: breaks 110ms of work into tiny ~4ms slices + yields!
async function runYieldedWork() {
  for (let chunk = 0; chunk < 28; chunk++) {
    const end = performance.now() + 3.8;
    while (performance.now() < end) {}
    await new Promise((r) => setTimeout(r, 0)); // let browser paint & handle clicks!
  }
}`;

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 02 · Runtime Scheduling</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">14 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Event Loop &amp; Queues</span>
    </div>
    <h1 class="chapter-title">The Event Loop &amp; Queues (How JS Never Freezes)</h1>
    <p class="chapter-lead">
      Inside every tab's Renderer Process, your JavaScript runs on <strong>one single thread</strong>. That means JS can only execute <em>one line of code at a time</em>—and while it runs, the browser cannot repaint the screen or respond to a click! The <strong>Event Loop</strong> is the traffic cop that keeps everything feeling simultaneous.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>How the <strong>Call Stack</strong>, <strong>Microtask Queue</strong>, <strong>rAF / Render step</strong>, and <strong>Task (Macrotask) Queue</strong> interact.</li>
        <li>Why <code>async / await</code> isn't threads or magic—everything after <code>await</code> is just a microtask!</li>
        <li>Why a <code>while</code> loop freezes animations, and how <strong>chunking + yielding</strong> (<code>setTimeout(0)</code> / <code>scheduler.yield()</code>) keeps frames smooth.</li>
        <li>The classic footgun: <strong>microtask starvation</strong> (locking up a tab with zero CPU loops!).</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">2.0 Plain-JS Analogy: One Chef, Three Order Rails</h2>
      <p>
        Imagine a tiny kitchen with <strong>one chef</strong> (the Main Thread). The chef can only chop one vegetable at a time (the <strong>Call Stack</strong>). Whenever the chef finishes their current task and the cutting board is empty, they check three order rails in <strong>strict priority order</strong>:
      </p>
      <ol>
        <li><strong>Microtask Queue (VIP Rail):</strong> <code>Promise.then()</code>, <code>async/await</code> resumes, <code>queueMicrotask()</code>. The chef finishes <em>every single ticket</em> on this rail—even new tickets pinned there while cooking!</li>
        <li><strong>Render Step (Every 8.33 or 16.67&nbsp;ms):</strong> If it's time for the monitor's next VSync tick, the chef calls <code>requestAnimationFrame()</code> callbacks and hands the updated page to the pixel pipeline (Chapter 03!).</li>
        <li><strong>Task / Macrotask Queue (Standard Rail):</strong> <code>setTimeout</code>, mouse clicks, keyboard presses, finished <code>fetch()</code> chunks. The chef takes <em>just one ticket</em>, runs it, then immediately re-checks the VIP Microtask rail again!</li>
      </ol>

      <h2 class="section-heading">2.1 Interactive Event Loop Stepper (2 Puzzles)</h2>
      <p>
        Pick a snippet below and step forward line by line. Watch the <strong>Call Stack</strong> empty out before the Microtask rail starts draining!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 2A · Runtime Queues</div>
          <div class="lab-title">Step-by-Step Event Loop Visualizer</div>
        </div>
        <div class="seg-group" id="ev-puzzle-pick">
          <button class="seg-btn active" data-pz="basic">Puzzle 1: Promise vs rAF vs Timeout</button>
          <button class="seg-btn" data-pz="async">Puzzle 2: async / await</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="code-well" style="margin-top:0;margin-bottom:0.85rem">
          <div class="code-header"><span id="ev-code-title">Source</span><span>JS</span></div>
          <pre><code id="ev-code-src"></code></pre>
        </div>
        <div style="display:flex;gap:0.45rem;margin-bottom:0.85rem;flex-wrap:wrap">
          <button class="btn btn-sm" id="ev-prev-btn">← Prev</button>
          <button class="btn btn-sm btn-primary" id="ev-next-btn">Next Step →</button>
          <button class="btn btn-sm" id="ev-reset-btn">Reset</button>
        </div>
        <div class="hex-detail" id="ev-desc" style="margin-top:0;margin-bottom:0.85rem"></div>
        <div class="ev-grid">
          <div class="ev-col"><div class="ev-col-title">Call Stack</div><div id="ev-stack"></div></div>
          <div class="ev-col"><div class="ev-col-title">Microtask Queue</div><div id="ev-micro"></div></div>
          <div class="ev-col"><div class="ev-col-title">rAF / Render</div><div id="ev-raf"></div></div>
          <div class="ev-col"><div class="ev-col-title">Task Queue (Macro)</div><div id="ev-macro"></div></div>
        </div>
        <div class="code-well" style="margin-top:0.85rem;margin-bottom:0">
          <div class="code-header"><span>Console Output</span><span id="ev-step-lbl">Step 1</span></div>
          <pre id="ev-log" style="min-height:48px;color:#9bc99b"></pre>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">2.2 Why Synchronous Loops Freeze the Screen (And How to Yield)</h2>
      <p>
        Remember: while JavaScript sits inside a 110&nbsp;ms <code>for</code> loop, <strong>the Event Loop cannot reach the Render Step</strong>. Click the two buttons below and watch the spinning wheel and rolling frame-time bar chart!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 2B · Live Frame-Time Monitor</span>
          <span class="lab-title">Blocking Loop vs. Yielded Chunked Work</span>
        </div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap">
          <button class="btn btn-sm btn-warn" id="ev-block-btn">Block 110 ms (Sync!)</button>
          <button class="btn btn-sm btn-teal" id="ev-yield-btn">Run 110 ms Yielded</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="ev-yield-canvas" width="760" height="120"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Last Frame Delta</div><div class="metric-value teal" id="ev-dt-val">— ms</div></div>
          <div class="metric-box"><div class="metric-label">Worst Spike (recent)</div><div class="metric-value" id="ev-spike-val">— ms</div></div>
          <div class="metric-box"><div class="metric-label">Target Frame Budget</div><div class="metric-value blue" id="ev-budget-val">— ms</div></div>
        </div>
        <div class="lab-caption">Notice how <strong>Block 110 ms</strong> freezes the spinner solid and throws a huge red spike (~110 ms!), whereas <strong>Run 110 ms Yielded</strong> does the <em>exact same total CPU work</em> while keeping every single frame green and responsive!</div>
      </div>
    </div>

    ${liveCodeDrawer('Lab 2B — Exact live frame-time monitor & yielding code', YIELD_LIVE_SRC, 'js')}

    <div class="prose">
      <h2 class="section-heading">2.3 Three Subtle Queue Traps Every JS Dev Hits</h2>
      <ul>
        <li><strong>Why <code>setTimeout(fn, 0)</code> Takes ~4&nbsp;ms:</strong> Nested timers past depth 5 are clamped by the HTML spec to a minimum of <code>4&nbsp;ms</code> to protect battery life. And timers can <em>never</em> interrupt running synchronous JS.</li>
        <li><strong>Microtask Starvation:</strong> Writing <code>function loop() { Promise.resolve().then(loop); }</code> locks up the tab permanently—even though it's "async"—because the Event Loop refuses to paint until the Microtask rail is 100% empty!</li>
        <li><strong>Modern Yielding (<code>scheduler.yield()</code>):</strong> Unlike <code>setTimeout(0)</code> (which drops your continuation at the very back of the Task Queue), Chromium's <code>await scheduler.yield()</code> yields for pending paints and user clicks, then resumes your task near the <em>front</em> of the line.</li>
      </ul>
    </div>

    ${deepDive(
      'Why does rAF pause automatically in background tabs?',
      `<p>Because there is no monitor displaying a hidden tab! Browsers throttle or pause <code>requestAnimationFrame()</code> when you switch tabs to save laptop battery and CPU. Always multiply movement by elapsed time (<code>dt = now - lastT</code>) clamped to e.g. <code>0.05s</code>—otherwise when the user returns 5 minutes later, your objects teleport off-screen!</p>`
    )}

    ${quizHtml(
      'ev-q1',
      'In JavaScript, what does "await somePromise" actually do to the rest of your async function?',
      [
        'Spawns a new OS background thread so the rest of the function runs in parallel',
        'Pauses the function and schedules the lines after await as a Microtask once the Promise settles',
        'Freezes the entire browser tab until somePromise resolves',
        'Sends the remaining code to the Task Queue behind setTimeout(fn, 100)',
      ],
      1,
      'async/await is pure syntax over Promises. Code before the first await runs synchronously; code after await resumes on the high-priority Microtask queue.'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 2A: 2-Puzzle Event Loop Stepper ---
  let pzKey = 'basic';
  let stepIdx = 0;

  function renderEv() {
    const pz = PUZZLES[pzKey];
    const s = pz.steps[stepIdx];
    container.querySelector('#ev-code-title').textContent = pz.title;
    container.querySelector('#ev-code-src').textContent = pz.code;
    container.querySelector('#ev-desc').innerHTML = `<strong>Step ${stepIdx + 1}:</strong> ${s.desc}`;
    container.querySelector('#ev-step-lbl').textContent = `Step ${stepIdx + 1} / ${pz.steps.length}`;
    container.querySelector('#ev-stack').innerHTML = s.stack.map((x) => `<div class="ev-chip stack">${x}</div>`).join('');
    container.querySelector('#ev-micro').innerHTML = s.micro.map((x) => `<div class="ev-chip micro">${x}</div>`).join('');
    container.querySelector('#ev-raf').innerHTML = s.raf.map((x) => `<div class="ev-chip raf">${x}</div>`).join('');
    container.querySelector('#ev-macro').innerHTML = s.macro.map((x) => `<div class="ev-chip macro">${x}</div>`).join('');
    container.querySelector('#ev-log').textContent = s.log.length ? s.log.join('\n') : '// waiting...';
    container.querySelector('#ev-prev-btn').disabled = stepIdx === 0;
    container.querySelector('#ev-next-btn').disabled = stepIdx === pz.steps.length - 1;
  }

  container.querySelectorAll('#ev-puzzle-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#ev-puzzle-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      pzKey = btn.dataset.pz;
      stepIdx = 0;
      renderEv();
    });
  });
  container.querySelector('#ev-prev-btn').addEventListener('click', () => { if (stepIdx > 0) { stepIdx--; renderEv(); } });
  container.querySelector('#ev-next-btn').addEventListener('click', () => {
    if (stepIdx < PUZZLES[pzKey].steps.length - 1) { stepIdx++; renderEv(); }
  });
  container.querySelector('#ev-reset-btn').addEventListener('click', () => { stepIdx = 0; renderEv(); });
  renderEv();

  // --- Lab 2B: Blocking vs Yielded Frame-Time Canvas ---
  const canvas = container.querySelector('#ev-yield-canvas');
  const hist = new Array(90).fill(getFrameBudgetMs());
  let angle = 0;
  let lastT = performance.now();
  let alive = true;
  let rafId = 0;

  container.querySelector('#ev-budget-val').textContent = `${getFrameBudgetMs().toFixed(2)} ms (${getTargetHz()} Hz)`;

  container.querySelector('#ev-block-btn').addEventListener('click', () => {
    const end = performance.now() + 110;
    while (performance.now() < end) {}
  });

  const yieldBtn = container.querySelector('#ev-yield-btn');
  yieldBtn.addEventListener('click', async () => {
    yieldBtn.disabled = true;
    for (let chunk = 0; chunk < 28; chunk++) {
      if (!alive) break;
      const end = performance.now() + 3.8;
      while (performance.now() < end) {}
      await new Promise((r) => setTimeout(r, 0));
    }
    yieldBtn.disabled = false;
  });

  function tick(now) {
    if (!alive) return;
    const dt = Math.max(1, now - lastT);
    lastT = now;
    angle += dt * 0.004;

    hist.push(Math.min(dt, 140));
    if (hist.length > 90) hist.shift();

    const { ctx, w, h } = fitCanvas(canvas, 760, 120);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    // Spinner on left side (freezes visibly during blocking JS!)
    const cx = 56, cy = h / 2, r = 30;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#6eafd2';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, r, angle, angle + 1.9); ctx.stroke();
    ctx.fillStyle = '#9b9589';
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LIVE rAF', cx, cy + 4);
    ctx.textAlign = 'left';

    // Rolling bar graph on right
    const gx = 114, gw = w - gx - 12;
    const bw = gw / hist.length;
    const budgetMs = getFrameBudgetMs();
    const maxScale = 140;

    const lineY = h - (budgetMs / maxScale) * (h - 18) - 6;
    ctx.strokeStyle = 'rgba(82,186,159,0.5)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(gx, lineY); ctx.lineTo(w - 10, lineY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#52ba9f';
    ctx.font = '9.5px "JetBrains Mono", monospace';
    ctx.fillText(`${budgetMs.toFixed(1)} ms budget`, gx + 4, lineY - 5);

    hist.forEach((frameMs, i) => {
      const bh = Math.max(2, (frameMs / maxScale) * (h - 18));
      ctx.fillStyle = frameMs <= budgetMs * 1.35 ? '#52ba9f' : frameMs <= 42 ? '#e0b45c' : '#e0724c';
      ctx.fillRect(gx + i * bw, h - bh - 6, Math.max(1.5, bw - 1), bh);
    });

    if (Math.floor(now / 150) !== Math.floor((now - dt) / 150)) {
      const spike = Math.max(...hist);
      const dtEl = container.querySelector('#ev-dt-val');
      dtEl.textContent = `${dt.toFixed(1)} ms`;
      dtEl.className = 'metric-value ' + (dt <= budgetMs * 1.35 ? 'teal' : dt <= 42 ? 'ochre' : 'warn');
      const spEl = container.querySelector('#ev-spike-val');
      spEl.textContent = `${spike.toFixed(0)} ms`;
      spEl.className = 'metric-value ' + (spike <= budgetMs * 1.6 ? 'teal' : spike <= 45 ? 'ochre' : 'warn');
    }

    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
