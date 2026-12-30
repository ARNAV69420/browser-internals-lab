import { codeWell, deepDive, fitCanvas, liveCodeDrawer, quizHtml } from '../components/ui.js';
import { getFrameBudgetMs, getTargetHz } from '../components/refreshRate.js';

export const meta = {
  id: 'frame-pipeline',
  num: '03',
  title: 'Anatomy of a Rendered Frame',
  subtitle: 'Style, Layout, Display Lists, Tiles, Raster & Composite',
  cardDesc: 'Go deep into all 9 rendering stages across 4 threads: inspect live Display Lists & 256×256 tile checkerboarding, then stress-test 120 DOM boxes across GPU Composite vs. Forced Reflow.',
  readTime: '20 min',
  labsCount: '2 Live Labs',
};

const TILE_LIVE_SRC = `// Draw a tall page split into 128×128 GPU tiles (analogous to real 256×256 tiles)
function renderTiles() {
  const scrollY = Number(scrollSlider.value); // simulated compositor scroll offset
  const tileSize = 128;
  const cols = Math.ceil(w / tileSize);
  const rows = Math.ceil(pageH / tileSize);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const worldY = r * tileSize;
      const screenY = worldY - scrollY;
      if (screenY + tileSize < 0 || screenY > h) continue; // cull off-screen!

      const isChecker = fastScroll && worldY > scrollY + h * 0.62;
      const isDirty = dirtyTile && r === 1 && c === 2;

      if (isChecker) {
        // Raster thread hasn't finished bitmap yet -> white checkerboard!
        ctx.fillStyle = (r + c) % 2 === 0 ? '#e8e4dc' : '#d5cfc1';
      } else if (isDirty) {
        // Color/text changed: only THIS tile re-rasterizes!
        ctx.fillStyle = 'rgba(224, 114, 76, 0.24)';
      } else {
        ctx.fillStyle = '#181c22';
      }
      ctx.fillRect(c * tileSize, screenY, tileSize - 1, tileSize - 1);
    }
  }
}`;

const THRASH_LIVE_SRC = `function tick(now) {
  const arenaW = Math.max(200, arena.clientWidth - 20);
  const t = now * 0.0022;
  const w0 = performance.now();

  let dummy = 0;
  for (let i = 0; i < 120; i++) {
    const b = boxes[i];
    const x = (0.5 + 0.46 * Math.sin(t + b.phase)) * arenaW;
    const y = 12 + b.row * 17 + Math.cos(t * 1.6 + b.phase) * 5;

    if (mode === 'transform') {
      // Skips Style, Layout & Paint — updates matrix on Compositor Thread!
      b.el.style.transform = \`translate3d(\${x.toFixed(1)}px, \${y.toFixed(1)}px, 0)\`;
    } else if (mode === 'topleft') {
      // Triggers CPU Layout + Paint + Tile upload every frame!
      b.el.style.left = \`\${x.toFixed(1)}px\`;
      b.el.style.top = \`\${y.toFixed(1)}px\`;
    } else {
      // WORST: Write followed by read forces synchronous Layout flush 120×/frame!
      b.el.style.left = \`\${x.toFixed(1)}px\`;
      b.el.style.top = \`\${y.toFixed(1)}px\`;
      b.el.style.width = \`\${10 + (dummy % 3)}px\`;
      dummy += b.el.offsetHeight;
    }
  }
  const workMs = performance.now() - w0;
  // ...plots workMs against budgetMs (8.33 ms @ 120 Hz or 16.67 ms @ 60 Hz)
  rafId = requestAnimationFrame(tick);
}`;

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 03 · Core Rendering Pipeline</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">20 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">VSync → Scanout Deep Dive</span>
    </div>
    <h1 class="chapter-title">Anatomy of a Single Rendered Frame</h1>
    <p class="chapter-lead">
      Between your JavaScript changing a variable and a new pixel glowing on glass sits a choreographed <strong>9-stage relay race across 4 separate thread pools</strong>. Master this diagram and every browser performance bug—jank, checkerboard scrolling, layout thrashing, VRAM spikes—becomes instantly obvious.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>Every single step from <strong>VSync → Input → rAF → Style → Layout → Paint (Display Lists!) → Commit → Tile Raster → GPU Composite</strong>.</li>
        <li>The huge misconception: <strong>Paint does NOT draw pixels</strong>—it records vector commands into a Display List.</li>
        <li>How <strong>4 Property Trees</strong> let scrolling &amp; <code>transform</code> stay 120&nbsp;Hz even when JS is completely frozen.</li>
        <li>Why <strong>GC pauses</strong>, <strong>triple buffering</strong>, and <strong>forced synchronous reflow</strong> destroy frame pacing—and how to catch them with <code>LoAF</code>.</li>
      </ul>
    </div>

    <div class="diagram-card" style="overflow-x:auto">
      <svg viewBox="0 0 1000 392" style="min-width:740px;width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Complete browser Event Loop and multi-thread rendering frame pipeline diagram">
        <defs>
          <marker id="fp-arr-dark" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto"><polygon points="0 0, 7 3, 0 6" fill="#4a463f"/></marker>
          <marker id="fp-arr-purple" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#7a64a6"/></marker>
          <marker id="fp-arr-teal" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto"><polygon points="0 0, 7 3, 0 6" fill="#1f6e5c"/></marker>
          <marker id="fp-arr-warn" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto"><polygon points="0 0, 7 3, 0 6" fill="#b84a27"/></marker>
          <marker id="fp-arr-blue" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#1b4d6b"/></marker>
        </defs>
        <g font-family="JetBrains Mono, monospace" font-size="10">
          <!-- Vertical lane label divider -->
          <line x1="128" y1="22" x2="128" y2="380" stroke="#e2ddd2"/>

          <!-- Swimlane labels & dividers -->
          <text x="12" y="54" fill="#7a64a6" font-weight="700" font-size="9.5">EVENT LOOP / JS</text>
          <text x="12" y="67" fill="#767066" font-size="8">Stack · μTask · Task</text>
          <text x="12" y="79" fill="#767066" font-size="7.5">(wraps every frame)</text>
          <line x1="12" y1="112" x2="988" y2="112" stroke="#e2ddd2"/>

          <text x="12" y="146" fill="#1b4d6b" font-weight="700" font-size="9.5">MAIN THREAD</text>
          <text x="12" y="159" fill="#767066" font-size="8">DOM · Style · Layout</text>
          <text x="12" y="171" fill="#767066" font-size="7.5">Paint (Display List)</text>
          <line x1="12" y1="190" x2="988" y2="190" stroke="#e2ddd2"/>

          <text x="12" y="220" fill="#9a6510" font-weight="700" font-size="9.5">COMPOSITOR</text>
          <text x="12" y="233" fill="#767066" font-size="8">Scroll · Layers · Tiles</text>
          <line x1="12" y1="262" x2="988" y2="262" stroke="#e2ddd2"/>

          <text x="12" y="292" fill="#1f6e5c" font-weight="700" font-size="9.5">RASTER / TILES</text>
          <text x="12" y="305" fill="#767066" font-size="8">Skia Worker Pool</text>
          <line x1="12" y1="324" x2="988" y2="324" stroke="#e2ddd2"/>

          <text x="12" y="354" fill="#b84a27" font-weight="700" font-size="9.5">GPU PROCESS</text>
          <text x="12" y="367" fill="#767066" font-size="8">Viz · Back Buffer</text>

          <!-- VSync ticks -->
          <line x1="262" y1="20" x2="262" y2="380" stroke="#b84a27" stroke-width="1.3" stroke-dasharray="4,3" stroke-opacity="0.65"/>
          <rect x="210" y="4" width="104" height="16" rx="3" fill="#f7eae4"/>
          <text x="262" y="15" text-anchor="middle" fill="#b84a27" font-size="8.5" font-weight="700">VSync N (0 ms)</text>

          <line x1="964" y1="20" x2="964" y2="380" stroke="#b84a27" stroke-width="1.3" stroke-dasharray="4,3" stroke-opacity="0.65"/>
          <rect x="860" y="4" width="130" height="16" rx="3" fill="#f7eae4"/>
          <text x="925" y="15" text-anchor="middle" fill="#b84a27" font-size="8.2" font-weight="700">VSync N+1 (8.3 / 16.7 ms)</text>

          <!-- Top Event Loop rule banner -->
          <text x="612" y="31" text-anchor="middle" fill="#767066" font-size="7.8">Call Stack empties → ALWAYS drain ALL μTasks (Promises / await) before moving on!</text>

          <!-- ===== SWIMLANE 1: EVENT LOOP / JS ===== -->
          <!-- Before VSync: Macrotask -> μTask -->
          <rect x="136" y="42" width="68" height="44" rx="4" fill="#f6efe0" stroke="#9a6510"/>
          <text x="170" y="59" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="8.6">Macrotask</text>
          <text x="170" y="71" text-anchor="middle" fill="#4a463f" font-size="7.2">Call Stack</text>
          <text x="170" y="81" text-anchor="middle" fill="#767066" font-size="6.8">click / timer</text>
          <line x1="204" y1="64" x2="210" y2="64" stroke="#7a64a6" stroke-width="1.2" marker-end="url(#fp-arr-purple)"/>

          <rect x="212" y="42" width="43" height="44" rx="4" fill="#efeaf6" stroke="#7a64a6"/>
          <text x="233.5" y="57" text-anchor="middle" fill="#5e478c" font-weight="700" font-size="8.2">μTask</text>
          <text x="233.5" y="70" text-anchor="middle" fill="#5e478c" font-size="6.8">drain</text>
          <text x="233.5" y="81" text-anchor="middle" fill="#767066" font-size="6.5">ALL</text>
          <text x="195" y="102" text-anchor="middle" fill="#9a6510" font-size="7">Before frame</text>

          <!-- Inside Input: Call Stack + μTask -->
          <rect x="270" y="44" width="76" height="42" rx="4" fill="#efeaf6" stroke="#7a64a6" stroke-dasharray="3,2"/>
          <text x="308" y="59" text-anchor="middle" fill="#181715" font-size="7.6" font-weight="600">Call Stack</text>
          <line x1="278" y1="65" x2="338" y2="65" stroke="#d5cce8"/>
          <text x="308" y="77" text-anchor="middle" fill="#5e478c" font-size="7.4" font-weight="700">→ μTask drain</text>
          <line x1="308" y1="86" x2="308" y2="124" stroke="#7a64a6" stroke-width="1" stroke-dasharray="2,2"/>

          <!-- Inside rAF: Call Stack + μTask -->
          <rect x="354" y="44" width="76" height="42" rx="4" fill="#efeaf6" stroke="#7a64a6" stroke-dasharray="3,2"/>
          <text x="392" y="59" text-anchor="middle" fill="#181715" font-size="7.6" font-weight="600">Call Stack</text>
          <line x1="362" y1="65" x2="422" y2="65" stroke="#d5cce8"/>
          <text x="392" y="77" text-anchor="middle" fill="#5e478c" font-size="7.4" font-weight="700">→ μTask drain</text>
          <line x1="392" y1="86" x2="392" y2="124" stroke="#7a64a6" stroke-width="1" stroke-dasharray="2,2"/>

          <!-- Inside Observers: Call Stack + μTask -->
          <rect x="592" y="44" width="84" height="42" rx="4" fill="#efeaf6" stroke="#7a64a6" stroke-dasharray="3,2"/>
          <text x="634" y="59" text-anchor="middle" fill="#181715" font-size="7.6" font-weight="600">Observer JS</text>
          <line x1="600" y1="65" x2="668" y2="65" stroke="#d5cce8"/>
          <text x="634" y="77" text-anchor="middle" fill="#5e478c" font-size="7.4" font-weight="700">→ μTask drain</text>
          <line x1="634" y1="86" x2="634" y2="124" stroke="#7a64a6" stroke-width="1" stroke-dasharray="2,2"/>

          <!-- After Commit (free time before VSync N+1): Macrotask -> μTask -> Idle -->
          <path d="M768 145 H776 V64 H780" fill="none" stroke="#9a6510" stroke-width="1.2" stroke-dasharray="3,2" marker-end="url(#fp-arr-dark)"/>
          <rect x="782" y="42" width="66" height="44" rx="4" fill="#f6efe0" stroke="#9a6510"/>
          <text x="815" y="59" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="8.4">Macrotask</text>
          <text x="815" y="71" text-anchor="middle" fill="#4a463f" font-size="7.1">Call Stack</text>
          <text x="815" y="81" text-anchor="middle" fill="#767066" font-size="6.7">fetch / timer</text>
          <line x1="848" y1="64" x2="854" y2="64" stroke="#7a64a6" stroke-width="1.2" marker-end="url(#fp-arr-purple)"/>

          <rect x="856" y="42" width="43" height="44" rx="4" fill="#efeaf6" stroke="#7a64a6"/>
          <text x="877.5" y="57" text-anchor="middle" fill="#5e478c" font-weight="700" font-size="8.2">μTask</text>
          <text x="877.5" y="70" text-anchor="middle" fill="#5e478c" font-size="6.8">drain</text>
          <text x="877.5" y="81" text-anchor="middle" fill="#767066" font-size="6.5">ALL</text>

          <rect x="905" y="42" width="51" height="44" rx="4" fill="#ede9df" stroke="#bab2a2"/>
          <text x="930.5" y="61" text-anchor="middle" fill="#4a463f" font-weight="600" font-size="8">Idle</text>
          <text x="930.5" y="74" text-anchor="middle" fill="#767066" font-size="7">rIC()</text>
          <text x="869" y="102" text-anchor="middle" fill="#1f6e5c" font-size="7">Free time until VSync N+1</text>

          <!-- ===== SWIMLANE 2: MAIN THREAD ===== -->
          <rect x="136" y="128" width="118" height="36" rx="4" fill="#faf7f2" stroke="#d5cfc1" stroke-dasharray="3,2"/>
          <text x="195" y="144" text-anchor="middle" fill="#767066" font-size="7.6">DOM mutated /</text>
          <text x="195" y="155" text-anchor="middle" fill="#767066" font-size="7.6">dirty flags set</text>

          <rect x="270" y="126" width="76" height="40" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="308" y="143" text-anchor="middle" fill="#1b4d6b" font-weight="700" font-size="9.5">1. Input</text>
          <text x="308" y="156" text-anchor="middle" fill="#4a463f" font-size="7.5">coalesced</text>

          <line x1="346" y1="146" x2="352" y2="146" stroke="#1b4d6b" stroke-width="1.2" marker-end="url(#fp-arr-blue)"/>

          <rect x="354" y="126" width="76" height="40" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="392" y="143" text-anchor="middle" fill="#1b4d6b" font-weight="700" font-size="9.5">2. rAF</text>
          <text x="392" y="156" text-anchor="middle" fill="#4a463f" font-size="7.5">callbacks</text>

          <line x1="430" y1="146" x2="436" y2="146" stroke="#1b4d6b" stroke-width="1.2" marker-end="url(#fp-arr-blue)"/>

          <rect x="438" y="126" width="70" height="40" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="473" y="143" text-anchor="middle" fill="#1b4d6b" font-weight="700" font-size="9.2">3. Style</text>
          <text x="473" y="156" text-anchor="middle" fill="#4a463f" font-size="7.5">CSS match</text>

          <line x1="508" y1="146" x2="512" y2="146" stroke="#1b4d6b" stroke-width="1.2" marker-end="url(#fp-arr-blue)"/>

          <rect x="514" y="126" width="72" height="40" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="550" y="143" text-anchor="middle" fill="#1b4d6b" font-weight="700" font-size="9.2">4. Layout</text>
          <text x="550" y="156" text-anchor="middle" fill="#4a463f" font-size="7.5">box tree</text>

          <line x1="586" y1="146" x2="590" y2="146" stroke="#1b4d6b" stroke-width="1.2" marker-end="url(#fp-arr-blue)"/>

          <rect x="592" y="126" width="84" height="40" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="634" y="143" text-anchor="middle" fill="#1b4d6b" font-weight="700" font-size="8.7">5. Observers</text>
          <text x="634" y="156" text-anchor="middle" fill="#4a463f" font-size="7">Resize / IntObs</text>

          <!-- ResizeObserver re-layout loopback -->
          <path d="M620 166 V178 H550 V168" fill="none" stroke="#b84a27" stroke-width="1.1" stroke-dasharray="3,2" marker-end="url(#fp-arr-warn)"/>
          <text x="585" y="186" text-anchor="middle" fill="#b84a27" font-size="6.8">re-layout if ResizeObs resizes</text>

          <line x1="676" y1="146" x2="680" y2="146" stroke="#1b4d6b" stroke-width="1.2" marker-end="url(#fp-arr-blue)"/>

          <rect x="682" y="126" width="86" height="40" rx="4" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="725" y="142" text-anchor="middle" fill="#1b4d6b" font-weight="700" font-size="9.2">6. Paint</text>
          <text x="725" y="153" text-anchor="middle" fill="#4a463f" font-size="7.1">Display List</text>
          <text x="725" y="162" text-anchor="middle" fill="#767066" font-size="6.6">+ 4 Prop Trees</text>

          <!-- Free Main Thread label after commit -->
          <rect x="782" y="130" width="174" height="32" rx="4" fill="#e4f1ed" stroke="#1f6e5c" stroke-dasharray="4,2"/>
          <text x="869" y="149" text-anchor="middle" fill="#1f6e5c" font-size="7.8" font-weight="600">Main Thread FREE for next tasks!</text>

          <!-- Straight Commit arrow Paint -> Tile & Cull -->
          <line x1="725" y1="166" x2="725" y2="202" stroke="#4a463f" stroke-width="1.6" marker-end="url(#fp-arr-dark)"/>
          <rect x="731" y="176" width="52" height="14" rx="3" fill="#ede9df"/>
          <text x="757" y="186" text-anchor="middle" fill="#181715" font-size="7.5" font-weight="700">7. Commit</text>

          <!-- ===== SWIMLANE 3: COMPOSITOR ===== -->
          <rect x="136" y="206" width="496" height="38" rx="4" fill="#fcf8ef" stroke="#d9c498" stroke-dasharray="4,3"/>
          <text x="384" y="223" text-anchor="middle" fill="#9a6510" font-weight="600" font-size="8.4">Independent of Main Thread JS: Scroll, pinch-zoom &amp; transform / opacity</text>
          <text x="384" y="236" text-anchor="middle" fill="#767066" font-size="7.4">(Active Tree displays Frame N−1 tiles even while Main Thread runs Frame N!)</text>

          <rect x="652" y="204" width="126" height="42" rx="4" fill="#f6efe0" stroke="#9a6510"/>
          <text x="715" y="222" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="9.2">8a. Tile &amp; Cull</text>
          <text x="715" y="235" text-anchor="middle" fill="#4a463f" font-size="7.5">256×256 · Pending Tree</text>

          <rect x="812" y="204" width="144" height="42" rx="4" fill="#f6efe0" stroke="#9a6510"/>
          <text x="884" y="222" text-anchor="middle" fill="#9a6510" font-weight="700" font-size="9.2">9a. Draw Quads</text>
          <text x="884" y="235" text-anchor="middle" fill="#4a463f" font-size="7.5">Active Tree + matrices</text>

          <!-- ===== SWIMLANE 4: RASTER / TILES ===== -->
          <line x1="715" y1="246" x2="715" y2="274" stroke="#1f6e5c" stroke-width="1.6" marker-end="url(#fp-arr-teal)"/>

          <rect x="642" y="276" width="146" height="36" rx="4" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="715" y="292" text-anchor="middle" fill="#1f6e5c" font-weight="700" font-size="9">8b. Skia Raster</text>
          <text x="715" y="304" text-anchor="middle" fill="#4a463f" font-size="7.3">Commands → GPU textures</text>

          <!-- Clean separate arrow from Raster up to Draw Quads left-bottom (no crossing!) -->
          <path d="M788 294 H844 V248" fill="none" stroke="#1f6e5c" stroke-width="1.5" marker-end="url(#fp-arr-teal)"/>
          <text x="818" y="306" text-anchor="middle" fill="#1f6e5c" font-size="7">ready tiles</text>

          <!-- ===== SWIMLANE 5: GPU PROCESS ===== -->
          <!-- Separate vertical arrow from Draw Quads right side down to GPU -->
          <line x1="912" y1="246" x2="912" y2="334" stroke="#b84a27" stroke-width="1.6" marker-end="url(#fp-arr-warn)"/>
          <text x="938" y="294" text-anchor="middle" fill="#b84a27" font-size="7">Mojo / IPC</text>

          <rect x="760" y="336" width="196" height="34" rx="4" fill="#f7eae4" stroke="#b84a27"/>
          <text x="858" y="351" text-anchor="middle" fill="#b84a27" font-weight="700" font-size="8.8">9b. Viz Composite → Swap</text>
          <text x="858" y="363" text-anchor="middle" fill="#4a463f" font-size="7.2">Back Buffer → Front Buffer on VSync</text>

          <!-- Double/Triple buffer hint cleanly right of VSync N line -->
          <rect x="274" y="340" width="470" height="26" rx="4" fill="#faf7f2" stroke="#e2ddd2"/>
          <text x="509" y="356" text-anchor="middle" fill="#767066" font-size="7.9">Metal / D3D12 / Vulkan merges toolbar + all tabs + video textures → atomic VSync flip (zero tearing!)</text>
        </g>
      </svg>
      <div class="diagram-caption">
        <strong>Complete Pipelined Frame:</strong>
        <span style="color:#9a6510">Ochre</span> = Macrotask / Compositor ·
        <span style="color:#7a64a6">Purple</span> = Microtask checkpoint (drains completely after every Call Stack turn!) ·
        <span style="color:#1b4d6b">Blue</span> = Main Thread render step ·
        <span style="color:#1f6e5c">Teal</span> = Raster worker pool ·
        <span style="color:#b84a27">Vermilion</span> = GPU Process &amp; VSync swap.
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">3.1 All 9 Stages Explained from First Principles</h2>
      <ol>
        <li><strong>VSync &amp; <code>BeginMainFrame</code>:</strong> Before VSync, the Event Loop finishes whatever <strong>Macrotask</strong> (click, timer, network response) is running on the Call Stack and drains <em>every</em> queued <strong>Microtask</strong>. Then the monitor emits VSync every 16.67&nbsp;ms (60&nbsp;Hz) or 8.33&nbsp;ms (120&nbsp;Hz). Miss the deadline and the screen repeats the old buffer—that visible stutter is <em>jank</em>.</li>
        <li><strong>Input Coalescing (+ μTask Drain):</strong> 240–1000&nbsp;Hz mice &amp; styluses get bundled into one callback per frame before <code>rAF</code> (drawing apps can read raw sub-frame points via <code>event.getCoalescedEvents()</code>). When each callback finishes on the Call Stack, the browser drains all queued Microtasks right away!</li>
        <li><strong>Exact Spec Order (+ μTask Checkpoints):</strong> <em>Input → μTasks → <code>rAF</code> → μTasks → Style &amp; Layout → <code>ResizeObserver</code> (+ μTasks; may re-run Layout if a size changed!) → <code>IntersectionObserver</code> (+ μTasks) → Paint</em>. Notice: a <code>Promise.then()</code> scheduled inside <code>rAF</code> still runs <strong>before</strong> pixels are laid out!</li>
        <li><strong>Style Recalculation:</strong> Matches CSS selectors right-to-left (deep dive in Ch 04!) and resolves relative units (<code>em</code>, <code>%</code>, CSS vars) into a concrete <code>ComputedStyle</code> object per element.</li>
        <li><strong>Layout (Reflow):</strong> Calculates exact <code>x, y, width, height</code> rectangles and line wraps. Excludes <code>display: none</code>; includes <code>::before</code>/<code>::after</code>!</li>
        <li><strong>Pre-Paint &amp; Paint (Display Lists, <em>Not</em> Pixels!):</strong> Produces <strong>4 Property Trees</strong> (<em>Transform, Clip, Effect, Scroll</em>) plus a lightweight vector command log (<code>drawRect</code>, <code>drawTextRun</code>, <code>clipRRect</code>). Zero pixel math happens here!</li>
        <li><strong>Commit (Main → Compositor):</strong> Atomically hands a frozen snapshot of Display Lists and Property Trees to the Compositor Thread, immediately freeing the Main Thread to run waiting <strong>Macrotasks</strong> (<code>fetch</code>, <code>setTimeout</code>) and <code>requestIdleCallback()</code> until VSync N+1!</li>
        <li><strong>Tiling &amp; Rasterization:</strong> Slices tall layers into <strong>256×256 or 512×512 square tiles</strong> on the Pending Tree, sorts visible tiles first, and sends them to Skia worker threads (CPU or GPU Ganesh/Graphite) to turn vector commands into RGBA bitmaps.</li>
        <li><strong>Draw Quads &amp; GPU Swap:</strong> Emits flat <code>DrawQuad</code> structs referencing ready tile textures + matrices. The GPU Process (Viz) merges them into the hidden Back Buffer and flips cleanly on VSync.</li>
      </ol>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 3A · Interactive Tile Rasterizer</div>
          <div class="lab-title">Display List → 256×256 Tiles, Dirty Rects &amp; Checkerboarding</div>
        </div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap">
          <button class="btn btn-sm btn-warn" id="fp-dirty-btn">Mutate Color (1 Tile Dirty)</button>
          <button class="btn btn-sm" id="fp-checker-btn">Simulate Fast Scroll Lag</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-lab">
          <div class="lab-stage">
            <canvas id="fp-tile-canvas" width="520" height="256"></canvas>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.65rem">
            <label class="control-item">
              <div class="control-label"><span>Compositor Scroll Y</span><span id="fp-scroll-lbl">0 px</span></div>
              <input type="range" id="fp-scroll" min="0" max="256" step="4" value="0">
            </label>
            <div class="code-well" style="margin:0">
              <div class="code-header"><span>Recorded Display List (Paint output)</span><span>COMMANDS</span></div>
              <pre style="font-size:0.72rem;color:#a7c5bc"><code>drawRect(0, 0, 520, 64, #1b4d6b)
drawText("Hero Header", 24, 38)
clipRRect(24, 88, 220, 120, r=8)
drawRect(24, 88, 220, 120, #23262c)
drawRect(268, 88, 228, 120, #23262c)
drawText("Card B — color changes here!", 284, 152)
drawRect(24, 240, 472, 160, #1f6e5c)</code></pre>
            </div>
            <div class="metrics-row" style="margin-top:0">
              <div class="metric-box"><div class="metric-label">Visible Tiles</div><div class="metric-value blue" id="fp-vis-val">—</div></div>
              <div class="metric-box"><div class="metric-label">Re-Rasterized</div><div class="metric-value teal" id="fp-rerast-val">0</div></div>
            </div>
          </div>
        </div>
        <div class="lab-caption">Notice: scrolling simply moves the viewport over already-rasterized tiles (zero Main Thread work!). Clicking <strong>Mutate Color</strong> only invalidates <em>one</em> tile—and clicking <strong>Simulate Fast Scroll Lag</strong> reveals blank <em>checkerboard</em> tiles waiting on worker threads!</div>
      </div>
    </div>

    ${liveCodeDrawer('Lab 3A — Exact tile culling, dirty-tile & checkerboard renderer', TILE_LIVE_SRC, 'js')}

    <div class="prose">
      <h2 class="section-heading">3.2 Compositor-Only Motion vs. Forced Synchronous Reflow</h2>
      <p>
        Watch 120 live DOM boxes animated three ways: <code>transform: translate3d()</code> (updates 1 Property Tree matrix on the Compositor), <code>left/top</code> (triggers CPU Layout + Paint every frame), and <strong>Forced Reflow</strong> (interleaving writes and <code>offsetHeight</code> reads, forcing <em>120 separate synchronous Layouts inside one frame!</em>).
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 3B · Real DOM Stress Test</div>
          <div class="lab-title">Compositor vs. Layout vs. Forced Reflow Arena</div>
        </div>
        <div class="seg-group" id="thrash-mode-group">
          <button class="seg-btn active" data-mode="transform">transform (GPU)</button>
          <button class="seg-btn" data-mode="topleft">left/top (Layout)</button>
          <button class="seg-btn" data-mode="thrash">Forced Reflow (Thrash)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="thrash-arena" id="thrash-arena"></div>
        <div style="margin-top:0.75rem" class="lab-stage">
          <canvas id="thrash-graph" width="680" height="84"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Frame JS+Layout Work</div><div class="metric-value teal" id="thrash-work-val">— ms</div></div>
          <div class="metric-box"><div class="metric-label">Estimated FPS</div><div class="metric-value blue" id="thrash-fps-val">—</div></div>
          <div class="metric-box"><div class="metric-label">Pipeline Stages Hit</div><div class="metric-value" id="thrash-stages-val">Composite only</div></div>
        </div>
      </div>
    </div>

    ${liveCodeDrawer('Lab 3B — Exact 120-box Compositor / Layout / Forced Reflow loop', THRASH_LIVE_SRC, 'js')}

    <div class="prose">
      <h2 class="section-heading">3.3 Frame Budgets, GC Pauses, Core Web Vitals &amp; LoAF Profiling</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Change Made</th><th>Stages Triggered</th><th>Cost</th></tr>
          </thead>
          <tbody>
            <tr><td><code>transform</code>, <code>opacity</code></td><td>Commit → Composite only</td><td>Fastest (reuses existing GPU tiles)</td></tr>
            <tr><td><code>color</code>, <code>background</code>, <code>box-shadow</code></td><td>Style → Paint → Raster → Composite</td><td>Medium (skips Layout)</td></tr>
            <tr><td><code>width</code>, <code>height</code>, <code>top</code>, <code>left</code></td><td>Style → <strong>Layout</strong> → Paint → Raster → Composite</td><td>Slow (cascades to neighbors)</td></tr>
            <tr><td>Write then read <code>offsetHeight</code></td><td><strong>Immediate Sync Layout</strong></td><td>Brutal inside loops (layout thrash)</td></tr>
          </tbody>
        </table>
      </div>
      <ul>
        <li><strong>GC Pauses at 120 Hz (8.33 ms!):</strong> Allocating fresh objects inside <code>rAF</code> fills V8's Nursery, triggering 0.5–2&nbsp;ms Scavenge pauses. Pre-allocate <code>Float32Array</code>s outside the loop!</li>
        <li><strong>Web Animations API:</strong> <code>el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(200px)' }], 400)</code> runs straight on the Compositor Thread—120&nbsp;fps even while JS is blocked.</li>
        <li><strong>INP (&le; 200 ms) &amp; CLS:</strong> Always reserve <code>width</code>/<code>height</code> or <code>aspect-ratio</code> on media to prevent late Layout shifts, and use <code>content-visibility: auto</code> to skip off-screen Layout/Paint.</li>
      </ul>
    </div>

    ${codeWell(
      'Batch reads before writes + Catch slow frames with Long Animation Frames (LoAF)',
      `// Phase 1: READ all layout geometry in 1 pass
const heights = cards.map((el) => el.offsetHeight);
// Phase 2: WRITE all styles cleanly with zero thrashing
cards.forEach((el, i) => { el.style.width = heights[i] * 1.5 + 'px'; });

// Production jank telemetry (Chromium):
new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    console.warn(\`Slow frame: \${e.duration.toFixed(1)} ms\`, e.scripts);
  }
}).observe({ type: 'long-animation-frame', buffered: true });`,
      'js'
    )}

    ${quizHtml(
      'pipe-q2',
      'What does the browser’s Paint stage actually produce on the Main Thread?',
      [
        'Final RGBA bitmap pixels copied straight onto the physical monitor',
        'A vector Display List of drawing commands (plus Property Trees) that Raster threads later turn into tile textures',
        'Compiled GLSL vertex and fragment shader source code',
        'A fresh clone of the entire HTML DOM tree',
      ],
      1,
      'Paint records lightweight vector instructions into a Display List. Separate Raster threads turn visible 256×256/512×512 tile slices into GPU bitmap textures later.'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 3A: Display List & Tile Rasterizer ---
  const tCanvas = container.querySelector('#fp-tile-canvas');
  const scrollSlider = container.querySelector('#fp-scroll');
  let dirtyTile = false;
  let fastScroll = false;

  function renderTiles() {
    const scrollY = Number(scrollSlider.value);
    container.querySelector('#fp-scroll-lbl').textContent = `${scrollY} px`;
    const { ctx, w, h } = fitCanvas(tCanvas, 520, 256);
    const pageH = 512;
    const tileSize = 128;
    const cols = Math.ceil(w / tileSize);
    const rows = Math.ceil(pageH / tileSize);

    ctx.fillStyle = '#0d0f12';
    ctx.fillRect(0, 0, w, h);

    let vis = 0, rerast = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const worldY = r * tileSize;
        const screenY = worldY - scrollY;
        if (screenY + tileSize < 0 || screenY > h) continue;
        vis++;
        const isChecker = fastScroll && worldY >= scrollY + h * 0.45;
        const isDirty = dirtyTile && r === 1 && c === 2;
        if (isDirty) rerast++;

        if (isChecker) {
          for (let py = 0; py < tileSize; py += 16) {
            for (let px = 0; px < tileSize; px += 16) {
              ctx.fillStyle = ((px / 16 + py / 16) % 2 === 0) ? '#ece8df' : '#d5cfc1';
              ctx.fillRect(c * tileSize + px, screenY + py, 16, 16);
            }
          }
          ctx.fillStyle = '#b84a27';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.fillText('CHECKERBOARD', c * tileSize + 8, screenY + 22);
        } else {
          // Simulated rasterized page content clipped strictly to THIS tile's bounds
          ctx.save();
          ctx.beginPath();
          ctx.rect(c * tileSize, screenY, tileSize, tileSize);
          ctx.clip();
          ctx.translate(0, -scrollY);
          ctx.fillStyle = '#181c22';
          ctx.fillRect(0, 0, w, pageH);
          // Hero header (world y 0..64)
          ctx.fillStyle = '#1b4d6b';
          ctx.fillRect(0, 0, w, 64);
          // Card A / B (world y 88..208)
          ctx.fillStyle = '#252931';
          ctx.fillRect(24, 88, 220, 120);
          ctx.fillStyle = dirtyTile ? '#b84a27' : '#252931';
          ctx.fillRect(268, 88, 228, 120);
          ctx.fillStyle = '#1f6e5c';
          ctx.fillRect(24, 240, 472, 160);
          ctx.fillStyle = '#ece8df';
          ctx.font = 'bold 13px "IBM Plex Sans", sans-serif';
          ctx.fillText('Hero Banner (Display List)', 24, 38);
          ctx.fillText('Card A', 40, 118);
          ctx.fillText(dirtyTile ? 'Card B (DIRTY!)' : 'Card B', 284, 118);
          ctx.fillText('Lower Section — Rasterized On Demand', 40, 276);
          ctx.restore();

          if (isDirty) {
            ctx.fillStyle = 'rgba(224,114,76,0.22)';
            ctx.fillRect(c * tileSize, screenY, tileSize, tileSize);
          }
        }

        // Tile grid border & label
        ctx.strokeStyle = isDirty ? '#e0724c' : 'rgba(110,175,210,0.45)';
        ctx.lineWidth = isDirty ? 2.5 : 1;
        ctx.strokeRect(c * tileSize + 0.5, screenY + 0.5, tileSize - 1, tileSize - 1);
        ctx.fillStyle = isDirty ? '#e0724c' : 'rgba(236,232,223,0.65)';
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.fillText(`T(${c},${r})`, c * tileSize + 6, screenY + tileSize - 8);
      }
    }

    container.querySelector('#fp-vis-val').textContent = `${vis} / ${rows * cols}`;
    const rrEl = container.querySelector('#fp-rerast-val');
    rrEl.textContent = fastScroll ? 'Waiting…' : `${rerast} tile${rerast === 1 ? '' : 's'}`;
    rrEl.className = 'metric-value ' + (rerast > 0 ? 'warn' : 'teal');
  }

  scrollSlider.addEventListener('input', renderTiles);
  container.querySelector('#fp-dirty-btn').addEventListener('click', () => {
    dirtyTile = !dirtyTile;
    container.querySelector('#fp-dirty-btn').textContent = dirtyTile ? 'Clear Dirty Highlight' : 'Mutate Color (1 Tile Dirty)';
    renderTiles();
  });
  container.querySelector('#fp-checker-btn').addEventListener('click', () => {
    fastScroll = !fastScroll;
    container.querySelector('#fp-checker-btn').textContent = fastScroll ? 'Finish Raster Threads' : 'Simulate Fast Scroll Lag';
    renderTiles();
  });
  renderTiles();

  // --- Lab 3B: DOM Thrash Arena ---
  const arena = container.querySelector('#thrash-arena');
  const graph = container.querySelector('#thrash-graph');
  const BOXES = 120;
  const boxes = [];
  for (let i = 0; i < BOXES; i++) {
    const el = document.createElement('div');
    el.className = 'thrash-box';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.background = i % 3 === 0 ? '#d4623d' : i % 3 === 1 ? '#4fb096' : '#6da8c9';
    arena.appendChild(el);
    boxes.push({ el, phase: i * 0.21, row: i % 8 });
  }

  let mode = 'transform';
  let alive = true;
  let rafId = 0;
  const hist = new Array(100).fill(1);
  let lastT = performance.now();

  const stagesEl = container.querySelector('#thrash-stages-val');
  const workEl = container.querySelector('#thrash-work-val');
  const fpsEl = container.querySelector('#thrash-fps-val');

  container.querySelectorAll('#thrash-mode-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#thrash-mode-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      boxes.forEach((b) => { b.el.style.transform = ''; b.el.style.left = '0px'; b.el.style.top = '0px'; });
      if (mode === 'transform') {
        stagesEl.textContent = 'Composite only'; stagesEl.className = 'metric-value teal';
      } else if (mode === 'topleft') {
        stagesEl.textContent = 'Layout → Paint → Composite'; stagesEl.className = 'metric-value ochre';
      } else {
        stagesEl.textContent = '120× Forced Sync Reflow!'; stagesEl.className = 'metric-value warn';
      }
    });
  });

  let smoothDt = getFrameBudgetMs();
  function tick(now) {
    if (!alive) return;
    const arenaW = Math.max(200, arena.clientWidth - 20);
    const t = now * 0.0022;
    const w0 = performance.now();

    let dummy = 0;
    for (let i = 0; i < BOXES; i++) {
      const b = boxes[i];
      const x = (0.5 + 0.46 * Math.sin(t + b.phase)) * arenaW;
      const y = 12 + b.row * 17 + Math.cos(t * 1.6 + b.phase) * 5;
      if (mode === 'transform') {
        b.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      } else if (mode === 'topleft') {
        b.el.style.left = `${x.toFixed(1)}px`;
        b.el.style.top = `${y.toFixed(1)}px`;
      } else {
        b.el.style.left = `${x.toFixed(1)}px`;
        b.el.style.top = `${y.toFixed(1)}px`;
        b.el.style.width = `${10 + (dummy % 3)}px`;
        dummy += b.el.offsetHeight;
      }
    }
    const workMs = performance.now() - w0;
    const dt = Math.max(1, now - lastT);
    lastT = now;
    smoothDt = smoothDt * 0.88 + Math.min(dt, 60) * 0.12;
    const targetHz = getTargetHz();
    const budgetMs = getFrameBudgetMs();

    hist.push(Math.min(workMs, 40));
    if (hist.length > 100) hist.shift();

    const { ctx, w, h } = fitCanvas(graph, 680, 84);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);
    const bw = w / hist.length;
    const lineY = h - (budgetMs / 40) * (h - 12);
    ctx.strokeStyle = 'rgba(79,176,150,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(0, lineY); ctx.lineTo(w, lineY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6db8a3';
    ctx.font = '9.5px "JetBrains Mono", monospace';
    ctx.fillText(`${budgetMs.toFixed(2)}ms (${targetHz}Hz)`, 6, Math.max(11, lineY - 4));
    hist.forEach((v, idx) => {
      const bh = Math.max(2, (v / 40) * (h - 12));
      ctx.fillStyle = v < budgetMs * 0.45 ? '#4fb096' : v < budgetMs ? '#d9a441' : '#d45a35';
      ctx.fillRect(idx * bw, h - bh, Math.max(1.5, bw - 1), bh);
    });

    if (Math.floor(now / 180) !== Math.floor((now - dt) / 180)) {
      workEl.textContent = `${workMs.toFixed(2)} ms`;
      workEl.className = 'metric-value ' + (workMs < budgetMs * 0.45 ? 'teal' : workMs < budgetMs ? 'ochre' : 'warn');
      fpsEl.textContent = `${Math.round(1000 / Math.max(smoothDt, 1))} fps (${targetHz}Hz)`;
    }

    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
