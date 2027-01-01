import { fitCanvas } from '../components/ui.js';
import { getTargetHz } from '../components/refreshRate.js';

export const meta = {
  id: 'home',
  num: '00',
  title: 'Overview & Atlas',
  subtitle: 'How bytes become pixels',
  readTime: 'Atlas',
};

export function render(chapters) {
  const cards = chapters
    .filter((c) => c.id !== 'home')
    .map(
      (c) => `
      <button class="chapter-card" data-nav="${c.id}">
        <div class="chapter-card-top">
          <span>Chapter ${c.num}</span>
          <span>${c.readTime}</span>
        </div>
        <div class="chapter-card-title">${c.title}</div>
        <div class="chapter-card-desc">${c.cardDesc || c.subtitle}</div>
        <div class="chapter-card-labs">${c.labsCount || 'Interactive Lab'} →</div>
      </button>
    `
    )
    .join('');

  return `
    <div class="hero-grid">
      <div>
        <div class="hero-eyebrow">Interactive Engineering Handbook · 22 Chapters · Live Source Included</div>
        <h1 class="hero-title">The Browser Internals Handbook</h1>
        <p class="hero-desc">
          Assumes you <strong>only know JavaScript</strong> and nothing about browsers. Starts from processes, pixels, and VSync, then moves chronologically through the <strong>Event Loop</strong>, <strong>9-stage Frame Pipeline</strong>, <strong>DOM/CSS</strong>, <strong>V8/JIT</strong>, <strong>Workers</strong>, <strong>WASM &amp; Rust</strong>, <strong>Canvas/WebGL/WebGPU</strong>, <strong>GPUI</strong>, <strong>Audio DSP</strong>, <strong>WebCodecs</strong>, <strong>Local AI</strong>, <strong>OPFS</strong>, <strong>Security</strong>, <strong>CRDTs</strong>, <strong>HTTP/3</strong>, <strong>WebSockets</strong>, and a <strong>Capstone</strong>—with the <strong>exact live render source code</strong> on every page.
        </p>
        <div class="hero-actions">
          <button class="btn btn-primary" data-nav="browser-arch">Start Ch 01 — What Is a Browser?</button>
          <button class="btn" data-nav="frame-pipeline">Ch 03 — Frame Pipeline</button>
          <button class="btn" id="home-open-search" type="button">⌘K Search Handbook</button>
        </div>
      </div>

      <div class="hero-canvas-wrap">
        <canvas id="hero-wave-canvas"></canvas>
        <div class="hero-canvas-caption">
          <span>Live 2D phase-field simulation</span>
          <span id="hero-fps-label">60 fps</span>
        </div>
      </div>
    </div>

    <div class="stack-atlas">
      <div class="chapter-kicker">Interactive Architecture Atlas</div>
      <h2 class="section-heading first">From Plain JavaScript to Pixels, Storage &amp; Network</h2>
      <p class="prose" style="color:var(--ink-secondary);margin-bottom:1.1rem">
        Open the <strong>&lt;/&gt; LIVE SOURCE</strong> drawer on any page to read and copy the exact code driving every live canvas. Select any prose to <strong>highlight &amp; comment</strong> (saved locally with Markdown/JSON export), or press <strong>⌘K</strong> / <strong>/</strong> to search all 22 chapters.
      </p>

      <div class="stack-diagram">
        <div class="stack-layer" data-nav="browser-arch">
          <div class="stack-tier">Foundations</div>
          <div class="stack-info">
            <strong>What Is a Browser? (Processes, Threads &amp; VSync)</strong>
            <span>JS vs Web APIs · Double/triple buffering · Tearing</span>
          </div>
          <div class="stack-go">Ch 01 →</div>
        </div>
        <div class="stack-layer" data-nav="pipeline">
          <div class="stack-tier">Scheduling</div>
          <div class="stack-info">
            <strong>The Event Loop, Queues &amp; Yielding</strong>
            <span>Call Stack · Microtasks · async/await · rAF · Tasks</span>
          </div>
          <div class="stack-go">Ch 02 →</div>
        </div>
        <div class="stack-layer" data-nav="frame-pipeline">
          <div class="stack-tier">Frame Engine</div>
          <div class="stack-info">
            <strong>Anatomy of a Rendered Frame (9 Stages)</strong>
            <span>Display Lists · 256×256 tiles · Reflow thrash arena</span>
          </div>
          <div class="stack-go">Ch 03 →</div>
        </div>
        <div class="stack-layer" data-nav="domcss">
          <div class="stack-tier">DOM / CSS</div>
          <div class="stack-info">
            <strong>DOM, CSS Layout &amp; Stacking Contexts</strong>
            <span>Right-to-left selectors · LayoutNG · Margin collapse</span>
          </div>
          <div class="stack-go">Ch 04 →</div>
        </div>
        <div class="stack-layer" data-nav="renderingng">
          <div class="stack-tier">RenderingNG</div>
          <div class="stack-info">
            <strong>RenderingNG Architecture (12 Stages &amp; Viz)</strong>
            <span>Local Frame Trees · Sync Tokens · 4 Multi-Tab Traces</span>
          </div>
          <div class="stack-go">Ch 05 →</div>
        </div>
        <div class="stack-layer" data-nav="jsengine">
          <div class="stack-tier">JS Runtime</div>
          <div class="stack-info">
            <strong>JS Engine Internals (V8, JIT &amp; Orinoco GC)</strong>
            <span>Hidden Classes · Inline Caches · Pointer compression</span>
          </div>
          <div class="stack-go">Ch 06 →</div>
        </div>
        <div class="stack-layer" data-nav="workers">
          <div class="stack-tier">Concurrency</div>
          <div class="stack-info">
            <strong>Web Workers, Transferables &amp; SharedArrayBuffer</strong>
            <span>OS threads · Cache lines · Lock-free ring buffers</span>
          </div>
          <div class="stack-go">Ch 07 →</div>
        </div>
        <div class="stack-layer" data-nav="wasm">
          <div class="stack-tier">Native Speed</div>
          <div class="stack-info">
            <strong>WebAssembly, WAT Syntax &amp; Rust Compilation</strong>
            <span>Live .wasm binary · Interactive WAT stepper · SIMD</span>
          </div>
          <div class="stack-go">Ch 08 →</div>
        </div>
        <div class="stack-layer" data-nav="canvas">
          <div class="stack-tier">CPU 2D Raster</div>
          <div class="stack-info">
            <strong>Canvas 2D, Affine Matrices &amp; ImageData Pipelines</strong>
            <span>DPR scaling · Winding rules · Linear light · Picking</span>
          </div>
          <div class="stack-go">Ch 09 →</div>
        </div>
        <div class="stack-layer" data-nav="webgl">
          <div class="stack-tier">GPU Parallel</div>
          <div class="stack-info">
            <strong>WebGL Pipeline, Barycentrics &amp; Editable GLSL Shaders</strong>
            <span>2×2 quads · Early-Z · TBDR · PBR &amp; SDFs</span>
          </div>
          <div class="stack-go">Ch 10 →</div>
        </div>
        <div class="stack-layer" data-nav="webgpu">
          <div class="stack-tier">Compute GPU</div>
          <div class="stack-info">
            <strong>WebGPU, WGSL &amp; Parallel Compute Shaders</strong>
            <span>Workgroup shared memory · drawIndirect · Flow-field</span>
          </div>
          <div class="stack-go">Ch 11 →</div>
        </div>
        <div class="stack-layer" data-nav="gpui">
          <div class="stack-tier">GPU UI Engine</div>
          <div class="stack-info">
            <strong>GPU-Accelerated UI &amp; Zed’s GPUI Architecture</strong>
            <span>SDF quads · Glyph atlas · HarfBuzz · Ropes</span>
          </div>
          <div class="stack-go">Ch 12 →</div>
        </div>
        <div class="stack-layer" data-nav="procedural">
          <div class="stack-tier">Spatial Math</div>
          <div class="stack-info">
            <strong>Gradient Noise, fBM, Curl Noise &amp; Erosion</strong>
            <span>PCG integer hashes · Marching Squares · Terrain</span>
          </div>
          <div class="stack-go">Ch 13 →</div>
        </div>
        <div class="stack-layer" data-nav="audio">
          <div class="stack-tier">Real-Time DSP</div>
          <div class="stack-info">
            <strong>Web Audio Graph, FFT, PolyBLEP &amp; LUFS</strong>
            <span>128-sample quantum · Biquad filters · Convolution</span>
          </div>
          <div class="stack-go">Ch 14 →</div>
        </div>
        <div class="stack-layer" data-nav="webcodecs">
          <div class="stack-tier">Video Media</div>
          <div class="stack-info">
            <strong>WebCodecs, Chroma Subsampling &amp; GOPs</strong>
            <span>4:4:4 vs 4:2:0 · I/P/B seeking · Zero-copy VideoFrame</span>
          </div>
          <div class="stack-go">Ch 15 →</div>
        </div>
        <div class="stack-layer" data-nav="ai">
          <div class="stack-tier">Local AI</div>
          <div class="stack-info">
            <strong>In-Browser AI: WebGPU LLMs, ONNX &amp; WebNN</strong>
            <span>INT4 quantization · KV-cache VRAM math · NPU graphs</span>
          </div>
          <div class="stack-go">Ch 16 →</div>
        </div>
        <div class="stack-layer" data-nav="storage">
          <div class="stack-tier">Persistence</div>
          <div class="stack-info">
            <strong>Browser Storage, IndexedDB, LevelDB/SQLite &amp; OPFS</strong>
            <span>Live quota telemetry · Web Locks · OPFS VFS</span>
          </div>
          <div class="stack-go">Ch 17 →</div>
        </div>
        <div class="stack-layer" data-nav="security">
          <div class="stack-tier">Sandbox</div>
          <div class="stack-info">
            <strong>Browser Security, Site Isolation &amp; COOP/COEP</strong>
            <span>Spectre · Cross-origin isolation · CORS · CSP</span>
          </div>
          <div class="stack-go">Ch 18 →</div>
        </div>
        <div class="stack-layer" data-nav="crdt">
          <div class="stack-tier">Local-First</div>
          <div class="stack-info">
            <strong>Local-First Sync, CRDTs, RGA &amp; State Vectors</strong>
            <span>PN-Counters · RLE runs · Local UndoManager</span>
          </div>
          <div class="stack-go">Ch 19 →</div>
        </div>
        <div class="stack-layer" data-nav="networking">
          <div class="stack-tier">HTTP Stack</div>
          <div class="stack-info">
            <strong>Networking: DNS, TLS 1.3, HTTP/2 &amp; HTTP/3</strong>
            <span>Waterfall simulator · HPACK/QPACK · Service Workers</span>
          </div>
          <div class="stack-go">Ch 20 →</div>
        </div>
        <div class="stack-layer" data-nav="websockets">
          <div class="stack-tier">Real-Time Net</div>
          <div class="stack-info">
            <strong>WebSockets, SSE &amp; WebTransport (QUIC)</strong>
            <span>RFC 6455 encoder · TCP_NODELAY · Binary DataView</span>
          </div>
          <div class="stack-go">Ch 21 →</div>
        </div>
        <div class="stack-layer" data-nav="architecture">
          <div class="stack-tier">Capstone</div>
          <div class="stack-info">
            <strong>Collaborative Canvas Architecture &amp; Cheat Sheet</strong>
            <span>Full-stack tracer · Printable Browser Numbers table</span>
          </div>
          <div class="stack-go">Ch 22 →</div>
        </div>
      </div>
    </div>

    <div class="chapter-kicker">Handbook Contents</div>
    <h2 class="section-heading first">Twenty-One Deep-Dive Chapters</h2>
    <div class="curriculum-grid">
      ${cards}
    </div>
  `;
}

export function mount(container, cleanup) {
  const canvas = container.querySelector('#hero-wave-canvas');
  const fpsEl = container.querySelector('#hero-fps-label');
  if (!canvas) return;

  let rafId = 0;
  let pointerX = 0.5;
  let pointerY = 0.5;
  let lastT = performance.now();
  let smoothDt = 16.6;
  let active = true;

  function updatePointer(e) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pointerX = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    pointerY = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
  }

  let isDragging = false;
  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    updatePointer(e);
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || isDragging) {
      updatePointer(e);
      if (isDragging) e.preventDefault();
    }
  });
  const endDrag = (e) => {
    isDragging = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch {}
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function draw(now) {
    if (!active) return;
    const dt = now - lastT;
    lastT = now;
    smoothDt = smoothDt * 0.92 + Math.min(dt, 60) * 0.08;
    const t = now * 0.001;

    const w = canvas.clientWidth || 380;
    const h = 310;
    const { ctx } = fitCanvas(canvas, w, h);

    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    // Draw coupled phase-field contour ribbons
    const rows = 26;
    const cols = 48;
    const marginX = 22;
    const marginY = 26;
    const spanW = w - marginX * 2;
    const spanH = h - marginY * 2;

    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      const baseY = marginY + v * spanH;
      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const x = marginX + u * spanW;
        const dx = u - pointerX;
        const dy = v - pointerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const ripple = Math.sin(dist * 22 - t * 3.1) * Math.exp(-dist * 2.4) * 14;
        const drift = Math.sin(u * 7.5 + t * 0.9 + v * 4.2) * 5.5 + Math.cos(u * 13 - t * 0.6 - v * 3.0) * 2.4;
        const y = baseY + ripple + drift;
        if (c === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const alpha = 0.22 + 0.58 * (1 - Math.abs(v - 0.5) * 1.6);
      if (r === Math.floor(rows * 0.42)) {
        ctx.strokeStyle = `rgba(184, 74, 39, 0.92)`;
        ctx.lineWidth = 1.65;
      } else if (r % 5 === 0) {
        ctx.strokeStyle = `rgba(109, 168, 201, ${Math.max(0.28, alpha)})`;
        ctx.lineWidth = 1.25;
      } else {
        ctx.strokeStyle = `rgba(220, 215, 204, ${Math.max(0.14, alpha * 0.6)})`;
        ctx.lineWidth = 0.85;
      }
      ctx.stroke();
    }

    // Subtle pointer attractor crosshair
    const px = marginX + pointerX * spanW;
    const py = marginY + pointerY * spanH;
    ctx.strokeStyle = 'rgba(242, 239, 233, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, 9 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();

    if (fpsEl && Math.floor(now / 250) !== Math.floor((now - dt) / 250)) {
      const fps = Math.round(1000 / Math.max(smoothDt, 1));
      fpsEl.textContent = `${fps} fps · ${getTargetHz()} Hz target`;
    }

    rafId = requestAnimationFrame(draw);
  }

  rafId = requestAnimationFrame(draw);
  cleanup.add(() => {
    active = false;
    cancelAnimationFrame(rafId);
  });
}
