import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'canvas',
  num: '06',
  title: 'Canvas 2D & Pixel Pipelines',
  subtitle: 'Affine matrices, winding rules & convolution kernels',
  cardDesc: 'Explore 2D homogeneous transformation order, Porter-Duff blending, DPR-crisp rasterization, and real-time ImageData convolution filters.',
  readTime: '13 min read',
  labsCount: '3 Live Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 06</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">13 min read</span>
    </div>
    <h1 class="chapter-title">Canvas 2D &amp; Pixel Pipelines</h1>
    <p class="chapter-lead">
      Unlike HTML and SVG—which maintain a persistent scene graph of DOM nodes—the HTML5 Canvas 2D API is an <strong>immediate-mode</strong> rasterizer. Once a stroke or rectangle is painted into the backing bitmap, the browser forgets the shape existed. That trade-off makes drawing tens of thousands of dynamic primitives effortless.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>How 2D affine transforms compose via 3×3 matrix multiplication (and why order changes geometry).</li>
        <li>Self-intersecting polygon fill rules (<code>nonzero</code> vs <code>evenodd</code>) and Porter-Duff compositing math.</li>
        <li>Physical backing stores vs. CSS pixels (<code>devicePixelRatio</code>) and half-pixel crisp line alignment.</li>
        <li>Fast direct pixel manipulation with <code>ImageData</code> convolution kernels (Sobel, Sharpen, Emboss).</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">6.0 Starting from Basics: Pixels, Paint &amp; Immediate Mode</h2>
      <p>
        At the hardware level, your monitor is just a giant rectangular grid of tiny colored dots (<strong>pixels</strong>). Every pixel holds four numbers between <code>0</code> and <code>255</code>: Red, Green, Blue, and Alpha (transparency). So a modest <code>500 × 300</code> canvas is really a flat grid of <code>150,000</code> dots—taking <code>600,000</code> bytes of RAM.
      </p>
      <p>
        There are two fundamentally different ways a browser can draw onto that grid:
      </p>
      <ul>
        <li><strong>Retained mode (HTML / SVG):</strong> You build a tree of objects (<code>&lt;circle&gt;</code>, <code>&lt;div&gt;</code>). The browser remembers every object, checks mouse clicks against them, and automatically repaints whenever you change an attribute. Great for UI and clickable charts—slow when animating 20,000 particles.</li>
        <li><strong>Immediate mode (Canvas 2D):</strong> Like painting onto wet plaster with a brush. Calling <code>ctx.fillRect(10, 10, 50, 50)</code> stamps pixels into the bitmap and <em>immediately forgets the rectangle existed</em>. To animate it moving right, you erase the whole canvas and repaint it at <code>x = 12</code> on the next frame.</li>
      </ul>
      <h3 class="sub-heading">The Save/Restore State Machine</h3>
      <p>
        Even though Canvas forgets shapes, it <em>does</em> remember your current brush settings: fill color, stroke width, blend mode, clip mask, and coordinate transform. Calling <code>ctx.save()</code> pushes a snapshot of those settings onto a stack; <code>ctx.restore()</code> pops it right back—just like putting down a stencil when you finish drawing a wheel.
      </p>

      <h2 class="section-heading">6.1 Affine Transformation Matrices</h2>
      <p>
        Normally, the origin <code>(0, 0)</code> is the top-left corner of the canvas, with <code>+x</code> pointing right and <code>+y</code> pointing <strong>down</strong>. Instead of manually adding offsets and calling <code>Math.sin/cos</code> on every corner of a rotated car, Canvas lets you <em>move the entire piece of graph paper</em> underneath your pen!
      </p>
      <p>
        Every call to <code>ctx.translate()</code>, <code>ctx.rotate()</code>, <code>ctx.scale()</code>, or <code>ctx.transform(a, b, c, d, e, f)</code> post-multiplies the canvas's Current Transformation Matrix (CTM). Using homogeneous coordinates <code>[x, y, 1]ᵀ</code> lets translation sit inside the same 3×3 matrix as rotation, scale, and shear:
      </p>
      <div class="formula-block">
        <span>x′ = a·x + c·y + e &nbsp;&nbsp;|&nbsp;&nbsp; y′ = b·x + d·y + f</span>
        <span class="formula-note">Column-basis interpretation: î = (a, b), ĵ = (c, d)</span>
      </div>
      <p>
        <strong>Intuitive reading:</strong> The first column <code>(a, b)</code> tells you where the unit X arrow <strong>î = (1, 0)</strong> lands after transformation; the second column <code>(c, d)</code> tells you where the unit Y arrow <strong>ĵ = (0, 1)</strong> lands; and <code>(e, f)</code> is where the origin <code>(0, 0)</code> moves!
      </p>
      <p>
        Crucially, <strong>matrix multiplication is not commutative</strong>: scaling then rotating shears differently than rotating then scaling, and translating before rotating orbits around the origin instead of spinning in place. Drag the controls below and flip the multiplication order to see the entire coordinate grid warp in real time.
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 6A · Coordinate Space Studio</div>
          <div class="lab-title">2D Affine Matrix &amp; Multiplication Order</div>
        </div>
        <div class="seg-group" id="c2d-order-group">
          <button class="seg-btn active" data-order="TRS">T × R × S (Local spin)</button>
          <button class="seg-btn" data-order="SRT">S × R × T (Orbit origin)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-lab">
          <div class="lab-stage-light">
            <canvas id="c2d-matrix-canvas" width="460" height="310"></canvas>
          </div>
          <div>
            <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.45rem;">Current 3×3 Matrix (CTM)</div>
            <div class="matrix-box" id="c2d-matrix-readout"></div>
            <div class="metrics-row" style="margin-top:0.85rem">
              <div class="metric-box">
                <div class="metric-label">Basis î (X)</div>
                <div class="metric-value warn" id="c2d-basis-i">(1.0, 0.0)</div>
              </div>
              <div class="metric-box">
                <div class="metric-label">Basis ĵ (Y)</div>
                <div class="metric-value teal" id="c2d-basis-j">(0.0, 1.0)</div>
              </div>
            </div>
            <div class="metric-box" style="margin-top:0.65rem">
              <div class="metric-label">Determinant (Area Scale = a·d − b·c)</div>
              <div class="metric-value blue" id="c2d-det">1.00×</div>
            </div>
          </div>
        </div>

        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>Translate X (e)</span><span id="c2d-tx-lbl">70 px</span></div>
            <input type="range" id="c2d-tx" min="-140" max="140" value="70" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Translate Y (f)</span><span id="c2d-ty-lbl">-30 px</span></div>
            <input type="range" id="c2d-ty" min="-100" max="100" value="-30" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Rotate (θ)</span><span id="c2d-rot-lbl">28°</span></div>
            <input type="range" id="c2d-rot" min="-180" max="180" value="28" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Scale X</span><span id="c2d-sx-lbl">1.25</span></div>
            <input type="range" id="c2d-sx" min="-2" max="2.2" step="0.05" value="1.25" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Scale Y</span><span id="c2d-sy-lbl">0.85</span></div>
            <input type="range" id="c2d-sy" min="-2" max="2.2" step="0.05" value="0.85" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Shear X</span><span id="c2d-shx-lbl">0.00</span></div>
            <input type="range" id="c2d-shx" min="-1" max="1" step="0.05" value="0" />
          </div>
        </div>
        <div class="lab-caption">
          Try setting Scale X to a negative value (e.g., <code>-1.0</code>): the determinant flips negative, mirroring the coordinate handedness!
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">6.2 Winding Rules &amp; Porter-Duff Compositing</h2>
      <p>
        When a vector path crosses over itself—like a five-pointed star or a donut ring—the rasterizer casts a conceptual ray from each pixel to infinity and asks whether the pixel is "inside":
      </p>
      <ul>
        <li><strong><code>nonzero</code> (default):</strong> Add <code>+1</code> every time a path edge crosses the ray left-to-right, and <code>−1</code> right-to-left. Any non-zero sum is filled.</li>
        <li><strong><code>evenodd</code>:</strong> Simply count crossings modulo 2. Odd = filled, even = hole—regardless of edge direction!</li>
      </ul>
      <p>
        After rasterizing a shape's coverage mask, Canvas blends source pixels (<code>Cs, αs</code>) onto destination pixels (<code>Cd, αd</code>) using <strong>Porter-Duff compositing</strong> (<code>globalCompositeOperation</code>).
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 6B · Rasterizer Rules</div>
          <div class="lab-title">Winding Fill Rules &amp; Porter-Duff Blend Modes</div>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">
              <span style="font-size:0.84rem;font-weight:600">Path Fill Rule</span>
              <div class="seg-group" id="c2d-fill-group">
                <button class="seg-btn active" data-rule="nonzero">nonzero</button>
                <button class="seg-btn" data-rule="evenodd">evenodd</button>
              </div>
            </div>
            <div class="lab-stage-light">
              <canvas id="c2d-winding-canvas" width="380" height="230"></canvas>
            </div>
            <div class="lab-caption">Inner star center has winding sum <strong>+2</strong>: filled under <code>nonzero</code>, hollow under <code>evenodd</code>.</div>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">
              <span style="font-size:0.84rem;font-weight:600">globalCompositeOperation</span>
              <select class="lab-select" id="c2d-comp-select">
                <option value="source-over">source-over (default)</option>
                <option value="source-in">source-in</option>
                <option value="source-out">source-out</option>
                <option value="destination-over">destination-over</option>
                <option value="destination-out">destination-out (mask hole)</option>
                <option value="lighter">lighter (additive)</option>
                <option value="multiply">multiply</option>
                <option value="screen">screen</option>
                <option value="xor">xor</option>
                <option value="difference">difference</option>
              </select>
            </div>
            <div class="lab-stage">
              <canvas id="c2d-comp-canvas" width="380" height="230"></canvas>
            </div>
            <div class="lab-caption" id="c2d-comp-note">Draws the incoming source circle over the destination square.</div>
          </div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">6.3 ImageData Convolution Kernels &amp; DPR Scaling</h2>
      <p>
        With <code>ctx.getImageData()</code>, Canvas hands you a flat array of RGBA pixels you can transform directly on the CPU—including <strong>3×3 spatial convolution kernels</strong> used in Photoshop filters, Instagram blurs, sharpening, and computer-vision edge detection.
      </p>
      <p>
        Picture sliding a tiny 3×3 transparent stencil over every pixel in the image. Multiply each of the 9 underlying pixels by the weight printed in that stencil box, add all 9 results together, and write the answer to the center pixel! Two handy rules of thumb:
      </p>
      <ul>
        <li><strong>Weights sum to 1</strong> (e.g., Sharpen, Box Blur): overall image brightness stays identical.</li>
        <li><strong>Weights sum to 0</strong> (e.g., Edge Detection): flat solid colors cancel out to pure black, leaving <em>only</em> sharp transitions bright white!</li>
      </ul>
      <div class="formula-block">
        <span>O(x, y) = ∑ᵢ₌₋₁¹ ∑ⱼ₌₋₁¹ K[i, j] · I(x + j, y + i)</span>
        <span class="formula-note">9 multiplies + 8 adds per channel per pixel</span>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 6C · Direct Pixel Manipulation</div>
          <div class="lab-title">Real-Time 3×3 ImageData Convolution Studio</div>
        </div>
        <select class="lab-select" id="c2d-kernel-select">
          <option value="identity">Identity (Original)</option>
          <option value="edge">Sobel Edge / Laplacian</option>
          <option value="sharpen">Unsharp Sharpen</option>
          <option value="blur">Box Blur (3×3)</option>
          <option value="emboss">Directional Emboss</option>
        </select>
      </div>
      <div class="lab-body">
        <div class="split-lab">
          <div class="lab-stage">
            <canvas id="c2d-conv-canvas" width="440" height="250"></canvas>
          </div>
          <div>
            <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.45rem;">Active 3×3 Kernel Weights</div>
            <div class="matrix-box" id="c2d-kernel-matrix" style="border-color:var(--accent-ochre)"></div>
            <div class="metrics-row" style="margin-top:0.85rem">
              <div class="metric-box">
                <div class="metric-label">Convolution Time</div>
                <div class="metric-value teal" id="c2d-conv-ms">— ms</div>
              </div>
              <div class="metric-box">
                <div class="metric-label">Kernel Sum</div>
                <div class="metric-value" id="c2d-conv-sum">1</div>
              </div>
            </div>
            <div class="lab-caption" id="c2d-conv-desc" style="margin-top:0.75rem">
              Leaves every pixel untouched by multiplying the center pixel by 1 and all 8 neighbors by 0.
            </div>
          </div>
        </div>
      </div>
    </div>

    ${deepDive(
      'Why do 1px horizontal lines sometimes look blurry on Canvas?',
      `<p>Canvas integer coordinates lie <strong>between</strong> pixels, not at their centers. Calling <code>lineTo(x, 10)</code> with <code>lineWidth = 1</code> straddles pixels <code>y = 9.5</code> and <code>y = 10.5</code>, forcing the rasterizer to anti-alias two rows at 50% opacity! Offset odd-width strokes by <code>+0.5</code> CSS pixels (<code>y = 10.5</code>)—and always scale the canvas backing store by <code>window.devicePixelRatio</code> so Retina/4K displays render crisp physical pixels.</p>`
    )}

    ${codeWell(
      'Crisp Retina / HiDPI Canvas Setup',
      `function fitCanvas(canvas, cssWidth, cssHeight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  const ctx = canvas.getContext('2d');
  // Scale drawing space so all commands stay in logical CSS pixels
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">6.4 Worked Example &amp; Canvas 2D Performance Playbook</h2>
      <p>
        Suppose you want to place a point <code>P = (10, 0)</code> on a shape that is rotated <strong>90°</strong> and translated by <strong><code>(100, 50)</code></strong>:
      </p>
      <ul>
        <li><strong><code>Translate × Rotate</code> (spin locally, then place):</strong> First rotate <code>(10, 0)</code> by 90° → <code>(0, 10)</code>. Then add <code>(100, 50)</code> → <strong><code>(100, 60)</code></strong>.</li>
        <li><strong><code>Rotate × Translate</code> (move out, then orbit origin!):</strong> First add <code>(100, 50)</code> → <code>(110, 50)</code>. Then rotate 90° around <code>(0, 0)</code> → <strong><code>(−50, 110)</code></strong>! Completely different destination!</li>
      </ul>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Optimization</th>
              <th>Impact</th>
              <th>Why It Works</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong><code>getContext('2d', { alpha: false })</code></strong></td>
              <td>High</td>
              <td>Skips blending the canvas against page background HTML behind it every frame.</td>
            </tr>
            <tr>
              <td><strong>Avoid <code>ctx.shadowBlur</code> in loops</strong></td>
              <td>Huge</td>
              <td>Forces an expensive CPU/GPU blur pass per shape; pre-bake a soft glow sprite once instead.</td>
            </tr>
            <tr>
              <td><strong>Batch strokes with one <code>beginPath()</code></strong></td>
              <td>Medium–High</td>
              <td>1,000 grid lines in 1 <code>stroke()</code> call beats 1,000 separate path tessellations.</td>
            </tr>
            <tr>
              <td><strong><code>Uint32Array</code> packed writes</strong></td>
              <td>2–4× faster</td>
              <td>Writes RGBA in 1 integer store instead of 4 clamped byte writes.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">6.5 Path2D, Color Gamuts, Alpha Traps &amp; OffscreenCanvas</h2>
      <p>
        Once your 2D graphics grow past simple demos, four browser internals become crucial for visual accuracy and rock-solid 60–120&nbsp;fps performance:
      </p>
      <ul>
        <li><strong>Geometry Caching with <code>Path2D</code>:</strong> Building complex curves (maps, icons, gauges) with <code>ctx.beginPath()</code> re-parses path commands every frame. Construct <code>const gear = new Path2D(svgPathString)</code> once and reuse it with <code>ctx.fill(gear)</code> so the engine caches the tessellated vertices!</li>
        <li><strong>Premultiplied vs. Straight Alpha:</strong> Internally, browsers store canvas pixels <em>premultiplied</em> (<code>[R·A, G·A, B·A, A]</code>) for faster blending. Calling <code>putImageData()</code> followed by <code>getImageData()</code> round-trips through division/rounding—so semi-transparent pixels like <code>rgba(255, 100, 50, 0.05)</code> can silently lose precision and drift in color!</li>
        <li><strong>Wide-Gamut Display-P3:</strong> Standard sRGB misses ~25% of colors modern OLED phones and MacBooks can display. Pass <code>{ colorSpace: 'display-p3' }</code> to <code>getContext('2d')</code> to unlock vivid cyans, reds, and greens.</li>
        <li><strong>Dirty-Rectangle Redraws:</strong> Instead of calling <code>clearRect(0, 0, w, h)</code> across a 4K canvas when only a cursor moves, compute the bounding box of what changed, clip via <code>ctx.rect(x, y, bw, bh); ctx.clip();</code>, and repaint just that patch.</li>
      </ul>
    </div>

    ${codeWell(
      'Offloading Canvas 2D rendering completely onto a Web Worker',
      `// main.js — hand ownership of the canvas to a background thread!
const canvas = document.querySelector('#scene');
const offscreen = canvas.transferControlToOffscreen();
const worker = new Worker('./render-worker.js');
// Note the transfer list [offscreen] — zero copy ownership move!
worker.postMessage({ canvas: offscreen, width: 800, height: 600 }, [offscreen]);

// render-worker.js — runs even if the main thread is busy!
self.onmessage = ({ data: { canvas, width, height } }) => {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  function frame(t) {
    ctx.fillRect((t * 0.1) % width, 40, 24, 24);
    requestAnimationFrame(frame); // works inside Workers too!
  }
  requestAnimationFrame(frame);
};`,
      'js'
    )}

    ${quizHtml(
      'canvas-q1',
      'Why is a Canvas 2D backing store scaled by devicePixelRatio instead of only setting CSS width and height?',
      [
        'CSS width/height stretches the low-res bitmap across more physical pixels, causing blur',
        'devicePixelRatio activates hardware WebGL shaders automatically',
        'Setting canvas.width directly disables anti-aliasing on all strokes',
        'CSS pixels are ignored inside requestAnimationFrame callbacks',
      ],
      0,
      'CSS dimensions only size the display box. Without multiplying canvas.width/height by devicePixelRatio, a 2× Retina screen upscales a 1× bitmap, blurring text and diagonal lines.'
    )}

    <div class="prose">
      <h2 class="section-heading">6.6 Curves, Separable Blurs, Linear Light &amp; Fast Hit-Testing</h2>
      <ul>
        <li><strong>How Curves Get Filled (De Casteljau Flattening):</strong> Rasterizers fill polygons, not curved math directly. When you call <code>bezierCurveTo()</code>, Skia/CoreGraphics recursively splits the cubic curve at <code>t = 0.5</code> until each piece deviates from a straight line by less than <strong><code>0.25 px</code></strong>, then scanline-fills the resulting polygon using your winding rule (<code>nonzero</code> / <code>evenodd</code>).</li>
        <li><strong>Separable Blur Math (<code>O(K²) → O(2K)</code>):</strong> A naive <code>15×15</code> Gaussian blur samples <strong>225 neighbors</strong> per pixel! Because a 2D Gaussian equals the outer product of two 1D Gaussians, running one horizontal 1D pass (<code>15</code> reads) followed by one vertical 1D pass (<code>15</code> reads) produces the <em>mathematically identical image</em> in just <strong>30 reads/pixel (7.5× faster!)</strong>.</li>
        <li><strong>Why sRGB Blending Looks Muddy (Gamma 2.2 Trap):</strong> Monitor brightness is non-linear (<code>L ≈ sRGB²·²</code>). Averaging pure red <code>(255, 0, 0)</code> and pure green <code>(0, 255, 0)</code> directly in sRGB yields dim olive <code>(127, 127, 0)</code> (only <strong>22%</strong> real luminance!). Convert to <strong>linear light</strong> first (<code>c^2.2</code>), average to <code>0.5</code>, then encode back (<code>0.5^(1/2.2) ≈ 186</code>) → crisp luminous yellow <code>(186, 186, 0)</code>!</li>
        <li><strong>O(1) Immediate-Mode Hit-Testing (Offscreen Color-Picking):</strong> With 50,000 shapes, checking every bounding box on click is tedious. Maintain a hidden low-res picking canvas where each shape is drawn flat using its unique integer ID encoded as an RGB color (e.g. shape #<code>42,107</code> → <code>rgb(0, 164, 123)</code>). On click, call <code>getImageData(x, y, 1, 1)</code> once and decode the exact shape ID in <strong>O(1)</strong>!</li>
      </ul>
    </div>

    ${codeWell(
      'Encoding / decoding unique integer shape IDs for O(1) Canvas hit-testing',
      `function idToRgb(id) {
  return \`rgb(\${(id >> 16) & 255}, \${(id >> 8) & 255}, \${id & 255})\`;
}

// On pointer click — 1 pixel read returns the exact topmost shape under the cursor!
function pickShape(pickCtx, x, y) {
  const [r, g, b, a] = pickCtx.getImageData(x, y, 1, 1).data;
  if (a === 0) return null; // clicked empty background
  return (r << 16) | (g << 8) | b; // up to 16,777,215 unique shapes!
}`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 6A: 2D Affine Matrix Studio ---
  const mCanvas = container.querySelector('#c2d-matrix-canvas');
  const mReadout = container.querySelector('#c2d-matrix-readout');
  const basisIEl = container.querySelector('#c2d-basis-i');
  const basisJEl = container.querySelector('#c2d-basis-j');
  const detEl = container.querySelector('#c2d-det');
  let order = 'TRS';

  function mul3(A, B) {
    // Column-major 2D affine [a, b, c, d, e, f]
    return [
      A[0] * B[0] + A[2] * B[1],
      A[1] * B[0] + A[3] * B[1],
      A[0] * B[2] + A[2] * B[3],
      A[1] * B[2] + A[3] * B[3],
      A[0] * B[4] + A[2] * B[5] + A[4],
      A[1] * B[4] + A[3] * B[5] + A[5],
    ];
  }

  function drawMatrixLab() {
    const tx = Number(container.querySelector('#c2d-tx').value);
    const ty = Number(container.querySelector('#c2d-ty').value);
    const deg = Number(container.querySelector('#c2d-rot').value);
    const sx = Number(container.querySelector('#c2d-sx').value);
    const sy = Number(container.querySelector('#c2d-sy').value);
    const shx = Number(container.querySelector('#c2d-shx').value);

    container.querySelector('#c2d-tx-lbl').textContent = `${tx} px`;
    container.querySelector('#c2d-ty-lbl').textContent = `${ty} px`;
    container.querySelector('#c2d-rot-lbl').textContent = `${deg}°`;
    container.querySelector('#c2d-sx-lbl').textContent = sx.toFixed(2);
    container.querySelector('#c2d-sy-lbl').textContent = sy.toFixed(2);
    container.querySelector('#c2d-shx-lbl').textContent = shx.toFixed(2);

    const rad = (deg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const T = [1, 0, 0, 1, tx, ty];
    const R = [c, s, -s, c, 0, 0];
    const S = [sx, 0, shx, sy, 0, 0];

    const M = order === 'TRS' ? mul3(mul3(T, R), S) : mul3(mul3(S, R), T);
    const det = M[0] * M[3] - M[1] * M[2];

    mReadout.innerHTML = [
      M[0], M[2], M[4],
      M[1], M[3], M[5],
      0, 0, 1,
    ]
      .map((v, i) => `<div class="matrix-cell">${i >= 6 ? v : v.toFixed(i % 3 === 2 ? 0 : 2)}</div>`)
      .join('');
    basisIEl.textContent = `(${M[0].toFixed(2)}, ${M[1].toFixed(2)})`;
    basisJEl.textContent = `(${M[2].toFixed(2)}, ${M[3].toFixed(2)})`;
    detEl.textContent = `${det.toFixed(2)}×`;
    detEl.className = 'metric-value ' + (det < 0 ? 'warn' : 'blue');

    const { ctx, w, h } = fitCanvas(mCanvas, 460, 310);
    ctx.fillStyle = '#f6f3ec';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);

    // Fixed reference axes
    ctx.strokeStyle = '#d5cfc1';
    ctx.lineWidth = 1;
    for (let x = -220; x <= 220; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, -160); ctx.lineTo(x, 160); ctx.stroke();
    }
    for (let y = -160; y <= 160; y += 28) {
      ctx.beginPath(); ctx.moveTo(-240, y); ctx.lineTo(240, y); ctx.stroke();
    }
    ctx.strokeStyle = '#9b9589';
    ctx.beginPath(); ctx.moveTo(-230, 0); ctx.lineTo(230, 0); ctx.moveTo(0, -155); ctx.lineTo(0, 155); ctx.stroke();

    // Ghost untransformed shape
    ctx.strokeStyle = 'rgba(24, 23, 21, 0.25)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-28, -28, 56, 56);
    ctx.setLineDash([]);

    // Apply composed matrix
    ctx.transform(M[0], M[1], M[2], M[3], M[4], M[5]);

    // Transformed faint grid
    ctx.strokeStyle = 'rgba(27, 77, 107, 0.16)';
    ctx.lineWidth = 1;
    for (let g = -112; g <= 112; g += 28) {
      ctx.beginPath(); ctx.moveTo(g, -112); ctx.lineTo(g, 112); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-112, g); ctx.lineTo(112, g); ctx.stroke();
    }

    // Transformed asymmetric shape (an "F" letterform shows flips/mirrors clearly!)
    ctx.fillStyle = 'rgba(27, 77, 107, 0.18)';
    ctx.strokeStyle = '#1b4d6b';
    ctx.lineWidth = 2;
    ctx.fillRect(-28, -28, 56, 56);
    ctx.strokeRect(-28, -28, 56, 56);
    ctx.fillStyle = '#1b4d6b';
    ctx.fillRect(-16, -20, 9, 40);
    ctx.fillRect(-16, -20, 28, 8);
    ctx.fillRect(-16, -3, 20, 7);

    // Basis vectors
    ctx.strokeStyle = '#b84a27'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(44, 0); ctx.stroke();
    ctx.strokeStyle = '#1f6e5c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 44); ctx.stroke();
    ctx.fillStyle = '#181715';
    ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  ['#c2d-tx', '#c2d-ty', '#c2d-rot', '#c2d-sx', '#c2d-sy', '#c2d-shx'].forEach((sel) => {
    container.querySelector(sel).addEventListener('input', drawMatrixLab);
  });
  container.querySelectorAll('#c2d-order-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#c2d-order-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      order = btn.dataset.order;
      drawMatrixLab();
    });
  });
  drawMatrixLab();

  // --- Lab 6B: Winding Rules & Porter-Duff Compositing ---
  const wCanvas = container.querySelector('#c2d-winding-canvas');
  let fillRule = 'nonzero';

  function drawWinding() {
    const { ctx, w, h } = fitCanvas(wCanvas, 380, 230);
    ctx.fillStyle = '#f6f3ec';
    ctx.fillRect(0, 0, w, h);

    // Left: 5-pointed star
    ctx.beginPath();
    const cx1 = 108, cy1 = 115, r1 = 80;
    for (let i = 0; i < 5; i++) {
      const a = ((i * 144 - 90) * Math.PI) / 180;
      const x = cx1 + Math.cos(a) * r1;
      const y = cy1 + Math.sin(a) * r1;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#1b4d6b';
    ctx.fill(fillRule);
    ctx.strokeStyle = '#181715';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Right: Concentric rings drawn in the same winding direction
    ctx.beginPath();
    ctx.arc(278, 115, 74, 0, Math.PI * 2, false);
    ctx.moveTo(278 + 38, 115);
    ctx.arc(278, 115, 38, 0, Math.PI * 2, false);
    ctx.fillStyle = '#b84a27';
    ctx.fill(fillRule);
    ctx.strokeStyle = '#181715';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#4a463f';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('star (center +2)', cx1, 212);
    ctx.fillText('same-dir rings (+2)', 278, 212);
  }

  container.querySelectorAll('#c2d-fill-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#c2d-fill-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      fillRule = btn.dataset.rule;
      drawWinding();
    });
  });
  drawWinding();

  const compCanvas = container.querySelector('#c2d-comp-canvas');
  const compNote = container.querySelector('#c2d-comp-note');
  const COMP_NOTES = {
    'source-over': 'Default painter’s algorithm: draws source circle on top of destination square.',
    'source-in': 'Keeps source only where destination already has opaque pixels (intersection mask).',
    'source-out': 'Draws source only where destination is transparent.',
    'destination-over': 'Draws source behind the existing destination pixels.',
    'destination-out': 'Erases destination wherever source overlaps — great for spotlights & holes.',
    'lighter': 'Additive RGB blending (Cs·αs + Cd·αd), clamped at white.',
    'multiply': 'Multiplies RGB channels together, darkening overlapping ink tones.',
    'screen': 'Inverts, multiplies, and inverts back — brightens like overlapping projectors.',
    'xor': 'Renders pixels where either shape exists, but clears their overlap.',
    'difference': 'Absolute channel difference |Cs − Cd| creating high-contrast inversions.',
  };

  function drawComposite(mode) {
    const { ctx, w, h } = fitCanvas(compCanvas, 380, 230);
    // Subtle dark checkerboard to show alpha transparency
    ctx.fillStyle = '#14171b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d2128';
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        if (((x + y) / 16) % 2 === 0) ctx.fillRect(x, y, 16, 16);
      }
    }

    // Offscreen layer for isolated Porter-Duff math
    const off = document.createElement('canvas');
    off.width = compCanvas.width;
    off.height = compCanvas.height;
    const octx = off.getContext('2d');
    const dpr = compCanvas.width / w;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Destination: terracotta square
    octx.fillStyle = '#d4623d';
    octx.fillRect(92, 52, 128, 128);

    // Source: blueprint circle
    octx.globalCompositeOperation = mode;
    octx.fillStyle = '#4f9ac2';
    octx.beginPath();
    octx.arc(224, 118, 66, 0, Math.PI * 2);
    octx.fill();

    ctx.drawImage(off, 0, 0, w, h);
    compNote.textContent = COMP_NOTES[mode] || '';
  }

  container.querySelector('#c2d-comp-select').addEventListener('change', (e) => drawComposite(e.target.value));
  drawComposite('source-over');

  // --- Lab 6C: 3×3 Convolution Studio ---
  const convCanvas = container.querySelector('#c2d-conv-canvas');
  const convCtx = convCanvas.getContext('2d');
  const CW = 440, CH = 250;

  // Build crisp procedural geometric test scene once
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = CW;
  srcCanvas.height = CH;
  const sctx = srcCanvas.getContext('2d');
  const grad = sctx.createLinearGradient(0, 0, CW, CH);
  grad.addColorStop(0, '#132636');
  grad.addColorStop(0.55, '#1f4e5f');
  grad.addColorStop(1, '#263832');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, CW, CH);
  // Crisp rings & architectural lines
  for (let i = 0; i < 6; i++) {
    sctx.strokeStyle = i % 2 === 0 ? '#f2efe9' : '#d4623d';
    sctx.lineWidth = i === 0 ? 4 : 2;
    sctx.beginPath();
    sctx.arc(135, 125, 22 + i * 16, 0, Math.PI * 2);
    sctx.stroke();
  }
  sctx.fillStyle = '#f2efe9';
  sctx.fillRect(265, 42, 130, 80);
  sctx.fillStyle = '#181715';
  sctx.font = 'bold 26px "Newsreader", serif';
  sctx.fillText('KERNEL', 278, 91);
  sctx.strokeStyle = '#e0b973';
  sctx.lineWidth = 3;
  for (let x = 265; x <= 395; x += 18) {
    sctx.beginPath(); sctx.moveTo(x, 145); sctx.lineTo(x + 12, 208); sctx.stroke();
  }
  const srcImg = sctx.getImageData(0, 0, CW, CH);
  const dstImg = convCtx.createImageData(CW, CH);

  const KERNELS = {
    identity: { k: [0, 0, 0, 0, 1, 0, 0, 0, 0], bias: 0, desc: 'Leaves every pixel untouched by multiplying center by 1 and all 8 neighbors by 0.' },
    edge: { k: [-1, -1, -1, -1, 8, -1, -1, -1, -1], bias: 0, desc: 'Laplacian edge detector: flat regions cancel to zero while high-contrast edges blaze white.' },
    sharpen: { k: [0, -1, 0, -1, 5, -1, 0, -1, 0], bias: 0, desc: 'Boosts the center pixel relative to neighbors while keeping sum = 1 to preserve brightness.' },
    blur: { k: [1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9], bias: 0, desc: 'Averages each 3×3 neighborhood uniformly (box filter) to suppress high frequencies.' },
    emboss: { k: [-2, -1, 0, -1, 1, 1, 0, 1, 2], bias: 128, desc: 'Takes a directional derivative across the diagonal, biased by +128 mid-gray for bas-relief lighting.' },
  };

  function applyKernel(name) {
    const { k, bias, desc } = KERNELS[name];
    const t0 = performance.now();
    const src = srcImg.data;
    const dst = dstImg.data;
    for (let y = 0; y < CH; y++) {
      for (let x = 0; x < CW; x++) {
        let r = bias, g = bias, b = bias;
        for (let ky = -1; ky <= 1; ky++) {
          const sy = Math.min(CH - 1, Math.max(0, y + ky));
          for (let kx = -1; kx <= 1; kx++) {
            const sx = Math.min(CW - 1, Math.max(0, x + kx));
            const wt = k[(ky + 1) * 3 + (kx + 1)];
            const idx = (sy * CW + sx) * 4;
            r += src[idx] * wt;
            g += src[idx + 1] * wt;
            b += src[idx + 2] * wt;
          }
        }
        const o = (y * CW + x) * 4;
        dst[o] = r;
        dst[o + 1] = g;
        dst[o + 2] = b;
        dst[o + 3] = 255;
      }
    }
    convCtx.putImageData(dstImg, 0, 0);
    const ms = performance.now() - t0;
    container.querySelector('#c2d-conv-ms').textContent = `${ms.toFixed(2)} ms`;
    const sum = k.reduce((a, b) => a + b, 0);
    container.querySelector('#c2d-conv-sum').textContent = Number.isInteger(sum) ? sum : sum.toFixed(2);
    container.querySelector('#c2d-conv-desc').textContent = desc;
    container.querySelector('#c2d-kernel-matrix').innerHTML = k
      .map((v) => `<div class="matrix-cell">${Math.abs(v) < 0.99 && v !== 0 ? v.toFixed(2) : v}</div>`)
      .join('');
  }

  container.querySelector('#c2d-kernel-select').addEventListener('change', (e) => applyKernel(e.target.value));
  applyKernel('edge');
  container.querySelector('#c2d-kernel-select').value = 'edge';

  cleanup.add(() => {});
}
