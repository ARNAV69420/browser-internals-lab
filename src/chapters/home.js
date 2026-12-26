import { fitCanvas } from '../components/ui.js';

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
        <div class="hero-eyebrow">Interactive Engineering Handbook · 11 Chapters</div>
        <h1 class="hero-title">The Browser Internals Handbook</h1>
        <p class="hero-desc">
          A first-principles handbook covering the engines powering modern software:
          <strong>WebAssembly &amp; Rust</strong>, <strong>Canvas 2D</strong>,
          <strong>WebGL</strong>, <strong>Web Workers</strong>,
          <strong>Web Audio DSP</strong>, <strong>Zed’s GPUI</strong>,
          <strong>WebGPU compute</strong>, <strong>local-first CRDTs</strong>, and
          <strong>WebSockets / WebTransport</strong>. Clear mental models, worked examples, and live labs.
        </p>
        <div class="hero-actions">
          <button class="btn btn-primary" data-nav="wasm">Start Chapter 01 — WebAssembly</button>
          <button class="btn" data-nav="gpui">Explore Ch 08 — GPUI</button>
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
      <h2 class="section-heading first">From Source Code to Screen Photons</h2>
      <p class="prose" style="color:var(--ink-secondary);margin-bottom:1.1rem">
        A single web frame crosses multiple isolated execution domains—from the JavaScript event loop and OS worker threads to sandboxed WASM byte arrays and massively parallel GPU fragment shaders. Click any layer below to inspect it up close.
      </p>

      <div class="stack-diagram">
        <div class="stack-layer" data-nav="pipeline">
          <div class="stack-tier">Orchestration</div>
          <div class="stack-info">
            <strong>Event Loop, Tasks, Microtasks &amp; Frame Pipeline</strong>
            <span>16.67 ms budget · Style → Layout → Paint → Composite</span>
          </div>
          <div class="stack-go">Ch 06 →</div>
        </div>
        <div class="stack-layer" data-nav="workers">
          <div class="stack-tier">Concurrency</div>
          <div class="stack-info">
            <strong>Web Workers, Transferables &amp; SharedArrayBuffer</strong>
            <span>True OS threads · Zero-copy ownership · Atomics RMW</span>
          </div>
          <div class="stack-go">Ch 04 →</div>
        </div>
        <div class="stack-layer" data-nav="wasm">
          <div class="stack-tier">Native Speed</div>
          <div class="stack-info">
            <strong>WebAssembly Stack Machine &amp; Linear Memory</strong>
            <span>1,743-byte live .wasm binary · f64 math · Zero-copy framebuffer</span>
          </div>
          <div class="stack-go">Ch 01 →</div>
        </div>
        <div class="stack-layer" data-nav="canvas">
          <div class="stack-tier">CPU 2D Raster</div>
          <div class="stack-info">
            <strong>Canvas 2D, Affine Matrices &amp; ImageData Pipelines</strong>
            <span>DPR scaling · Winding rules · Porter-Duff · Packed u32 writes</span>
          </div>
          <div class="stack-go">Ch 02 →</div>
        </div>
        <div class="stack-layer" data-nav="webgl">
          <div class="stack-tier">GPU Parallel</div>
          <div class="stack-info">
            <strong>WebGL Pipeline, Barycentrics &amp; Editable GLSL Shaders</strong>
            <span>MVP matrices · Fragment shaders · 3D raymarched SDFs</span>
          </div>
          <div class="stack-go">Ch 03 →</div>
        </div>
        <div class="stack-layer" data-nav="audio">
          <div class="stack-tier">Real-Time DSP</div>
          <div class="stack-info">
            <strong>Web Audio Graph, FFT Spectrum &amp; Nyquist Sampling</strong>
            <span>128-sample quantum · Biquad filters · Aliasing visualizer</span>
          </div>
          <div class="stack-go">Ch 05 →</div>
        </div>
        <div class="stack-layer" data-nav="procedural">
          <div class="stack-tier">Spatial Math</div>
          <div class="stack-info">
            <strong>Gradient Noise, fBM, Domain Warping &amp; Marching Squares</strong>
            <span>Quintic fades · Multi-octave terrain · Topographic isolines</span>
          </div>
          <div class="stack-go">Ch 07 →</div>
        </div>
        <div class="stack-layer" data-nav="gpui">
          <div class="stack-tier">GPU UI Engine</div>
          <div class="stack-info">
            <strong>GPU-Accelerated UI &amp; Zed’s GPUI Architecture</strong>
            <span>Hybrid 3-phase frame · SDF rounded quads · Glyph atlas batching</span>
          </div>
          <div class="stack-go">Ch 08 →</div>
        </div>
        <div class="stack-layer" data-nav="webgpu">
          <div class="stack-tier">Compute GPU</div>
          <div class="stack-info">
            <strong>WebGPU, WGSL &amp; Parallel Compute Shaders</strong>
            <span>Command buffers · Workgroup tiling · Flow-field &amp; WebLLM math</span>
          </div>
          <div class="stack-go">Ch 09 →</div>
        </div>
        <div class="stack-layer" data-nav="crdt">
          <div class="stack-tier">Local-First</div>
          <div class="stack-info">
            <strong>Local-First Sync, OPFS &amp; CRDTs</strong>
            <span>PN-Counters · Offline merge laws · Strong eventual consistency</span>
          </div>
          <div class="stack-go">Ch 10 →</div>
        </div>
        <div class="stack-layer" data-nav="websockets">
          <div class="stack-tier">Real-Time Net</div>
          <div class="stack-info">
            <strong>WebSockets, SSE &amp; WebTransport (HTTP/3 QUIC)</strong>
            <span>RFC 6455 frame encoder · Masked bytes · TCP vs. QUIC loss sim</span>
          </div>
          <div class="stack-go">Ch 11 →</div>
        </div>
      </div>
    </div>

    <div class="chapter-kicker">Handbook Contents</div>
    <h2 class="section-heading first">Eleven Deep-Dive Chapters</h2>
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
      fpsEl.textContent = `${Math.round(1000 / Math.max(smoothDt, 1))} fps · drag or hover`;
    }

    rafId = requestAnimationFrame(draw);
  }

  rafId = requestAnimationFrame(draw);
  cleanup.add(() => {
    active = false;
    cancelAnimationFrame(rafId);
  });
}
