import { codeWell, deepDive, fitCanvas, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'ai',
  num: '15',
  title: 'In-Browser AI: WebGPU & WebNN',
  subtitle: 'Quantization, matmul tiling, KV-cache math & NPU runtimes',
  readTime: '16 min',
  cardDesc:
    'See how LLMs and vision models run 100% locally in a browser tab: memory-bandwidth bottlenecks, FP32/FP16/INT4 quantization error, KV-cache VRAM sizing, WebGPU compute vs. WebNN NPUs.',
  labsCount: '2 Interactive Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 15</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">16 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">WebGPU · ONNX · WebNN</span>
    </div>
    <h1 class="chapter-title">In-Browser AI: WebGPU LLMs, ONNX &amp; WebNN</h1>
    <p class="chapter-lead">
      Running a 3-billion-parameter language model inside a browser tab with zero server calls feels like magic—until you do the byte math. Inference isn't compute-bound; it's a <strong>memory-bandwidth race</strong> solved by aggressive quantization and tiled GPU compute shaders.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll learn</div>
      <ul>
        <li>Why token generation is <strong>memory-bandwidth bound</strong> (reading the whole model from VRAM for every single token!).</li>
        <li><strong>Quantization (FP32 → FP16 → INT8 → INT4):</strong> exact scale/zero-point math and why 4-bit weights stay surprisingly accurate.</li>
        <li>How the <strong>KV Cache</strong> grows linearly with context length—and how to calculate exact GPU VRAM before crashing the tab.</li>
        <li><strong>WebGPU Compute</strong> (custom WGSL kernels, works everywhere) vs. <strong>WebNN</strong> (delegating straight to OS NPUs / CoreML / DirectML).</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">15.0 First Principles: Why Every Token Reads Gigabytes</h2>
      <p>
        Generating a single new token in an autoregressive Transformer passes 1 vector through 32+ layers of giant weight matrices. For a <strong>7B model in FP16</strong> (14&nbsp;GB of weights), producing 10 tokens/sec requires streaming <strong>140&nbsp;GB/sec</strong> out of memory—even though the GPU's ALUs sit mostly idle waiting for bytes!
      </p>
      <p>
        That's why <strong>4-bit quantization (INT4 / Q4_K)</strong> quadruples token speed: reading 3.5&nbsp;GB instead of 14&nbsp;GB cuts memory traffic 4× while keeping model quality remarkably intact.
      </p>

      <div class="formula-block">
        <span>KV_bytes = 2 × L × n_kv_heads × d_head × seq_len × bytes_per_elem</span>
        <span class="formula-note">2 = Key + Value tensors per layer</span>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 15A · Live Precision Sandbox</span>
          <span class="lab-title">Quantization Bit-Depth &amp; Signal Error Visualizer</span>
        </div>
        <div class="seg-group" id="ai-quant-bits">
          <button class="seg-btn active" data-bits="8">INT8 (256 lvls)</button>
          <button class="seg-btn" data-bits="4">INT4 (16 lvls)</button>
          <button class="seg-btn" data-bits="2">INT2 (4 lvls)</button>
          <button class="seg-btn" data-bits="1">1-Bit (Binary)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="ai-quant-canvas" width="760" height="220"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Bit Width</div><div class="metric-value blue" id="ai-q-bits">8-bit</div></div>
          <div class="metric-box"><div class="metric-label">Compression vs FP32</div><div class="metric-value teal" id="ai-q-comp">4.0×</div></div>
          <div class="metric-box"><div class="metric-label">Mean Abs Error (MAE)</div><div class="metric-value ochre" id="ai-q-mae">—</div></div>
          <div class="metric-box"><div class="metric-label">SNR (Signal-to-Noise)</div><div class="metric-value" id="ai-q-snr">—</div></div>
        </div>
        <div class="lab-caption">Left: smooth FP32 weight wave &amp; gradient field. Right: quantized reconstruction after <code>round(w / scale) * scale</code>. Notice how <strong>INT4</strong> preserves the overall structure cleanly while <strong>1–2 bit</strong> introduces visible staircase error (unless paired with group scales &amp; QAT!).</div>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 15B · Interactive VRAM Estimator</span>
          <span class="lab-title">Local Browser LLM Memory &amp; KV-Cache Calculator</span>
        </div>
      </div>
      <div class="lab-body">
        <div class="controls-grid" style="margin-top:0;padding-top:0;border-top:none">
          <label class="control-item">
            <div class="control-label"><span>Model Size (Params)</span><span id="ai-params-lbl">3.0 B</span></div>
            <input type="range" id="ai-params" min="0.5" max="14" step="0.5" value="3">
          </label>
          <label class="control-item">
            <div class="control-label"><span>Weight Precision</span></div>
            <select class="lab-select" id="ai-prec">
              <option value="4">FP32 (4 bytes)</option>
              <option value="2">FP16 (2 bytes)</option>
              <option value="1">INT8 (1 byte)</option>
              <option value="0.56" selected>INT4 + scales (~0.56 B)</option>
            </select>
          </label>
          <label class="control-item">
            <div class="control-label"><span>Context Window (tokens)</span><span id="ai-ctx-lbl">4,096</span></div>
            <input type="range" id="ai-ctx" min="1024" max="32768" step="1024" value="4096">
          </label>
          <label class="control-item">
            <div class="control-label"><span>Memory Bandwidth (GB/s)</span><span id="ai-bw-lbl">100 GB/s</span></div>
            <input type="range" id="ai-bw" min="30" max="400" step="10" value="100">
          </label>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Weight Memory</div><div class="metric-value blue" id="ai-w-gb">—</div></div>
          <div class="metric-box"><div class="metric-label">KV Cache (FP16, GQA)</div><div class="metric-value ochre" id="ai-kv-gb">—</div></div>
          <div class="metric-box"><div class="metric-label">Total GPU VRAM</div><div class="metric-value" id="ai-tot-gb">—</div></div>
          <div class="metric-box"><div class="metric-label">Theoretical Peak Tok/s</div><div class="metric-value teal" id="ai-tps">—</div></div>
        </div>
        <div class="lab-caption" id="ai-fit-note"></div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">15.1 Execution Stack: WebGPU vs. WebNN &amp; Caching Models</h2>
      <ul>
        <li><strong>Always Run Inside a Worker + Cache in OPFS/Cache API:</strong> Loading 2&nbsp;GB of weights on the main thread freezes the tab and re-downloading on every visit kills UX. Stream weights via <code>fetch()</code> chunks straight into the <strong>Cache API or OPFS</strong> (Ch 14).</li>
        <li><strong>WebGPU Compute Tiling:</strong> Naive matrix multiply fetches elements from global VRAM repeatedly. High-speed kernels (WebLLM, Transformers.js v3) load <strong>16×16 tiles into <code>var&lt;workgroup&gt;</code> shared memory</strong> and use subgroup ops (<code>subgroupShuffle</code>) + fused dequantization (unpacking INT4 right inside registers!).</li>
        <li><strong>WebNN (Direct to NPU):</strong> Instead of manually writing WGSL shaders, WebNN submits a high-level operator graph (<code>conv2d</code>, <code>matmul</code>, <code>softmax</code>) straight to Windows DirectML, macOS CoreML / ANE, or Linux OpenVINO—burning far less battery for always-on audio/vision models!</li>
      </ul>
    </div>

    ${codeWell(
      'Symmetric block-wise INT4 weight dequantization inside a compute loop',
      `// Pack two 4-bit signed weights [-8..7] inside one byte (u8) + 1 FP16 scale per 32 weights
function dequantizePair(packedByte, scale) {
  const lo = ((packedByte & 0x0f) << 28) >> 28; // sign-extend low nibble
  const hi = ((packedByte >> 4) << 28) >> 28;   // sign-extend high nibble
  return [lo * scale, hi * scale];
}`,
      'js'
    )}

    ${quizHtml(
      'ai-q1',
      'Why does INT4 quantization speed up autoregressive LLM token generation so dramatically in WebGPU?',
      [
        'INT4 models skip the attention layers entirely',
        'Token decoding is memory-bandwidth bound, and INT4 cuts the bytes streamed from VRAM per token by ~4× vs FP16',
        'Browsers run INT4 code directly inside CSS',
        'Quantization increases the KV cache size',
      ],
      1,
      'Because every generated token streams the entire weight matrix from GPU memory, shrinking weights from 16 bits to 4 bits slashes memory traffic ~4×.'
    )}
  `;
}

export function mount(container, cleanup) {
  const canvas = container.querySelector('#ai-quant-canvas');
  const W = 760, H = 220;

  function drawQuant(bits) {
    const { ctx } = fitCanvas(canvas, W, H);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, W, H);

    const levels = bits === 1 ? 2 : 1 << bits;
    const halfW = W / 2;

    // Labels
    ctx.fillStyle = '#9b9589';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText('ORIGINAL (FP32 continuous)', 18, 22);
    ctx.fillText(`QUANTIZED (${bits}-bit · ${levels} discrete levels)`, halfW + 18, 22);

    // Draw smooth vs quantized wave & heatmap
    let absErrSum = 0, sigSqSum = 0, errSqSum = 0;
    const samples = 180;

    // Center divider
    ctx.strokeStyle = '#2b2f36';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(halfW, 0); ctx.lineTo(halfW, H); ctx.stroke();

    const quantize = (v) => {
      // v in [-1, 1]
      if (bits === 1) return v >= 0 ? 0.6 : -0.6;
      const step = 2 / (levels - 1);
      return Math.round((v + 1) / step) * step - 1;
    };

    // Original curve (left)
    ctx.strokeStyle = '#6eafd2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const v = Math.sin(t * Math.PI * 3.5) * 0.62 + Math.cos(t * Math.PI * 9) * 0.25;
      const x = 18 + t * (halfW - 36);
      const y = 96 - v * 50;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Quantized curve (right) + error calculation
    ctx.strokeStyle = 'rgba(110,175,210,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const v = Math.sin(t * Math.PI * 3.5) * 0.62 + Math.cos(t * Math.PI * 9) * 0.25;
      const x = halfW + 18 + t * (halfW - 36);
      const y = 96 - v * 50;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#e0724c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const v = Math.sin(t * Math.PI * 3.5) * 0.62 + Math.cos(t * Math.PI * 9) * 0.25;
      const q = quantize(v);
      const err = v - q;
      absErrSum += Math.abs(err);
      sigSqSum += v * v;
      errSqSum += err * err;
      const x = halfW + 18 + t * (halfW - 36);
      const y = 96 - q * 50;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Weight gradient strip (bottom)
    for (let x = 0; x < halfW - 36; x++) {
      const t = x / (halfW - 36);
      const v = Math.sin(t * Math.PI * 2.2);
      const q = quantize(v);
      const c1 = Math.round((v * 0.5 + 0.5) * 255);
      const c2 = Math.round((q * 0.5 + 0.5) * 255);
      ctx.fillStyle = `rgb(${c1}, ${Math.round(c1 * 0.85)}, ${Math.round(255 - c1 * 0.5)})`;
      ctx.fillRect(18 + x, 165, 1, 34);
      ctx.fillStyle = `rgb(${c2}, ${Math.round(c2 * 0.85)}, ${Math.round(255 - c2 * 0.5)})`;
      ctx.fillRect(halfW + 18 + x, 165, 1, 34);
    }

    const mae = absErrSum / (samples + 1);
    const snr = 10 * Math.log10(sigSqSum / Math.max(errSqSum, 1e-6));
    container.querySelector('#ai-q-bits').textContent = `${bits}-bit`;
    container.querySelector('#ai-q-comp').textContent = `${(32 / bits).toFixed(1)}×`;
    container.querySelector('#ai-q-mae').textContent = mae.toFixed(3);
    container.querySelector('#ai-q-snr').textContent = `${snr.toFixed(1)} dB`;
  }

  container.querySelectorAll('#ai-quant-bits .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#ai-quant-bits .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      drawQuant(Number(btn.dataset.bits));
    });
  });
  drawQuant(8);

  // --- Lab 15B: VRAM & KV-Cache Calculator ---
  const paramsEl = container.querySelector('#ai-params');
  const precEl = container.querySelector('#ai-prec');
  const ctxEl = container.querySelector('#ai-ctx');
  const bwEl = container.querySelector('#ai-bw');

  function updateVram() {
    const p = Number(paramsEl.value);
    const bpe = Number(precEl.value);
    const ctxLen = Number(ctxEl.value);
    const bw = Number(bwEl.value);

    const weightsGB = p * bpe;
    // Approximate modern GQA KV cache (~32 layers scaled by sqrt(p/7), 8 kv heads * 128 dim * 2 * 2B)
    const layers = Math.round(20 + p * 2.2);
    const kvBytesPerTok = 2 * layers * 8 * 128 * 2;
    const kvGB = (kvBytesPerTok * ctxLen) / (1024 ** 3);
    const totalGB = weightsGB + kvGB + 0.35; // + runtime activations overhead
    const tps = bw / Math.max(weightsGB, 0.25);

    container.querySelector('#ai-params-lbl').textContent = `${p.toFixed(1)} B`;
    container.querySelector('#ai-ctx-lbl').textContent = ctxLen.toLocaleString();
    container.querySelector('#ai-bw-lbl').textContent = `${bw} GB/s`;
    container.querySelector('#ai-w-gb').textContent = `${weightsGB.toFixed(2)} GB`;
    container.querySelector('#ai-kv-gb').textContent = `${kvGB.toFixed(2)} GB`;
    const totEl = container.querySelector('#ai-tot-gb');
    totEl.textContent = `${totalGB.toFixed(2)} GB`;
    totEl.className = totalGB <= 4 ? 'metric-value teal' : totalGB <= 8 ? 'metric-value ochre' : 'metric-value warn';
    container.querySelector('#ai-tps').textContent = `~${Math.min(tps, 250).toFixed(0)} tok/s`;

    container.querySelector('#ai-fit-note').innerHTML = totalGB <= 4
      ? 'Fits comfortably in most laptops and high-end phones via WebGPU!'
      : totalGB <= 8
        ? 'Needs a desktop GPU or Apple Silicon Mac (8–16 GB unified memory). Mobile tabs may OOM.'
        : 'Exceeds typical single-tab browser WebGPU buffer limits—consider smaller params or INT4 quantization.';
  }

  [paramsEl, precEl, ctxEl, bwEl].forEach((el) => el.addEventListener('input', updateVram));
  updateVram();

  cleanup.add(() => {});
}
