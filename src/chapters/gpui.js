import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'gpui',
  num: '12',
  title: 'GPU-Accelerated UI & GPUI',
  subtitle: 'Zed’s GPUI, SDF quads, glyph atlases & 120 fps batching',
  cardDesc: 'Learn how modern Rust UI engines like Zed’s GPUI bypass DOM layout overhead with a hybrid 3-phase frame, instanced SDF rounded-rect shaders, and GPU glyph atlases.',
  readTime: '15 min read',
  labsCount: '2 Live Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 12</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">15 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Modern UI Architecture</span>
    </div>
    <h1 class="chapter-title">GPU-Accelerated UI &amp; GPUI</h1>
    <p class="chapter-lead">
      Traditional browser engines spend milliseconds diffing DOM trees, cascading CSS selectors, invalidating layout boxes, and uploading CPU-painted bitmaps. A new generation of UI engines—led by <strong>Zed’s GPUI</strong>, <strong>Flutter Impeller</strong>, <strong>Makepad</strong>, and <strong>Iced</strong>—renders every rounded button, shadow, border, and crisp letter <em>directly on the GPU</em> at 120&nbsp;fps.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>From basics: why traditional UI frameworks feel sluggish under heavy scrolling, and the difference between <strong>Retained</strong>, <strong>Immediate</strong>, and <strong>Hybrid</strong> UI.</li>
        <li>GPUI’s <strong>3-phase frame pipeline</strong>: Layout (Taffy Flexbox) → Prepaint (hitboxes &amp; focus) → Paint (flat GPU primitive list).</li>
        <li>How one tiny <strong>Signed Distance Field (SDF)</strong> shader draws infinitely sharp rounded corners, borders, and Gaussian-like drop shadows in a single instanced draw call.</li>
        <li>How a <strong>GPU Glyph Atlas</strong> caches font letters as texture tiles so 10,000 characters render in one draw call.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">12.0 Starting from Basics: Why Build a UI Engine on the GPU?</h2>
      <p>
        A classic code editor or browser window paints a UI like a stack of sticky notes. Every time you scroll or resize a sidebar, a traditional CPU-heavy engine walks a huge tree of objects, recalculates cascading style rules, re-rasterizes rectangles into CPU RAM, and copies changed pixels over to the graphics card.
      </p>
      <p>
        A <strong>GPU-accelerated UI framework</strong> treats your entire application window like a lightweight video game! Instead of keeping thousands of heavy bitmap layers, it builds a compact, flat array of tiny structs every frame: <em>"Draw a rounded box here, a shadow there, a line of text at this glyph UV."</em> Then it fires that flat array to the GPU in <strong>1 to 5 instanced draw calls</strong>—typically finishing the entire frame in <strong>&lt; 2&nbsp;ms</strong> even on a 4K 120&nbsp;Hz display!
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>UI Paradigm</th>
              <th>Who Owns State?</th>
              <th>Examples</th>
              <th>Strengths &amp; Trade-Offs</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Retained Tree</strong></td>
              <td>Framework owns a persistent widget/DOM tree</td>
              <td>HTML/DOM, GTK, SwiftUI</td>
              <td>Rich accessibility &amp; incremental diffs; expensive tree sync &amp; memory overhead</td>
            </tr>
            <tr>
              <td><strong>Immediate Mode</strong></td>
              <td>App rebuilds UI every single frame from state</td>
              <td>egui, Dear ImGui</td>
              <td>Dead-simple data flow &amp; zero stale UI; tricky caching for complex animations</td>
            </tr>
            <tr>
              <td><strong>Hybrid (GPUI)</strong></td>
              <td>Retained <em>Entities</em> + immediate <em>Element</em> tree per frame</td>
              <td><strong>GPUI (Zed)</strong>, Xilem</td>
              <td>Zero wasted state sync <em>and</em> blazing GPU batching at 120&nbsp;fps!</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="section-heading">12.1 GPUI’s 3-Phase Frame Pipeline</h2>
      <p>
        Created in Rust by the Zed team, <strong>GPUI</strong> avoids both heavyweight DOM diffing and blind redrawing. State lives inside typed <code>Entity&lt;T&gt;</code> models. When a model changes, you call <code>cx.notify()</code>, which marks the window dirty and schedules a single <strong>3-phase frame</strong>:
      </p>
    </div>

    <div class="diagram-card">
      <svg viewBox="0 0 820 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="GPUI 3-phase frame pipeline">
        <g font-family="JetBrains Mono, monospace" font-size="11">
          <rect x="8" y="20" width="142" height="66" rx="6" fill="#f7eae4" stroke="#b84a27" stroke-width="1.4"/>
          <text x="79" y="46" text-anchor="middle" fill="#b84a27" font-weight="600">Entity::notify()</text>
          <text x="79" y="65" text-anchor="middle" fill="#4a463f" font-size="9.5">build Element tree</text>

          <path d="M152 53 H178" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="178,49 185,53 178,57" fill="#4a463f"/>

          <rect x="187" y="20" width="146" height="66" rx="6" fill="#e6eff4" stroke="#1b4d6b" stroke-width="1.4"/>
          <text x="260" y="46" text-anchor="middle" fill="#1b4d6b" font-weight="600">1. request_layout</text>
          <text x="260" y="65" text-anchor="middle" fill="#4a463f" font-size="9.5">Taffy Flexbox/Grid</text>

          <path d="M335 53 H361" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="361,49 368,53 361,57" fill="#4a463f"/>

          <rect x="370" y="20" width="146" height="66" rx="6" fill="#f6efe0" stroke="#9a6510"/>
          <text x="443" y="46" text-anchor="middle" fill="#9a6510" font-weight="600">2. prepaint</text>
          <text x="443" y="65" text-anchor="middle" fill="#4a463f" font-size="9.5">Hitboxes &amp; Clipping</text>

          <path d="M518 53 H544" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="544,49 551,53 544,57" fill="#4a463f"/>

          <rect x="553" y="20" width="136" height="66" rx="6" fill="#e4f1ed" stroke="#1f6e5c" stroke-width="1.4"/>
          <text x="621" y="46" text-anchor="middle" fill="#1f6e5c" font-weight="600">3. paint</text>
          <text x="621" y="65" text-anchor="middle" fill="#4a463f" font-size="9.5">Flat Primitive List</text>

          <path d="M691 53 H717" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="717,49 724,53 717,57" fill="#4a463f"/>

          <rect x="726" y="20" width="88" height="66" rx="6" fill="#111316" stroke="#2b2f36"/>
          <text x="770" y="46" text-anchor="middle" fill="#f2efe9" font-weight="600">GPU</text>
          <text x="770" y="65" text-anchor="middle" fill="#9b9589" font-size="9.5">Metal/Vulkan</text>
        </g>
        <text x="443" y="106" text-anchor="middle" font-family="IBM Plex Sans, sans-serif" font-size="10" fill="#767066">All three phases pass through the ephemeral Element tree once, then throw the tree away—zero retained DOM leak.</text>
      </svg>
    </div>

    ${codeWell(
      'Real Rust GPUI Example — Declarative Flexbox + Reactive Entity',
      `use gpui::{div, prelude::*, px, rgb, Context, Window};

struct Counter {
    count: usize,
}

impl Render for Counter {
    fn render(&mut self, _window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div()
            .flex()
            .items_center()
            .gap_3()
            .p_4()
            .rounded(px(10.0))
            .bg(rgb(0x1e2228))
            .shadow_md()
            .child(format!("Clicks: {}", self.count))
            .child(
                div()
                    .px_3()
                    .py_1()
                    .rounded(px(6.0))
                    .bg(rgb(0xb84a27))
                    .cursor_pointer()
                    .on_mouse_down(gpui::MouseButton::Left, cx.listener(|this, _, _, cx| {
                        this.count += 1;
                        cx.notify(); // Schedules a 3-phase GPU frame!
                    }))
                    .child("+1"),
            )
    }
}`,
      'rust'
    )}

    <div class="prose">
      <h2 class="section-heading">12.2 How One SDF Shader Draws Every Rounded Card &amp; Shadow</h2>
      <p>
        In Chapter 10 you saw how a Signed Distance Function draws a 3D sphere without triangles. GPUI uses the <strong>exact same mathematical trick in 2D</strong> for every button, modal, input border, and drop shadow! For a rectangle centered at the origin with half-size <code>b</code> and corner radius <code>r</code>:
      </p>
      <div class="formula-block">
        <span>d(p) = length(max(|p| − b + r, 0)) + min(max(|p.x| − b.x + r, |p.y| − b.y + r), 0) − r</span>
        <span class="formula-note">d &lt; 0 inside · d = 0 border · d &gt; 0 shadow</span>
      </div>
      <p>
        That single equation produces <strong>resolution-independent anti-aliased rounded corners</strong> (zero jagged pixels even when zoomed to 400%!), crisp variable-width borders (<code>smoothstep</code> between <code>−borderWidth</code> and <code>0</code>), and soft analytical drop shadows using an error-function falloff—all inside <strong>one instanced GPU draw call</strong> for thousands of cards!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 12A · Interactive SDF UI Primitive</div>
          <div class="lab-title">GPUI Quad, Border &amp; Analytical Shadow Shader</div>
        </div>
        <div class="seg-group" id="gpui-mode-group">
          <button class="seg-btn active" data-mode="render">Final UI Card</button>
          <button class="seg-btn" data-mode="field">Raw SDF Distance Field</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="gpui-sdf-canvas" class="touch-canvas" width="520" height="260"></canvas>
        </div>
        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>Corner Radius (r)</span><span id="gpui-rad-lbl">24 px</span></div>
            <input type="range" id="gpui-rad" min="0" max="62" value="24" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Border Width</span><span id="gpui-brd-lbl">3.0 px</span></div>
            <input type="range" id="gpui-brd" min="0" max="14" step="0.5" value="3" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Shadow Blur</span><span id="gpui-shd-lbl">24 px</span></div>
            <input type="range" id="gpui-shd" min="2" max="48" value="24" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Shadow Y Offset</span><span id="gpui-off-lbl">10 px</span></div>
            <input type="range" id="gpui-off" min="-18" max="28" value="10" />
          </div>
        </div>
        <div class="lab-caption">
          Switch to <strong>Raw SDF Distance Field</strong> to inspect the exact isolines computed per pixel: negative values (blue) are inside the card, zero (crisp ivory line) is the exact border, and positive values (amber) decay into the analytical shadow.
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">12.3 Batching Draw Calls &amp; The GPU Glyph Atlas</h2>
      <p>
        Sending one draw command per rectangle kills GPU throughput because of CPU-to-GPU driver overhead. GPUI solves this with <strong>instanced primitive batching</strong>: it sorts draw primitives by <em>paint order</em> and <em>primitive kind</em> (shadows, quads, sprites, monochrome text glyphs) into contiguous GPU buffers. Drawing <strong>1,200 rounded cards</strong> takes roughly <strong>2 draw calls</strong> instead of 1,200!
      </p>
      <p>
        Text works the same way via a <strong>Glyph Atlas</strong>: the first time your app displays the letter <code>'g'</code> at 14&nbsp;px on a 2× Retina screen, the OS text rasterizer (CoreText / DirectWrite / CosmicText) draws just that single letter into an empty rectangle inside a giant GPU texture atlas. Every future occurrence of <code>'g'</code> is just a 2-triangle textured quad pointing at that cached UV rectangle!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 12B · Batching &amp; Atlas Visualizer</div>
          <div class="lab-title">CPU Draw Call Overhead: Naive vs. GPUI Instancing</div>
        </div>
        <div class="seg-group" id="gpui-batch-group">
          <button class="seg-btn active" data-batch="gpui">GPUI Batched (3 calls)</button>
          <button class="seg-btn" data-batch="naive">Naive Unbatched</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="gpui-atlas-canvas" width="680" height="190"></canvas>
        </div>
        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>UI Elements on Screen</span><span id="gpui-count-lbl">600</span></div>
            <input type="range" id="gpui-count" min="50" max="2000" step="50" value="600" />
          </div>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">GPU Draw Calls</div>
            <div class="metric-value teal" id="gpui-calls-val">3</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Est. Driver Overhead</div>
            <div class="metric-value blue" id="gpui-cpu-val">0.08 ms</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">120 Hz Budget (8.33 ms)</div>
            <div class="metric-value teal" id="gpui-pct-val">1% used</div>
          </div>
        </div>
        <div class="lab-caption">
          Left: mock GPU <strong>Glyph Atlas</strong> packing rasterized letters into shared VRAM tiles. Right: live primitive batch timeline comparing 3 instanced draws against 1 draw call per widget.
        </div>
      </div>
    </div>

    ${deepDive(
      'Wait — what about accessibility, screen readers, and browser portability?',
      `<p>This is the honest trade-off of GPU-first UI engines! Because there is no HTML DOM, the OS doesn't automatically know where buttons, inputs, or paragraphs live. Frameworks like GPUI, Flutter, and egui bridge this by building an explicit accessibility tree (via <strong>AccessKit</strong> on desktop) alongside their paint pass. And because GPUI compiles cleanly to Rust + Metal/Vulkan/WGPU, the exact same principles also run in browsers via <strong>WebGPU / WebGL</strong>!</p>`
    )}

    <div class="prose">
      <h2 class="section-heading">12.4 Inside the GPU Instance Buffer, Subpixel Text &amp; Hitboxes</h2>
      <p>
        Every rounded rectangle you see in a GPUI window is literally a compact C-layout struct (<code>#[repr(C)]</code>) appended directly to a GPU vertex/storage buffer during the <code>paint</code> phase:
      </p>
    </div>

    ${codeWell(
      'Conceptual #[repr(C)] Quad instance sent to Metal / Vulkan / WebGPU',
      `#[repr(C)]
#[derive(Clone, Copy)]
pub struct GpuQuad {
    pub bounds: [f32; 4],        // x, y, width, height (16 bytes)
    pub content_mask: [f32; 4],  // parent scroll/overflow clip rect (16 bytes)
    pub background: [f32; 4],    // linear-space RGBA fill (16 bytes)
    pub border_color: [f32; 4],  // linear-space RGBA border (16 bytes)
    pub corner_radii: [f32; 4],  // top-left, top-right, bottom-right, bottom-left (16 bytes)
    pub border_widths: [f32; 4], // top, right, bottom, left (16 bytes)
    // Total: 96 bytes per UI widget! 1,000 cards = only 96 KiB uploaded per frame!
}`,
      'rust'
    )}

    <div class="prose">
      <ul>
        <li><strong>Subpixel &amp; Gamma-Correct Text:</strong> On standard LCD monitors, each pixel consists of tiny <strong>R | G | B</strong> stripes. Rasterizing glyphs at 3× horizontal resolution gives 3× sharper curves on small 12&nbsp;px code! Blending text in <em>linear light</em> (not raw sRGB) prevents dark text on light paper from looking artificially thin or light-on-dark from blooming.</li>
        <li><strong>Hitbox Resolution in <code>prepaint</code>:</strong> Because UI elements have no DOM nodes, each clickable region inserts an opaque/transparent <code>Hitbox</code> rect into a flat list during <code>prepaint</code>. On mouse click, GPUI walks that list <strong>backward</strong> (topmost Z-layer first!) until a rect matches the cursor—O(n) over visible hitboxes, zero tree pointer chasing.</li>
        <li><strong>Scroll Clipping Without Masks:</strong> Instead of re-allocating expensive stencil buffers for every nested scrollable pane, every <code>GpuQuad</code> simply carries its parent's <code>content_mask</code> rectangle. The fragment shader discards any pixel outside that rect in 1 comparison!</li>
      </ul>
    </div>

    ${quizHtml(
      'gpui-q1',
      'How does a GPU-first framework like GPUI render 1,000 crisp rounded buttons with drop shadows without issuing 1,000 separate draw calls?',
      [
        'It converts every button into a pre-baked PNG sprite sheet on disk',
        'It packs all button bounds, radii, borders, and shadow params into one flat instance buffer rendered by an SDF shader',
        'It runs CSS layout inside a Web Worker thread',
        'It hides buttons that are not currently hovered',
      ],
      1,
      'Instanced rendering sends a single flat array of quad metadata to the GPU. One SDF fragment shader evaluates rounded edges, borders, and shadows mathematically for every pixel in parallel.'
    )}

    <div class="prose">
      <h2 class="section-heading">12.5 Text Shaping, Ropes for 1M-Line Files &amp; Async UI Architecture</h2>
      <ul>
        <li><strong>Why Drawing Text Is Secretly the Hardest Problem:</strong> You can't loop over UTF-8 bytes and advance <code>x += 8</code>! Real text needs <strong>Shaping</strong> (HarfBuzz / CoreText / DirectWrite) to combine <code>f</code>+<code>i</code> or <code>=</code>+<code>&gt;</code> into ligatures, apply negative kerning on <code>AV</code>, stack combining diacritics, split <strong>bidirectional (BiDi)</strong> runs mixing English LTR + Arabic/Hebrew RTL, and fall back to color emoji fonts (drawn from a separate RGBA emoji atlas!).</li>
        <li><strong>How Zed Opens a 1,000,000-Line File Instantly (Ropes + Virtualization):</strong> Flat strings take O(n) to insert near line 1. Editors store buffers in a <strong>Rope</strong> (a B-tree of small string chunks augmented with line counts, byte lengths, and UTF-16 lengths at every internal node!). Finding line <code>500,000</code>, inserting text, or computing scroll height takes <strong>O(log n)</strong>—and the paint pass only constructs Elements for the ~45 visible rows on screen!</li>
        <li><strong>Lock-Free Async on the UI Thread:</strong> Rather than scattering <code>Arc&lt;Mutex&lt;T&gt;&gt;</code> everywhere, GPUI ties <code>Entity&lt;T&gt;</code> ownership strictly to the single foreground UI thread. Heavy file I/O, tree-sitter parsing, or LSP requests run on a Tokio/Smol background executor via <code>cx.background_executor().spawn(...)</code>, returning results cleanly back to the entity handle via <code>cx.spawn()</code> without data races!</li>
      </ul>
    </div>
  `;
}

export function mount(container, cleanup) {
  // --- Lab 12A: Interactive 2D SDF Rounded Card & Shadow Field ---
  const sdfCanvas = container.querySelector('#gpui-sdf-canvas');
  const SW = 520, SH = 260;
  const sCtx = sdfCanvas.getContext('2d');
  const sImg = sCtx.createImageData(SW, SH);
  let sdfMode = 'render';

  function smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1e-5)));
    return t * t * (3 - 2 * t);
  }

  function roundedBoxSDF(px, py, bx, by, r) {
    const qx = Math.abs(px) - bx + r;
    const qy = Math.abs(py) - by + r;
    const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
    const inDist = Math.min(Math.max(qx, qy), 0);
    return outDist + inDist - r;
  }

  function drawSDF() {
    const rad = Number(container.querySelector('#gpui-rad').value);
    const brd = Number(container.querySelector('#gpui-brd').value);
    const blur = Number(container.querySelector('#gpui-shd').value);
    const offY = Number(container.querySelector('#gpui-off').value);
    container.querySelector('#gpui-rad-lbl').textContent = `${rad} px`;
    container.querySelector('#gpui-brd-lbl').textContent = `${brd.toFixed(1)} px`;
    container.querySelector('#gpui-shd-lbl').textContent = `${blur} px`;
    container.querySelector('#gpui-off-lbl').textContent = `${offY} px`;

    const bx = 132, by = 64;
    const r = Math.min(rad, by);
    const data = sImg.data;

    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        const px = x - SW * 0.5;
        const py = y - SH * 0.5 + 4;
        const d = roundedBoxSDF(px, py, bx, by, r);
        const o = (y * SW + x) * 4;

        if (sdfMode === 'field') {
          const iso = Math.abs(Math.sin(d * 0.35));
          const contour = iso < 0.09 ? 0.55 : 0;
          if (Math.abs(d) < 1.2) {
            data[o] = 247; data[o + 1] = 244; data[o + 2] = 236;
          } else if (d < 0) {
            const k = Math.max(0, 1 + d / 65);
            data[o] = 24 + k * 42 + contour * 40;
            data[o + 1] = 66 + k * 90 + contour * 50;
            data[o + 2] = 98 + k * 100 + contour * 55;
          } else {
            const k = Math.exp(-d / 52);
            data[o] = 22 + k * 175 + contour * 35;
            data[o + 1] = 22 + k * 92 + contour * 30;
            data[o + 2] = 26 + k * 34 + contour * 18;
          }
          data[o + 3] = 255;
        } else {
          // Warm alabaster backdrop to make shadow crystal clear
          let bgR = 238, bgG = 234, bgB = 224;
          // Analytical drop shadow
          const sd = roundedBoxSDF(px, py - offY, bx, by, r);
          const shAlpha = (1 - smoothstep(-blur * 0.35, blur, sd)) * 0.34;
          bgR *= 1 - shAlpha;
          bgG *= 1 - shAlpha;
          bgB *= 1 - shAlpha;

          // Inside card fill
          const fillAlpha = 1 - smoothstep(-0.75, 0.75, d);
          if (fillAlpha > 0) {
            const cR = 255, cG = 254, cB = 251;
            const brdMask = brd > 0 ? smoothstep(-brd - 0.75, -brd + 0.75, d) : 0;
            const topR = cR + (184 - cR) * brdMask;
            const topG = cG + (74 - cG) * brdMask;
            const topB = cB + (39 - cB) * brdMask;
            bgR = bgR + (topR - bgR) * fillAlpha;
            bgG = bgG + (topG - bgG) * fillAlpha;
            bgB = bgB + (topB - bgB) * fillAlpha;
          }
          data[o] = bgR; data[o + 1] = bgG; data[o + 2] = bgB; data[o + 3] = 255;
        }
      }
    }
    sCtx.putImageData(sImg, 0, 0);

    if (sdfMode === 'render') {
      sCtx.fillStyle = '#181715';
      sCtx.font = '600 16px "IBM Plex Sans", sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText('Single SDF Quad + Shadow', SW / 2, SH / 2 - 4);
      sCtx.fillStyle = '#767066';
      sCtx.font = '11px "JetBrains Mono", monospace';
      sCtx.fillText('1 draw call · infinite crispness', SW / 2, SH / 2 + 16);
    }
  }

  ['#gpui-rad', '#gpui-brd', '#gpui-shd', '#gpui-off'].forEach((s) => {
    container.querySelector(s).addEventListener('input', drawSDF);
  });
  container.querySelectorAll('#gpui-mode-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#gpui-mode-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sdfMode = btn.dataset.mode;
      drawSDF();
    });
  });
  drawSDF();

  // --- Lab 12B: Glyph Atlas & Draw-Call Batching ---
  const aCanvas = container.querySelector('#gpui-atlas-canvas');
  let batchMode = 'gpui';
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789{}[]=>';

  function drawBatchLab() {
    const count = Number(container.querySelector('#gpui-count').value);
    container.querySelector('#gpui-count-lbl').textContent = count;

    const calls = batchMode === 'gpui' ? 3 : count;
    const cpuMs = batchMode === 'gpui' ? 0.06 + count * 0.00018 : count * 0.011;
    const pct = (cpuMs / 8.33) * 100;

    const callsEl = container.querySelector('#gpui-calls-val');
    const cpuEl = container.querySelector('#gpui-cpu-val');
    const pctEl = container.querySelector('#gpui-pct-val');
    callsEl.textContent = calls.toLocaleString();
    callsEl.className = 'metric-value ' + (calls <= 10 ? 'teal' : 'warn');
    cpuEl.textContent = `${cpuMs.toFixed(2)} ms`;
    cpuEl.className = 'metric-value ' + (cpuMs < 2 ? 'blue' : cpuMs < 7 ? 'ochre' : 'warn');
    pctEl.textContent = `${pct.toFixed(0)}% used`;
    pctEl.className = 'metric-value ' + (pct < 40 ? 'teal' : pct < 90 ? 'ochre' : 'warn');

    const { ctx, w, h } = fitCanvas(aCanvas, 680, 190);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    // Left: GPU Glyph Atlas visualization
    ctx.fillStyle = '#1a1d22';
    ctx.strokeStyle = '#2b2f36';
    ctx.fillRect(16, 26, 232, 148);
    ctx.strokeRect(16, 26, 232, 148);
    ctx.fillStyle = '#9b9589';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('GPU GLYPH ATLAS (512×512 VRAM)', 16, 17);

    const cols = 11;
    const cell = 19;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < glyphs.length; i++) {
      const gx = 24 + (i % cols) * (cell + 1);
      const gy = 34 + Math.floor(i / cols) * (cell + 1);
      ctx.fillStyle = i % 7 === 0 ? 'rgba(184, 74, 39, 0.28)' : 'rgba(109, 168, 201, 0.14)';
      ctx.fillRect(gx, gy, cell - 1, cell - 1);
      ctx.fillStyle = '#f2efe9';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(glyphs[i], gx + cell * 0.48, gy + cell * 0.5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Right: Draw-Call Batch Bar Timeline
    const rx = 276, rw = w - 296;
    ctx.fillStyle = '#9b9589';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(
      batchMode === 'gpui'
        ? `GPUI FRAME: ${count} UI ELEMENTS → 3 BATCHED DRAW CALLS`
        : `NAIVE FRAME: ${count} UI ELEMENTS → ${count} SEPARATE DRAW CALLS`,
      rx,
      17
    );

    // 8.33ms 120Hz marker
    const budgetX = rx + rw * 0.62;
    ctx.strokeStyle = 'rgba(79,176,150,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(budgetX, 28); ctx.lineTo(budgetX, 172); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6db8a3';
    ctx.fillText('8.33ms (120Hz)', budgetX + 5, 169);

    if (batchMode === 'gpui') {
      const bars = [
        { label: 'Shadows', frac: 0.08, col: '#9a6510' },
        { label: 'SDF Quads', frac: 0.12, col: '#1b4d6b' },
        { label: 'Glyphs', frac: 0.10, col: '#1f6e5c' },
      ];
      let xOff = rx;
      bars.forEach((b, idx) => {
        const bw = Math.min(Math.max(24, rw * b.frac * (count / 900 + 0.45)), rw - (xOff - rx));
        const y = 44 + idx * 36;
        const label = `${idx + 1}. ${b.label}`;
        ctx.fillStyle = b.col;
        ctx.fillRect(xOff, y, bw, 24);
        ctx.fillStyle = '#f2efe9';
        ctx.font = '10px "JetBrains Mono", monospace';
        const textW = ctx.measureText(label).width;
        if (bw >= textW + 16) {
          ctx.fillText(label, xOff + 8, y + 16);
        } else {
          ctx.fillText(label, xOff + bw + 8, y + 16);
        }
        xOff += Math.min(bw, 55);
      });
    } else {
      const shown = Math.min(count, 160);
      const barW = Math.min(rw, (cpuMs / 8.33) * (rw * 0.62));
      const slot = Math.max(1.5, barW / shown);
      for (let i = 0; i < shown; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#b84a27' : '#d96f4a';
        ctx.fillRect(rx + i * slot, 52, Math.max(1, slot - 0.5), 76);
      }
      ctx.fillStyle = '#ffb39a';
      ctx.font = '10.5px "JetBrains Mono", monospace';
      ctx.fillText(`${count} driver flushes + state switches`, rx, 146);
    }
  }

  container.querySelector('#gpui-count').addEventListener('input', drawBatchLab);
  container.querySelectorAll('#gpui-batch-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#gpui-batch-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      batchMode = btn.dataset.batch;
      drawBatchLab();
    });
  });
  drawBatchLab();

  cleanup.add(() => {});
}
