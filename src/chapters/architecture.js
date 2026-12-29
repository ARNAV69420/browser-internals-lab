import { codeWell, deepDive, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'architecture',
  num: '21',
  title: 'Capstone: Putting It All Together',
  subtitle: 'Collaborative canvas architecture & Browser Numbers cheat sheet',
  readTime: '14 min',
  cardDesc:
    'Synthesize all 20 previous chapters by tracing a Figma-style collaborative canvas end-to-end—plus a compact, printable "Browser Numbers Every Engineer Should Know" reference sheet.',
  labsCount: 'System Tracer + Cheat Sheet',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 21 · Capstone</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">14 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Synthesis &amp; Reference</span>
    </div>
    <h1 class="chapter-title">Architecting a Local-First Collaborative Canvas</h1>
    <p class="chapter-lead">
      Real engineering is never one isolated API—it's picking the exact handoff between main thread, Workers, WASM, GPU, OPFS, CRDTs, and QUIC. Here is how every chapter in this handbook locks together in an app like <strong>Figma, Excalidraw, Zed, or Linear</strong>.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">How the pieces connect</div>
      <ul>
        <li>Trace a single <strong>user drag gesture</strong> end-to-end across all 10 subsystems—from OS pointer event to remote peer GPU screen.</li>
        <li>Identify which work belongs on the <strong>Main Thread</strong>, inside a <strong>Worker</strong>, inside <strong>Rust/WASM</strong>, or on the <strong>GPU</strong>.</li>
        <li>Keep a printable <strong>Browser Numbers Every Engineer Should Know</strong> cheat sheet (budgets, caches, storage caps, close codes, RTTs).</li>
      </ul>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 21A · End-to-End Request &amp; Frame Tracer</span>
          <span class="lab-title">Trace One User Action Across the Full Stack</span>
        </div>
        <div class="seg-group" id="arch-flow-pick">
          <button class="seg-btn active" data-f="drag">Drag a Vector Shape (120 Hz)</button>
          <button class="seg-btn" data-f="open">Cold Open 50 MB File</button>
          <button class="seg-btn" data-f="offline">Reconnect After Offline Edit</button>
        </div>
      </div>
      <div class="lab-body">
        <div id="arch-steps" style="display:flex;flex-direction:column;gap:0.5rem"></div>
      </div>
    </div>

    <div class="prose">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:0.75rem">
        <h2 class="section-heading">21.1 Browser Numbers Every Engineer Should Know</h2>
        <button class="btn btn-sm" id="arch-print-btn" type="button">⎙ Print Cheat Sheet</button>
      </div>
      <p>Keep these rough orders of magnitude in your head when profiling, sizing budgets, or reviewing architecture docs:</p>
      <table class="data-table">
        <thead>
          <tr><th>Subsystem</th><th>Metric / Limit</th><th>Typical Value</th><th>Chapter</th></tr>
        </thead>
        <tbody>
          <tr><td>Frame Budget</td><td>60 Hz / 120 Hz target</td><td><strong>16.67 ms / 8.33 ms</strong></td><td>Ch 01 / 03</td></tr>
          <tr><td>INP ("Good")</td><td>Interaction to Next Paint</td><td><strong>&le; 200 ms</strong></td><td>Ch 03</td></tr>
          <tr><td>JS Engine</td><td>V8 Pointer Compression Cage</td><td><strong>4 GiB</strong> (32-bit offsets)</td><td>Ch 05</td></tr>
          <tr><td>CPU Cache</td><td>L1 / L2 / L3 / DRAM latency</td><td><strong>~1 / 4 / 15 / 60–100 ns</strong></td><td>Ch 06</td></tr>
          <tr><td>Cache Line</td><td>False-sharing padding stride</td><td><strong>64 bytes</strong> (128 B on Apple M-series)</td><td>Ch 06</td></tr>
          <tr><td>WASM</td><td>1 Linear Memory Page</td><td><strong>64 KiB</strong> (65,536 bytes)</td><td>Ch 07</td></tr>
          <tr><td>WASM</td><td>Virtual Guard Page Region</td><td><strong>4–10 GiB</strong> reserved address space</td><td>Ch 07</td></tr>
          <tr><td>Audio DSP</td><td>Web Audio Render Quantum</td><td><strong>128 samples</strong> (~2.67 ms @ 48 kHz)</td><td>Ch 13</td></tr>
          <tr><td>Video</td><td>Raw 4K 60fps RGB vs 4:2:0</td><td><strong>~1.5 GB/s → ~750 MB/s</strong> (pre-codec)</td><td>Ch 14</td></tr>
          <tr><td>AI / LLM</td><td>7B Model (FP16 vs INT4)</td><td><strong>~14 GB vs ~3.9 GB</strong></td><td>Ch 15</td></tr>
          <tr><td>Storage</td><td><code>localStorage</code> hard cap</td><td><strong>~5 MiB</strong> (sync, UTF-16)</td><td>Ch 16</td></tr>
          <tr><td>Storage</td><td>Safari ITP script-writable cap</td><td><strong>7 days</strong> without interaction</td><td>Ch 16</td></tr>
          <tr><td>Security</td><td>Unisolated <code>performance.now()</code></td><td><strong>~100 µs</strong> coarsened (vs ~5 µs isolated)</td><td>Ch 17</td></tr>
          <tr><td>Network</td><td>Cold HTTPS WebSocket Setup</td><td><strong>3 RTT</strong> (TCP + TLS 1.3 + Upgrade)</td><td>Ch 19–20</td></tr>
          <tr><td>Network</td><td>Nagle + Delayed ACK stall</td><td><strong>~40 ms</strong> (fix: <code>TCP_NODELAY</code>)</td><td>Ch 20</td></tr>
          <tr><td>WebSocket</td><td>RFC 6455 Close Codes</td><td><code>1000</code> ok · <code>1001</code> deploy · <code>1006</code> drop</td><td>Ch 20</td></tr>
        </tbody>
      </table>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 21B · Interactive Diagnostic Matrix</span>
          <span class="lab-title">Production Symptom → Root Cause &amp; Exact Fix</span>
        </div>
        <div class="seg-group" id="arch-bug-pick">
          <button class="seg-btn active" data-bug="jank">120 Hz → 35 fps Jank</button>
          <button class="seg-btn" data-bug="sab">SharedArrayBuffer Error</button>
          <button class="seg-btn" data-bug="z">z-index: 99999 Ignored</button>
          <button class="seg-btn" data-bug="vram">4K Video Tab Crashes</button>
          <button class="seg-btn" data-bug="ws">40 ms WebSocket Lag</button>
        </div>
      </div>
      <div class="lab-body">
        <div id="arch-bug-card" class="lab-stage" style="padding:1rem;color:#ece8df;font-size:0.86rem;line-height:1.6"></div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">21.2 Where to Go Next: Primary Specs &amp; Engine Deep Dives</h2>
      <p>Ready to read the actual specs and engine-team writeups behind everything in this handbook?</p>
      <ul>
        <li><strong>Rendering &amp; Frame Pipeline:</strong> Chromium's <em>"Life of a Pixel"</em> &amp; <em>"RenderingNG"</em> design docs (the canonical Blink/Viz blueprint).</li>
        <li><strong>JS Engine Internals:</strong> <em>v8.dev/blog</em> — deep posts on Maglev, Orinoco GC, pointer compression, and Hidden Classes.</li>
        <li><strong>WebAssembly &amp; Rust:</strong> <em>The Rust and WebAssembly Book</em>, the official W3C WebAssembly Core Spec, and WABT (<code>wat2wasm</code> / <code>wasm-objdump</code>).</li>
        <li><strong>GPUs &amp; Graphics Math:</strong> <em>WebGPU Fundamentals</em>, Inigo Quilez's SDF articles (Ch 09–11), and Zed's engineering blog posts on <em>GPUI</em>.</li>
        <li><strong>Storage, Local-First &amp; Networking:</strong> Official <code>sqlite3-wasm</code> OPFS VFS docs, Martin Kleppmann / Ink &amp; Switch's <em>Local-First Software</em> essay, and High Performance Browser Networking (HPBN).</li>
      </ul>
    </div>

    ${codeWell(
      'One clean rule of thumb for partitioning browser apps',
      `Main Thread (≤4 ms/frame) : Input handling, thin DOM chrome, rAF kick-off, a11y tree
Worker + Rust/WASM       : Geometry, CRDT merges, layout, parsing, SQLite-OPFS VFS
GPU (WebGPU / WebGL)     : Instanced SDF quads, glyph atlas, textures, VideoFrame, AI
Storage / Sync Layer     : OPFS snapshot + IDB delta log + WebTransport/WS + Web Locks`,
      'sh'
    )}

    ${quizHtml(
      'arch-q1',
      'In a Figma-style collaborative canvas, which combination gives zero main-thread jank while keeping files durable offline?',
      [
        'Store the whole scene in localStorage and redraw SVG nodes on every pointermove',
        'Run geometry/CRDT in a Worker + Rust/WASM, render via WebGL/WebGPU, persist snapshots to OPFS, and sync deltas over WebSocket/WebTransport',
        'Send every mousemove synchronously to a REST API and wait for JSON responses before drawing',
        'Use setTimeout(fn, 1) to poll IndexedDB inside a single CSS grid',
      ],
      1,
      'Offloading heavy math/CRDT to WASM+Workers, drawing on the GPU, persisting via OPFS, and streaming compact deltas lets the main thread hit steady 60–120 Hz.'
    )}
  `;
}

export function mount(container, cleanup) {
  const flows = {
    drag: [
      ['01 · Main Thread', 'Pointer Event coalesced (`getCoalescedEvents()`) inside VSync frame; no heavy work yet.', 'Ch 03'],
      ['02 · WASM + SAB', 'Writes updated `(x, y)` directly into a shared `Float32Array`—zero JSON clone, monomorphic state.', 'Ch 05 / 06 / 07'],
      ['03 · Scene Engine', 'Rust/WASM updates B-tree / R-tree spatial index and computes dirty bounding rect in <0.3 ms.', 'Ch 07 / 11'],
      ['04 · GPU Render', 'WebGPU/WebGL draws instanced SDF quads + glyph atlas in one batched draw call (≤2 ms!).', 'Ch 09 / 10 / 11'],
      ['05 · CRDT Delta', 'On pointerup/throttle, emits tiny delta op (`originLeft + client/clock`) with RLE compaction.', 'Ch 18'],
      ['06 · Transport', 'Encodes 13-byte binary packet via `DataView` over WebTransport datagram / `TCP_NODELAY` WebSocket.', 'Ch 20'],
      ['07 · Local Persist', 'Worker flushes WAL record to OPFS `SyncAccessHandle` asynchronously with zero frame drop.', 'Ch 16'],
    ],
    open: [
      ['01 · HTTP/3 + Cache', 'Service Worker serves cached app shell instantaneously; immutable WASM bundle loads in 1 RTT.', 'Ch 19'],
      ['02 · Security Headers', '`COOP: same-origin` + `COEP: require-corp` unlock `crossOriginIsolated` + `SharedArrayBuffer`.', 'Ch 17'],
      ['03 · Web Locks + OPFS', 'Tab acquires exclusive `navigator.locks` lease; Worker reads `app.sqlite` via custom OPFS VFS.', 'Ch 16'],
      ['04 · Streaming WASM', '`WebAssembly.instantiateStreaming()` compiles bytes on background threads as packets arrive.', 'Ch 07'],
      ['05 · GPU Texture Prep', 'Decodes embedded video/image frames off-thread (`VideoDecoder` / `createImageBitmap`) → GPU.', 'Ch 08 / 14'],
      ['06 · First Paint', 'Compositor flips full tile buffer before 1 frame budget finishes; `content-visibility` skips offscreen UI.', 'Ch 04'],
    ],
    offline: [
      ['01 · Backoff Reconnect', 'Client detects close code `1006` / `online` event, reconnects with jittered exponential backoff.', 'Ch 20'],
      ['02 · State Vector Sync', 'Sends compact `{ A: 42, B: 19 }` state vector instead of the full 50 MB document!', 'Ch 18'],
      ['03 · Delta Reply', 'Peer/server slices only missing RLE run structs and streams compressed binary delta.', 'Ch 18 / 20'],
      ['04 · Idempotent Merge', 'Worker applies YATA/RGA tie-breaking + tombstones cleanly—no duplicate edits on retry.', 'Ch 18'],
      ['05 · Persist & Paint', 'OPFS snapshot compacted; GPU scene redraws only changed shapes inside next 8.33 ms frame.', 'Ch 10 / 16'],
    ],
  };

  const stepsEl = container.querySelector('#arch-steps');
  function renderFlow(key) {
    stepsEl.innerHTML = flows[key]
      .map(
        ([stage, desc, ch]) => `<div style="display:grid;grid-template-columns:150px 1fr auto;gap:0.75rem;align-items:center;padding:0.65rem 0.85rem;background:var(--bg-page);border:1px solid var(--border-light);border-radius:6px">
          <span style="font-family:var(--font-mono);font-size:0.74rem;font-weight:600;color:var(--accent-blue)">${stage}</span>
          <span style="font-size:0.86rem;color:var(--ink-secondary)">${desc.replace(/`([^`]+)`/g, '<code>$1</code>')}</span>
          <span style="font-family:var(--font-mono);font-size:0.68rem;color:var(--ink-muted);white-space:nowrap">${ch}</span>
        </div>`
      )
      .join('');
  }

  container.querySelectorAll('#arch-flow-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#arch-flow-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderFlow(btn.dataset.f);
    });
  });
  renderFlow('drag');

  // --- Lab 21B: Symptom → Root Cause Debugger ---
  const bugs = {
    jank: {
      title: 'Symptom: 120 Hz animation drops to ~35 fps with spikes',
      cause: 'Forced synchronous reflow (interleaving style writes + <code>offsetHeight</code> reads), animating <code>top/left</code> instead of <code>transform</code>, or allocating temporary JS objects inside <code>rAF</code> triggering V8 Scavenge GC pauses.',
      confirm: 'DevTools Performance panel (purple Layout bars) or <code>PerformanceObserver({ type: "long-animation-frame" })</code>.',
      fix: 'Batch reads before writes, switch motion to <code>transform: translate3d()</code> or <code>el.animate()</code>, pre-allocate <code>Float32Array</code>s outside the loop.',
      jump: ['frame-pipeline', 'Ch 03 · Frame Pipeline →'],
    },
    sab: {
      title: 'Symptom: ReferenceError: SharedArrayBuffer is not defined',
      cause: 'The page is not <strong>cross-origin isolated</strong>—browsers disable <code>SharedArrayBuffer</code> and high-resolution timers after Spectre unless both COOP and COEP headers are present.',
      confirm: 'Check <code>window.crossOriginIsolated</code> in DevTools Console (returns <code>false</code>).',
      fix: 'Serve <code>Cross-Origin-Opener-Policy: same-origin</code> AND <code>Cross-Origin-Embedder-Policy: require-corp</code> (or <code>credentialless</code>), plus HTTPS or localhost.',
      jump: ['security', 'Ch 17 · Security & COOP/COEP →'],
    },
    z: {
      title: 'Symptom: Tooltip with z-index: 99999 renders behind modal (z-index: 2)',
      cause: 'An ancestor of the tooltip silently created a new <strong>Stacking Context</strong> (via <code>transform</code>, <code>opacity &lt; 1</code>, <code>filter</code>, or <code>isolation: isolate</code>), trapping its <code>z-index</code> inside that parent!',
      confirm: 'DevTools Layers panel or inspect computed styles on parent chain for <code>transform / filter / opacity / z-index</code>.',
      fix: 'Render tooltips/popovers in a top-level portal outside trapped ancestors, or remove the accidental stacking context.',
      jump: ['domcss', 'Ch 04 · Stacking Contexts →'],
    },
    vram: {
      title: 'Symptom: WebCodecs 4K decoder stalls or tab crashes after 2 seconds',
      cause: 'Decoded <code>VideoFrame</code> objects wrap finite hardware-decoder GPU surfaces. Waiting for JS garbage collection exhausts VRAM/surfaces almost instantly!',
      confirm: 'Monitor GPU Memory in Browser Task Manager (<code>Shift + Esc</code>) climbing monotonically.',
      fix: 'Call <code>frame.close()</code> deterministically in a <code>finally</code> block immediately after drawing or uploading to WebGPU/WebGL.',
      jump: ['webcodecs', 'Ch 14 · WebCodecs →'],
    },
    ws: {
      title: 'Symptom: Small 20-byte WebSocket packets consistently stall ~40 ms',
      cause: '<strong>Nagle’s algorithm</strong> buffers tiny outbound TCP writes waiting for an ACK, colliding with the peer OS’s <strong>40 ms Delayed ACK timer</strong>.',
      confirm: 'Wireshark / DevTools WS frames show repeating 40 ms flat plateaus between tiny messages.',
      fix: 'Set <code>TCP_NODELAY</code> on your WebSocket server socket (or switch latency-critical updates to WebTransport unreliable datagrams).',
      jump: ['websockets', 'Ch 20 · WebSockets & QUIC →'],
    },
  };

  const bugCard = container.querySelector('#arch-bug-card');
  function renderBug(key) {
    const b = bugs[key];
    bugCard.innerHTML = `
      <div style="font-family:var(--font-mono);font-size:0.86rem;color:#e0724c;font-weight:700;margin-bottom:0.5rem">${b.title}</div>
      <div style="display:grid;gap:0.42rem;font-size:0.83rem;color:#dcd7cc">
        <div><strong style="color:#e0b45c">Likely Root Cause:</strong> ${b.cause}</div>
        <div><strong style="color:#6eafd2">How to Confirm:</strong> ${b.confirm}</div>
        <div><strong style="color:#52ba9f">Exact Fix:</strong> ${b.fix}</div>
      </div>
      <button class="btn btn-sm" data-nav="${b.jump[0]}" style="margin-top:0.8rem">${b.jump[1]}</button>
    `;
    bugCard.querySelector('[data-nav]')?.addEventListener('click', () => {
      location.hash = '#' + b.jump[0];
    });
  }
  container.querySelectorAll('#arch-bug-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#arch-bug-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderBug(btn.dataset.bug);
    });
  });
  renderBug('jank');

  const printBtn = container.querySelector('#arch-print-btn');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  cleanup.add(() => {});
}
