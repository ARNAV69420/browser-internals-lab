import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'webgpu',
  num: '11',
  title: 'WebGPU & Compute Shaders',
  subtitle: 'WGSL, workgroups, GPGPU & browser AI',
  cardDesc: 'Move beyond WebGL with explicit command buffers, WGSL compute shaders, interactive workgroup dispatch visualization, and a live flow-field particle simulation.',
  readTime: '14 min read',
  labsCount: '2 Live Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 11</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">14 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Next-Gen GPU API</span>
    </div>
    <h1 class="chapter-title">WebGPU &amp; Compute Shaders</h1>
    <p class="chapter-lead">
      WebGL was designed in 2011 around OpenGL ES—forcing modern GPUs to pretend they still behave like 1990s global state machines. <strong>WebGPU</strong> maps directly onto <strong>Metal, Vulkan, and Direct3D&nbsp;12</strong>, cutting CPU overhead and unlocking true general-purpose <strong>compute shaders</strong> for physics, fluids, and in-browser LLMs.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>From basics: why WebGL’s hidden global state hurts performance, and how WebGPU command buffers fix it.</li>
        <li>How <strong>Compute Shaders</strong> run arbitrary math over flat arrays with <em>zero triangles or pixels</em>.</li>
        <li>Workgroups (<code>@workgroup_size</code>), <code>dispatchWorkgroups()</code>, and shared on-chip workgroup memory.</li>
        <li>Reading real <strong>WGSL</strong> code powering WebLLM, particle physics, and GPU-accelerated databases.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">11.0 Starting from Basics: What Changed from WebGL to WebGPU?</h2>
      <p>
        In WebGL, drawing a triangle feels like flipping dozens of invisible switches on a wall (<em>"bind texture slot 0, enable depth test, pick shader program, bind vertex buffer…"</em>). Because any switch can change before <code>drawArrays()</code>, the browser driver must re-validate the entire configuration constantly on the CPU.
      </p>
      <p>
        <strong>WebGPU</strong> replaces those hidden switches with immutable, pre-validated blueprints called <strong>Pipelines</strong>, grouped resources called <strong>Bind Groups</strong>, and recorded batches called <strong>Command Buffers</strong>. Most importantly, WebGPU gives you a brand-new shader stage: the <strong>Compute Shader</strong>—which runs general-purpose math directly over arrays of structs (particles, matrices, neural network weights) without needing fake triangles!
      </p>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Feature</th>
              <th>WebGL 2 (2017)</th>
              <th>WebGPU (Modern Browsers)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Underlying APIs</strong></td>
              <td>OpenGL ES 3.0 (translation layer on macOS/Win)</td>
              <td>Native Vulkan, Apple Metal, Direct3D 12</td>
            </tr>
            <tr>
              <td><strong>Shading Language</strong></td>
              <td>GLSL ES (text parsed at draw-time)</td>
              <td><strong>WGSL</strong> (strict Rust-inspired types, validated upfront)</td>
            </tr>
            <tr>
              <td><strong>Compute Shaders</strong></td>
              <td>None (awkward render-to-texture hacks)</td>
              <td>First-class <code>@compute</code> + shared workgroup memory</td>
            </tr>
            <tr>
              <td><strong>Multithreading</strong></td>
              <td>Single context per canvas</td>
              <td>Immutable pipelines &amp; command encoding</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="section-heading">11.1 Workgroups &amp; Dispatch Grid Math</h2>
      <p>
        Suppose you want to simulate <strong>500,000 particles</strong> every frame. In JavaScript, a single <code>for</code> loop updates them one by one. In a WebGPU compute shader, you tell the GPU: <em>"Run this function once per particle in parallel!"</em>
      </p>
      <p>
        GPUs execute threads in small synchronized teams called <strong>workgroups</strong> (typically 64, 128, or 256 threads). Threads in the same workgroup can share ultra-fast on-chip SRAM (<code>var&lt;workgroup&gt;</code>). If you have <code>N = 300</code> items and <code>@workgroup_size(64)</code>, you must launch <code>ceil(300 / 64) = 5</code> workgroups—so 320 threads spawn, and the last 20 guard themselves with <code>if (id.x &gt;= N) { return; }</code>!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 11A · Compute Dispatch Explorer</div>
          <div class="lab-title">Workgroup Tiling &amp; Invocation Guard Visualizer</div>
        </div>
        <div id="wgpu-support-badge" style="font-family:var(--font-mono);font-size:0.72rem;color:var(--accent-blue)">Checking navigator.gpu…</div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="wgpu-grid-canvas" width="680" height="185"></canvas>
        </div>
        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>Data Elements (N)</span><span id="wgpu-n-lbl">210</span></div>
            <input type="range" id="wgpu-n" min="20" max="420" value="210" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>@workgroup_size</span><span id="wgpu-wg-lbl">64</span></div>
            <select class="lab-select" id="wgpu-wg">
              <option value="16">16 threads / group</option>
              <option value="32">32 threads / group</option>
              <option value="64" selected>64 threads / group</option>
              <option value="128">128 threads / group</option>
            </select>
          </div>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">dispatchWorkgroups(X)</div>
            <div class="metric-value blue" id="wgpu-disp-val">4</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Total GPU Threads</div>
            <div class="metric-value teal" id="wgpu-tot-val">256</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Guarded Tail Threads</div>
            <div class="metric-value warn" id="wgpu-tail-val">46 idle</div>
          </div>
        </div>
        <div class="lab-caption">
          Teal cells execute real work; vermilion tail cells hit <code>if (i &gt;= N) { return; }</code> so they never read past the end of the GPU buffer.
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">11.2 Live Parallel Flow-Field Particle Compute Sim</h2>
      <p>
        Every frame below simulates thousands of independent particles advecting through a continuous curl-like vector field—the exact structure of a <code>@compute</code> storage-buffer kernel updating <code>Particle.pos</code> and <code>Particle.vel</code> in parallel. Drag across the viewport to drop a gravity/vortex attractor!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 11B · GPGPU Kernel Structure</div>
          <div class="lab-title">Parallel Particle Flow-Field (Interactive Vortex)</div>
        </div>
        <div class="seg-group" id="wgpu-force-group">
          <button class="seg-btn active" data-force="curl">Curl Flow</button>
          <button class="seg-btn" data-force="attract">Gravity Well</button>
          <button class="seg-btn" data-force="repel">Radial Repel</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="wgpu-part-canvas" class="touch-canvas" width="680" height="250"></canvas>
        </div>
        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>Particle Count</span><span id="wgpu-pcount-lbl">1,600</span></div>
            <input type="range" id="wgpu-pcount" min="400" max="3200" step="200" value="1600" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Trail Persistence</span><span id="wgpu-trail-lbl">0.90</span></div>
            <input type="range" id="wgpu-trail" min="0.65" max="0.96" step="0.01" value="0.90" />
          </div>
        </div>
      </div>
    </div>

    ${codeWell(
      'Real WGSL Compute Shader — Updating Particles in Parallel',
      `struct Particle {
  pos: vec2<f32>,
  vel: vec2<f32>,
};

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> dt: f32;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= arrayLength(&particles)) { return; }

  var p = particles[i];
  // Simple curl-like swirl force field
  let force = vec2<f32>(sin(p.pos.y * 4.0), cos(p.pos.x * 4.0));
  p.vel = (p.vel + force * dt) * 0.98;
  p.pos = fract(p.pos + p.vel * dt + 1.0); // wrap seamlessly in [0, 1]
  particles[i] = p;
}`,
      'rust'
    )}

    ${codeWell(
      'JavaScript Host Setup — Submitting a WebGPU Compute Pass',
      `const adapter = await navigator.gpu.requestAdapter();
const device = await adapter.requestDevice();

const pipeline = device.createComputePipeline({
  layout: 'auto',
  compute: { module: device.createShaderModule({ code: wgsl }), entryPoint: 'main' },
});

const encoder = device.createCommandEncoder();
const pass = encoder.beginComputePass();
pass.setPipeline(pipeline);
pass.setBindGroup(0, bindGroup);
pass.dispatchWorkgroups(Math.ceil(particleCount / 64));
pass.end();

device.queue.submit([encoder.finish()]);`,
      'js'
    )}

    ${deepDive(
      'How do in-browser LLMs like WebLLM run on WebGPU?',
      `<p>Large Language Models spend ~95% of inference time multiplying huge matrices (<code>C = A × B</code>). WebGPU compute shaders tile those matrices into fast <code>var&lt;workgroup&gt;</code> shared memory blocks so hundreds of threads reuse each weight from SRAM instead of hitting slow VRAM—bringing multi-billion-parameter LLMs and Whisper speech recognition straight into a browser tab with zero server costs.</p>`
    )}

    <div class="prose">
      <h2 class="section-heading">11.3 WGSL Alignment Traps, Staging Readback &amp; Error Scopes</h2>
      <p>
        The single most frustrating bug when learning WebGPU is silent garbage data caused by <strong>GPU struct alignment rules</strong>. Unlike tightly packed JS arrays, WGSL enforces strict hardware byte alignments:
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>WGSL Type</th>
              <th>Size</th>
              <th>Required Alignment</th>
              <th>Common Trap</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>f32</code> / <code>u32</code></td>
              <td>4 B</td>
              <td>4 B</td>
              <td>Safe anywhere</td>
            </tr>
            <tr>
              <td><code>vec2&lt;f32&gt;</code></td>
              <td>8 B</td>
              <td>8 B</td>
              <td>Must start at multiple of 8 bytes</td>
            </tr>
            <tr>
              <td><strong><code>vec3&lt;f32&gt;</code></strong></td>
              <td>12 B</td>
              <td><strong>16 B!</strong></td>
              <td>Adds 4 invisible padding bytes—often breaks tightly packed JS <code>Float32Array</code>s!</td>
            </tr>
            <tr>
              <td><code>vec4&lt;f32&gt;</code></td>
              <td>16 B</td>
              <td>16 B</td>
              <td>Cleanest choice for GPU structs</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul>
        <li><strong>Why Reading GPU Memory Is Async:</strong> GPU buffers live across the PCIe bus (or unified memory) while the GPU executes queued commands asynchronously. To inspect results in JS, you copy into a separate <code>COPY_DST | MAP_READ</code> <strong>staging buffer</strong> and <code>await staging.mapAsync(GPUMapMode.READ)</code> so the main thread never stalls waiting for the GPU pipeline to drain!</li>
        <li><strong>Storage vs. Uniform Buffers:</strong> <code>uniform</code> buffers are tiny (typically 64&nbsp;KiB max) and cached read-only across all threads; <code>storage</code> buffers hold gigabytes (128&nbsp;MiB+ minimum limit) and support <code>read_write</code> access in compute shaders.</li>
        <li><strong>Memory Coalescing:</strong> When 32 consecutive threads read <code>data[i]</code> (adjacent addresses), the GPU merges all 32 reads into <strong>1 memory transaction</strong>! Strided or random lookups multiply memory traffic by up to 32×.</li>
      </ul>
    </div>

    ${codeWell(
      'Async staging buffer readback + explicit validation error scope',
      `device.pushErrorScope('validation');
// ... encode & submit compute pass ...
const readback = device.createBuffer({
  size: byteSize,
  usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
});
encoder.copyBufferToBuffer(gpuBuffer, 0, readback, 0, byteSize);
device.queue.submit([encoder.finish()]);

await readback.mapAsync(GPUMapMode.READ);
const result = new Float32Array(readback.getMappedRange().slice(0));
readback.unmap();

const err = await device.popErrorScope();
if (err) console.error('WebGPU validation error:', err.message);`,
      'js'
    )}

    ${quizHtml(
      'webgpu-q1',
      'If a WebGPU compute shader uses @workgroup_size(64) and you need to process 130 elements, what must you pass to dispatchWorkgroups() and check inside the shader?',
      [
        'Dispatch 2 workgroups; extra elements automatically run on the CPU',
        'Dispatch 3 workgroups (192 threads) and return early when global_invocation_id.x >= 130',
        'Dispatch 130 workgroups of 1 thread each',
        'Pad the array to 1,024 elements or WebGPU refuses to compile',
      ],
      1,
      'ceil(130 / 64) = 3 workgroups, launching 192 threads. The final 62 tail threads must guard against out-of-bounds access with an early return.'
    )}

    <div class="prose">
      <h2 class="section-heading">11.4 Tiled Shared Memory, Bind Group Tiers &amp; GPU-Driven Rendering</h2>
      <ul>
        <li><strong>Why <code>workgroupBarrier()</code> Makes Matrix Multiply 16× Faster:</strong> Naive matmul reads global VRAM on every multiply-add. Tiling loads a <code>16×16</code> patch of matrices <code>A</code> and <code>B</code> into ultra-fast on-chip SRAM (<code>var&lt;workgroup&gt; tileA</code>), calls <strong><code>workgroupBarrier()</code></strong> so every thread waits until the tile finishes loading, computes 16 multiply-adds from SRAM, and repeats—slashing DRAM bandwidth by <strong>16×</strong>!</li>
        <li><strong>Bind Group Update Frequency:</strong> Organize resources by how often they change: <code>@group(0)</code> = per-frame globals (camera, time, lights), <code>@group(1)</code> = per-material (textures, samplers), <code>@group(2)</code> = per-object transforms. Rebinding only the dirty group avoids rebuilding descriptor tables every draw.</li>
        <li><strong>GPU-Driven Rendering (<code>drawIndirect</code>):</strong> A compute shader tests 100,000 objects against the camera frustum, compacts visible objects into a storage buffer, and writes the exact vertex/instance counts directly into an <strong>indirect draw buffer</strong>—zero CPU round-trip!</li>
        <li><strong>Sub-Microsecond Profiling:</strong> Request the optional <code>'timestamp-query'</code> feature to ask the GPU hardware clock exactly how many nanoseconds each compute or render pass took—JavaScript <code>performance.now()</code> only measures command <em>submission</em>, not GPU execution!</li>
      </ul>
    </div>

    ${codeWell(
      'WGSL Workgroup Shared-Memory Barrier Pattern',
      `var<workgroup> tileA: array<f32, 256>; // 16x16 fast on-chip SRAM

@compute @workgroup_size(16, 16)
fn main(@builtin(local_invocation_id) lid: vec3<u32>) {
  let idx = lid.y * 16u + lid.x;
  tileA[idx] = loadFromGlobalA(lid);
  workgroupBarrier(); // ALL 256 threads wait here before reading neighbors!
  let sum = computeFromTile(lid);
  storeToGlobalC(lid, sum);
}`,
      'rust'
    )}
  `;
}

export function mount(container, cleanup) {
  const badge = container.querySelector('#wgpu-support-badge');
  if (badge) {
    if ('gpu' in navigator) {
      badge.textContent = 'navigator.gpu available';
      badge.style.color = 'var(--accent-teal)';
    } else {
      badge.textContent = 'Canvas sim (no WebGPU in env)';
      badge.style.color = 'var(--ink-muted)';
    }
  }

  // --- Lab 11A: Workgroup Dispatch Grid ---
  const gCanvas = container.querySelector('#wgpu-grid-canvas');
  function drawGrid() {
    const N = Number(container.querySelector('#wgpu-n').value);
    const wg = Number(container.querySelector('#wgpu-wg').value);
    const groups = Math.ceil(N / wg);
    const total = groups * wg;
    const tail = total - N;

    container.querySelector('#wgpu-n-lbl').textContent = N;
    container.querySelector('#wgpu-wg-lbl').textContent = wg;
    container.querySelector('#wgpu-disp-val').textContent = groups;
    container.querySelector('#wgpu-tot-val').textContent = total;
    container.querySelector('#wgpu-tail-val').textContent = `${tail} idle`;

    const { ctx, w, h } = fitCanvas(gCanvas, 680, 185);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    const padX = 16;
    const usableW = w - padX * 2;
    const gap = 8;
    const groupW = (usableW - gap * (groups - 1)) / Math.max(1, groups);

    let idx = 0;
    for (let g = 0; g < groups; g++) {
      const gx = padX + g * (groupW + gap);
      ctx.strokeStyle = '#333842';
      ctx.strokeRect(gx, 28, groupW, h - 46);
      ctx.fillStyle = '#9b9589';
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillText(`WG #${g}`, gx + 4, 20);

      const cols = Math.max(4, Math.min(8, Math.ceil(Math.sqrt(wg * (groupW / 120)))));
      const rows = Math.ceil(wg / cols);
      const cw = (groupW - 8) / cols;
      const ch = (h - 56) / rows;
      for (let t = 0; t < wg; t++) {
        const cx = gx + 4 + (t % cols) * cw;
        const cy = 33 + Math.floor(t / cols) * ch;
        const active = idx < N;
        ctx.fillStyle = active ? '#2b8a74' : '#b84a27';
        ctx.fillRect(cx + 0.5, cy + 0.5, Math.max(1.5, cw - 1.5), Math.max(1.5, ch - 1.5));
        idx++;
      }
    }
  }

  container.querySelector('#wgpu-n').addEventListener('input', drawGrid);
  container.querySelector('#wgpu-wg').addEventListener('change', drawGrid);
  drawGrid();

  // --- Lab 11B: Flow-Field Particle Compute Sim ---
  const pCanvas = container.querySelector('#wgpu-part-canvas');
  const PW = 680, PH = 250;
  let forceMode = 'curl';
  let pCount = 1600;
  let trail = 0.9;
  let pointer = { x: PW * 0.5, y: PH * 0.5, active: false };
  let alive = true;
  let rafId = 0;

  const MAX_P = 3200;
  const px = new Float32Array(MAX_P);
  const py = new Float32Array(MAX_P);
  const vx = new Float32Array(MAX_P);
  const vy = new Float32Array(MAX_P);
  for (let i = 0; i < MAX_P; i++) {
    px[i] = Math.random() * PW;
    py[i] = Math.random() * PH;
  }

  function updatePtr(e) {
    const r = pCanvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pointer.x = ((e.clientX - r.left) / r.width) * PW;
    pointer.y = ((e.clientY - r.top) / r.height) * PH;
  }
  pCanvas.addEventListener('pointerdown', (e) => {
    pointer.active = true;
    try { pCanvas.setPointerCapture(e.pointerId); } catch {}
    updatePtr(e);
    e.preventDefault();
  });
  pCanvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || pointer.active) updatePtr(e);
  });
  const endPtr = (e) => {
    pointer.active = false;
    try { pCanvas.releasePointerCapture(e.pointerId); } catch {}
  };
  pCanvas.addEventListener('pointerup', endPtr);
  pCanvas.addEventListener('pointercancel', endPtr);

  container.querySelectorAll('#wgpu-force-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#wgpu-force-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      forceMode = btn.dataset.force;
    });
  });
  container.querySelector('#wgpu-pcount').addEventListener('input', (e) => {
    pCount = Number(e.target.value);
    container.querySelector('#wgpu-pcount-lbl').textContent = pCount.toLocaleString();
  });
  container.querySelector('#wgpu-trail').addEventListener('input', (e) => {
    trail = Number(e.target.value);
    container.querySelector('#wgpu-trail-lbl').textContent = trail.toFixed(2);
  });

  const pCtx = pCanvas.getContext('2d');
  pCtx.fillStyle = '#111316';
  pCtx.fillRect(0, 0, PW, PH);

  let lastNow = performance.now();

  function tick(now) {
    if (!alive) return;
    const dtSec = Math.min(Math.max((now - lastNow) * 0.001, 0.001), 0.05);
    lastNow = now;
    const dtScale = dtSec * 60; // identical visual speed on 60 Hz, 120 Hz, and 144 Hz
    const t = now * 0.0005;
    const fadeAlpha = 1 - Math.pow(trail, dtScale);
    pCtx.fillStyle = `rgba(17, 19, 22, ${fadeAlpha.toFixed(3)})`;
    pCtx.fillRect(0, 0, PW, PH);

    const damp = Math.pow(0.96, dtScale);
    for (let i = 0; i < pCount; i++) {
      let x = px[i], y = py[i], ax = 0, ay = 0;
      const nx = x * 0.011, ny = y * 0.011;
      ax = Math.sin(ny * 2.1 + t) * 0.14;
      ay = Math.cos(nx * 2.1 - t * 0.8) * 0.14;

      const dx = pointer.x - x;
      const dy = pointer.y - y;
      const d2 = dx * dx + dy * dy + 220;
      if (forceMode === 'attract') {
        ax += (dx / d2) * 140;
        ay += (dy / d2) * 140;
      } else if (forceMode === 'repel') {
        ax -= (dx / d2) * 180;
        ay -= (dy / d2) * 180;
      } else if (pointer.active) {
        ax += (-dy / d2) * 160;
        ay += (dx / d2) * 160;
      }

      vx[i] = (vx[i] + ax * dtScale) * damp;
      vy[i] = (vy[i] + ay * dtScale) * damp;
      x += vx[i] * dtScale;
      y += vy[i] * dtScale;
      if (x < 0) x += PW; else if (x >= PW) x -= PW;
      if (y < 0) y += PH; else if (y >= PH) y -= PH;
      px[i] = x; py[i] = y;

      const speed = Math.abs(vx[i]) + Math.abs(vy[i]);
      pCtx.fillStyle = speed > 3.2 ? '#e07a5f' : speed > 1.8 ? '#6da8c9' : '#4fb096';
      pCtx.fillRect(x, y, 2, 2);
    }
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
