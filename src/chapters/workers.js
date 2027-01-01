import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';
import { getFrameBudgetMs, getTargetHz } from '../components/refreshRate.js';

export const meta = {
  id: 'workers',
  num: '07',
  title: 'Web Workers & Concurrency',
  subtitle: 'Threads, Transferables, SharedArrayBuffer & Atomics',
  cardDesc: 'Freeze the main thread vs. spawning a real multi-worker pool, benchmark Clone vs. Transferable latency, and watch race conditions happen live.',
  readTime: '14 min read',
  labsCount: '3 Live Labs',
};

const WORKER_SCRIPT = `
self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'primes') {
    const { id, start, end } = msg;
    let count = 0;
    const chunk = Math.max(1, Math.floor((end - start) / 20));
    for (let n = start; n < end; n++) {
      let prime = n > 1;
      for (let d = 2; d * d <= n; d++) {
        if (n % d === 0) { prime = false; break; }
      }
      if (prime) count++;
      if ((n - start) % chunk === 0) {
        self.postMessage({ type: 'progress', id, pct: Math.round(((n - start) / (end - start)) * 100) });
      }
    }
    self.postMessage({ type: 'done', id, count });
  } else if (msg.type === 'ping_buf') {
    const buf = msg.buf;
    if (msg.transfer) {
      self.postMessage({ type: 'pong_buf', byteLength: buf.byteLength, buf }, [buf]);
    } else {
      self.postMessage({ type: 'pong_buf', byteLength: buf.byteLength });
    }
  }
};
`;

function createInlineWorker() {
  const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  const w = new Worker(url);
  w.__blobUrl = url;
  return w;
}

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 07</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">14 min read</span>
    </div>
    <h1 class="chapter-title">Web Workers &amp; Concurrency</h1>
    <p class="chapter-lead">
      JavaScript itself is single-threaded—your DOM, event handlers, layout engine, and script all share one <strong>main thread</strong>. Block it for even 100&nbsp;ms and animations stutter, buttons stop responding, and scroll feels broken. Web Workers spin up genuine OS-level background threads with their own V8 isolate and event loop.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>How heavy CPU work freezes the main thread's 16.67&nbsp;ms frame loop—and how Worker pools restore 60&nbsp;fps.</li>
        <li>Structured Clone (<code>O(n)</code> copy) vs. Transferable Ownership (<code>O(1)</code> neutered pointer handoff).</li>
        <li>True shared-memory race conditions across threads and why <code>Atomics.add()</code> prevents lost updates.</li>
        <li>Why <code>SharedArrayBuffer</code> requires <code>COOP</code>/<code>COEP</code> cross-origin isolation headers.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">7.0 Starting from Basics: Threads, Cores &amp; Why Tabs Freeze</h2>
      <p>
        Your laptop or phone doesn't have just one brain—it typically has <strong>4 to 16 CPU cores</strong>, each capable of running an independent stream of instructions called a <strong>thread</strong>. Yet by default, everything in your web page—running JavaScript, handling clicks, calculating CSS layout, and painting frames—shares <strong>one single main thread</strong>.
      </p>
      <p>
        Imagine a restaurant with only one employee who takes orders, cooks every steak, washes dishes, and seats guests. As long as each task takes 2 milliseconds, diners are happy. The moment someone orders a 2-second slow-cooked roast, <em>nobody else gets served and the front door locks up</em>. That's what a frozen browser tab feels like!
      </p>
      <p>
        <strong>Web Workers</strong> let you hire extra cooks in the back kitchen. Each worker gets its own OS thread, its own memory heap, and its own JavaScript engine—so heavy crunching runs in parallel on idle CPU cores while the main thread stays completely free to animate at 60&nbsp;fps. (The trade-off: workers cannot touch <code>document</code> or the DOM directly, which avoids chaotic simultaneous edits to the same UI tree.)
      </p>

      <h2 class="section-heading">7.1 Main-Thread Jank vs. Real Web Worker Pool</h2>
      <p>
        The pendulum and frame-time oscilloscope below run on the main thread every frame via <code>requestAnimationFrame</code>. First press <strong>Block Main Thread</strong> to count primes up to 1,400,000 synchronously: watch the pendulum literally freeze and red frame spikes shoot across the graph. Then run the <strong>exact same workload</strong> across a real multi-core <strong>Web Worker Pool</strong> (spawning live background OS threads from a Blob URL)!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 7A · Real OS Threads</div>
          <div class="lab-title">Main Thread Freeze vs. Parallel Web Worker Pool</div>
        </div>
        <div class="seg-group" id="wk-count-group">
          <button class="seg-btn" data-n="1">1 Worker</button>
          <button class="seg-btn active" data-n="2">2 Workers</button>
          <button class="seg-btn" data-n="4">4 Workers</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="wk-jank-canvas" width="680" height="170"></canvas>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.65rem;margin-top:0.9rem">
          <button class="btn btn-warn" id="wk-block-btn">Block Main Thread (Count Primes)</button>
          <button class="btn btn-teal" id="wk-run-btn">Run on Real Worker Pool</button>
        </div>

        <div class="worker-lanes" id="wk-lanes"></div>

        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">Worst Frame Spike</div>
            <div class="metric-value warn" id="wk-spike-val">— ms</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Last Run Duration</div>
            <div class="metric-value blue" id="wk-time-val">— ms</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Primes Found</div>
            <div class="metric-value teal" id="wk-primes-val">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Hardware Cores</div>
            <div class="metric-value" id="wk-cores-val">—</div>
          </div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">7.2 Moving Data: Clone vs. Transfer vs. SharedArrayBuffer</h2>
      <p>
        Workers cannot read main-thread variables or touch the DOM. You communicate through message passing—and <em>how</em> you pass a 16&nbsp;MB buffer changes latency by orders of magnitude:
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mechanism</th>
              <th>Time Complexity</th>
              <th>Sender After Send</th>
              <th>Best Use Case</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Structured Clone</strong> (<code>postMessage(buf)</code>)</td>
              <td><code>O(n)</code> copy</td>
              <td>Retains full copy</td>
              <td>Small config messages, JSON objects</td>
            </tr>
            <tr>
              <td><strong>Transferable</strong> (<code>postMessage(buf, [buf])</code>)</td>
              <td><code>O(1)</code> pointer swap</td>
              <td>Neutered (<code>byteLength === 0</code>)</td>
              <td>Large frames, audio buffers, <code>OffscreenCanvas</code></td>
            </tr>
            <tr>
              <td><strong>SharedArrayBuffer + Atomics</strong></td>
              <td><code>O(1)</code> zero-copy</td>
              <td>Shared live memory</td>
              <td>Real-time WASM threads, audio ring buffers</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 7B · Live Micro-Benchmark</div>
          <div class="lab-title">Structured Clone vs. Transferable Ownership</div>
        </div>
        <select class="lab-select" id="wk-buf-size">
          <option value="8">8 MiB ArrayBuffer</option>
          <option value="16" selected>16 MiB ArrayBuffer</option>
          <option value="32">32 MiB ArrayBuffer</option>
        </select>
      </div>
      <div class="lab-body">
        <div style="display:flex;flex-wrap:wrap;gap:0.65rem;margin-bottom:0.85rem">
          <button class="btn" id="wk-clone-btn">Send via Structured Clone (Copy)</button>
          <button class="btn btn-blue" id="wk-xfer-btn">Send via Transferable (Zero-Copy)</button>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">Clone Round-Trip</div>
            <div class="metric-value warn" id="wk-clone-ms">— ms</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Transfer Round-Trip</div>
            <div class="metric-value teal" id="wk-xfer-ms">— ms</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Sender byteLength After</div>
            <div class="metric-value blue" id="wk-sender-len">—</div>
          </div>
        </div>
        <div class="lab-caption" id="wk-xfer-note">
          Click both buttons to compare real serialization latency in your browser and inspect the sender's buffer ownership afterward.
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">7.3 Race Conditions &amp; Atomic Synchronization</h2>
      <p>
        When two threads share memory via <code>SharedArrayBuffer</code>, even an innocent line like <code>counter[0] = counter[0] + 1</code> breaks! It actually executes as three separate hardware steps: <strong>LOAD → ADD → STORE</strong>. Imagine <code>counter[0]</code> starts at <code>10</code>:
      </p>
      <ol>
        <li><strong>Thread A LOADS</strong> <code>10</code> into its private CPU register.</li>
        <li><strong>Thread B LOADS</strong> <code>10</code> into its private register <em>before A finishes!</em></li>
        <li><strong>Thread A ADDS 1</strong> (gets <code>11</code>) and <strong>STORES</strong> <code>11</code>.</li>
        <li><strong>Thread B ADDS 1</strong> (also gets <code>11</code>) and <strong>STORES</strong> <code>11</code>—silently overwriting A's work!</li>
      </ol>
      <p>
        Both threads ran, yet the counter only reached <code>11</code> instead of <code>12</code>. <code>Atomics.add()</code> compiles to a locked CPU read-modify-write instruction (like x86 <code>LOCK XADD</code>) that prevents any other core from sneaking between LOAD and STORE.
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 7C · Shared Memory Interleaving</div>
          <div class="lab-title">Unsafe Increment vs. Atomics.add() Simulator</div>
        </div>
        <div class="seg-group" id="atom-mode-group">
          <button class="seg-btn active" data-mode="unsafe">Unsafe (Race Condition)</button>
          <button class="seg-btn" data-mode="atomic">Atomics.add() (Safe)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage-light">
          <canvas id="atom-canvas" width="680" height="165"></canvas>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.65rem;margin-top:0.85rem">
          <button class="btn btn-primary" id="atom-run-btn">Simulate 100 Ops × 2 Threads</button>
          <button class="btn" id="atom-reset-btn">Reset Counter</button>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">Expected Count</div>
            <div class="metric-value">200</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Actual Result</div>
            <div class="metric-value warn" id="atom-actual">0</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Lost Updates</div>
            <div class="metric-value warn" id="atom-lost">0</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">This Page Isolated?</div>
            <div class="metric-value" id="atom-coi">—</div>
          </div>
        </div>
      </div>
    </div>

    ${deepDive(
      'Why does SharedArrayBuffer require COOP & COEP headers?',
      `<p>High-resolution timers can be constructed by incrementing a counter in a tight loop on a worker thread via <code>SharedArrayBuffer</code>, which makes speculative-execution side-channel attacks like <strong>Spectre</strong> easier. Browsers therefore gate <code>SharedArrayBuffer</code> behind <strong>Cross-Origin Isolation</strong>: the server must send <code>Cross-Origin-Opener-Policy: same-origin</code> and <code>Cross-Origin-Embedder-Policy: require-corp</code>. (Note: the included <code>vercel.json</code> enables both headers automatically!)</p>`
    )}

    ${codeWell(
      'Spawning a zero-copy Transferable handoff to a Worker',
      `const buffer = new ArrayBuffer(16 * 1024 * 1024); // 16 MiB
// Second argument transfers ownership in O(1) — zero byte copying!
worker.postMessage({ type: 'frame', buffer }, [buffer]);

console.log(buffer.byteLength); // 0 — buffer is now neutered on main thread!`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">7.4 The Four Kinds of Browser Workers &amp; Real Patterns</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Lifetime &amp; Scope</th>
              <th>Typical Job</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Dedicated Worker</strong></td>
              <td>Owned by 1 browser tab</td>
              <td>Physics, image codecs, WASM compute, JSON parsing</td>
            </tr>
            <tr>
              <td><strong>Shared Worker</strong></td>
              <td>Shared across tabs of same origin</td>
              <td>Single WebSocket connection or SQLite lock coordinator</td>
            </tr>
            <tr>
              <td><strong>Service Worker</strong></td>
              <td>Event-driven proxy (survives tab close)</td>
              <td>Offline caching, PWA interceptors, push notifications</td>
            </tr>
            <tr>
              <td><strong>Worklet</strong> (Audio / Paint)</td>
              <td>Ultra-lightweight sandboxed thread</td>
              <td>128-sample real-time audio DSP, custom CSS painting</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        <strong>Pro Pattern — Generation IDs:</strong> When a user drags a slider rapidly (triggering 20 worker jobs), older jobs might finish <em>after</em> newer ones and paint stale results! Attach a monotonically increasing <code>jobId</code> to every <code>postMessage</code> and ignore any response where <code>msg.jobId !== latestJobId</code>.
      </p>
    </div>

    <div class="prose">
      <h2 class="section-heading">7.5 Lock-Free Ring Buffers, Atomics.wait() &amp; Worker Pool Design</h2>
      <p>
        For ultra-low-latency streaming (like feeding synthesized samples to an <code>AudioWorklet</code> or telemetry from a game loop), even <code>postMessage()</code> allocates message wrappers and triggers event-loop dispatch. High-performance apps instead build a <strong>Single-Producer Single-Consumer (SPSC) Ring Buffer</strong> directly inside a <code>SharedArrayBuffer</code>:
      </p>
      <ul>
        <li>Store a fixed circular array of slots plus two atomic integer indices: <strong><code>head</code></strong> (written only by producer) and <strong><code>tail</code></strong> (written only by consumer).</li>
        <li>Write payload bytes, then publish the new index with <strong><code>Atomics.store(ctrl, HEAD, next)</code></strong> (acting as a memory release fence so the consumer never sees half-written data!).</li>
        <li><strong>Zero allocations, zero GC pauses, zero mutex locks!</strong></li>
      </ul>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Atomic API</th>
              <th>Where Allowed?</th>
              <th>Behavior</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong><code>Atomics.wait(i32, idx, val)</code></strong></td>
              <td>Workers only (<strong>throws on main thread!</strong>)</td>
              <td>Sleeps the OS thread with 0% CPU until another thread calls <code>Atomics.notify()</code>.</td>
            </tr>
            <tr>
              <td><strong><code>Atomics.waitAsync(...)</code></strong></td>
              <td>Main thread &amp; Workers</td>
              <td>Returns a <code>Promise</code> that resolves on notify—non-blocking coordination for UI!</td>
            </tr>
            <tr>
              <td><strong><code>Atomics.compareExchange(...)</code></strong></td>
              <td>Both</td>
              <td>Fundamental CAS primitive for building spinlocks, mutexes &amp; lock-free stacks.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        <strong>Worker Startup &amp; Pool Sizing:</strong> Spawning a brand-new <code>new Worker()</code> costs <strong>~10–40&nbsp;ms</strong> and ~2–10&nbsp;MiB of RAM per V8 isolate—so never spawn one per click! Pre-warm a reusable pool sized to <code>Math.max(1, (navigator.hardwareConcurrency || 4) - 1)</code> (reserving 1 core for the main thread and compositor).
      </p>
    </div>

    ${codeWell(
      'Minimal SPSC Ring Buffer publish / consume over SharedArrayBuffer',
      `// Shared layout: ctrl = Int32Array(sab, 0, 2) [HEAD, TAIL]; data = Float32Array(sab, 8, CAP)
const HEAD = 0, TAIL = 1;

// Producer thread:
function tryPush(val) {
  const head = Atomics.load(ctrl, HEAD);
  const next = (head + 1) % CAP;
  if (next === Atomics.load(ctrl, TAIL)) return false; // buffer full!
  data[head] = val;
  Atomics.store(ctrl, HEAD, next); // release fence: value visible before HEAD advances
  return true;
}

// Consumer thread:
function tryPop() {
  const tail = Atomics.load(ctrl, TAIL);
  if (tail === Atomics.load(ctrl, HEAD)) return null;  // buffer empty
  const val = data[tail];
  Atomics.store(ctrl, TAIL, (tail + 1) % CAP);
  return val;
}`,
      'js'
    )}

    ${quizHtml(
      'workers-q1',
      'What happens to buffer.byteLength on the main thread immediately after calling worker.postMessage(buffer, [buffer])?',
      [
        'It stays unchanged until the worker calls buffer.free()',
        'It doubles because both threads keep a shadow copy',
        'It becomes 0 — ownership moved in O(1) with zero copying',
        'It throws a TypeError unless COOP/COEP headers are enabled',
      ],
      2,
      'Transferable objects transfer memory ownership in constant time. To prevent simultaneous mutation without locks, the sender’s ArrayBuffer is detached (neutered) so byteLength becomes 0.'
    )}

    <div class="prose">
      <h2 class="section-heading">7.6 Hardware Reality: Cache Lines, False Sharing &amp; Work Stealing</h2>
      <p>
        Spawning 4 workers across 4 CPU cores does <em>not</em> guarantee a 4× speedup—three hardware details explain why:
      </p>
      <ul>
        <li><strong>64-Byte Cache Lines &amp; False Sharing:</strong> CPUs never fetch a single 4-byte integer from RAM; they load an entire <strong>64-byte cache line</strong> (16 consecutive <code>Int32</code> values) into L1 cache. If Worker A loops on <code>Atomics.add(arr, 0, 1)</code> and Worker B loops on <code>Atomics.add(arr, 1, 1)</code>, both cores fight for exclusive ownership of the <em>exact same cache line</em> under the MESI coherence protocol—ping-ponging it across cores and running <strong>5–20× slower than a single thread!</strong> Fix: pad each worker's hot counter to its own 64-byte slot (indices <code>0, 16, 32, 48</code>).</li>
        <li><strong>Sequential Consistency in JS <code>Atomics</code>:</strong> Unlike C++/Rust (which expose <code>Relaxed</code>, <code>Acquire</code>, and <code>Release</code> orderings), JavaScript's <code>Atomics</code> operations are all <strong>sequentially consistent (<code>SeqCst</code>)</strong>—easier to reason about because no CPU/compiler reordering can cross an atomic op, at a small fence cost on ARM64.</li>
        <li><strong>Static Partitioning vs. Dynamic Work Queues:</strong> Notice in Lab 7A that dividing <code>2..1,400,000</code> into 4 equal numeric ranges isn't actually equal work—testing primality for numbers near <code>1,400,000</code> takes √1,400,000 ≈ 1,183 iterations, while numbers near <code>10,000</code> take only 100! Real thread pools hand out small <strong>chunks (work queue / work stealing)</strong> so fast cores grab more work instead of sitting idle waiting for the slowest worker.</li>
      </ul>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Memory Tier</th>
              <th>Typical Size</th>
              <th>Access Latency</th>
              <th>Relative Cost</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><strong>L1 Data Cache</strong></td><td>32–64 KiB / core</td><td>~1 ns (3–4 cycles)</td><td>1×</td></tr>
            <tr><td><strong>L2 Cache</strong></td><td>256 KiB–2 MiB / core</td><td>~4 ns</td><td>4×</td></tr>
            <tr><td><strong>L3 Shared Cache</strong></td><td>8–64 MiB (shared)</td><td>~12–25 ns</td><td>15×</td></tr>
            <tr><td><strong>Main RAM (DRAM)</strong></td><td>8–64 GiB</td><td>~60–100 ns</td><td><strong>80×</strong></td></tr>
          </tbody>
        </table>
      </div>
    </div>

    ${codeWell(
      'Avoiding false sharing in SharedArrayBuffer with 64-byte cache-line padding',
      `// Each Int32 is 4 bytes -> 16 Int32 slots = 64 bytes (1 full CPU cache line)
const STRIDE = 16;
const sab = new SharedArrayBuffer(4 * STRIDE * 4);
const counters = new Int32Array(sab);

// Worker 0 writes counters[0], Worker 1 writes counters[16], Worker 2 writes counters[32]...
// Zero cache-line bouncing across CPU cores!
const mySlot = workerId * STRIDE;
let localSum = 0;
for (let i = start; i < end; i++) {
  if (isPrime(i)) localSum++; // keep hot loop in CPU register!
}
Atomics.add(counters, mySlot, localSum); // 1 atomic write total!`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  let alive = true;
  let rafId = 0;
  let workerCount = 2;
  let activeWorkers = [];

  container.querySelector('#wk-cores-val').textContent = `${navigator.hardwareConcurrency || '?'} logical`;
  container.querySelector('#atom-coi').textContent = self.crossOriginIsolated ? 'Yes (SAB Ready)' : 'No (Standard)';
  container.querySelector('#atom-coi').className = 'metric-value ' + (self.crossOriginIsolated ? 'teal' : 'ochre');

  // --- Lab 7A: Pendulum & Frame-Time Oscilloscope ---
  const jCanvas = container.querySelector('#wk-jank-canvas');
  const frameDeltas = new Array(110).fill(16.6);
  let lastT = performance.now();
  let worstSpike = 0;

  function drawJank(now) {
    if (!alive) return;
    const dt = now - lastT;
    lastT = now;
    if (dt > worstSpike && frameDeltas.length > 5) worstSpike = dt;
    frameDeltas.push(Math.min(dt, 140));
    if (frameDeltas.length > 110) frameDeltas.shift();

    const { ctx, w, h } = fitCanvas(jCanvas, 680, 170);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    // Left: Smooth 60fps pendulum gauge
    const px = 88, py = 28;
    const angle = Math.sin(now * 0.0042) * 0.95;
    const bobX = px + Math.sin(angle) * 96;
    const bobY = py + Math.cos(angle) * 96;
    ctx.strokeStyle = 'rgba(247, 245, 240, 0.2)';
    ctx.beginPath(); ctx.arc(px, py, 96, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    ctx.strokeStyle = '#e6e2d8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bobX, bobY); ctx.stroke();
    const targetHz = getTargetHz();
    const budgetMs = getFrameBudgetMs();
    ctx.fillStyle = dt > budgetMs * 2.4 ? '#e0623f' : '#4fb096';
    ctx.beginPath(); ctx.arc(bobX, bobY, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9b9589';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${targetHz} HZ GAUGE`, px, 152);

    // Right: Frame delta bar oscilloscope
    const ox = 185, ow = w - 205, oy = 140, maxMs = targetHz >= 120 ? 40 : 66;
    const yBudget = oy - (budgetMs / maxMs) * 112;
    ctx.strokeStyle = 'rgba(79, 176, 150, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(ox, yBudget); ctx.lineTo(ox + ow, yBudget); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6db8a3';
    ctx.textAlign = 'left';
    ctx.fillText(`${budgetMs.toFixed(1)}ms budget (${targetHz}Hz)`, ox + 4, yBudget - 5);

    const bw = ow / frameDeltas.length;
    frameDeltas.forEach((d, i) => {
      const barH = Math.max(2, (Math.min(d, maxMs) / maxMs) * 112);
      ctx.fillStyle = d <= budgetMs * 1.3 ? '#4fb096' : d <= budgetMs * 2.4 ? '#d9a441' : '#d45a35';
      ctx.fillRect(ox + i * bw, oy - barH, Math.max(1.5, bw - 1), barH);
    });

    if (worstSpike > 0) {
      container.querySelector('#wk-spike-val').textContent = `${worstSpike.toFixed(0)} ms`;
    }
    rafId = requestAnimationFrame(drawJank);
  }
  rafId = requestAnimationFrame(drawJank);

  const lanesEl = container.querySelector('#wk-lanes');
  function renderLanes(count, isMain = false) {
    if (isMain) {
      lanesEl.innerHTML = `<div class="worker-lane"><span>Main Thread</span><div class="lane-track"><div class="lane-fill main" id="lane-0" style="width:0%"></div></div><span id="lane-pct-0">0%</span></div>`;
    } else {
      lanesEl.innerHTML = Array.from({ length: count })
        .map(
          (_, i) =>
            `<div class="worker-lane"><span>Worker #${i + 1}</span><div class="lane-track"><div class="lane-fill" id="lane-${i}" style="width:0%"></div></div><span id="lane-pct-${i}">0%</span></div>`
        )
        .join('');
    }
  }
  renderLanes(workerCount);

  container.querySelectorAll('#wk-count-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#wk-count-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      workerCount = Number(btn.dataset.n);
      renderLanes(workerCount);
    });
  });

  const PRIME_MAX = 1400000;
  container.querySelector('#wk-block-btn').addEventListener('click', () => {
    worstSpike = 0;
    renderLanes(1, true);
    const t0 = performance.now();
    // Allow one paint to show "blocking" state
    setTimeout(() => {
      let count = 0;
      for (let n = 2; n < PRIME_MAX; n++) {
        let prime = true;
        for (let d = 2; d * d <= n; d++) {
          if (n % d === 0) { prime = false; break; }
        }
        if (prime) count++;
      }
      const elapsed = performance.now() - t0;
      const bar = container.querySelector('#lane-0');
      if (bar) bar.style.width = '100%';
      const pct = container.querySelector('#lane-pct-0');
      if (pct) pct.textContent = '100%';
      container.querySelector('#wk-time-val').textContent = `${elapsed.toFixed(0)} ms`;
      container.querySelector('#wk-primes-val').textContent = count.toLocaleString();
    }, 20);
  });

  function killWorkers() {
    activeWorkers.forEach((w) => {
      w.terminate();
      URL.revokeObjectURL(w.__blobUrl);
    });
    activeWorkers = [];
  }

  container.querySelector('#wk-run-btn').addEventListener('click', () => {
    killWorkers();
    worstSpike = 0;
    renderLanes(workerCount);
    const t0 = performance.now();
    const span = Math.floor(PRIME_MAX / workerCount);
    let doneCount = 0;
    let totalPrimes = 0;

    for (let i = 0; i < workerCount; i++) {
      const w = createInlineWorker();
      activeWorkers.push(w);
      const start = i === 0 ? 2 : i * span;
      const end = i === workerCount - 1 ? PRIME_MAX : (i + 1) * span;
      w.onmessage = (e) => {
        const msg = e.data;
        if (msg.type === 'progress') {
          const bar = container.querySelector(`#lane-${msg.id}`);
          const pct = container.querySelector(`#lane-pct-${msg.id}`);
          if (bar) bar.style.width = `${msg.pct}%`;
          if (pct) pct.textContent = `${msg.pct}%`;
        } else if (msg.type === 'done') {
          totalPrimes += msg.count;
          doneCount++;
          const bar = container.querySelector(`#lane-${msg.id}`);
          const pct = container.querySelector(`#lane-pct-${msg.id}`);
          if (bar) bar.style.width = '100%';
          if (pct) pct.textContent = '100%';
          if (doneCount === workerCount) {
            const elapsed = performance.now() - t0;
            container.querySelector('#wk-time-val').textContent = `${elapsed.toFixed(0)} ms`;
            container.querySelector('#wk-primes-val').textContent = totalPrimes.toLocaleString();
            killWorkers();
          }
        }
      };
      w.postMessage({ type: 'primes', id: i, start, end });
    }
  });

  // --- Lab 7B: Clone vs Transfer Benchmark ---
  const pingWorker = createInlineWorker();
  function runTransferBench(transfer) {
    const mb = Number(container.querySelector('#wk-buf-size').value);
    const buf = new ArrayBuffer(mb * 1024 * 1024);
    const t0 = performance.now();
    pingWorker.onmessage = () => {
      const ms = performance.now() - t0;
      if (transfer) {
        container.querySelector('#wk-xfer-ms').textContent = `${ms.toFixed(2)} ms`;
        container.querySelector('#wk-xfer-note').innerHTML = `<strong>Zero-copy transfer complete:</strong> main thread buffer was immediately neutered (<code>byteLength = 0</code>) and handed to the worker in O(1).`;
      } else {
        container.querySelector('#wk-clone-ms').textContent = `${ms.toFixed(2)} ms`;
        container.querySelector('#wk-xfer-note').innerHTML = `<strong>Structured clone complete:</strong> browser copied all <strong>${mb} MiB</strong> across thread heaps; main thread kept full ownership.`;
      }
    };
    if (transfer) {
      pingWorker.postMessage({ type: 'ping_buf', buf, transfer: true }, [buf]);
    } else {
      pingWorker.postMessage({ type: 'ping_buf', buf, transfer: false });
    }
    container.querySelector('#wk-sender-len').textContent = `${(buf.byteLength / (1024 * 1024)).toFixed(0)} MiB`;
  }
  container.querySelector('#wk-clone-btn').addEventListener('click', () => runTransferBench(false));
  container.querySelector('#wk-xfer-btn').addEventListener('click', () => runTransferBench(true));

  // --- Lab 7C: Race Condition vs Atomics Simulator ---
  const aCanvas = container.querySelector('#atom-canvas');
  let atomMode = 'unsafe';
  let atomHistory = [];

  function drawAtomics() {
    const { ctx, w, h } = fitCanvas(aCanvas, 680, 165);
    ctx.fillStyle = '#f6f3ec';
    ctx.fillRect(0, 0, w, h);

    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#767066';
    ctx.fillText('Thread A', 16, 48);
    ctx.fillText('Thread B', 16, 114);

    ctx.strokeStyle = '#d5cfc1';
    ctx.beginPath(); ctx.moveTo(86, 44); ctx.lineTo(w - 20, 44); ctx.moveTo(86, 110); ctx.lineTo(w - 20, 110); ctx.stroke();

    const cols = 14;
    const stepW = (w - 116) / cols;
    const sample = atomHistory.slice(0, cols);
    sample.forEach((ev, i) => {
      const x = 90 + i * stepW;
      // Draw A and B blocks
      ctx.fillStyle = ev.raced ? '#b84a27' : '#1b4d6b';
      ctx.fillRect(x, 28, stepW - 6, 30);
      ctx.fillStyle = ev.raced ? '#b84a27' : '#1f6e5c';
      ctx.fillRect(x + (ev.raced ? 3 : stepW * 0.3), 94, stepW - 6, 30);
      ctx.fillStyle = '#fff';
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ev.raced ? 'R+W' : 'ATOM', x + (stepW - 6) * 0.5, 47);
      ctx.fillText(ev.raced ? 'LOST' : 'LOCK', x + (ev.raced ? 3 : stepW * 0.3) + (stepW - 6) * 0.5, 113);
      ctx.textAlign = 'left';
    });

    if (!sample.length) {
      ctx.fillStyle = '#767066';
      ctx.textAlign = 'center';
      ctx.fillText('Click "Simulate 100 Ops × 2 Threads" to visualize overlapping LOAD → ADD → STORE execution.', w / 2, 82);
      ctx.textAlign = 'left';
    }
  }

  function runAtomicSim() {
    let counter = 0;
    atomHistory = [];
    for (let i = 0; i < 100; i++) {
      if (atomMode === 'atomic') {
        counter += 1;
        counter += 1;
        atomHistory.push({ raced: false });
      } else {
        // Probabilistic interleaving: Thread B reads stale value before Thread A stores
        const aRead = counter;
        const raced = Math.random() < 0.36;
        const bRead = raced ? aRead : aRead + 1;
        counter = aRead + 1;
        counter = bRead + 1;
        atomHistory.push({ raced });
      }
    }
    const lost = 200 - counter;
    const actEl = container.querySelector('#atom-actual');
    const lostEl = container.querySelector('#atom-lost');
    actEl.textContent = counter;
    actEl.className = 'metric-value ' + (lost === 0 ? 'teal' : 'warn');
    lostEl.textContent = lost;
    lostEl.className = 'metric-value ' + (lost === 0 ? 'teal' : 'warn');
    drawAtomics();
  }

  container.querySelectorAll('#atom-mode-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#atom-mode-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      atomMode = btn.dataset.mode;
      runAtomicSim();
    });
  });
  container.querySelector('#atom-run-btn').addEventListener('click', runAtomicSim);
  container.querySelector('#atom-reset-btn').addEventListener('click', () => {
    atomHistory = [];
    container.querySelector('#atom-actual').textContent = '0';
    container.querySelector('#atom-lost').textContent = '0';
    drawAtomics();
  });
  drawAtomics();

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
    killWorkers();
    pingWorker.terminate();
    URL.revokeObjectURL(pingWorker.__blobUrl);
  });
}
