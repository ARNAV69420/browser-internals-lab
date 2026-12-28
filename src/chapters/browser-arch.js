import { codeWell, deepDive, fitCanvas, liveCodeDrawer, quizHtml } from '../components/ui.js';
import { getTargetHz } from '../components/refreshRate.js';

export const meta = {
  id: 'browser-arch',
  num: '01',
  title: 'What Is a Browser? (JS → Screen)',
  subtitle: 'Processes, threads, DOM bindings, pixels, VSync & tearing',
  cardDesc: 'Zero browser background assumed: start from plain JavaScript and learn how OS processes, threads, C++ bindings, monitor scanout, and double buffering put a single pixel on your screen.',
  readTime: '16 min',
  labsCount: '2 Live Labs',
};

const VSYNC_LIVE_SRC = `function drawFrame(now) {
  const dt = Math.min(0.05, (now - lastT) * 0.001);
  lastT = now;

  // Move the vertical bar smoothly across the simulated screen
  const speed = 260; // px/sec
  barX = (barX + speed * dt) % (w + 60);

  if (mode === 'single') {
    // NO double buffer: monitor scans while CPU/GPU overwrites halfway down!
    // Top half shows old frame; bottom half shows new frame => SCREEN TEARING.
    const tearY = 50 + Math.sin(now * 0.0025) * 40 + 40;
    const oldX = (barX - 38 + w + 60) % (w + 60);
    ctx.fillStyle = '#e6eff4';
    ctx.fillRect(oldX - 30, 0, 56, tearY);          // top = stale frame N-1
    ctx.fillStyle = '#6eafd2';
    ctx.fillRect(barX - 30, tearY, 56, h - tearY);  // bottom = new frame N
    ctx.strokeStyle = '#e0724c';
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(0, tearY); ctx.lineTo(w, tearY); ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // DOUBLE / TRIPLE BUFFER (VSync ON):
    // Draw the entire frame into a hidden BACK BUFFER, then flip atomically!
    ctx.fillStyle = '#52ba9f';
    ctx.fillRect(barX - 30, 0, 56, h);
    // Triple buffering adds 1 extra queued frame (higher throughput, +1 frame lag)
    const ghostX = (barX - 32 + w + 60) % (w + 60);
    if (mode === 'triple') {
      ctx.fillStyle = 'rgba(224, 180, 92, 0.35)';
      ctx.fillRect(ghostX - 30, 0, 56, h);
    }
  }
  rafId = requestAnimationFrame(drawFrame);
}`;

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 01 · Foundations</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">16 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Zero Prior Browser Knowledge</span>
    </div>
    <h1 class="chapter-title">What Even Is a Browser? (From JavaScript to Pixels)</h1>
    <p class="chapter-lead">
      Forget everything you think you know about browsers. If you only know plain JavaScript—variables, functions, loops, arrays—this chapter builds your complete mental model from scratch: what runs your code, why <code>document</code> isn't JavaScript, and how electricity turns into a moving picture on glass.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>Why <strong>JavaScript itself has no screen, no timers, and no DOM</strong>—everything visual comes from the C++/Rust browser shell wrapping it.</li>
        <li>How a modern browser splits work across <strong>OS Processes</strong> (tab isolation, GPU, Network) and <strong>Threads</strong> inside one tab.</li>
        <li>What a <strong>pixel</strong>, <strong>framebuffer</strong>, and <strong>monitor scanout (60 Hz / 120 Hz VSync)</strong> physically do.</li>
        <li>Why <strong>double buffering</strong> prevents <em>screen tearing</em>—and the latency trade-off of <strong>triple buffering</strong>.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">1.0 JavaScript Knows Nothing About Web Pages</h2>
      <p>
        Here is the single biggest "aha" moment when moving from writing JS to understanding browsers: <strong>the JavaScript language specification (ECMAScript) does not include:</strong>
      </p>
      <ul>
        <li><code>document</code>, <code>window</code>, or <code>HTMLButtonElement</code></li>
        <li><code>setTimeout()</code>, <code>fetch()</code>, or <code>console.log()</code></li>
        <li><code>requestAnimationFrame()</code>, <code>&lt;canvas&gt;</code>, WebGL, or pixels</li>
      </ul>
      <p>
        Pure JavaScript only knows math, strings, objects, arrays, functions, and Promises—it runs inside a <strong>JS Engine</strong> (like V8 in Chrome, SpiderMonkey in Firefox, JavaScriptCore in Safari). When you write <code>document.body.style.color = 'red'</code>, JavaScript calls across a thin C++/Rust bridge called <strong>Web IDL bindings</strong> into the <em>browser's rendering engine</em> (Blink, Gecko, or WebKit).
      </p>
      <p>
        That explains why DOM operations are noticeably slower than plain JS arrays: every property read like <code>el.offsetHeight</code> crosses the boundary between your JS heap and the browser's C++ layout objects!
      </p>

      <h2 class="section-heading">1.1 Inside the Browser: Processes vs. Threads</h2>
      <p>
        Think of an <strong>OS Process</strong> as a locked apartment with its own private memory—if a program inside crashes, the neighbor apartment survives. Think of a <strong>Thread</strong> as a worker <em>inside</em> that apartment sharing the same kitchen table (memory).
      </p>
      <p>
        A modern browser isn't one giant program; it's a <strong>city of cooperating OS processes</strong> talking via fast IPC (Inter-Process Communication) pipes:
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 1A · Clickable Architecture Map</div>
          <div class="lab-title">Explore Browser Processes &amp; Tab Threads</div>
        </div>
        <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted)">Click any box to inspect</span>
      </div>
      <div class="lab-body">
        <div id="ba-proc-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:0.65rem;margin-bottom:0.9rem"></div>
        <div class="lab-stage" style="padding:1rem;color:#ece8df;font-size:0.86rem;line-height:1.6" id="ba-proc-detail"></div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">1.2 What Happens in the First Milliseconds of Opening a Page?</h2>
      <ol>
        <li><strong>URL → Network Process:</strong> You type a URL. The Browser Process hands it to the Network Process to resolve DNS, open a TLS connection, and stream back raw bytes of HTML text.</li>
        <li><strong>HTML Bytes → DOM Tree (in C++):</strong> Inside your tab's Renderer Process, a parser reads characters like <code>&lt;div&gt;&lt;p&gt;Hi&lt;/p&gt;&lt;/div&gt;</code> and builds a tree of C++ node objects in memory—the <strong>DOM</strong>.</li>
        <li><strong>CSS Bytes → CSSOM Tree:</strong> Simultaneously, CSS rules are parsed into a second lookup structure—the <strong>CSSOM</strong>.</li>
        <li><strong>JS Engine Runs <code>&lt;script&gt;</code>:</strong> When the parser hits a script, V8 compiles and runs your JS on the <strong>Main Thread</strong>. Your JS can read and mutate the DOM tree before it ever hits the screen.</li>
        <li><strong>Turn Trees into Pixels:</strong> The browser computes styles, box positions, draws vector commands, rasterizes pixel tiles, and sends them to the GPU Process to flip onto your monitor. (We unpack <em>every single micro-step</em> of that in Chapter 03!)</li>
      </ol>

      <h2 class="section-heading">1.3 What Is a Pixel, a Framebuffer, and VSync?</h2>
      <p>
        Your laptop or phone screen is just a giant 2D grid of tiny glowing RGB LEDs—e.g. <strong>1920 × 1080 = 2,073,600 pixels</strong>. Each pixel holds 4 bytes (<strong>Red, Green, Blue, Alpha</strong>, 0–255 each). One complete screen image—called a <strong>framebuffer</strong>—is literally a flat array of <strong>8.3&nbsp;MB</strong> sitting inside video memory (VRAM).
      </p>
      <p>
        Monitors don't update all 2 million pixels instantaneously. They scan them <strong>row by row from top to bottom</strong>, repeating either <strong>60 times per second (60&nbsp;Hz = every 16.67&nbsp;ms)</strong> or <strong>120 times per second (120&nbsp;Hz = every 8.33&nbsp;ms)</strong>. The instant the scan returns to row 0 at the top is called <strong>VSync (Vertical Synchronization)</strong>.
      </p>
      <ul>
        <li><strong>Single Buffer (No VSync):</strong> If the GPU overwrites the screen buffer <em>while</em> the monitor is halfway down row 540, the top half shows Frame <em>N−1</em> and the bottom half shows Frame <em>N</em>. Vertical lines visibly slice in half: <strong>screen tearing!</strong></li>
        <li><strong>Double Buffering (VSync ON):</strong> Two buffers exist: the <strong>Front Buffer</strong> (locked, currently displayed) and the <strong>Back Buffer</strong> (hidden, being drawn into). Only at the exact VSync tick does the GPU swap two pointers atomically—zero tearing!</li>
        <li><strong>Triple Buffering:</strong> Adds a <em>second</em> Back Buffer so the GPU never sits idle waiting for a swap. Smooth frame pacing, at the cost of ~1 extra frame of visual lag (8.3–16.7&nbsp;ms).</li>
      </ul>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 1B · Live Visual Simulation</span>
          <span class="lab-title">Screen Tearing vs. Double &amp; Triple Buffering</span>
        </div>
        <div class="seg-group" id="ba-vsync-mode">
          <button class="seg-btn active" data-mode="single">Single Buffer (Tearing!)</button>
          <button class="seg-btn" data-mode="double">Double Buffer (VSync)</button>
          <button class="seg-btn" data-mode="triple">Triple Buffer (+1 Frame Lag)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="ba-vsync-canvas" width="760" height="190"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Tearing?</div><div class="metric-value warn" id="ba-tear-val">YES (mid-scan swap)</div></div>
          <div class="metric-box"><div class="metric-label">Extra Lag</div><div class="metric-value teal" id="ba-lag-val">0 frames</div></div>
          <div class="metric-box"><div class="metric-label">VRAM Buffers</div><div class="metric-value blue" id="ba-buf-val">1 (8.3 MB @ 1080p)</div></div>
          <div class="metric-box"><div class="metric-label">Your Display Target</div><div class="metric-value" id="ba-hz-val">—</div></div>
        </div>
      </div>
    </div>

    ${liveCodeDrawer('Lab 1B — Exact live VSync & tearing render loop', VSYNC_LIVE_SRC, 'js')}

    ${deepDive(
      'Wait: Why do browsers use a separate GPU Process instead of letting a tab talk to Metal/Vulkan directly?',
      `<p>Two reasons: <strong>Security</strong> and <strong>Stability</strong>. Graphics drivers have enormous C++ attack surfaces—isolating the GPU inside its own sandboxed OS process stops a malicious WebGL/WebGPU shader from crashing your whole laptop or reading another app's screen memory. Plus, one shared GPU Process can cleanly composite tiles from 30 different tabs onto the same monitor!</p>`
    )}

    ${quizHtml(
      'ba-q1',
      'Which of the following is actually built into the core JavaScript (ECMAScript) language itself?',
      [
        'document.querySelector()',
        'setTimeout()',
        'Promises, arrays, functions, and objects',
        'requestAnimationFrame()',
      ],
      2,
      'ECMAScript only defines the core language (variables, functions, objects, arrays, Promises). DOM, timers, fetch(), and rAF are all provided by the browser host environment via Web APIs.'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 1A: Multi-Process Architecture Explorer ---
  const procs = [
    {
      id: 'browser',
      title: 'Browser Process',
      tag: '1 per app (UI)',
      color: '#1b4d6b',
      soft: '#e6eff4',
      body: '<strong>The Boss Process:</strong> Owns the address bar, tabs, bookmarks, back/forward buttons, cookies/permissions UI, and OS window frame. If a tab hangs or runs out of memory, the Browser Process keeps working so you can click the × button to close it!',
      crash: 'Entire browser closes.',
      threads: 'UI Thread, IO Thread (IPC hub), Storage/Disk pool',
    },
    {
      id: 'renderer',
      title: 'Renderer Process',
      tag: '1 per site (Sandboxed)',
      color: '#1f6e5c',
      soft: '#e4f1ed',
      body: '<strong>Where Your Web App Lives:</strong> Runs the HTML/CSS parsers, Blink/Gecko/WebKit layout engine, and V8 JS engine. Heavily sandboxed—cannot touch your filesystem directly! Site Isolation puts cross-site iframes into separate Renderer Processes.',
      crash: 'Only that tab shows "Aw, Snap!" (other tabs survive).',
      threads: 'Main Thread (JS + DOM + Layout), Compositor Thread, Raster Worker Pool, Web Workers',
    },
    {
      id: 'gpu',
      title: 'GPU Process',
      tag: '1 shared',
      color: '#b84a27',
      soft: '#f7eae4',
      body: '<strong>Hardware Pixel Assembler:</strong> Receives finished tile textures and DrawQuads from every tab, plus WebGL/WebGPU commands, and executes real Metal / Direct3D 12 / Vulkan draw calls on your graphics chip.',
      crash: 'Brief black flash while the browser restarts the GPU Process automatically.',
      threads: 'Viz Display Compositor, Command Buffer Thread, Driver/Vulkan Queue',
    },
    {
      id: 'network',
      title: 'Network Process',
      tag: '1 shared',
      color: '#9a6510',
      soft: '#f6efe0',
      body: '<strong>All Bytes On The Wire:</strong> Handles DNS lookups, TCP/QUIC sockets, TLS 1.3 encryption, HTTP/2 & HTTP/3 multiplexing, HTTP caching, CORS checks, and WebSockets—so untrusted JS never holds raw OS sockets!',
      crash: 'Automatically restarted; active fetches retry or fail.',
      threads: 'Socket Event Loop, Cache Disk Thread, TLS Crypto Pool',
    },
  ];

  let activeProc = 'renderer';
  const grid = container.querySelector('#ba-proc-grid');
  const detail = container.querySelector('#ba-proc-detail');

  function renderProcs() {
    grid.innerHTML = procs
      .map((p) => {
        const sel = p.id === activeProc;
        return `<button type="button" data-proc="${p.id}" style="text-align:left;padding:0.78rem 0.9rem;border-radius:6px;border:2px solid ${sel ? p.color : 'var(--border)'};background:${sel ? p.soft : 'var(--bg-page)'};color:#181715;cursor:pointer">
          <div style="font-family:var(--font-mono);font-size:0.66rem;color:${p.color};font-weight:700;text-transform:uppercase">${p.tag}</div>
          <div style="font-family:var(--font-serif);font-size:1.08rem;font-weight:600;margin-top:0.15rem">${p.title}</div>
        </button>`;
      })
      .join('');
    grid.querySelectorAll('[data-proc]').forEach((b) => {
      b.addEventListener('click', () => { activeProc = b.dataset.proc; renderProcs(); });
    });
    const p = procs.find((x) => x.id === activeProc);
    detail.innerHTML = `<div style="margin-bottom:0.45rem">${p.body}</div>
      <div style="font-family:var(--font-mono);font-size:0.76rem;color:#9b9589;margin-top:0.65rem">
        <div><strong style="color:#6eafd2">Key Threads:</strong> ${p.threads}</div>
        <div style="margin-top:0.2rem"><strong style="color:#e0724c">If it crashes:</strong> ${p.crash}</div>
      </div>`;
  }
  renderProcs();

  // --- Lab 1B: VSync & Tearing Simulator ---
  const canvas = container.querySelector('#ba-vsync-canvas');
  let mode = 'single';
  let barX = 120;
  let lastT = performance.now();
  let alive = true;
  let rafId = 0;

  container.querySelector('#ba-hz-val').textContent = `${getTargetHz()} Hz`;

  container.querySelectorAll('#ba-vsync-mode .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#ba-vsync-mode .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      const tEl = container.querySelector('#ba-tear-val');
      const lEl = container.querySelector('#ba-lag-val');
      const bEl = container.querySelector('#ba-buf-val');
      if (mode === 'single') {
        tEl.textContent = 'YES (mid-scan swap)'; tEl.className = 'metric-value warn';
        lEl.textContent = '0 frames (fastest)'; lEl.className = 'metric-value teal';
        bEl.textContent = '1 (8.3 MB @ 1080p)';
      } else if (mode === 'double') {
        tEl.textContent = 'NO (atomic flip)'; tEl.className = 'metric-value teal';
        lEl.textContent = '~1 frame (8–16 ms)'; lEl.className = 'metric-value ochre';
        bEl.textContent = '2 (16.6 MB @ 1080p)';
      } else {
        tEl.textContent = 'NO (atomic flip)'; tEl.className = 'metric-value teal';
        lEl.textContent = '~2 frames (16–33 ms)'; lEl.className = 'metric-value warn';
        bEl.textContent = '3 (24.9 MB @ 1080p)';
      }
    });
  });

  function drawFrame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - lastT) * 0.001);
    lastT = now;

    const { ctx, w, h } = fitCanvas(canvas, 760, 190);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    // Subtle scanline grid representing monitor rows
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 12) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const speed = 260;
    barX = (barX + speed * dt) % (w + 60);

    if (mode === 'single') {
      const tearY = 50 + Math.sin(now * 0.0025) * 40 + 40;
      const oldX = (barX - 38 + w + 60) % (w + 60);
      ctx.fillStyle = '#e6eff4';
      ctx.fillRect(oldX - 30, 0, 56, tearY);
      ctx.fillStyle = '#6eafd2';
      ctx.fillRect(barX - 30, tearY, 56, h - tearY);
      ctx.strokeStyle = '#e0724c';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(0, tearY); ctx.lineTo(w, tearY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e0724c';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText('← TEAR LINE (monitor scanned mid-write!)', 14, Math.max(16, tearY - 8));
    } else {
      if (mode === 'triple') {
        const ghostX = (barX - 36 + w + 60) % (w + 60);
        ctx.fillStyle = 'rgba(224, 180, 92, 0.32)';
        ctx.fillRect(ghostX - 30, 0, 56, h);
      }
      ctx.fillStyle = '#52ba9f';
      ctx.fillRect(barX - 30, 0, 56, h);
      ctx.fillStyle = '#9bc99b';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText(mode === 'double' ? 'ATOMIC VSYNC SWAP — ZERO TEARING' : 'TRIPLE BUFFERED — +1 QUEUED FRAME (gold = earlier input)', 14, 22);
    }

    // Simulated scan beam indicator at right edge
    const scanY = ((now * 0.22) % h);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(w - 6, 0, 6, h);
    ctx.fillStyle = '#e0b45c';
    ctx.fillRect(w - 10, scanY - 3, 10, 6);

    rafId = requestAnimationFrame(drawFrame);
  }
  rafId = requestAnimationFrame(drawFrame);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
