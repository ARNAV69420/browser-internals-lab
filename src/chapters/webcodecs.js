import { codeWell, deepDive, fitCanvas, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'webcodecs',
  num: '14',
  title: 'WebCodecs & Media Pipelines',
  subtitle: 'Chroma subsampling, I/P/B frames, GOPs & zero-copy GPU video',
  readTime: '15 min',
  cardDesc:
    'Learn how browsers decode 4K60 video at low power: YCbCr chroma subsampling (4:4:4 vs 4:2:0), MP4 moov/mdat containers, I/P/B GOP dependencies, and zero-copy VideoFrame → WebGPU upload.',
  labsCount: '2 Interactive Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 14</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">15 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">H.264 · AV1 · VideoFrame</span>
    </div>
    <h1 class="chapter-title">WebCodecs &amp; Media Pipelines</h1>
    <p class="chapter-lead">
      A raw 4K 60&nbsp;fps RGB video stream takes <strong>1.5&nbsp;GB per second</strong>—more than 10× your Wi-Fi! Modern codecs shrink that 100× by exploiting human vision and time redundancy, and <strong>WebCodecs</strong> hands you direct access to those hardware decoders.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll learn</div>
      <ul>
        <li>Why video stores <strong>YCbCr</strong> instead of RGB—and how <strong>4:2:0 chroma subsampling</strong> cuts raw size in half almost invisibly.</li>
        <li><strong>GOP (Group of Pictures):</strong> why seeking lands on an <strong>I-frame</strong> and replays <strong>P/B-frames</strong>.</li>
        <li>Container vs. Codec: MP4's <code>moov</code> index atom vs. <code>mdat</code> compressed chunks (and why "faststart" matters!).</li>
        <li>Zero-copy <strong><code>VideoFrame</code></strong> upload into Canvas, WebGL, and WebGPU—plus why forgetting <code>frame.close()</code> leaks VRAM fast!</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">14.0 First Principles: Why Video Compression Throws Away Color First</h2>
      <p>
        Your retina packs roughly <strong>120 million rods</strong> (brightness / <em>luminance</em>) and only <strong>6 million cones</strong> (color / <em>chrominance</em>). Video codecs exploit that biology by converting RGB into <strong>YCbCr</strong>: <strong>Y</strong> carries sharp brightness detail, while <strong>Cb / Cr</strong> carry blue/red color differences.
      </p>
      <p>
        In <strong>4:2:0 chroma subsampling</strong> (used by almost every MP4, YouTube stream, and Zoom call), brightness <code>Y</code> keeps full resolution, while each <strong>2×2 block of 4 pixels</strong> shares just one <code>Cb</code> and one <code>Cr</code> sample. Raw payload drops from <strong>12 bytes → 6 bytes</strong> per 4 pixels (<strong>50% savings</strong>) before DCT/entropy coding even starts—except sharp colored text on colored backgrounds gets visibly fringed!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 14A · Live Subsampling Visualizer</span>
          <span class="lab-title">4:4:4 vs. 4:2:2 vs. 4:2:0 Chroma Subsampling</span>
        </div>
        <div class="seg-group" id="vc-chroma-mode">
          <button class="seg-btn active" data-mode="444">4:4:4 (Sharp)</button>
          <button class="seg-btn" data-mode="422">4:2:2 (Broadcast)</button>
          <button class="seg-btn" data-mode="420">4:2:0 (Web/H.264)</button>
          <button class="seg-btn" data-mode="420x">Extreme 4×4 Demo</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="vc-chroma-canvas" width="760" height="240"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Y (Luma) Resolution</div><div class="metric-value teal">100%</div></div>
          <div class="metric-box"><div class="metric-label">Cb/Cr (Chroma) Res</div><div class="metric-value blue" id="vc-chroma-res">100%</div></div>
          <div class="metric-box"><div class="metric-label">Bits / Pixel (raw)</div><div class="metric-value" id="vc-bpp">24 bpp</div></div>
          <div class="metric-box"><div class="metric-label">Data Saved</div><div class="metric-value ochre" id="vc-saved">0%</div></div>
        </div>
        <div class="lab-caption">Look closely at the bright red/cyan fine lines and thin text on dark saturated backgrounds in <strong>Extreme 4×4</strong> vs <strong>4:4:4</strong>: luminance edges stay crisp while chroma smears into blocks!</div>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 14B · GOP Dependency Scrubber</span>
          <span class="lab-title">I-Frames, P-Frames &amp; B-Frames (Seeking Cost)</span>
        </div>
        <span style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-muted)">Click any frame below</span>
      </div>
      <div class="lab-body">
        <div id="vc-gop-strip" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(56px,1fr));gap:0.45rem;margin-bottom:0.9rem"></div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Selected Frame</div><div class="metric-value blue" id="vc-sel-frame">Frame 0 (I)</div></div>
          <div class="metric-box"><div class="metric-label">Frames Decoded to Seek</div><div class="metric-value" id="vc-decode-cnt">1</div></div>
          <div class="metric-box"><div class="metric-label">References Needed</div><div class="metric-value ochre" id="vc-refs">None (self-contained)</div></div>
        </div>
        <div class="lab-caption" id="vc-gop-note"></div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">14.1 Containers, Faststart &amp; Hardware Decode</h2>
      <ul>
        <li><strong>Container ≠ Codec:</strong> <code>.mp4</code>, <code>.webm</code>, and <code>.mkv</code> are just zip-like boxes holding audio + video tracks, timestamps, and metadata. Inside sits the actual compressed bitstream (<strong>H.264, HEVC, VP9, AV1</strong>).</li>
        <li><strong>MP4 <code>moov</code> Atom ("Faststart"):</strong> The <code>moov</code> table indexes every frame offset and timestamp. If your encoder puts <code>moov</code> at the <em>end</em> of a 500&nbsp;MB file, progressive streaming stalls until the browser issues extra HTTP Range requests. Always pass <code>-movflags +faststart</code> in FFmpeg!</li>
        <li><strong>Why WebCodecs Beats <code>&lt;video&gt;</code> for Editors &amp; Games:</strong> <code>VideoDecoder</code> exposes exact frame-by-frame timestamps, zero hidden buffering heuristics, and direct GPU <code>VideoFrame</code> handles that WebGPU can sample via <code>importExternalTexture()</code> with <strong>zero CPU readback</strong>.</li>
        <li><strong>HDR &amp; Color Spaces:</strong> Modern displays use Rec.2020/P3 gamuts and PQ/HLG transfer curves. Mixing sRGB textures with linear or HDR video without honoring <code>colorSpace</code> washes out highlights or clips skin tones.</li>
      </ul>
    </div>

    ${codeWell(
      'WebCodecs VideoDecoder inside a Worker (always call frame.close()!)',
      `const decoder = new VideoDecoder({
  output(frame) {
    // Zero-copy upload to Canvas/WebGL/WebGPU, then IMMEDIATELY release GPU memory!
    ctx.drawImage(frame, 0, 0);
    frame.close(); // skipping this exhausts the hardware decoder pool in <2 seconds!
  },
  error: (err) => console.error('Decode error:', err),
});

decoder.configure({
  codec: 'avc1.640028',            // H.264 High Profile Level 4.0
  hardwareAcceleration: 'prefer-hardware',
});
// Feed EncodedVideoChunk objects demuxed from MP4 / WebM / WebTransport`,
      'js'
    )}

    ${quizHtml(
      'webcodecs-q1',
      'What happens in a WebCodecs pipeline if you forget to call frame.close() after drawing each decoded VideoFrame?',
      [
        'Frames play backwards automatically',
        'Hardware decoder surface buffers stay pinned in VRAM and decoding quickly stalls or crashes',
        'The video silently drops from 4K to 720p',
        'JavaScript garbage collection frees VRAM synchronously every frame',
      ],
      1,
      'VideoFrames wrap finite hardware-decoder textures/surfaces. Always call frame.close() deterministically instead of waiting for GC.'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 14A: Chroma Subsampling ---
  const canvas = container.querySelector('#vc-chroma-canvas');
  const W = 760, H = 240;

  function rgbToYcbcr(r, g, b) {
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    return [y, cb, cr];
  }
  function ycbcrToRgb(y, cb, cr) {
    const r = y + 1.402 * (cr - 128);
    const g = y - 0.344136 * (cb - 128) - 0.714136 * (cr - 128);
    const b = y + 1.772 * (cb - 128);
    return [
      Math.max(0, Math.min(255, Math.round(r))),
      Math.max(0, Math.min(255, Math.round(g))),
      Math.max(0, Math.min(255, Math.round(b))),
    ];
  }

  // Render crisp test chart onto offscreen canvas once
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = W; srcCanvas.height = H;
  const sctx = srcCanvas.getContext('2d');
  sctx.fillStyle = '#0f2d45';
  sctx.fillRect(0, 0, W, H);

  // Diagonal pure-red / pure-cyan stripes (worst case for chroma subsampling!)
  for (let i = 0; i < 16; i++) {
    sctx.fillStyle = i % 2 === 0 ? '#e62222' : '#00e5ff';
    sctx.fillRect(24 + i * 10, 26, 5, 110);
  }
  // Color bars
  const bars = ['#ff2e2e', '#00e676', '#2979ff', '#ffea00', '#ff00e5', '#00e5ff'];
  bars.forEach((col, i) => {
    sctx.fillStyle = col;
    sctx.fillRect(210 + i * 40, 26, 40, 110);
  });
  // Crisp red text on blue (infamous 4:2:0 nightmare)
  sctx.fillStyle = '#0022aa';
  sctx.fillRect(475, 26, 260, 110);
  sctx.fillStyle = '#ff2233';
  sctx.font = 'bold 26px "IBM Plex Sans", sans-serif';
  sctx.fillText('CHROMA 4:2:0', 494, 72);
  sctx.fillStyle = '#22ff66';
  sctx.font = 'bold 14px "JetBrains Mono", monospace';
  sctx.fillText('Thin 1px colored text', 494, 108);

  // Smooth natural gradient strip on bottom (where 4:2:0 shines!)
  const grad = sctx.createLinearGradient(24, 0, W - 24, 0);
  grad.addColorStop(0, '#182436');
  grad.addColorStop(0.5, '#c48358');
  grad.addColorStop(1, '#f4ebd0');
  sctx.fillStyle = grad;
  sctx.fillRect(24, 158, W - 48, 56);
  sctx.fillStyle = '#181715';
  sctx.font = 'bold 13px "JetBrains Mono", monospace';
  sctx.fillText('Natural smooth gradient: 4:2:0 looks virtually identical to 4:4:4', 44, 191);

  const srcData = sctx.getImageData(0, 0, W, H).data;

  function renderSubsample(mode) {
    const { ctx } = fitCanvas(canvas, W, H);
    const out = ctx.createImageData(W, H);
    const d = out.data;

    let bx = 1, by = 1;
    let res = '100%', bpp = '24 bpp', saved = '0%';
    if (mode === '422') { bx = 2; by = 1; res = '50% (W/2 × H)'; bpp = '16 bpp'; saved = '33%'; }
    if (mode === '420') { bx = 2; by = 2; res = '25% (W/2 × H/2)'; bpp = '12 bpp'; saved = '50%'; }
    if (mode === '420x') { bx = 4; by = 4; res = '6.25% (exaggerated)'; bpp = '9 bpp'; saved = '62%'; }

    const yBuf = new Float32Array(W * H);
    const cbBuf = new Float32Array(W * H);
    const crBuf = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const o = i * 4;
      const [y, cb, cr] = rgbToYcbcr(srcData[o], srcData[o + 1], srcData[o + 2]);
      yBuf[i] = y; cbBuf[i] = cb; crBuf[i] = cr;
    }

    for (let y = 0; y < H; y += by) {
      for (let x = 0; x < W; x += bx) {
        let cbSum = 0, crSum = 0, cnt = 0;
        for (let dy = 0; dy < by && y + dy < H; dy++) {
          for (let dx = 0; dx < bx && x + dx < W; dx++) {
            const idx = (y + dy) * W + (x + dx);
            cbSum += cbBuf[idx]; crSum += crBuf[idx]; cnt++;
          }
        }
        const cbAvg = cbSum / cnt;
        const crAvg = crSum / cnt;
        for (let dy = 0; dy < by && y + dy < H; dy++) {
          for (let dx = 0; dx < bx && x + dx < W; dx++) {
            const idx = (y + dy) * W + (x + dx);
            const [r, g, b] = ycbcrToRgb(yBuf[idx], cbAvg, crAvg);
            const o = idx * 4;
            d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
          }
        }
      }
    }
    const tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = H;
    tmp.getContext('2d').putImageData(out, 0, 0);
    ctx.drawImage(tmp, 0, 0);

    container.querySelector('#vc-chroma-res').textContent = res;
    container.querySelector('#vc-bpp').textContent = bpp;
    container.querySelector('#vc-saved').textContent = saved;
  }

  container.querySelectorAll('#vc-chroma-mode .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#vc-chroma-mode .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderSubsample(btn.dataset.mode);
    });
  });
  renderSubsample('444');

  // --- Lab 14B: GOP Scrubber ---
  const gop = [
    { idx: 0, type: 'I', deps: [] },
    { idx: 1, type: 'B', deps: [0, 3] },
    { idx: 2, type: 'B', deps: [0, 3] },
    { idx: 3, type: 'P', deps: [0] },
    { idx: 4, type: 'B', deps: [3, 6] },
    { idx: 5, type: 'B', deps: [3, 6] },
    { idx: 6, type: 'P', deps: [3] },
    { idx: 7, type: 'B', deps: [6, 9] },
    { idx: 8, type: 'B', deps: [6, 9] },
    { idx: 9, type: 'P', deps: [6] },
    { idx: 10, type: 'I', deps: [] },
  ];

  let selected = 0;
  function collectDeps(i, set = new Set()) {
    if (set.has(i)) return set;
    set.add(i);
    for (const d of gop[i].deps) collectDeps(d, set);
    return set;
  }

  const strip = container.querySelector('#vc-gop-strip');
  function renderGop() {
    const needed = collectDeps(selected);
    const colors = { I: '#1f6e5c', P: '#1b4d6b', B: '#9a6510' };
    strip.innerHTML = gop
      .map((f) => {
        const isSel = f.idx === selected;
        const isDep = needed.has(f.idx) && !isSel;
        const bg = isSel ? colors[f.type] : isDep ? 'var(--accent-vermilion-soft)' : 'var(--bg-page)';
        const bd = isSel ? colors[f.type] : isDep ? 'var(--accent-vermilion)' : 'var(--border)';
        const fg = isSel ? '#fff' : 'var(--ink-primary)';
        return `<button data-fi="${f.idx}" style="padding:0.55rem 0.25rem;border-radius:6px;border:2px solid ${bd};background:${bg};color:${fg};cursor:pointer;font-family:var(--font-mono);text-align:center">
          <div style="font-size:0.95rem;font-weight:700">${f.type}</div>
          <div style="font-size:0.68rem;opacity:0.85">#${f.idx}</div>
        </button>`;
      })
      .join('');
    strip.querySelectorAll('[data-fi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selected = Number(btn.dataset.fi);
        renderGop();
      });
    });

    const f = gop[selected];
    const sorted = [...needed].sort((a, b) => a - b);
    container.querySelector('#vc-sel-frame').textContent = `Frame #${f.idx} (${f.type})`;
    container.querySelector('#vc-decode-cnt').textContent = `${needed.size} frame${needed.size === 1 ? '' : 's'}`;
    container.querySelector('#vc-refs').textContent = f.deps.length ? f.deps.map((d) => `#${d} (${gop[d].type})`).join(', ') : 'None (keyframe)';
    container.querySelector('#vc-gop-note').innerHTML = f.type === 'I'
      ? `<strong>Keyframe (Intra-coded):</strong> Self-contained like a JPEG. Seeking here decodes only 1 frame!`
      : `To display <strong>Frame #${f.idx}</strong>, the decoder must first decode: <code>${sorted.map((i) => `#${i}(${gop[i].type})`).join(' → ')}</code>.`;
  }
  renderGop();

  cleanup.add(() => {});
}
