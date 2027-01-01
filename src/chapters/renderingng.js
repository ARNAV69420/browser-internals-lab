import { deepDive, escapeHtml, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'renderingng',
  num: '05',
  title: 'RenderingNG Architecture',
  subtitle: '12 stages, Viz, Local Frame Trees, helper threads & input routing',
  readTime: '22 min',
  cardDesc:
    'Chromium’s complete RenderingNG architecture: all 12 dual-thread pipeline stages, Site-Isolated Render/Browser/Viz processes, Display Compositor vs GPU main thread, Local Frame Tree Fragments, Sync Tokens, and 4 real multi-tab traces.',
  labsCount: '3 Interactive Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 05 · Rendering Core Finale</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">22 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Chromium RenderingNG</span>
    </div>
    <h1 class="chapter-title">RenderingNG Architecture</h1>
    <p class="chapter-lead">
      Chapters 01–04 taught how a single tab parses HTML, runs JS, lays out CSS, and paces a frame. <strong>RenderingNG</strong> is how Chromium scales that across <em>dozens of tabs, cross-site iframes, GPU drivers, and CPU cores</em> without letting one slow site freeze your browser—or let a buggy GPU driver crash the OS.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll master</div>
      <ul>
        <li>The <strong>4 core tasks of rendering</strong> and how all <strong>12 RenderingNG pipeline stages</strong> map across Main Thread, Compositor, and Viz (including dual-thread <code>Animate</code> &amp; <code>Scroll</code>).</li>
        <li>Why Chromium splits rendering across <strong>Render Processes</strong>, <strong>1 Browser Process</strong>, and <strong>1 Viz Process</strong>—plus the <strong>3 threading optimization patterns</strong> (helper threads, multiple buffering, pipeline parallelization).</li>
        <li><strong>Local Frame Tree Fragments:</strong> how connected components of same-site frames determine Blink renderer instances across nested cross-site iframes.</li>
        <li>All <strong>4 real architecture traces</strong>: DOM change with non-blocking <strong>Sync Tokens</strong>, compositor <code>transform</code> transition, full <strong>scroll <code>preventDefault()</code> round-trip</strong>, and cross-site iframe click routing.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">5.0 The 4 Tasks of Rendering &amp; What Gets Rendered</h2>
      <p>
        At the highest level, a browser rendering engine exists to do exactly <strong>four jobs</strong>:
      </p>
      <ol>
        <li><strong>Render</strong> contents into pixels on the screen.</li>
        <li><strong>Animate</strong> visual effects on those contents from one state to another.</li>
        <li><strong>Scroll</strong> smoothly in response to user input.</li>
        <li><strong>Route input</strong> efficiently to the right process, thread, and DOM element so scripts and browser UI can respond.</li>
      </ol>
      <p>
        Its inputs are a <strong>tree of frames</strong> for each browser tab (plus the browser UI itself) and a stream of raw hardware input events (touch, mouse, keyboard). A <strong>frame</strong> is an HTML document plus its URL—containing DOM state, CSS, canvases, and external resources (images, video, fonts, SVG)—organized recursively via <code>&lt;iframe&gt;</code>s. A <strong>visual effect</strong> is any graphical operation applied to a bitmap: <em>scroll, transform, clip, filter, opacity, or blend</em>.
      </p>

      <h2 class="section-heading">5.1 The Full 12-Stage RenderingNG Pipeline</h2>
      <p>
        Chapters 03 and 04 walked through the main stages inside one tab. RenderingNG formalizes the <strong>entire 12-stage contract</strong> across three execution environments—color-coded below: <strong style="color:#1f6e5c">Green</strong> = Render Process Main Thread, <strong style="color:#9a6510">Ochre</strong> = Render Process Compositor Thread, <strong style="color:#b84a27">Vermilion</strong> = Viz Process. Notice that <strong>Animate</strong> and <strong>Scroll</strong> carry <em>both</em> green and ochre dots because they can execute on either thread!
      </p>
    </div>

    <div class="diagram-card" style="overflow-x:auto">
      <svg viewBox="0 0 1000 264" style="min-width:760px;width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Full 12-stage Chromium RenderingNG pipeline diagram color-coded by thread and process">
        <defs>
          <marker id="rng-arr" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#4a463f"/></marker>
          <marker id="rng-arr-o" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#9a6510"/></marker>
          <linearGradient id="rng-split" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e4f1ed"/>
            <stop offset="50%" stop-color="#e4f1ed"/>
            <stop offset="50%" stop-color="#f6efe0"/>
            <stop offset="100%" stop-color="#f6efe0"/>
          </linearGradient>
        </defs>
        <g font-family="JetBrains Mono, monospace" font-size="9">
          <!-- Legend bar -->
          <circle cx="24" cy="18" r="5" fill="#1f6e5c"/>
          <text x="34" y="21" fill="#1f6e5c" font-weight="700" font-size="8">Render Main Thread (Blink)</text>
          <circle cx="215" cy="18" r="5" fill="#9a6510"/>
          <text x="225" y="21" fill="#9a6510" font-weight="700" font-size="8">Render Compositor Thread (+ Helpers)</text>
          <circle cx="468" cy="18" r="5" fill="#b84a27"/>
          <text x="478" y="21" fill="#b84a27" font-weight="700" font-size="8">Viz Process (GPU)</text>
          <rect x="612" y="12" width="16" height="12" rx="2" fill="url(#rng-split)" stroke="#767066" stroke-width="0.7"/>
          <text x="634" y="21" fill="#4a463f" font-size="8">Dual-thread (Main OR Compositor!)</text>

          <!-- ROW 1: Stages 1–6 -->
          <!-- 1. Animate (Dual) -->
          <rect x="16" y="46" width="136" height="58" rx="5" fill="url(#rng-split)" stroke="#767066" stroke-width="1.2"/>
          <circle cx="30" cy="60" r="4" fill="#1f6e5c"/><circle cx="42" cy="60" r="4" fill="#9a6510"/>
          <text x="84" y="63" text-anchor="middle" fill="#181715" font-weight="700" font-size="9.5">1. Animate</text>
          <text x="84" y="79" text-anchor="middle" fill="#4a463f" font-size="7.2">ComputedStyle or</text>
          <text x="84" y="90" text-anchor="middle" fill="#4a463f" font-size="7.2">Property Trees</text>

          <line x1="152" y1="75" x2="174" y2="75" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>

          <!-- 2. Style -->
          <rect x="176" y="46" width="128" height="58" rx="5" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="240" y="64" text-anchor="middle" fill="#1f6e5c" font-weight="700" font-size="9.5">2. Style</text>
          <text x="240" y="79" text-anchor="middle" fill="#4a463f" font-size="7.2">Apply CSS → DOM</text>
          <text x="240" y="90" text-anchor="middle" fill="#767066" font-size="7">ComputedStyle</text>

          <line x1="304" y1="75" x2="326" y2="75" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>

          <!-- 3. Layout -->
          <rect x="328" y="46" width="136" height="58" rx="5" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="396" y="64" text-anchor="middle" fill="#1f6e5c" font-weight="700" font-size="9.5">3. Layout</text>
          <text x="396" y="79" text-anchor="middle" fill="#4a463f" font-size="7.2">Size &amp; position</text>
          <text x="396" y="90" text-anchor="middle" fill="#767066" font-size="7">Immutable Fragments</text>

          <line x1="464" y1="75" x2="486" y2="75" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>

          <!-- 4. Pre-paint -->
          <rect x="488" y="46" width="142" height="58" rx="5" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="559" y="64" text-anchor="middle" fill="#1f6e5c" font-weight="700" font-size="9.5">4. Pre-paint</text>
          <text x="559" y="79" text-anchor="middle" fill="#4a463f" font-size="7.2">Build Property Trees</text>
          <text x="559" y="90" text-anchor="middle" fill="#767066" font-size="7">Invalidate tiles</text>

          <line x1="630" y1="75" x2="652" y2="75" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>

          <!-- 5. Scroll (Dual) -->
          <rect x="654" y="46" width="142" height="58" rx="5" fill="url(#rng-split)" stroke="#767066" stroke-width="1.2"/>
          <circle cx="668" cy="60" r="4" fill="#1f6e5c"/><circle cx="680" cy="60" r="4" fill="#9a6510"/>
          <text x="729" y="63" text-anchor="middle" fill="#181715" font-weight="700" font-size="9.5">5. Scroll</text>
          <text x="729" y="79" text-anchor="middle" fill="#4a463f" font-size="7.2">Update scroll offset</text>
          <text x="729" y="90" text-anchor="middle" fill="#4a463f" font-size="7.2">in Property Trees</text>

          <line x1="796" y1="75" x2="818" y2="75" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>

          <!-- 6. Paint -->
          <rect x="820" y="46" width="164" height="58" rx="5" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="902" y="64" text-anchor="middle" fill="#1f6e5c" font-weight="700" font-size="9.5">6. Paint</text>
          <text x="902" y="79" text-anchor="middle" fill="#4a463f" font-size="7.2">Record Display List</text>
          <text x="902" y="90" text-anchor="middle" fill="#767066" font-size="7">How to raster tiles</text>

          <!-- Wrap connector 6 -> 7 -->
          <path d="M902 104 V126 H84 V146" fill="none" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>
          <rect x="425" y="117" width="150" height="16" rx="3" fill="#ede9df" stroke="#bab2a2" stroke-width="0.7"/>
          <text x="500" y="128" text-anchor="middle" fill="#181715" font-size="7.2" font-weight="700">Main → Compositor Handoff</text>

          <!-- ROW 2: Stages 7–12 -->
          <!-- 7. Commit -->
          <rect x="16" y="148" width="136" height="58" rx="5" fill="#f6efe0" stroke="#9a6510"/>
          <text x="84" y="166" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="9.5">7. Commit</text>
          <text x="84" y="181" text-anchor="middle" fill="#4a463f" font-size="7.2">Copy Property Trees</text>
          <text x="84" y="192" text-anchor="middle" fill="#767066" font-size="7">+ Display List</text>

          <line x1="152" y1="177" x2="174" y2="177" stroke="#9a6510" stroke-width="1.3" marker-end="url(#rng-arr-o)"/>

          <!-- 8. Layerize -->
          <rect x="176" y="148" width="128" height="58" rx="5" fill="#f6efe0" stroke="#9a6510"/>
          <text x="240" y="166" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="9.5">8. Layerize</text>
          <text x="240" y="181" text-anchor="middle" fill="#4a463f" font-size="7.2">Split Display List</text>
          <text x="240" y="192" text-anchor="middle" fill="#767066" font-size="7">Composited Layers</text>

          <line x1="304" y1="177" x2="326" y2="177" stroke="#9a6510" stroke-width="1.3" marker-end="url(#rng-arr-o)"/>

          <!-- 9. Raster / Decode / Paint Worklets -->
          <rect x="328" y="148" width="166" height="58" rx="5" fill="#f6efe0" stroke="#9a6510"/>
          <text x="411" y="164" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="8.6">9. Raster, Decode</text>
          <text x="411" y="176" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="8.6">&amp; Paint Worklets</text>
          <text x="411" y="192" text-anchor="middle" fill="#767066" font-size="7">→ GPU Texture Tiles</text>

          <line x1="494" y1="177" x2="516" y2="177" stroke="#9a6510" stroke-width="1.3" marker-end="url(#rng-arr-o)"/>

          <!-- 10. Activate -->
          <rect x="518" y="148" width="146" height="58" rx="5" fill="#f6efe0" stroke="#9a6510"/>
          <text x="591" y="166" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="9.5">10. Activate</text>
          <text x="591" y="181" text-anchor="middle" fill="#4a463f" font-size="7.2">Emit CompositorFrame</text>
          <text x="591" y="192" text-anchor="middle" fill="#767066" font-size="7">Tiles + Visual Effects</text>

          <line x1="664" y1="177" x2="686" y2="177" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>

          <!-- 11. Aggregate (Viz) -->
          <rect x="688" y="148" width="148" height="58" rx="5" fill="#f7eae4" stroke="#b84a27"/>
          <text x="762" y="166" text-anchor="middle" fill="#b84a27" font-weight="700" font-size="9.5">11. Aggregate</text>
          <text x="762" y="181" text-anchor="middle" fill="#4a463f" font-size="7.2">Merge all tabs + UI</text>
          <text x="762" y="192" text-anchor="middle" fill="#767066" font-size="7">Global CompositorFrame</text>

          <line x1="836" y1="177" x2="858" y2="177" stroke="#4a463f" stroke-width="1.3" marker-end="url(#rng-arr)"/>

          <!-- 12. Draw (Viz) -->
          <rect x="860" y="148" width="124" height="58" rx="5" fill="#f7eae4" stroke="#b84a27"/>
          <text x="922" y="166" text-anchor="middle" fill="#b84a27" font-weight="700" font-size="9.5">12. Draw</text>
          <text x="922" y="181" text-anchor="middle" fill="#4a463f" font-size="7.2">Execute on GPU</text>
          <text x="922" y="192" text-anchor="middle" fill="#767066" font-size="7">Pixels on screen!</text>

          <!-- Fast-path & Video notes -->
          <rect x="16" y="220" width="968" height="30" rx="4" fill="#faf7f2" stroke="#e2ddd2"/>
          <text x="500" y="233" text-anchor="middle" fill="#4a463f" font-size="7.6" font-weight="600">Browser UI uses a simplified version of this same pipeline (sharing code) · Video decodes independently into GPU textures plugged into Stage 10–12!</text>
          <text x="500" y="245" text-anchor="middle" fill="#767066" font-size="7.3">Any unnecessary stage is skipped: compositor-only Animate &amp; Scroll skip Style, Layout, Pre-paint, Paint &amp; Commit completely!</text>
        </g>
      </svg>
      <div class="diagram-caption">
        Chromium's exact <strong>12-stage RenderingNG pipeline</strong>. Notice <code>Animate</code> (1) and <code>Scroll</code> (5) execute on <strong>either</strong> the Main Thread or the Compositor Thread—when Layout/Pre-paint/Paint can be skipped, they stay 100% off the Main Thread.
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 05C · Pipeline Stage Skipper</span>
          <span class="lab-title">Which of the 12 RenderingNG Stages Actually Run?</span>
        </div>
        <div class="seg-group" id="rng-skip-pick">
          <button class="seg-btn active" data-act="transform">transform</button>
          <button class="seg-btn" data-act="scroll-ok">Passive Scroll</button>
          <button class="seg-btn" data-act="scroll-block">Non-passive Scroll</button>
          <button class="seg-btn" data-act="color">color change</button>
          <button class="seg-btn" data-act="width">width change</button>
          <button class="seg-btn" data-act="video">&lt;video&gt; frame</button>
        </div>
      </div>
      <div class="lab-body">
        <div id="rng-skip-grid" style="display:grid;grid-template-columns:repeat(6, minmax(0,1fr));gap:0.4rem;margin-bottom:0.8rem"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;padding:0.65rem 0.8rem;background:var(--bg-subtle);border-radius:var(--radius-sm);border:1px solid var(--border-light)">
          <div id="rng-skip-desc" style="font-size:0.84rem;color:var(--ink-secondary);flex:1;min-width:220px"></div>
          <div id="rng-skip-badge" style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;padding:0.2rem 0.5rem;border-radius:99px"></div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">5.2 CPU Processes: Site Isolation, Browser Process &amp; Viz</h2>
      <p>
        Splitting RenderingNG across OS CPU processes delivers <strong>performance isolation</strong>, <strong>security isolation</strong> (between sites and from browser secrets), and <strong>crash stability</strong> (away from flaky GPU drivers):
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>CPU Process</th>
              <th>Count</th>
              <th>Rendering Responsibilities</th>
              <th>Key Isolation Nuances</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Render Process</strong></td>
              <td>Many (1 per site + tab)</td>
              <td>Renders, animates, scrolls, and routes input for a single site+tab combo.</td>
              <td><strong>Different sites always live in separate processes</strong> on desktop (when possible on mobile). Cross-site iframes get their own process! Related tabs (<code>window.open</code>) or desktop memory pressure may share same-site processes.</td>
            </tr>
            <tr>
              <td><strong>Browser Process</strong></td>
              <td><strong>1</strong></td>
              <td>Renders &amp; animates browser UI (address bar, tabs, icons), routes all remaining input to render processes.</td>
              <td>Why only 1? Only one window/tab is focused at once; inactive tabs deactivate and drop GPU memory! Complex UI features increasingly use <strong>WebUI</strong> (render processes) for convenience, not isolation.</td>
            </tr>
            <tr>
              <td><strong>Viz Process</strong></td>
              <td><strong>1</strong></td>
              <td>Aggregates compositor frames from all render processes + browser process; rasters &amp; draws via the GPU.</td>
              <td>Usually only 1 GPU &amp; screen. Isolates Chromium from <strong>vendor GPU driver bugs/crashes</strong> and hardens security for low-level GPU APIs like <strong>Vulkan</strong>.</td>
            </tr>
            <tr>
              <td><strong>Utility Process</strong><br><span style="font-size:0.72rem;color:var(--ink-muted)">(optional)</span></td>
              <td>On demand</td>
              <td>Decodes protected / DRM video content safely outside the renderer.</td>
              <td>On older <strong>Android WebView</strong>, browser + render share one process with the embedding app (and only 1 render process exists—unlike Chrome on Android!).</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="section-heading">5.3 Thread Architecture &amp; The 3 Optimization Patterns</h2>
      <p>
        Inside each process, RenderingNG separates threads using three classic systems-engineering patterns:
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Process</th>
              <th>Thread(s)</th>
              <th>What Runs Here</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Render Process</strong></td>
              <td><strong>Main thread</strong> (1)</td>
              <td>JS, rendering event loop, document lifecycle, hit testing, event dispatch, HTML/CSS parsing.</td>
            </tr>
            <tr>
              <td><strong>Render Process</strong></td>
              <td><strong>Main thread helpers</strong> &amp; <strong>Web Workers</strong></td>
              <td>Off-thread <code>createImageBitmap</code> / Canvas blob encode-decode; Workers run JS &amp; <code>OffscreenCanvas</code> event loops.</td>
            </tr>
            <tr>
              <td><strong>Render Process</strong></td>
              <td><strong>Compositor thread</strong> (1)</td>
              <td>Input events, scrolling &amp; visual-effect animations, optimal layerization, coordinates decode / Paint Worklet / raster tasks.</td>
            </tr>
            <tr>
              <td><strong>Render Process</strong></td>
              <td><strong>Compositor helper threads</strong> (scales by CPU/battery)</td>
              <td>Coordinate Viz raster tasks, execute image decodes, Paint Worklets, and <strong>CPU fallback raster</strong> when GPU acceleration fails! More threads on desktop, fewer on mobile.</td>
            </tr>
            <tr>
              <td><strong>Render Process</strong></td>
              <td><strong>Media / demuxer / audio threads</strong></td>
              <td>Decode, process, and synchronize video &amp; audio streams in parallel with the main rendering pipeline.</td>
            </tr>
            <tr>
              <td><strong>Browser Process</strong></td>
              <td><strong>Combined Render &amp; Compositing thread</strong> (1) + helpers</td>
              <td>Browser UI has <em>no long JS tasks by design</em>, so main + compositor share one thread! Helpers do image decode &amp; fallback raster.</td>
            </tr>
            <tr>
              <td><strong>Viz Process</strong></td>
              <td><strong>GPU main thread</strong> (1)</td>
              <td>Rasters display lists &amp; video frames into GPU texture tiles and draws compositor frames. Kept single-threaded because multi-threaded GPU APIs are fragile (a core motivation for Vulkan!).</td>
            </tr>
            <tr>
              <td><strong>Viz Process</strong></td>
              <td><strong>Display compositor thread</strong> (1)</td>
              <td>Aggregates &amp; optimizes compositor frames from all render processes + browser UI. Separated so unpredictable <strong>vendor GPU driver stalls</strong> on the GPU main thread can't freeze aggregation!</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul>
        <li><strong>Pattern 1 — Helper Threads:</strong> Offload slow subtasks (image decode, bitmap creation, Paint Worklets, fallback raster) so the parent thread stays responsive to concurrent requests.</li>
        <li><strong>Pattern 2 — Multiple Buffering:</strong> Keep displaying the previous finished frame/tiles while rendering new ones (Active Tree vs Pending Tree; front vs back buffer) to hide rendering latency.</li>
        <li><strong>Pattern 3 — Pipeline Parallelization:</strong> Run different stages of the pipeline simultaneously across threads and processes—so compositor scroll/animation executes in parallel while the main thread runs JS or Layout!</li>
      </ul>

      <h2 class="section-heading">5.4 Software Components &amp; Local Frame Tree Fragments</h2>
      <p>
        Inside each Render Process, code is split into clean components on the two primary threads:
      </p>
      <ul>
        <li><strong>Blink Renderer (Main Thread):</strong> (1) <em>Local frame tree fragment</em> · (2) <em>DOM &amp; Canvas APIs</em> · (3) <em>Document lifecycle runner</em> (executes stages up through Commit) · (4) <em>Input event hit testing &amp; dispatching</em> · (5) <em>Rendering event loop scheduler &amp; runner</em> (display-cadence aligned).</li>
        <li><strong>Compositor Thread:</strong> (1) <em>Data handler</em> (composited layer list, display lists, property trees) · (2) <em>Lifecycle runner</em> (animate, scroll, composite, raster, decode, activate) · (3) <em>Input &amp; hit test handler</em> (hit-tests at composited-layer resolution to decide whether scroll stays on compositor and which render process to target).</li>
      </ul>
      <p>
        Now comes one of the subtlest ideas in RenderingNG: <strong>a Local Frame Tree Fragment</strong>. Color every frame (page + iframes) by which render process owns it. A <strong>local frame tree fragment</strong> is a <em>connected component of the same color</em>. Even if a top-level <code>site-a.com</code> embeds <code>site-b.com</code> which embeds <code>site-a.com</code> again, the outer and inner <code>site-a.com</code> frames are <strong>disconnected</strong>—so they get <strong>two separate Blink renderer components</strong>!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 05A · Interactive Frame Tree</span>
          <span class="lab-title">Local Frame Tree Fragments &amp; Blink Renderer Ownership</span>
        </div>
        <div class="seg-group" id="rng-ft-pick">
          <button class="seg-btn active" data-node="a-root">Site A (Root)</button>
          <button class="seg-btn" data-node="a-child">Site A (Iframe)</button>
          <button class="seg-btn" data-node="b-mid">Site B (Iframe)</button>
          <button class="seg-btn" data-node="c-leaf">Site C (Iframe)</button>
          <button class="seg-btn" data-node="a-nested">Site A (Nested)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="diagram-card" style="margin:0 0 0.75rem 0;padding:0.75rem;overflow-x:auto">
          <svg id="rng-ft-svg" viewBox="0 0 760 242" style="min-width:560px;width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interactive Local Frame Tree Fragment connected component diagram"></svg>
        </div>
        <div id="rng-ft-info" style="padding:0.7rem 0.85rem;background:var(--bg-subtle);border:1px solid var(--border-light);border-radius:var(--radius-sm);font-size:0.84rem;color:var(--ink-secondary);line-height:1.58"></div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">5.5 Architecture in Practice: 3 Tabs, 4 Real End-to-End Traces</h2>
      <p>
        Suppose a user has three open tabs right now:
      </p>
      <ul>
        <li><strong>Tab 1:</strong> <code>foo.com</code> containing same-site iframe <code>#one</code> (<code>foo.com/other-url</code>) and cross-site iframe <code>#two</code> (<code>bar.com</code>)</li>
        <li><strong>Tab 2:</strong> <code>bar.com</code> (note: same site as iframe <code>#two</code>!)</li>
        <li><strong>Tab 3:</strong> <code>baz.com</code></li>
      </ul>
      <p>
        Step through all <strong>four real RenderingNG scenarios</strong> below to see the exact process-to-process messages, <strong>Sync Tokens</strong>, and <code>preventDefault()</code> round-trips!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 05B · Multi-Process Tracer</span>
          <span class="lab-title">Step Through All 4 Real RenderingNG Walkthroughs</span>
        </div>
        <div class="seg-group" id="rng-trace-pick">
          <button class="seg-btn active" data-tr="dom">1. DOM Change</button>
          <button class="seg-btn" data-tr="anim">2. Transform</button>
          <button class="seg-btn" data-tr="scroll">3. Scroll</button>
          <button class="seg-btn" data-tr="click">4. Iframe Click</button>
        </div>
      </div>
      <div class="lab-body">
        <div style="display:flex;gap:0.45rem;align-items:center;flex-wrap:wrap;margin-bottom:0.75rem">
          <button class="btn btn-sm btn-primary" id="rng-tr-next">Next Step →</button>
          <button class="btn btn-sm" id="rng-tr-prev">← Prev</button>
          <button class="btn btn-sm" id="rng-tr-reset">Reset</button>
          <span id="rng-tr-fast-wrap" style="display:none;margin-left:0.5rem">
            <label style="font-family:var(--font-mono);font-size:0.72rem;cursor:pointer;display:flex;align-items:center;gap:0.3rem;color:var(--accent-teal)">
              <input type="checkbox" id="rng-tr-fast"/> Event #2+ (scroll already started — skip Main Thread!)
            </label>
          </span>
          <span id="rng-tr-counter" style="margin-left:auto;font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-muted)">Step 1</span>
        </div>

        <div class="diagram-card" style="margin:0 0 0.75rem 0;padding:0.7rem;overflow-x:auto">
          <svg id="rng-tr-svg" viewBox="0 0 780 210" style="min-width:600px;width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interactive multi-process message trace diagram across Browser, Renderers, and Viz"></svg>
        </div>

        <div id="rng-tr-card" style="padding:0.75rem 0.9rem;background:var(--bg-subtle);border:1px solid var(--border);border-radius:var(--radius-sm);font-size:0.86rem;line-height:1.58;color:var(--ink-primary)"></div>
      </div>
    </div>

    ${deepDive(
      'Sync Tokens, Android WebView & WebUI — 3 subtle RenderingNG engineering details',
      `<ul>
         <li><strong>Sync Tokens (Zero-Stall Raster):</strong> In Trace 1 ("DOM Change"), the compositor thread sends raster tasks to Viz and then submits a <code>CompositorFrame</code> <em>without waiting for the GPU to finish rastering</em>! It attaches a lightweight <strong>Sync Token</strong> (a command-buffer fence). Viz simply ensures every referenced raster task resolves before its Display Compositor executes the final Draw—keeping CPU threads roaring ahead in parallel.</li>
         <li><strong>Android WebView Exception:</strong> Unlike Chrome for Android (which uses full multi-process isolation), older Android <code>WebView</code> merges the browser and render process into the <em>embedding app's process</em> (with just 1 render process). WebView also uses a separate OS-level render thread for Draw because of how native Android views embed it.</li>
         <li><strong>WebUI:</strong> Complex internal Chromium screens (Settings, Extensions, History) increasingly run inside render processes as <strong>WebUI</strong>—not for performance isolation, but to reuse Blink's rich layout/CSS engine instead of hand-coding native C++ dialogs.</li>
       </ul>`
    )}

    ${quizHtml(
      'rng-q1',
      'Inside the Viz process, why is the Display Compositor thread separated from the GPU Main thread?',
      [
        'Because HTML parsing runs inside the Display Compositor',
        'So frame aggregation stays responsive and never blocks on unpredictable slowdowns in vendor-specific GPU drivers on the GPU Main thread',
        'Because Web Workers can only talk to the Display Compositor',
        'To allow every iframe to share a single OpenGL context',
      ],
      1,
      'The GPU Main thread calls into external, vendor-specific GPU drivers that can stall unpredictably. Keeping the Display Compositor on its own thread prevents driver hiccups from blocking aggregation of CompositorFrames.'
    )}

    ${quizHtml(
      'rng-q2',
      'Suppose site-a.com embeds an iframe from site-b.com, which embeds an iframe back from site-a.com. How many Local Frame Tree Fragments (and Blink renderer components) are created?',
      [
        'One total — all frames share a single Blink renderer',
        'Two — one for site-a.com (both frames combined) and one for site-b.com',
        'Three — the outer site-a.com and inner site-a.com are disconnected in the frame tree, so each connected component gets its own Blink renderer',
        'Zero — iframes run entirely inside the Viz process',
      ],
      2,
      'A Local Frame Tree Fragment is a connected component of frames in the same render process. Because site-b.com sits in between them, the outer and inner site-a.com frames are disconnected and get separate Blink renderer instances (even if they share the same render process!).'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 05C: 12-Stage Pipeline Skip Simulator ---
  const STAGES = [
    { num: 1, name: 'Animate', owner: 'dual' },
    { num: 2, name: 'Style', owner: 'main' },
    { num: 3, name: 'Layout', owner: 'main' },
    { num: 4, name: 'Pre-paint', owner: 'main' },
    { num: 5, name: 'Scroll', owner: 'dual' },
    { num: 6, name: 'Paint', owner: 'main' },
    { num: 7, name: 'Commit', owner: 'comp' },
    { num: 8, name: 'Layerize', owner: 'comp' },
    { num: 9, name: 'Raster / Decode', owner: 'comp' },
    { num: 10, name: 'Activate', owner: 'comp' },
    { num: 11, name: 'Aggregate', owner: 'viz' },
    { num: 12, name: 'Draw', owner: 'viz' },
  ];

  const SKIP_ACTS = {
    transform: {
      hit: [1, 10, 11, 12],
      mode: { 1: 'comp' },
      badge: 'Compositor + Viz ONLY',
      badgeBg: 'var(--accent-teal-soft)',
      badgeFg: 'var(--accent-teal)',
      desc: '<strong>CSS <code>transform</code> / <code>opacity</code> animation:</strong> Animate mutates the existing Property Tree directly on the <strong>Compositor Thread</strong>. Skips Style, Layout, Pre-paint, Paint, Commit, Layerize, and Raster—120 Hz even when Main Thread JS is completely frozen!',
    },
    'scroll-ok': {
      hit: [5, 10, 11, 12],
      mode: { 5: 'comp' },
      badge: 'Compositor Fast Path',
      badgeBg: 'var(--accent-teal-soft)',
      badgeFg: 'var(--accent-teal)',
      desc: '<strong>Passive scroll (or event #2+ of an active scroll):</strong> Scroll mutates scroll offset inside Property Trees on the Compositor Thread and re-activates a new CompositorFrame. Zero Main Thread blocking!',
    },
    'scroll-block': {
      hit: [5, 10, 11, 12],
      mode: { 5: 'main' },
      badge: 'Stalls on Main Thread!',
      badgeBg: 'var(--accent-vermilion-soft)',
      badgeFg: 'var(--accent-vermilion)',
      desc: '<strong>Non-passive <code>wheel</code> / <code>touchmove</code> listener:</strong> On the first event, the Compositor must wait for the Main Thread to execute JS and report whether <code>preventDefault()</code> was called before starting the scroll gesture!',
    },
    color: {
      hit: [2, 4, 6, 7, 8, 9, 10, 11, 12],
      mode: {},
      badge: 'Skips Layout!',
      badgeBg: 'var(--accent-ochre-soft)',
      badgeFg: 'var(--accent-ochre)',
      desc: '<strong>Changing <code>color</code> / <code>background</code>:</strong> No geometry moved, so <strong>Layout (3)</strong> is skipped! Runs Style → Pre-paint → Paint (Display List) → Commit → Layerize → Raster affected tiles → Activate → Aggregate → Draw.',
    },
    width: {
      hit: [2, 3, 4, 6, 7, 8, 9, 10, 11, 12],
      mode: {},
      badge: 'Full Main → Viz',
      badgeBg: 'var(--accent-vermilion-soft)',
      badgeFg: 'var(--accent-vermilion)',
      desc: '<strong>Changing <code>width</code> / <code>height</code> / <code>top</code> / <code>left</code>:</strong> Invalidates geometry—hits <strong>Layout (3)</strong> and every downstream stage from Pre-paint through Viz Draw.',
    },
    video: {
      hit: [9, 10, 11, 12],
      mode: {},
      badge: 'Parallel Decode Path',
      badgeBg: 'var(--accent-blue-soft)',
      badgeFg: 'var(--accent-blue)',
      desc: '<strong>Playing <code>&lt;video&gt;</code> frame:</strong> Decodes on dedicated media threads / hardware silicon straight into GPU texture tiles, plugging directly into Stage 10–12 (CompositorFrame → Viz Aggregate → Draw) without touching Main Thread Layout or Paint!',
    },
  };

  function renderSkip(actKey) {
    const cfg = SKIP_ACTS[actKey];
    const grid = container.querySelector('#rng-skip-grid');
    grid.innerHTML = STAGES.map((st) => {
      const on = cfg.hit.includes(st.num);
      const eff = cfg.mode[st.num] || st.owner;
      const col = eff === 'main' ? '#1f6e5c' : eff === 'comp' ? '#9a6510' : '#b84a27';
      const bg = !on
        ? 'var(--bg-page)'
        : eff === 'main'
          ? 'rgba(31,110,92,0.16)'
          : eff === 'comp'
            ? 'rgba(154,101,16,0.18)'
            : 'rgba(184,74,39,0.16)';
      const bd = !on ? 'var(--border-light)' : col;
      const label = eff === 'main' ? 'MAIN' : eff === 'comp' ? 'COMP' : 'VIZ';
      return `<div style="padding:0.42rem 0.35rem;border-radius:5px;text-align:center;background:${bg};border:1.5px solid ${bd};opacity:${on ? 1 : 0.36};font-family:var(--font-mono)">
        <div style="font-size:0.62rem;color:${on ? col : 'var(--ink-muted)'};font-weight:700">${st.num}. ${on ? label : 'SKIP'}</div>
        <div style="font-size:0.71rem;color:var(--ink-primary);font-weight:${on ? 700 : 400};margin-top:0.12rem">${st.name}</div>
      </div>`;
    }).join('');
    container.querySelector('#rng-skip-desc').innerHTML = cfg.desc;
    const b = container.querySelector('#rng-skip-badge');
    b.textContent = cfg.badge;
    b.style.background = cfg.badgeBg;
    b.style.color = cfg.badgeFg;
  }

  container.querySelectorAll('#rng-skip-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#rng-skip-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderSkip(btn.dataset.act);
    });
  });
  renderSkip('transform');

  // --- Lab 05A: Local Frame Tree Fragment Explorer ---
  const FT_NODES = {
    'a-root': {
      title: 'Site A · Top-level frame (Local Frame Tree #1)',
      detail: 'Lives in <strong>Render Process A</strong>. Because its child <code>Site A (Iframe)</code> is the same site and directly connected, they share <strong>one Blink renderer instance</strong> (Local Frame Tree #1). Meanwhile, <code>Site B (Iframe)</code> is a <em>remote frame</em> to this process!',
    },
    'a-child': {
      title: 'Site A · Same-site child iframe (Local Frame Tree #1)',
      detail: 'Connected directly to <code>Site A (Root)</code> with the same color → <strong>same Blink renderer</strong> and synchronous JS scripting access (e.g., <code>window.parent.document</code> works!).',
    },
    'b-mid': {
      title: 'Site B · Cross-site iframe (Local Frame Tree #2)',
      detail: 'Lives in <strong>Render Process B</strong> — completely isolated from Site A’s CPU freezes and memory! Both <code>Site A</code> (parent) and <code>Site C</code> (child) are remote frames to this Blink renderer.',
    },
    'c-leaf': {
      title: 'Site C · Cross-site iframe (Local Frame Tree #3)',
      detail: 'Lives in <strong>Render Process C</strong> with its own Blink renderer, Main Thread, and Compositor Thread.',
    },
    'a-nested': {
      title: 'Site A · Disconnected nested iframe (Local Frame Tree #4!)',
      detail: '<strong>The subtle RenderingNG gotcha!</strong> Even though this frame belongs to <strong>Site A</strong> (and may live inside Render Process A), <code>Site B</code> and <code>Site C</code> sit in between it and the root! Because it is a <em>separate connected component</em>, Chromium creates a <strong>separate Blink renderer (#4)</strong> for it.',
    },
  };

  function renderFrameTree(selectedId) {
    const svg = container.querySelector('#rng-ft-svg');
    const nodes = [
      { id: 'a-root', x: 260, y: 20, w: 170, h: 42, fill: '#e4f1ed', stroke: '#1f6e5c', fg: '#1f6e5c', label: 'Site A (Root)', sub: 'LFT #1 · Proc A' },
      { id: 'a-child', x: 90, y: 98, w: 170, h: 42, fill: '#e4f1ed', stroke: '#1f6e5c', fg: '#1f6e5c', label: 'Site A (Iframe)', sub: 'LFT #1 · Proc A' },
      { id: 'b-mid', x: 380, y: 98, w: 170, h: 42, fill: '#f6efe0', stroke: '#9a6510', fg: '#9a6510', label: 'Site B (Iframe)', sub: 'LFT #2 · Proc B' },
      { id: 'c-leaf', x: 270, y: 170, w: 170, h: 42, fill: '#e6eff4', stroke: '#1b4d6b', fg: '#1b4d6b', label: 'Site C (Iframe)', sub: 'LFT #3 · Proc C' },
      { id: 'a-nested', x: 515, y: 170, w: 190, h: 42, fill: '#e4f1ed', stroke: '#1f6e5c', fg: '#1f6e5c', label: 'Site A (Nested)', sub: 'LFT #4 · Proc A (DISCONNECTED!)' },
    ];
    const edges = [
      ['a-root', 'a-child', '#1f6e5c', false],
      ['a-root', 'b-mid', '#767066', true],
      ['b-mid', 'c-leaf', '#767066', true],
      ['b-mid', 'a-nested', '#b84a27', true],
    ];
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

    // Highlight connected component box for LFT #1 and LFT #4
    const groupBoxes = `
      <rect x="76" y="8" width="368" height="144" rx="8" fill="rgba(31,110,92,0.06)" stroke="#1f6e5c" stroke-dasharray="4,3"/>
      <text x="86" y="24" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#1f6e5c">LFT #1 (1 Blink Renderer)</text>
      <rect x="505" y="158" width="210" height="62" rx="8" fill="rgba(184,74,39,0.06)" stroke="#b84a27" stroke-dasharray="4,3"/>
      <text x="610" y="233" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7.8" font-weight="700" fill="#b84a27">LFT #4 (Separate Blink Renderer!)</text>
    `;

    const edgeSvg = edges
      .map(([a, b, col, dashed]) => {
        const na = byId[a], nb = byId[b];
        return `<line x1="${na.x + na.w / 2}" y1="${na.y + na.h}" x2="${nb.x + nb.w / 2}" y2="${nb.y}" stroke="${col}" stroke-width="${dashed ? 1.5 : 2.2}" ${dashed ? 'stroke-dasharray="4,3"' : ''}/>`;
      })
      .join('');

    const nodeSvg = nodes
      .map((n) => {
        const active = n.id === selectedId;
        return `<g data-ft-id="${n.id}" style="cursor:pointer">
          <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="5" fill="${n.fill}" stroke="${active ? '#181715' : n.stroke}" stroke-width="${active ? 2.6 : 1.3}"/>
          <text x="${n.x + n.w / 2}" y="${n.y + 18}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="${n.fg}">${escapeHtml(n.label)}</text>
          <text x="${n.x + n.w / 2}" y="${n.y + 32}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7.6" fill="#4a463f">${escapeHtml(n.sub)}</text>
        </g>`;
      })
      .join('');

    svg.innerHTML = groupBoxes + edgeSvg + nodeSvg;
    svg.querySelectorAll('[data-ft-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.ftId;
        container.querySelectorAll('#rng-ft-pick .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.node === id));
        renderFrameTree(id);
      });
    });

    const info = FT_NODES[selectedId];
    container.querySelector('#rng-ft-info').innerHTML = `<strong style="color:var(--ink-primary)">${info.title}:</strong> ${info.detail}`;
  }

  container.querySelectorAll('#rng-ft-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#rng-ft-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderFrameTree(btn.dataset.node);
    });
  });
  renderFrameTree('a-root');

  // --- Lab 05B: 4 Real End-to-End Multi-Process Traces ---
  const BOXES = {
    browser: { x: 20, y: 20, w: 138, h: 170, title: 'Browser Proc', sub: 'UI + Input Router', fill: '#ede9df', stroke: '#767066', fg: '#181715' },
    foo: { x: 184, y: 20, w: 140, h: 170, title: 'foo.com Proc', sub: 'Tab 1 + iframe #1', fill: '#e4f1ed', stroke: '#1f6e5c', fg: '#1f6e5c' },
    bar: { x: 348, y: 20, w: 140, h: 170, title: 'bar.com Proc', sub: 'Tab 2 + iframe #2', fill: '#f6efe0', stroke: '#9a6510', fg: '#9a6510' },
    baz: { x: 512, y: 20, w: 118, h: 170, title: 'baz.com Proc', sub: 'Tab 3', fill: '#e6eff4', stroke: '#1b4d6b', fg: '#1b4d6b' },
    viz: { x: 654, y: 20, w: 106, h: 170, title: 'Viz Proc', sub: 'GPU + Display', fill: '#f7eae4', stroke: '#b84a27', fg: '#b84a27' },
  };

  const TRACES = {
    dom: [
      { from: 'foo', to: 'foo', label: 'DOM mutated', text: '<strong>1.</strong> Developer script changes the DOM in Tab 1 (<code>foo.com</code> Render Process).' },
      { from: 'foo', to: 'foo', label: 'Main → Comp', text: '<strong>2.</strong> Blink renderer tells <code>foo.com</code>’s Compositor thread that it needs a render to occur.' },
      { from: 'foo', to: 'viz', label: 'Need BeginFrame', text: '<strong>3.</strong> <code>foo.com</code>’s Compositor asks <strong>Viz</strong> to schedule a render on the next VSync.' },
      { from: 'viz', to: 'foo', label: 'BeginFrame!', text: '<strong>4.</strong> Viz sends the start-of-render signal back to <code>foo.com</code>’s Compositor → forwarded to Blink Main Thread.' },
      { from: 'foo', to: 'foo', label: 'Lifecycle → Commit', text: '<strong>5.</strong> Main Thread runs the document lifecycle (Style → Layout → Pre-paint → Paint) and <strong>Commits</strong> Display List + Property Trees to the Compositor.' },
      { from: 'foo', to: 'viz', label: 'Raster Tasks', text: '<strong>6.</strong> Compositor sends raster tasks to <strong>Viz GPU Main Thread</strong> — and attaches a <strong>Sync Token</strong> so it doesn’t block waiting!' },
      { from: 'foo', to: 'viz', label: 'CompositorFrame', text: '<strong>7.</strong> <code>foo.com</code> sends its <code>CompositorFrame</code> to Viz (even while GPU raster finishes in parallel!).' },
      { from: 'viz', to: 'viz', label: 'Aggregate → Draw', text: '<strong>8.</strong> Viz Display Compositor aggregates frames from <code>foo.com</code>, cross-site iframe <code>bar.com</code>, and Browser UI → once Sync Tokens resolve, GPU Main Thread <strong>Draws</strong> to screen!' },
    ],
    anim: [
      { from: 'bar', to: 'bar', label: 'Tick transform', text: '<strong>1.</strong> On Tab 2 (<code>bar.com</code>), the Compositor thread ticks the CSS <code>transform</code> transition inside its compositor event loop — <strong>Main Thread untouched!</strong>' },
      { from: 'bar', to: 'bar', label: 'Mutate Prop Tree', text: '<strong>2.</strong> Updates the Transform Property Tree node and re-runs the compositor lifecycle (no Style, Layout, or Paint!).' },
      { from: 'bar', to: 'viz', label: 'CompositorFrame', text: '<strong>3.</strong> Sends the updated <code>CompositorFrame</code> straight to <strong>Viz</strong>.' },
      { from: 'viz', to: 'viz', label: 'Aggregate → Draw', text: '<strong>4.</strong> Viz aggregates <code>foo.com</code> + <code>bar.com</code> + Browser UI and executes Draw on the GPU — silky 120 Hz even if JS is blocked!' },
    ],
    scroll: [
      { from: 'browser', to: 'baz', label: 'Raw input event', text: '<strong>1.</strong> Mouse wheel / touch event arrives at the <strong>Browser Process</strong> and is routed to <code>baz.com</code>’s Compositor thread.' },
      { from: 'baz', to: 'baz', label: 'Check preventDefault()', text: '<strong>2.</strong> On event #1, Compositor checks whether Main Thread has non-passive listeners (<code>wheel</code> / <code>touchmove</code>) and sends the event to Main Thread to check <code>preventDefault()</code>.' },
      { from: 'baz', to: 'browser', label: 'Not cancelled!', text: '<strong>3.</strong> Main Thread reports <em>no</em> <code>preventDefault()</code> back to Compositor → sent back to Browser Process to bundle into a <strong>scroll gesture</strong>.' },
      { from: 'browser', to: 'baz', label: 'Scroll gesture', text: '<strong>4.</strong> Browser Process sends the scroll gesture back to <code>baz.com</code>’s Compositor thread.' },
      { from: 'baz', to: 'baz', label: 'Scroll Prop Tree', text: '<strong>5.</strong> Compositor mutates scroll offset in Property Trees, runs compositor lifecycle, and asynchronously notifies Main Thread to fire <code>scroll</code> event.' },
      { from: 'baz', to: 'viz', label: 'CompositorFrame', text: '<strong>6.</strong> Sends updated <code>CompositorFrame</code> to <strong>Viz</strong>.' },
      { from: 'viz', to: 'viz', label: 'Aggregate → Draw', text: '<strong>7.</strong> Viz aggregates all visible frames and Draws the scrolled page to the monitor!' },
    ],
    scrollFast: [
      { from: 'browser', to: 'baz', label: 'Scroll event #2+', text: '<strong>1.</strong> Because scrolling has already started, steps 2 &amp; 3 (the Main Thread <code>preventDefault()</code> check!) are <strong>completely skipped!</strong>' },
      { from: 'baz', to: 'baz', label: 'Scroll Prop Tree', text: '<strong>2.</strong> Compositor directly mutates scroll offset in Property Trees (JS can only observe via async <code>scroll</code> events; it cannot cancel).' },
      { from: 'baz', to: 'viz', label: 'CompositorFrame', text: '<strong>3.</strong> Sends updated <code>CompositorFrame</code> directly to Viz.' },
      { from: 'viz', to: 'viz', label: 'Aggregate → Draw', text: '<strong>4.</strong> Viz aggregates &amp; Draws at locked 120 Hz!' },
    ],
    click: [
      { from: 'browser', to: 'bar', label: 'Approx hit test!', text: '<strong>1.</strong> Click arrives at the <strong>Browser Process</strong>. An approximate hit test knows the pointer landed inside iframe <code>#two</code> (<code>bar.com</code>) — <strong>skipping <code>foo.com</code> completely!</strong>' },
      { from: 'bar', to: 'bar', label: 'Comp → Main', text: '<strong>2.</strong> <code>bar.com</code>’s Compositor routes the click event to <code>bar.com</code>’s Main Thread and schedules a rendering event loop task.' },
      { from: 'bar', to: 'bar', label: 'DOM hit test + click', text: '<strong>3.</strong> Main Thread hit-tests the exact DOM element inside iframe <code>#two</code>, fires JS <code>click</code> listeners, hears no <code>preventDefault()</code>, and navigates to the hyperlink!' },
    ],
  };

  let curTrace = 'dom';
  let curStep = 0;

  function activeTraceSteps() {
    const fast = container.querySelector('#rng-tr-fast').checked;
    if (curTrace === 'scroll' && fast) return TRACES.scrollFast;
    return TRACES[curTrace];
  }

  function renderTrace() {
    const steps = activeTraceSteps();
    if (curStep >= steps.length) curStep = steps.length - 1;
    const st = steps[curStep];
    container.querySelector('#rng-tr-fast-wrap').style.display = curTrace === 'scroll' ? 'inline-flex' : 'none';
    container.querySelector('#rng-tr-counter').textContent = `Step ${curStep + 1} / ${steps.length}`;
    container.querySelector('#rng-tr-card').innerHTML = st.text;

    const svg = container.querySelector('#rng-tr-svg');
    const boxesSvg = Object.entries(BOXES)
      .map(([id, b]) => {
        const active = id === st.from || id === st.to;
        return `<g>
          <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="7" fill="${b.fill}" stroke="${active ? b.stroke : '#cfc8ba'}" stroke-width="${active ? 2.6 : 1.1}" opacity="${active ? 1 : 0.45}"/>
          <text x="${b.x + b.w / 2}" y="${b.y + 24}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.2" font-weight="700" fill="${b.fg}">${b.title}</text>
          <text x="${b.x + b.w / 2}" y="${b.y + 39}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="7.6" fill="#4a463f">${b.sub}</text>
        </g>`;
      })
      .join('');

    const bf = BOXES[st.from];
    const bt = BOXES[st.to];
    let arrowSvg = '';
    if (st.from === st.to) {
      const cx = bf.x + bf.w / 2;
      const cy = bf.y + 112;
      arrowSvg = `
        <path d="M${cx - 28} ${cy} C ${cx - 46} ${cy - 44}, ${cx + 46} ${cy - 44}, ${cx + 28} ${cy}" fill="none" stroke="${bf.stroke}" stroke-width="2.5" marker-end="url(#rng-tr-arr)"/>
        <rect x="${cx - 56}" y="${cy + 8}" width="112" height="22" rx="4" fill="#181715"/>
        <text x="${cx}" y="${cy + 22}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.2" font-weight="700" fill="#f2efe9">${escapeHtml(st.label)}</text>
      `;
    } else {
      const dir = bt.x > bf.x ? 1 : -1;
      const x1 = dir > 0 ? bf.x + bf.w - 4 : bf.x + 4;
      const x2 = dir > 0 ? bt.x + 4 : bt.x + bt.w - 4;
      const y = 115;
      const mx = (x1 + x2) / 2;
      arrowSvg = `
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#181715" stroke-width="2.8" marker-end="url(#rng-tr-arr)"/>
        <rect x="${mx - 64}" y="${y - 30}" width="128" height="21" rx="4" fill="#181715"/>
        <text x="${mx}" y="${y - 16}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.2" font-weight="700" fill="#f2efe9">${escapeHtml(st.label)}</text>
      `;
    }

    svg.innerHTML = `
      <defs>
        <marker id="rng-tr-arr" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto"><polygon points="0 0, 7 3, 0 6" fill="#181715"/></marker>
      </defs>
      ${boxesSvg}
      ${arrowSvg}
    `;
  }

  container.querySelectorAll('#rng-trace-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#rng-trace-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      curTrace = btn.dataset.tr;
      curStep = 0;
      renderTrace();
    });
  });
  container.querySelector('#rng-tr-next').addEventListener('click', () => {
    const steps = activeTraceSteps();
    curStep = (curStep + 1) % steps.length;
    renderTrace();
  });
  container.querySelector('#rng-tr-prev').addEventListener('click', () => {
    const steps = activeTraceSteps();
    curStep = (curStep - 1 + steps.length) % steps.length;
    renderTrace();
  });
  container.querySelector('#rng-tr-reset').addEventListener('click', () => {
    curStep = 0;
    renderTrace();
  });
  container.querySelector('#rng-tr-fast').addEventListener('change', () => {
    curStep = 0;
    renderTrace();
  });
  renderTrace();

  cleanup.add(() => {});
}
