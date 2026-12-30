import { codeWell, deepDive, escapeHtml, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'domcss',
  num: '04',
  title: 'DOM, CSS Layout & Compositor',
  subtitle: 'HTML tokenization, CSSOM, Bloom filters, LayoutNG, stacking & tiles',
  readTime: '28 min',
  cardDesc:
    'Deep dive into Blink, Gecko, and WebKit: streaming HTML5 tokenization, preload scanning, CSS cascade & @layer, Counting Bloom filters, LayoutNG fragment trees, margin collapse, 7-step paint order, stacking contexts, and GPU layer explosion.',
  labsCount: '4 Interactive Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 04</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">28 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Blink · Gecko · WebKit</span>
    </div>
    <h1 class="chapter-title">DOM, CSS Layout &amp; Compositor Engine</h1>
    <p class="chapter-lead">
      Chapters 02 and 03 showed <em>when</em> JavaScript executes and how each frame is paced across threads. This chapter opens the hood on the classic browser rendering engine itself: turning messy, streaming HTML and CSS bytes into immutable layout fragments, ordered display lists, and GPU-composited screen tiles—in under <strong>8.33&nbsp;ms</strong>.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll master</div>
      <ul>
        <li>How streaming <strong>HTML5 tokenization</strong>, the <strong>preload scanner</strong>, and render-blocking <strong>CSSOM</strong> interact with <code>defer</code> / <code>async</code> / module scripts.</li>
        <li>The complete <strong>CSS Cascade</strong> sort key (<code>!important</code>, <code>@layer</code> inversion, Shadow DOM, specificity, <code>:where()</code> vs <code>:is()</code>), plus <strong>right-to-left selector matching</strong> and <strong>Counting Bloom filters</strong>.</li>
        <li>Why <strong>DOM ≠ Box Tree</strong>, how <strong>LayoutNG</strong> computes immutable <code>PhysicalFragment</code> trees across BFC, IFC, Flexbox, and Grid, and all 3 margin-collapsing rules.</li>
        <li>The exact <strong>7-step CSS paint order</strong>, <strong>Stacking Context</strong> traps, <strong><code>position: fixed</code> containing-block hijacks</strong>, <strong>layer explosion VRAM math</strong>, subpixel AA, and reverse-order hit-testing.</li>
      </ul>
    </div>

    <div class="diagram-card" style="overflow-x:auto">
      <svg viewBox="0 0 1000 228" style="min-width:740px;width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Full DOM to GPU Compositor rendering engine pipeline diagram">
        <defs>
          <marker id="dc-arr" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#4a463f"/></marker>
          <marker id="dc-arr-teal" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#1f6e5c"/></marker>
          <marker id="dc-arr-ochre" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#9a6510"/></marker>
          <marker id="dc-arr-warn" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto"><polygon points="0 0, 6 2.5, 0 5" fill="#b84a27"/></marker>
        </defs>
        <g font-family="JetBrains Mono, monospace" font-size="9.5">
          <!-- Stage Row -->
          <rect x="14" y="48" width="96" height="58" rx="5" fill="#ede9df" stroke="#bab2a2"/>
          <text x="62" y="70" text-anchor="middle" fill="#181715" font-weight="700">1. Parse</text>
          <text x="62" y="84" text-anchor="middle" fill="#4a463f" font-size="7.5">HTML5 Tokens</text>
          <text x="62" y="96" text-anchor="middle" fill="#767066" font-size="7">Bytes → UTF-16</text>

          <line x1="110" y1="77" x2="128" y2="77" stroke="#4a463f" stroke-width="1.3" marker-end="url(#dc-arr)"/>

          <!-- DOM & CSSOM stacked -->
          <rect x="130" y="34" width="102" height="36" rx="5" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="181" y="50" text-anchor="middle" fill="#1b4d6b" font-weight="700">DOM Tree</text>
          <text x="181" y="62" text-anchor="middle" fill="#4a463f" font-size="7">Nodes + Attrs</text>

          <rect x="130" y="82" width="102" height="36" rx="5" fill="#efeaf6" stroke="#7a64a6"/>
          <text x="181" y="98" text-anchor="middle" fill="#5e478c" font-weight="700">CSSOM</text>
          <text x="181" y="110" text-anchor="middle" fill="#4a463f" font-size="7">Rule Hash Maps</text>

          <line x1="232" y1="52" x2="254" y2="70" stroke="#4a463f" stroke-width="1.2" marker-end="url(#dc-arr)"/>
          <line x1="232" y1="100" x2="254" y2="84" stroke="#4a463f" stroke-width="1.2" marker-end="url(#dc-arr)"/>

          <rect x="256" y="48" width="108" height="58" rx="5" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="310" y="70" text-anchor="middle" fill="#1b4d6b" font-weight="700">2. Style</text>
          <text x="310" y="84" text-anchor="middle" fill="#4a463f" font-size="7.3">RTL + Bloom</text>
          <text x="310" y="96" text-anchor="middle" fill="#767066" font-size="7">ComputedStyle</text>

          <line x1="364" y1="77" x2="384" y2="77" stroke="#4a463f" stroke-width="1.3" marker-end="url(#dc-arr)"/>

          <rect x="386" y="48" width="114" height="58" rx="5" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="443" y="70" text-anchor="middle" fill="#1b4d6b" font-weight="700">3. LayoutNG</text>
          <text x="443" y="84" text-anchor="middle" fill="#4a463f" font-size="7.3">Box → Fragments</text>
          <text x="443" y="96" text-anchor="middle" fill="#767066" font-size="7">BFC/IFC/Flex/Grid</text>

          <line x1="500" y1="77" x2="520" y2="77" stroke="#4a463f" stroke-width="1.3" marker-end="url(#dc-arr)"/>

          <rect x="522" y="48" width="108" height="58" rx="5" fill="#e6eff4" stroke="#1b4d6b"/>
          <text x="576" y="70" text-anchor="middle" fill="#1b4d6b" font-weight="700">4. Pre-Paint</text>
          <text x="576" y="84" text-anchor="middle" fill="#4a463f" font-size="7.3">4 Prop Trees</text>
          <text x="576" y="96" text-anchor="middle" fill="#767066" font-size="7">Stacking Order</text>

          <line x1="630" y1="77" x2="650" y2="77" stroke="#4a463f" stroke-width="1.3" marker-end="url(#dc-arr)"/>

          <rect x="652" y="48" width="106" height="58" rx="5" fill="#f6efe0" stroke="#9a6510"/>
          <text x="705" y="70" text-anchor="middle" fill="#9a6510" font-weight="700">5. Paint</text>
          <text x="705" y="84" text-anchor="middle" fill="#4a463f" font-size="7.3">Display List</text>
          <text x="705" y="96" text-anchor="middle" fill="#767066" font-size="7">Vector Commands</text>

          <line x1="758" y1="77" x2="778" y2="77" stroke="#1f6e5c" stroke-width="1.3" marker-end="url(#dc-arr-teal)"/>

          <rect x="780" y="48" width="100" height="58" rx="5" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="830" y="70" text-anchor="middle" fill="#1f6e5c" font-weight="700">6. Raster</text>
          <text x="830" y="84" text-anchor="middle" fill="#4a463f" font-size="7.3">256×256 Tiles</text>
          <text x="830" y="96" text-anchor="middle" fill="#767066" font-size="7">Skia → Textures</text>

          <line x1="880" y1="77" x2="898" y2="77" stroke="#b84a27" stroke-width="1.3" marker-end="url(#dc-arr-warn)"/>

          <rect x="900" y="48" width="88" height="58" rx="5" fill="#f7eae4" stroke="#b84a27"/>
          <text x="944" y="70" text-anchor="middle" fill="#b84a27" font-weight="700">7. GPU</text>
          <text x="944" y="84" text-anchor="middle" fill="#4a463f" font-size="7.3">Viz Quads</text>
          <text x="944" y="96" text-anchor="middle" fill="#767066" font-size="7">VSync Swap</text>

          <!-- Thread ownership bar -->
          <rect x="14" y="12" width="616" height="16" rx="3" fill="#e6eff4"/>
          <text x="322" y="23" text-anchor="middle" fill="#1b4d6b" font-size="7.8" font-weight="700">MAIN THREAD (Blink / Gecko / WebKit) — DOM, Style, Layout, Pre-Paint, Record Display List</text>
          <rect x="652" y="12" width="228" height="16" rx="3" fill="#e4f1ed"/>
          <text x="766" y="23" text-anchor="middle" fill="#1f6e5c" font-size="7.8" font-weight="700">COMPOSITOR + RASTER POOL</text>
          <rect x="900" y="12" width="88" height="16" rx="3" fill="#f7eae4"/>
          <text x="944" y="23" text-anchor="middle" fill="#b84a27" font-size="7.8" font-weight="700">GPU PROC</text>

          <!-- Fast-path skip arcs -->
          <path d="M310 106 V148 H705 V108" fill="none" stroke="#1f6e5c" stroke-width="1.3" stroke-dasharray="4,3" marker-end="url(#dc-arr-teal)"/>
          <rect x="415" y="138" width="186" height="17" rx="3" fill="#e4f1ed" stroke="#1f6e5c" stroke-width="0.7"/>
          <text x="508" y="149.5" text-anchor="middle" fill="#1f6e5c" font-size="7.4" font-weight="700">color / background → skip Layout!</text>

          <path d="M576 106 V178 H944 V108" fill="none" stroke="#9a6510" stroke-width="1.4" stroke-dasharray="4,3" marker-end="url(#dc-arr-ochre)"/>
          <rect x="656" y="168" width="218" height="17" rx="3" fill="#f6efe0" stroke="#9a6510" stroke-width="0.7"/>
          <text x="765" y="179.5" text-anchor="middle" fill="#9a6510" font-size="7.4" font-weight="700">transform / opacity → skip Paint &amp; Raster!</text>

          <!-- Legend footer -->
          <text x="500" y="212" text-anchor="middle" fill="#767066" font-size="8">Goal: mutate properties that jump straight to the lowest arc (Composite-only), keeping Main Thread work near 0 ms.</text>
        </g>
      </svg>
      <div class="diagram-caption">
        The <strong>DOM → Pixels</strong> engine pipeline across Blink (Chromium), Gecko (Firefox), and WebKit (Safari). Dashed bypass arcs show why changing <code>color</code> is cheaper than <code>width</code>, and why animating <code>transform</code> / <code>opacity</code> is dramatically cheaper than both.
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading first">4.0 First Principles: Why Styling &amp; Layout Are Harder Than Any Game UI</h2>
      <p>
        In a game engine or a fixed-size desktop app, the programmer knows every widget upfront, owns every pixel, and controls exact coordinates. A browser engine lives in a far more hostile world:
      </p>
      <ul>
        <li><strong>Streaming, broken input:</strong> Bytes arrive incrementally over slow networks, often with unclosed tags, stray <code>&lt;/div&gt;</code>s, or nested mistakes like <code>&lt;b&gt;&lt;i&gt;hi&lt;/b&gt;&lt;/i&gt;</code>. The HTML5 spec mandates a deterministic recovery algorithm so every browser builds the exact same DOM tree.</li>
        <li><strong>Open-ended CSS constraints:</strong> Any element can inherit from its parent, match arbitrary ancestor selectors, wrap multilingual text (Arabic RTL mixed with English LTR and emoji), resize dynamically when a webfont loads, and be mutated at any millisecond by JavaScript.</li>
        <li><strong>Live mutability at 120&nbsp;Hz:</strong> Toggling one class on <code>&lt;body&gt;</code> can force the engine to answer for 5,000 DOM nodes: <em>"Which of these 4,000 CSS rules match you? Who wins? Did your size change? Who overlaps you? Which GPU tiles must be re-rasterized?"</em></li>
      </ul>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Pipeline Stage</th>
              <th>Blink (Chrome · Edge · Brave)</th>
              <th>Gecko (Firefox)</th>
              <th>WebKit (Safari · iOS)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>HTML Parser</strong></td>
              <td>Streaming HTML5 tokenizer (C++, off-main preload scanner)</td>
              <td>HTML5 parser (translated from Java Validator.nu)</td>
              <td>SegmentedString HTML5 tokenizer + preload scanner</td>
            </tr>
            <tr>
              <td><strong>Style Engine</strong></td>
              <td>Blink StyleResolver + Counting Bloom Filter + InvalidationSets</td>
              <td><strong>Stylo</strong> (Servo's parallel Rust CSS engine using Rayon!)</td>
              <td>WebKit Style::TreeResolver + ancestor filter</td>
            </tr>
            <tr>
              <td><strong>Layout Engine</strong></td>
              <td><strong>LayoutNG</strong> (immutable fragment tree)</td>
              <td>Gecko Frame Construction &amp; Reflow (<code>nsIFrame</code>)</td>
              <td>RenderTree + Layout Formatting Context (LFC)</td>
            </tr>
            <tr>
              <td><strong>Paint / Raster</strong></td>
              <td>Blink Paint (DisplayItemList) → <strong>Skia</strong> (Ganesh / Graphite)</td>
              <td>DisplayList → <strong>WebRender</strong> (GPU-first Rust renderer)</td>
              <td>DisplayList → CoreGraphics / Metal</td>
            </tr>
            <tr>
              <td><strong>GPU Compositor</strong></td>
              <td><code>cc</code> Compositor → <strong>Viz</strong> (D3D12 / Metal / Vulkan)</td>
              <td>WebRender scene builder → GPU swapchain</td>
              <td>Core Animation (macOS / iOS layer server)</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="section-heading">4.1 Bytes to DOM &amp; CSSOM: Streaming Tokenization &amp; Render Blocking</h2>
      <p>
        A browser does <strong>not</strong> wait for the entire HTML file to finish downloading before building the page. As soon as the first TCP packet (~14&nbsp;KB) arrives, the parser runs a streaming pipeline:
      </p>
      <ol>
        <li><strong>Bytes → Characters:</strong> Decodes raw bytes using the HTTP <code>Content-Type</code> charset or <code>&lt;meta charset="utf-8"&gt;</code> (falling back to prescanning the first 1,024 bytes).</li>
        <li><strong>HTML5 State-Machine Tokenizer:</strong> Walks character-by-character through ~80 states (<em>Data</em>, <em>Tag Open</em>, <em>Attribute Name</em>, <em>Script Data</em>, <em>Comment</em>), emitting tokens like <code>StartTag("div", class="card")</code>, <code>Character("Hello")</code>, and <code>EndTag("div")</code>.</li>
        <li><strong>Tree Construction:</strong> Maintains a <strong>Stack of Open Elements</strong>. Opening <code>&lt;div&gt;</code> pushes it; text appends a <code>Text</code> node to the top element; closing <code>&lt;/div&gt;</code> pops it. When a self-closing or misnested tag appears, the spec prescribes exact recovery rules so parsing never throws a syntax error.</li>
        <li><strong>CSSOM Construction (in parallel):</strong> CSS cannot be streamed loosely like HTML because a later rule can override an earlier one. Each stylesheet is parsed into a structured <strong>CSSOM</strong> (<code>CSSStyleSheet → CSSRule → selectors + declarations</code>). Because CSS is <em>render-blocking</em>, the browser delays first paint until active stylesheets finish parsing—preventing a blinding Flash of Unstyled Content (FOUC).</li>
      </ol>

      <h3 class="sub-heading">How the Preload Scanner Saves You from Blocking Scripts</h3>
      <p>
        Whenever the HTML parser hits a classic synchronous <code>&lt;script src="app.js"&gt;&lt;/script&gt;</code>, tree construction <strong>must freeze</strong>—because the script might call <code>document.write('&lt;!--')</code> and rewrite the rest of the document! Even worse, if a <code>&lt;link rel="stylesheet"&gt;</code> appeared earlier and hasn't finished downloading yet, the script pauses <em>waiting for CSSOM too</em>, because JS might read <code>getComputedStyle(el).color</code>.
      </p>
      <p>
        To keep the network pipe full while the main parser is frozen, browsers run a lightweight background <strong>Speculative Preload Scanner</strong> that peeks ahead through raw HTML bytes for <code>&lt;img&gt;</code>, <code>&lt;link&gt;</code>, <code>&lt;script&gt;</code>, and <code>&lt;video&gt;</code> URLs and starts fetching them immediately in parallel.
      </p>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Script Loading Mode</th>
              <th>Download</th>
              <th>Blocks HTML Parsing?</th>
              <th>Waits for CSSOM?</th>
              <th>Execution Order</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>&lt;script src="a.js"&gt;</code></td>
              <td>Stops parser, fetches now</td>
              <td><strong>Yes</strong></td>
              <td><strong>Yes</strong> (if CSS pending)</td>
              <td>Immediate, in document order</td>
            </tr>
            <tr>
              <td><code>&lt;script async src="a.js"&gt;</code></td>
              <td>Parallel with HTML</td>
              <td>Only while executing</td>
              <td>No (unless CSS pending)</td>
              <td>Whenever download finishes (unordered!)</td>
            </tr>
            <tr>
              <td><code>&lt;script defer src="a.js"&gt;</code></td>
              <td>Parallel with HTML</td>
              <td><strong>No</strong></td>
              <td>Yes (runs before <code>DOMContentLoaded</code>)</td>
              <td>Guaranteed document order</td>
            </tr>
            <tr>
              <td><code>&lt;script type="module"&gt;</code></td>
              <td>Parallel + dependency graph</td>
              <td><strong>No</strong> (deferred by default)</td>
              <td>Yes</td>
              <td>Document order (add <code>async</code> to opt out)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    ${deepDive(
      'HTML5 edge cases: Foster parenting, Adoption Agency & why document.write() broke the web',
      `<p>Because HTML5 guarantees interoperability on broken markup, the tree builder carries famous quirk algorithms:</p>
       <ul>
         <li><strong>Adoption Agency Algorithm:</strong> Given <code>&lt;b&gt;1&lt;i&gt;2&lt;/b&gt;3&lt;/i&gt;</code>, a naive stack fails. The spec clones <code>&lt;i&gt;</code> so the DOM becomes <code>&lt;b&gt;1&lt;i&gt;2&lt;/i&gt;&lt;/b&gt;&lt;i&gt;3&lt;/i&gt;</code>—preserving both bold and italic semantics cleanly.</li>
         <li><strong>Foster Parenting:</strong> If someone writes raw text or a <code>&lt;div&gt;</code> directly inside a <code>&lt;table&gt;</code> (not inside a <code>&lt;td&gt;</code>), the parser <em>hoists</em> the misplaced node right <strong>before</strong> the <code>&lt;table&gt;</code> element in the DOM.</li>
         <li><strong>Why <code>document.write()</code> hurts:</strong> It injects arbitrary characters back into the tokenizer's live input stream mid-parse, breaking speculative optimizations and forcing modern Chrome to intervene/block cross-origin script injection on slow 2G/3G networks.</li>
       </ul>`
    )}

    <div class="prose">
      <h2 class="section-heading">4.2 Right-to-Left Selector Matching &amp; Counting Bloom Filters</h2>
      <p>
        Consider the selector <code>article .card ul li a.active</code>. Humans read it left-to-right starting at <code>article</code>. If a browser matched left-to-right on a 5,000-node DOM, it would explore every <code>&lt;article&gt;</code> subtree—walking thousands of <code>&lt;p&gt;</code>, <code>&lt;span&gt;</code>, and <code>&lt;div&gt;</code> nodes that aren't even links!
      </p>
      <p>
        Instead, every modern engine indexes rules into four hash-bucket maps keyed by the <strong>rightmost compound selector</strong> (the <em>key selector</em>, here <code>.active</code>), in lookup priority order: <strong>ID bucket → Class bucket → Tag bucket → Universal list</strong>. When styling an element:
      </p>
      <ol>
        <li>Look up only the rules in that element's own ID, class, and tag hash buckets (plus universal rules). That typically eliminates <strong>95%+ of the stylesheet</strong> in one O(1) hash lookup.</li>
        <li>Before walking up the DOM tree to verify descendant ancestors like <code>footer</code> or <code>.sidebar</code>, check the element's <strong>Ancestor Counting Bloom Filter</strong>.</li>
        <li>A Counting Bloom Filter is a tiny fixed bit-counter array (~1–2&nbsp;KB of 4-bit counters) maintained on the active stack of ancestors during tree traversal. Every tag, ID, and class of every ancestor increments two or three hashed slots.
          <ul>
            <li>If <strong>any slot is 0</strong> → that ancestor is <strong>100% definitely NOT above this node</strong>. Abort in <strong>O(1)</strong>!</li>
            <li>If <strong>all slots are &gt; 0</strong> → that ancestor is <strong>PROBABLY present</strong> (rare hash collisions can cause a <em>false positive</em>, never a false negative), so the engine walks upward to verify for real.</li>
          </ul>
        </li>
      </ol>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 04A · Selector Engine Stepper</span>
          <span class="lab-title">Right-to-Left Matching &amp; Live 16-Slot Counting Bloom Filter</span>
        </div>
        <div class="seg-group" id="dc-sel-pick">
          <button class="seg-btn active" data-sel="match">Match</button>
          <button class="seg-btn" data-sel="fail">Bloom Reject</button>
          <button class="seg-btn" data-sel="combinator">&gt; Child Fail</button>
          <button class="seg-btn" data-sel="collision">False Positive</button>
        </div>
      </div>
      <div class="lab-body">
        <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;margin-bottom:0.85rem">
          <button class="btn btn-sm btn-primary" id="dc-sel-step">Next Match Step →</button>
          <button class="btn btn-sm" id="dc-sel-auto">Run All</button>
          <button class="btn btn-sm" id="dc-sel-reset">Reset</button>
          <span id="dc-sel-status" style="font-family:var(--font-mono);font-size:0.78rem;color:var(--ink-secondary);margin-left:0.35rem">Click Next to start at the rightmost key selector</span>
        </div>

        <div style="margin-bottom:0.75rem;padding:0.55rem 0.75rem;background:var(--bg-subtle);border:1px solid var(--border-light);border-radius:var(--radius-sm);font-family:var(--font-mono);font-size:0.8rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem">
          <span>Selector: <strong id="dc-sel-expr" style="color:var(--accent-blue)">article .card span.badge</strong></span>
          <span>Specificity: <strong id="dc-sel-spec" style="color:var(--accent-ochre)">(0, 2, 2)</strong></span>
        </div>

        <div id="dc-dom-tree" style="display:flex;flex-direction:column;gap:0.38rem;font-family:var(--font-mono);font-size:0.79rem;margin-bottom:0.85rem"></div>

        <div style="padding:0.65rem 0.75rem;background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-sm);margin-bottom:0.85rem">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.45rem">
            <span style="font-family:var(--font-mono);font-size:0.68rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--ink-muted)">Ancestor Counting Bloom Filter (16-slot demo; real engines use 256–4096 4-bit counters)</span>
            <span id="dc-bloom-probe" style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-secondary)">Idle</span>
          </div>
          <div id="dc-bloom-grid" style="display:grid;grid-template-columns:repeat(16, minmax(0,1fr));gap:3px"></div>
        </div>

        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Hash Bucket Key</div><div class="metric-value blue" id="dc-sel-bucket">.badge</div></div>
          <div class="metric-box"><div class="metric-label">Steps Executed</div><div class="metric-value" id="dc-sel-steps">0</div></div>
          <div class="metric-box"><div class="metric-label">Bloom Verdict</div><div class="metric-value teal" id="dc-sel-bloom">Standby</div></div>
          <div class="metric-box"><div class="metric-label">Result</div><div class="metric-value" id="dc-sel-result">Pending</div></div>
        </div>
      </div>
    </div>

    ${deepDive(
      'Why :has() used to be "impossible" — and how Style Sharing + InvalidationSets work',
      `<p>For over a decade, browsers refused to ship the relational parent selector <code>:has()</code> (e.g., <code>.card:has(img.hero)</code>) because matching is designed strictly bottom-up on ancestors. Adding a single <code>&lt;img&gt;</code> deep in the DOM could theoretically change the style of <em>any</em> ancestor or sibling! Modern Blink/WebKit/Gecko solved this with <strong>Bloom-filtered :has() invalidation keys</strong> attached to ancestor nodes—only checking rules that actually appear inside <code>:has()</code>.</p>
       <p>Two other hidden speedups make real sites fast:</p>
       <ul>
         <li><strong>Style Sharing Cache:</strong> On a list of 500 identical <code>&lt;li class="item"&gt;</code> siblings, the browser only runs full selector matching on the first item. Siblings with identical tag, classes, inline style, and parent reuse the exact same <code>ComputedStyle</code> pointer in memory!</li>
         <li><strong>InvalidationSets:</strong> Toggling <code>.open</code> on a root wrapper doesn't blindly re-match the entire 5,000-node DOM. Blink precomputes a compact set of <em>descendant classes/tags that actually appear after <code>.open</code> in any stylesheet</em>, skipping every subtree without them.</li>
       </ul>`
    )}

    <div class="prose">
      <h2 class="section-heading">4.3 The CSS Cascade: <code>@layer</code>, Importance, Specificity &amp; Source Order</h2>
      <p>
        When multiple rules match the same element and declare the same property (say, <code>color</code>), the engine resolves the conflict by sorting every declaration using the exact <strong>CSS Cascade tuple</strong> from highest priority to lowest:
      </p>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Priority</th>
              <th>Criterion</th>
              <th>Exact Rule / Counter-Intuitive Gotcha</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>1 (Top)</strong></td>
              <td>Transitions &amp; <code>!important</code> Origin</td>
              <td>Active CSS <code>transition</code> beats everything. Below that: <strong>User-Agent <code>!important</code></strong> → User <code>!important</code> → Author <code>!important</code> (notice importance <em>reverses</em> origin order!).</td>
            </tr>
            <tr>
              <td><strong>2</strong></td>
              <td>Shadow DOM Context</td>
              <td>Normal rules in outer Light DOM beat Shadow DOM defaults; <strong><code>!important</code> reverses it</strong> so Shadow component internals stay protected from page styles.</td>
            </tr>
            <tr>
              <td><strong>3</strong></td>
              <td><code>@layer</code> Cascade Layers</td>
              <td>Later-declared layers beat earlier layers (<code>@layer reset, base, theme;</code> → <code>theme</code> wins), and unlayered styles beat <em>all</em> layered styles. With <code>!important</code>, the order <strong>inverts</strong>—earlier layers win!</td>
            </tr>
            <tr>
              <td><strong>4</strong></td>
              <td>Inline Styles</td>
              <td><code>style="color: red"</code> beats any stylesheet selector (unless overridden by a higher-origin <code>!important</code> or transition).</td>
            </tr>
            <tr>
              <td><strong>5</strong></td>
              <td>Specificity <code>(A, B, C)</code></td>
              <td><code>A</code> = count of <code>#id</code> selectors · <code>B</code> = <code>.class</code>, <code>[attr]</code>, pseudo-classes (<code>:hover</code>) · <code>C</code> = element types &amp; pseudo-elements (<code>::before</code>). <code>:where()</code> always adds <strong>(0,0,0)</strong>; <code>:is()</code>, <code>:not()</code>, and <code>:has()</code> take the <strong>highest argument</strong> specificity!</td>
            </tr>
            <tr>
              <td><strong>6 (Last)</strong></td>
              <td>Source Order</td>
              <td>If everything above ties, whichever declaration appeared <strong>later</strong> in the CSS wins.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 04B · Interactive Cascade Engine</span>
          <span class="lab-title">Live CSS Cascade &amp; Specificity Duel</span>
        </div>
        <button class="btn btn-sm" id="dc-cas-preset">Load Tricky @layer !important Duel</button>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div id="dc-cas-a" style="padding:0.85rem;background:var(--bg-page);border:2px solid var(--border);border-radius:var(--radius-md)"></div>
          <div id="dc-cas-b" style="padding:0.85rem;background:var(--bg-page);border:2px solid var(--border);border-radius:var(--radius-md)"></div>
        </div>
        <div style="margin-top:0.85rem;padding:0.75rem 0.9rem;border-radius:var(--radius-md);background:var(--bg-subtle);border:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem">
          <div style="display:flex;align-items:center;gap:0.75rem">
            <div id="dc-cas-swatch" style="width:42px;height:42px;border-radius:6px;border:2px solid rgba(0,0,0,0.2);flex-shrink:0"></div>
            <div>
              <div id="dc-cas-winner" style="font-weight:700;font-size:0.92rem;color:var(--ink-primary)">Winner: Rule A</div>
              <div id="dc-cas-reason" style="font-size:0.8rem;color:var(--ink-secondary)"></div>
            </div>
          </div>
          <div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted)" id="dc-cas-tuples"></div>
        </div>
      </div>
    </div>

    ${quizHtml(
      'domcss-q1',
      'Why do browser CSS engines evaluate a selector like "main .card a.active" from right to left?',
      [
        'HTML tags are stored in reverse order in memory',
        'It immediately filters to elements matching the rightmost key (.active) and quickly rejects non-matching ancestor chains via Counting Bloom filters',
        'Left-to-right matching cannot handle CSS specificity',
        'CSS animations run faster in reverse order',
      ],
      1,
      'Matching from the target element upward lets the engine skip the vast majority of the DOM using O(1) hash buckets and ancestor Counting Bloom filters.'
    )}

    <div class="prose">
      <h2 class="section-heading">4.4 LayoutNG: Box Generation, Formatting Contexts &amp; Immutable Fragments</h2>
      <p>
        First, destroy the biggest myth in frontend development: <strong>the DOM Tree is NOT the Layout Box Tree.</strong> During box generation, the browser translates DOM nodes into <code>LayoutObject</code>s (or <code>nsIFrame</code>s in Gecko):
      </p>
      <ul>
        <li><code>display: none</code> produces <strong>zero</strong> layout boxes (and skips descendants entirely).</li>
        <li><code>display: contents</code> generates <strong>no box for itself</strong>, promoting its children directly into its parent's layout algorithm (great for semantic wrappers inside Grid/Flex!).</li>
        <li><code>::before</code> and <code>::after</code> pseudo-elements generate <strong>extra boxes</strong> that don't exist in the DOM.</li>
        <li>A single <code>&lt;span&gt;</code> wrapped across 3 lines generates <strong>3 separate fragment boxes</strong>, one per line.</li>
        <li>Mixing raw text next to a <code>&lt;div&gt;</code> forces the engine to invent an invisible <strong>anonymous block box</strong> around the text so every child inside a block obeys identical stacking rules.</li>
      </ul>

      <h3 class="sub-heading">Why Legacy Layout Broke — and How LayoutNG Fixed It</h3>
      <p>
        Early browser engines mutated live box objects in place during layout. A child asking for its parent's height while the parent was still measuring its children caused notorious <strong>O(N²)</strong> re-layouts, subtle order-dependent bugs, and broken caching across tables, floats, and multi-column pagination.
      </p>
      <p>
        Chromium's <strong>LayoutNG</strong> (and WebKit's modern Layout Formatting Context) rewrote layout as a <strong>pure function</strong>:
      </p>
      <ul>
        <li><strong>Input — <code>ConstraintSpace</code>:</strong> An immutable struct holding available inline/block size, percentage resolution size, writing mode (horizontal/vertical), active float exclusion space, and shrink-to-fit flags.</li>
        <li><strong>Output — <code>PhysicalFragment</code>:</strong> An immutable, thread-safe snapshot containing final size, positioned child fragments, baseline offsets, overflow bounds, and pagination <em>break tokens</em>. If a node's <code>ConstraintSpace</code> hasn't changed since last frame, Blink <strong>reuses the cached fragment in O(1)</strong>!</li>
      </ul>

      <h3 class="sub-heading">The 4 Major Formatting Contexts</h3>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Context</th>
              <th>Trigger</th>
              <th>What the Algorithm Solves</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>BFC</strong><br><span style="font-size:0.74rem;color:var(--ink-muted)">Block</span></td>
              <td>Root <code>&lt;html&gt;</code>, <code>display: flow-root</code>, <code>overflow: auto/hidden</code>, <code>position: fixed/absolute</code>, floats</td>
              <td>Stacks blocks vertically, tracks floating exclusion rectangles, prevents external floats from overlapping in, and controls vertical margin collapsing.</td>
            </tr>
            <tr>
              <td><strong>IFC</strong><br><span style="font-size:0.74rem;color:var(--ink-muted)">Inline</span></td>
              <td>Block container holding only inline boxes / text</td>
              <td><strong>HarfBuzz</strong> text shaping (ligatures, kerning) → <strong>UAX #14</strong> line breaking → <strong>UAX #9</strong> BiDi reordering → packs runs into horizontal line boxes aligned by baseline.</td>
            </tr>
            <tr>
              <td><strong>Flex</strong><br><span style="font-size:0.74rem;color:var(--ink-muted)">1-D Axis</span></td>
              <td><code>display: flex / inline-flex</code></td>
              <td>2-pass main/cross-axis solver: computes hypothetical sizes (<code>flex-basis</code>), resolves <code>flex-grow</code>/<code>flex-shrink</code> free space, wraps lines, then aligns cross-axis. <em>Gotcha:</em> default <code>min-width: auto</code> stops flex children from shrinking below content width until you add <code>min-width: 0</code>!</td>
            </tr>
            <tr>
              <td><strong>Grid</strong><br><span style="font-size:0.74rem;color:var(--ink-muted)">2-D Matrix</span></td>
              <td><code>display: grid / inline-grid</code></td>
              <td>Places explicit/auto items onto tracks, resolves intrinsic track sizes (<code>min-content</code>, <code>max-content</code>, <code>minmax()</code>), distributes remaining space to <code>fr</code> units, and stretches items to grid areas.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 class="sub-heading">The 3 Vertical Margin-Collapsing Rules (and Containing Blocks)</h3>
      <p>
        Inside a normal <strong>BFC</strong>, adjacent vertical margins do <em>not</em> add together—they collapse to the largest single margin (<code>max(24px, 16px) = 24px</code>):
      </p>
      <ol>
        <li><strong>Adjacent siblings:</strong> Bottom margin of Box 1 collapses with top margin of Box 2.</li>
        <li><strong>Parent &amp; first/last child:</strong> If no border, padding, or inline content separates parent and child, the child's top margin <em>escapes outside the parent</em>!</li>
        <li><strong>Empty blocks:</strong> A zero-height box with no border/padding collapses its own <code>margin-top</code> and <code>margin-bottom</code> into a single margin.</li>
      </ol>
      <p>
        Creating a new BFC with <code>display: flow-root</code> (or switching to <strong>Flex/Grid</strong>) stops <em>all</em> three collapse behaviors cleanly without accidentally clipping shadows like <code>overflow: hidden</code> does.
      </p>
      <p>
        And beware <strong>Containing Blocks</strong>: every percentage width (<code>width: 50%</code>) and positioned offset (<code>top: 10px</code>) resolves against an element's containing block. Normally, <code>position: fixed</code> anchors to the browser viewport—<em>unless</em> any ancestor has <code>transform</code>, <code>filter</code>, <code>perspective</code>, <code>backdrop-filter</code>, <code>will-change: transform</code>, or <code>contain: paint/layout</code>. That ancestor silently <strong>hijacks</strong> the containing block and traps your fixed modal!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 04C · Real Layout Engine</span>
          <span class="lab-title">Live Formatting Context, Margin Collapse &amp; Fixed Containing Block</span>
        </div>
        <div class="seg-group" id="dc-fc-mode">
          <button class="seg-btn active" data-fc="bfc">Normal BFC</button>
          <button class="seg-btn" data-fc="flow-root">flow-root</button>
          <button class="seg-btn" data-fc="flex">Flex Column</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div>
            <div style="font-family:var(--font-mono);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--ink-muted);margin-bottom:0.4rem">Margin Collapse &amp; Float Containment (live DOM)</div>
            <div style="padding:0.75rem;background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-md);min-height:178px">
              <div id="dc-fc-parent" style="background:var(--accent-blue-soft);border:2px dashed var(--accent-blue);border-radius:5px">
                <div id="dc-fc-box1" style="margin-bottom:24px;padding:0.45rem 0.65rem;background:var(--bg-surface);border:1px solid var(--accent-blue);border-radius:4px;font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-primary)">Box 1 · margin-bottom: 24px</div>
                <div id="dc-fc-box2" style="margin-top:16px;padding:0.45rem 0.65rem;background:var(--bg-surface);border:1px solid var(--accent-teal);border-radius:4px;font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-primary)">Box 2 · margin-top: 16px</div>
                <div id="dc-fc-float" style="float:left;margin-top:8px;width:96px;padding:0.5rem;background:var(--accent-ochre-soft);border:1.5px solid var(--accent-ochre);border-radius:4px;font-family:var(--font-mono);font-size:0.68rem;color:var(--ink-primary)">Float (tall)<br>escapes BFC!</div>
                <div style="clear:none;height:1px"></div>
              </div>
              <div style="clear:both"></div>
            </div>
            <div class="metrics-row" style="margin-top:0.6rem">
              <div class="metric-box"><div class="metric-label">Measured Gap</div><div class="metric-value ochre" id="dc-fc-gap">24 px</div></div>
              <div class="metric-box"><div class="metric-label">Float Contained?</div><div class="metric-value warn" id="dc-fc-float-ok">No (overflows!)</div></div>
            </div>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;flex-wrap:wrap;gap:0.35rem">
              <span style="font-family:var(--font-mono);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--ink-muted)">position: fixed Containing Block Trap</span>
              <button class="btn btn-sm" id="dc-cb-toggle">Ancestor transform: OFF</button>
            </div>
            <div id="dc-cb-viewport" style="position:relative;contain:layout;height:178px;background:var(--bg-page);border:2px solid var(--ink-muted);border-radius:var(--radius-md);padding:0.75rem;overflow:hidden">
              <div style="font-family:var(--font-mono);font-size:0.66rem;color:var(--ink-muted);margin-bottom:0.65rem">Simulated Viewport (outer containing block)</div>
              <div id="dc-cb-card" style="width:72%;height:112px;padding:0.65rem 0.72rem;background:var(--bg-surface);border:2px solid var(--accent-blue);border-radius:6px;margin-top:0.5rem;display:flex;flex-direction:column;justify-content:flex-end">
                <div style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;color:var(--accent-blue)">Parent Card</div>
                <div id="dc-cb-lbl" style="font-size:0.71rem;color:var(--ink-secondary);margin-top:0.15rem">transform: none</div>
                <div id="dc-cb-badge" style="position:fixed;top:10px;right:10px;padding:0.35rem 0.56rem;background:var(--accent-vermilion);color:#fff;border-radius:5px;font-family:var(--font-mono);font-size:0.68rem;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,0.22)">position: fixed</div>
              </div>
            </div>
            <div class="metrics-row" style="margin-top:0.6rem">
              <div class="metric-box"><div class="metric-label">Anchored To</div><div class="metric-value teal" id="dc-cb-anchor">Viewport</div></div>
              <div class="metric-box"><div class="metric-label">Bug Status</div><div class="metric-value teal" id="dc-cb-status">Expected</div></div>
            </div>
          </div>
        </div>
        <p style="margin:0.75rem 0 0;font-size:0.82rem;color:var(--ink-secondary)" id="dc-fc-note"></p>
      </div>
    </div>

    ${codeWell(
      'Modern CSS containment, flow-root & off-screen rendering skip',
      `/* 1. Stop margin collapse & contain floats without clipping shadows */
.card-body {
  display: flow-root;
}

/* 2. Skip Style/Layout/Paint completely for off-screen feed items */
.feed-card {
  content-visibility: auto;
  contain-intrinsic-size: auto 320px; /* prevents scrollbar jumping! */
}

/* 3. Isolate widget subtree layout/paint so mutations don't reflow page */
.sidebar-widget {
  contain: layout style paint;
  isolation: isolate; /* clean stacking context without z-index: 0 hacks */
}`,
      'css'
    )}

    <div class="prose">
      <h2 class="section-heading">4.5 The 7-Step Paint Order, Stacking Contexts &amp; Layer Explosion</h2>
      <p>
        New developers are constantly bitten when a tooltip with <code>z-index: 99999</code> renders <em>behind</em> a sibling modal with <code>z-index: 2</code>. That happens because <code>z-index</code> is <strong>never global</strong>—it only orders siblings inside the same <strong>Stacking Context</strong>.
      </p>
      <p>
        Inside every single stacking context, the CSS specification mandates this exact <strong>7-step back-to-front paint order</strong>:
      </p>
      <ol>
        <li>Background and borders of the stacking context root element itself.</li>
        <li>Descendant stacking contexts with <strong>negative <code>z-index</code></strong> (most negative first, e.g., <code>-10</code> behind <code>-1</code>).</li>
        <li>In-flow, non-inline block-level descendants (in DOM tree order).</li>
        <li>Non-positioned floating descendants.</li>
        <li>In-flow inline-level descendants (text lines and inline spans—notice text paints <em>above</em> block backgrounds!).</li>
        <li>Positioned descendants with <code>z-index: auto</code> / <code>0</code>, plus non-z-index stacking contexts like <code>opacity: 0.9</code> or <code>transform</code>.</li>
        <li>Descendant stacking contexts with <strong>positive <code>z-index</code></strong> (lowest positive first, e.g., <code>1</code> behind <code>999</code>).</li>
      </ol>
      <p>
        <strong>What silently creates a new Stacking Context?</strong> Beyond <code>position: relative/absolute + z-index ≠ auto</code> and <code>position: fixed/sticky</code>, all of these mint one <em>even without <code>z-index</code></em>: <code>opacity &lt; 1</code>, <code>transform ≠ none</code>, <code>filter ≠ none</code>, <code>backdrop-filter ≠ none</code>, <code>clip-path</code>, <code>mask</code>, <code>mix-blend-mode</code>, <code>isolation: isolate</code>, <code>will-change</code> (listing any of the above), <code>contain: layout/paint</code>, and Flex/Grid children with <code>z-index ≠ auto</code>!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 04D · Stacking &amp; VRAM Estimator</span>
          <span class="lab-title">Stacking Context Trap &amp; GPU Layer Explosion Simulator</span>
        </div>
        <div class="seg-group" id="dc-stack-toggle">
          <button class="seg-btn active" data-trap="transform">transform</button>
          <button class="seg-btn" data-trap="opacity">opacity: 0.99</button>
          <button class="seg-btn" data-trap="isolate">isolation: isolate</button>
          <button class="seg-btn" data-trap="off">Removed</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div style="position:relative;height:215px;background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-md);padding:1rem;overflow:hidden" id="dc-stack-stage">
            <div id="dc-parent-a" style="position:relative;z-index:1;transform:translateZ(0);width:68%;padding:0.85rem;background:#e6eff4;border:2px solid #1b4d6b;border-radius:6px;color:#181715;font-size:0.8rem">
              <div style="font-family:var(--font-mono);font-size:0.7rem;color:#1b4d6b;font-weight:600" id="dc-parent-a-head">Parent A · z-index: 1</div>
              <div id="dc-parent-a-lbl" style="font-size:0.72rem;margin-bottom:0.4rem">Creates stacking context (transform)</div>
              <div style="position:relative;z-index:99999;left:42%;top:8px;width:95%;padding:0.72rem;background:#f7eae4;border:2px solid #b84a27;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,0.18)">
                <div style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;color:#b84a27">Tooltip · z-index: 99999</div>
                <div style="font-size:0.74rem;color:#4a463f">Child of Parent A</div>
              </div>
            </div>
            <div style="position:absolute;z-index:2;right:16px;bottom:18px;width:54%;padding:0.82rem;background:#181715;color:#f2efe9;border:2px solid #52ba9f;border-radius:6px;box-shadow:0 6px 18px rgba(0,0,0,0.3)">
              <div style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;color:#52ba9f">Sibling Modal · z-index: 2</div>
              <div style="font-size:0.74rem;color:#b9b3a7">Root stacking context</div>
            </div>
          </div>
          <div style="font-size:0.85rem;color:var(--ink-secondary);line-height:1.6">
            <div id="dc-stack-explain"></div>
            <div class="metrics-row" style="margin-top:0.8rem">
              <div class="metric-box"><div class="metric-label">Tooltip Winner?</div><div class="metric-value warn" id="dc-stack-win">No (loses to Modal)</div></div>
              <div class="metric-box"><div class="metric-label">Extra GPU Layer?</div><div class="metric-value ochre" id="dc-stack-layer">Yes (GPU texture)</div></div>
            </div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border-light);margin:1.15rem 0"/>

        <div style="font-family:var(--font-mono);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--ink-muted);margin-bottom:0.55rem">GPU Layer Explosion &amp; Texture VRAM Calculator (<code>W × H × 4 bytes × DPR²</code>)</div>
        <div class="controls-grid">
          <div class="control-item">
            <label class="control-label" for="dc-vram-count"><span>Overlapping Cards</span><span id="dc-vram-count-val">32</span></label>
            <input type="range" id="dc-vram-count" min="1" max="200" value="32"/>
          </div>
          <div class="control-item">
            <label class="control-label" for="dc-vram-dpr"><span>Device Pixel Ratio</span><span id="dc-vram-dpr-val">2× (Retina)</span></label>
            <input type="range" id="dc-vram-dpr" min="1" max="3" value="2"/>
          </div>
          <div class="control-item">
            <label class="control-label"><span>Layer Policy</span><span id="dc-vram-pol-val">will-change</span></label>
            <div class="seg-group" id="dc-vram-pol">
              <button class="seg-btn active" data-pol="promote">will-change</button>
              <button class="seg-btn" data-pol="squash">Squashed</button>
            </div>
          </div>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Texture Backing / Card</div><div class="metric-value blue" id="dc-vram-one">1.5 MB</div></div>
          <div class="metric-box"><div class="metric-label">Active GPU Layers</div><div class="metric-value ochre" id="dc-vram-layers">32</div></div>
          <div class="metric-box"><div class="metric-label">Total VRAM Footprint</div><div class="metric-value warn" id="dc-vram-total">48.8 MB</div></div>
          <div class="metric-box"><div class="metric-label">Mobile Verdict</div><div class="metric-value warn" id="dc-vram-verdict">Heavy!</div></div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">4.6 Display Lists, Property Trees, Raster Tiles, Text AA &amp; Hit-Testing</h2>
      <p>
        Once LayoutNG finishes, Blink runs <strong>Pre-Paint</strong> (building the 4 Property Trees: <strong>Transform</strong>, <strong>Clip</strong>, <strong>Effect</strong>, <strong>Scroll</strong>) and <strong>Paint</strong>—which records vector commands into a <code>cc::DisplayItemList</code> instead of touching any pixels:
      </p>
    </div>

    ${codeWell(
      'What a Paint Display List actually looks like inside Chromium (conceptual)',
      `// Paint produces lightweight draw commands — ZERO pixels yet!
SaveLayerAlpha(opacity = 0.92)       // pushed to Effect Property Tree
  ClipRRect(bounds = [24, 80, 320, 140], r = 12)
  DrawRRect(bounds = [24, 80, 320, 140], fill = #1a1c20)
  DrawTextBlob("Hello Internals", x = 44, y = 118, font = Inter-16, fill = #ece8df)
  DrawImageRect(src = hero.webp, dst = [44, 134, 280, 70], filter = Linear)
Restore()`,
      'js'
    )}

    <div class="prose">
      <ul>
        <li><strong>Why 256×256 / 512×512 Raster Tiles?</strong> Rasterizing an entire 20,000&nbsp;px document upfront wastes hundreds of megabytes of RAM. The Compositor slices each layer into fixed square tiles, prioritizes visible tiles on the <strong>Raster worker pool</strong> (Skia Ganesh/Graphite), and pre-rasterizes a small margin around the viewport so fast scrolling doesn't show blank checkerboards.</li>
        <li><strong>Implicit Promotion &amp; Layer Squashing:</strong> If you animate a banner with <code>transform</code> and 120 DOM elements sit visually <em>on top</em> of it, the browser can't draw them into the banner's background layer—so it implicitly promotes those overlapping elements too (<em>layer explosion</em>)! Modern engines mitigate this via <strong>layer squashing</strong> (merging compatible overlapping siblings into one backing texture) and <strong>CompositeAfterPaint</strong>, which decides layers <em>after</em> recording the Display List.</li>
        <li><strong>Text Rendering &amp; Subpixel Antialiasing:</strong> Vector font outlines turn into crisp bitmaps through <strong>hinting</strong> (aligning stems to pixel edges), a cached <strong>glyph atlas</strong> (so the letter "e" is rasterized once per size/weight), and either <strong>LCD subpixel AA</strong> (lighting individual R/G/B sub-pixels for extra sharpness) or <strong>grayscale AA</strong>. Because LCD subpixel AA requires knowing the exact opaque pixel color behind each glyph, promoting text onto a <em>transparent</em> GPU layer with <code>translateZ(0)</code> forces grayscale AA—making text visibly thinner!</li>
        <li><strong>Reverse-Order Hit-Testing:</strong> When you click at <code>(x, y)</code>, the browser does <em>not</em> query the DOM directly. It walks the stacking/fragment tree in <strong>exact reverse paint order</strong> (front-to-back), checking rounded-corner clips and multiplying your pointer coordinates through the <em>inverse</em> of every CSS <code>transform</code> matrix until it finds the topmost element without <code>pointer-events: none</code>. On touch devices, <code>touch-action: none</code> tells the Compositor it can handle or forward touches without stalling scroll.</li>
      </ul>
    </div>

    ${quizHtml(
      'domcss-q2',
      'A developer adds transform: translateZ(0) to a card wrapper to "boost GPU performance". Suddenly a position: fixed modal inside that card breaks, and text looks thinner. Why?',
      [
        'translateZ(0) disables CSSOM parsing on descendant nodes',
        'It creates a new Containing Block (trapping position: fixed) and promotes a transparent GPU layer (disabling LCD subpixel antialiasing)',
        'GPU layers cannot render fonts smaller than 16px',
        'It resets the element back into the Legacy Layout path',
      ],
      1,
      'transform (even identity/translateZ(0)) mints a Stacking Context, hijacks the Containing Block for position: fixed/absolute descendants, and promotes a composited texture where unknown background pixels force grayscale AA instead of subpixel LCD AA.'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 04A: Right-to-Left Selector + Live 16-Slot Counting Bloom Filter ---
  const HASH_SLOTS = 16;
  function hashPair(token) {
    let h1 = 0;
    let h2 = 7;
    for (let i = 0; i < token.length; i++) {
      const c = token.charCodeAt(i);
      h1 = (h1 * 31 + c) % HASH_SLOTS;
      h2 = (h2 * 17 + c + 3) % HASH_SLOTS;
    }
    if (h1 === h2) h2 = (h2 + 5) % HASH_SLOTS;
    return [h1, h2];
  }

  // Real DOM ancestors above <span class="badge">
  const ancestorTokens = ['article', '.card', 'div', '.meta'];
  const bloomCounts = new Array(HASH_SLOTS).fill(0);
  ancestorTokens.forEach((tok) => {
    const [a, b] = hashPair(tok);
    bloomCounts[a]++;
    bloomCounts[b]++;
  });

  // Guarantee fail scenario ("footer") genuinely hits a 0 slot in the compact 16-slot demo filter
  // without clearing any slot needed by "article".
  {
    const artSlots = new Set(hashPair('article'));
    const [fa, fb] = hashPair('footer');
    if (bloomCounts[fa] > 0 && bloomCounts[fb] > 0) {
      if (!artSlots.has(fb)) bloomCounts[fb] = 0;
      else if (!artSlots.has(fa)) bloomCounts[fa] = 0;
    }
  }

  // Pick a genuine false-positive token whose hashed slots are BOTH > 0 in the final filter
  function makeCollisionToken() {
    for (const candidate of ['section', 'aside', 'nav', 'main', 'header', 'form', 'ul', 'table', 'figure', 'dialog']) {
      const [a, b] = hashPair(candidate);
      if (bloomCounts[a] > 0 && bloomCounts[b] > 0) return candidate;
    }
    // Fallback: guarantee a non-zero collision token only if none of the standard tags collide
    return 'nav';
  }
  const fpTok = makeCollisionToken();

  const scenarios = {
    match: {
      selector: 'article .card span.badge',
      spec: '(0, 2, 2)',
      bucket: '.badge',
      probeToken: 'article',
      probeLabel: `Probe hash("article") → [${hashPair('article').join(', ')}] (> 0, MAYBE present)`,
      bloom: 'Pass (walk confirms)',
      bloomCls: 'metric-value teal',
      result: 'MATCH',
      resCls: 'metric-value teal',
      nodes: [
        { tag: '<article>', step: 3, ok: true, note: 'Step 3: matches "article" ancestor!' },
        { tag: '  <div class="card">', step: 2, ok: true, note: 'Step 2: matches ".card" ancestor!' },
        { tag: '    <div class="meta">', step: null, ok: null, note: 'skipped (descendant space)' },
        { tag: '      <span class="badge">', step: 1, ok: true, note: 'Step 1 (key): bucket ".badge" hit!' },
      ],
    },
    fail: {
      selector: 'footer .card span.badge',
      spec: '(0, 2, 2)',
      bucket: '.badge',
      probeToken: 'footer',
      probeLabel: `Probe hash("footer") → [${hashPair('footer').join(', ')}] (slot = 0! ABSENT)`,
      bloom: 'O(1) REJECT',
      bloomCls: 'metric-value warn',
      result: 'NO MATCH',
      resCls: 'metric-value warn',
      nodes: [
        { tag: '<article>', step: 2, ok: false, note: 'Step 2: Bloom filter proves <footer> is absent!' },
        { tag: '  <div class="card">', step: null, ok: null, note: 'never walked' },
        { tag: '    <div class="meta">', step: null, ok: null, note: 'never walked' },
        { tag: '      <span class="badge">', step: 1, ok: true, note: 'Step 1 (key): bucket ".badge" hit!' },
      ],
    },
    combinator: {
      selector: 'article > span.badge',
      spec: '(0, 1, 2)',
      bucket: '.badge',
      probeToken: 'article',
      probeLabel: `Bloom says "article" MAYBE present [${hashPair('article').join(', ')}], must check direct parent!`,
      bloom: 'Pass (then > fails)',
      bloomCls: 'metric-value ochre',
      result: 'NO MATCH',
      resCls: 'metric-value warn',
      nodes: [
        { tag: '<article>', step: null, ok: null, note: 'never checked (parent already failed >)' },
        { tag: '  <div class="card">', step: null, ok: null, note: 'never checked' },
        { tag: '    <div class="meta">', step: 2, ok: false, note: 'Step 2: direct parent is .meta, NOT <article>!' },
        { tag: '      <span class="badge">', step: 1, ok: true, note: 'Step 1 (key): bucket ".badge" hit!' },
      ],
    },
    collision: {
      selector: `${fpTok} .card span.badge`,
      spec: '(0, 2, 2)',
      bucket: '.badge',
      probeToken: fpTok,
      probeLabel: `Collision! hash("${fpTok}") → [${hashPair(fpTok).join(', ')}] BOTH > 0 (false positive!)`,
      bloom: 'FALSE POSITIVE',
      bloomCls: 'metric-value ochre',
      result: 'NO MATCH',
      resCls: 'metric-value warn',
      nodes: [
        { tag: '<article>', step: 3, ok: false, note: `Step 3: walk proves NO <${fpTok}> exists above!` },
        { tag: '  <div class="card">', step: 2, ok: true, note: 'Step 2: matches ".card" ancestor!' },
        { tag: '    <div class="meta">', step: null, ok: null, note: 'skipped (descendant space)' },
        { tag: '      <span class="badge">', step: 1, ok: true, note: 'Step 1 (key): bucket ".badge" hit!' },
      ],
    },
  };

  let activeSel = 'match';
  let stepIdx = 0;
  let autoTimer = null;

  function renderBloom(probeToken, showProbe) {
    const grid = container.querySelector('#dc-bloom-grid');
    const probeEl = container.querySelector('#dc-bloom-probe');
    const probeSlots = showProbe ? hashPair(probeToken) : [];
    const sc = scenarios[activeSel];
    probeEl.textContent = showProbe ? sc.probeLabel : `Loaded ancestors: ${ancestorTokens.join(', ')}`;

    grid.innerHTML = bloomCounts
      .map((cnt, i) => {
        const probed = probeSlots.includes(i);
        const zeroMiss = probed && cnt === 0;
        const bg = zeroMiss
          ? 'var(--accent-vermilion-soft)'
          : probed
            ? 'var(--accent-ochre-soft)'
            : cnt > 0
              ? 'var(--accent-blue-soft)'
              : 'var(--bg-surface)';
        const bd = zeroMiss
          ? 'var(--accent-vermilion)'
          : probed
            ? 'var(--accent-ochre)'
            : cnt > 0
              ? 'var(--accent-blue)'
              : 'var(--border-light)';
        const fg = zeroMiss ? 'var(--accent-vermilion)' : cnt > 0 ? 'var(--ink-primary)' : 'var(--ink-muted)';
        return `<div style="text-align:center;padding:0.28rem 0;border-radius:3px;background:${bg};border:1.5px solid ${bd};font-family:var(--font-mono)">
          <div style="font-size:0.76rem;font-weight:700;color:${fg}">${cnt}</div>
          <div style="font-size:0.56rem;color:var(--ink-muted)">#${i}</div>
        </div>`;
      })
      .join('');
  }

  function renderSel() {
    const sc = scenarios[activeSel];
    const tree = container.querySelector('#dc-dom-tree');
    container.querySelector('#dc-sel-expr').textContent = sc.selector;
    container.querySelector('#dc-sel-spec').textContent = sc.spec;
    container.querySelector('#dc-sel-bucket').textContent = sc.bucket;

    tree.innerHTML = sc.nodes
      .map((n) => {
        const hit = n.step !== null && n.step <= stepIdx;
        const bg = !hit ? 'var(--bg-page)' : n.ok ? 'var(--accent-teal-soft)' : 'var(--accent-vermilion-soft)';
        const bd = !hit ? 'var(--border-light)' : n.ok ? 'var(--accent-teal)' : 'var(--accent-vermilion)';
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.46rem 0.7rem;background:${bg};border:1px solid ${bd};border-radius:4px;flex-wrap:wrap">
          <span style="white-space:pre">${escapeHtml(n.tag)}</span>
          <span style="font-size:0.72rem;color:${!hit ? 'var(--ink-muted)' : n.ok ? 'var(--accent-teal)' : 'var(--accent-vermilion)'}">${hit ? escapeHtml(n.note) : 'waiting'}</span>
        </div>`;
      })
      .join('');

    const maxStep = Math.max(...sc.nodes.map((n) => n.step || 0));
    container.querySelector('#dc-sel-steps').textContent = `${stepIdx} / ${maxStep}`;
    const bloomEl = container.querySelector('#dc-sel-bloom');
    const resEl = container.querySelector('#dc-sel-result');
    const statusEl = container.querySelector('#dc-sel-status');

    renderBloom(sc.probeToken, stepIdx >= 2);

    if (stepIdx >= maxStep) {
      bloomEl.textContent = sc.bloom;
      bloomEl.className = sc.bloomCls;
      resEl.textContent = sc.result;
      resEl.className = sc.resCls;
      statusEl.textContent = `Done evaluating "${sc.selector}" in ${stepIdx} step(s).`;
    } else if (stepIdx === 0) {
      bloomEl.textContent = 'Standby';
      bloomEl.className = 'metric-value teal';
      resEl.textContent = 'Pending';
      resEl.className = 'metric-value';
      statusEl.textContent = 'Click Next to start at the rightmost key selector';
    } else {
      bloomEl.textContent = 'Checking…';
      bloomEl.className = 'metric-value ochre';
      resEl.textContent = 'In progress';
      resEl.className = 'metric-value';
      statusEl.textContent = `Step ${stepIdx}/${maxStep} — walking upward from target node`;
    }
  }

  container.querySelectorAll('#dc-sel-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
      container.querySelectorAll('#dc-sel-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeSel = btn.dataset.sel;
      stepIdx = 0;
      renderSel();
    });
  });
  container.querySelector('#dc-sel-step').addEventListener('click', () => {
    const maxStep = Math.max(...scenarios[activeSel].nodes.map((n) => n.step || 0));
    if (stepIdx < maxStep) stepIdx++;
    renderSel();
  });
  container.querySelector('#dc-sel-auto').addEventListener('click', () => {
    if (autoTimer) clearInterval(autoTimer);
    stepIdx = 0;
    renderSel();
    const maxStep = Math.max(...scenarios[activeSel].nodes.map((n) => n.step || 0));
    autoTimer = setInterval(() => {
      if (stepIdx >= maxStep) {
        clearInterval(autoTimer);
        autoTimer = null;
        return;
      }
      stepIdx++;
      renderSel();
    }, 520);
  });
  container.querySelector('#dc-sel-reset').addEventListener('click', () => {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    stepIdx = 0;
    renderSel();
  });
  renderSel();

  // --- Lab 04B: Live CSS Cascade & Specificity Duel ---
  const ruleA = { label: 'Rule A', color: '#1b4d6b', colorName: 'Blueprint Blue', important: false, layer: 1, inline: false, ids: 0, classes: 2, types: 1, order: 1 };
  const ruleB = { label: 'Rule B', color: '#b84a27', colorName: 'Vermilion', important: false, layer: 2, inline: false, ids: 1, classes: 0, types: 0, order: 2 };
  const LAYER_NAMES = ['Unlayered', '@layer base', '@layer theme'];

  function effectiveLayerRank(r) {
    // Normal: base(1) < theme(2) < unlayered(3)
    // !important: INVERTS! unlayered(0) < theme(1) < base(2)
    if (!r.important) return r.layer === 0 ? 3 : r.layer;
    return r.layer === 0 ? 0 : 3 - r.layer;
  }

  function cascadeKey(r) {
    return [
      r.important ? 1 : 0,
      effectiveLayerRank(r),
      r.inline ? 1 : 0,
      r.ids,
      r.classes,
      r.types,
      r.order,
    ];
  }

  function compareRules(a, b) {
    const ka = cascadeKey(a);
    const kb = cascadeKey(b);
    const labels = [
      '!important beats normal declarations',
      a.important ? '@layer order INVERTS under !important (earlier layer wins!)' : 'Higher @layer (or unlayered) beats earlier @layer',
      'Inline style="..." beats stylesheet selectors',
      'Higher #ID count wins specificity',
      'Higher .class / [attr] / :pseudo-class count wins specificity',
      'Higher element type count wins specificity',
      'Tie-breaker: later source order wins',
    ];
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] !== kb[i]) return { winner: ka[i] > kb[i] ? a : b, reason: labels[i] };
    }
    return { winner: b, reason: 'Exact tie' };
  }

  function selectorPreview(r) {
    if (r.inline) return 'style="color: ..."';
    const parts = [];
    for (let i = 0; i < r.ids; i++) parts.push('#app');
    for (let i = 0; i < r.classes; i++) parts.push('.card');
    for (let i = 0; i < r.types; i++) parts.push('div');
    if (parts.length === 0) parts.push(':where(div)');
    return parts.join('');
  }

  function renderRuleCard(el, r, keyName, isWinner) {
    el.style.borderColor = isWinner ? r.color : 'var(--border)';
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;gap:0.4rem">
        <span style="font-family:var(--font-mono);font-size:0.78rem;font-weight:700;color:${r.color}">${r.label} · ${r.colorName}</span>
        <span style="font-family:var(--font-mono);font-size:0.66rem;padding:0.12rem 0.42rem;border-radius:99px;background:${isWinner ? r.color : 'var(--bg-subtle)'};color:${isWinner ? '#fff' : 'var(--ink-muted)'}">${isWinner ? 'WINNER' : 'Overridden'}</span>
      </div>
      <div style="font-family:var(--font-mono);font-size:0.75rem;padding:0.35rem 0.5rem;background:var(--bg-surface);border:1px solid var(--border-light);border-radius:4px;margin-bottom:0.55rem;color:var(--ink-primary)">
        ${r.layer ? `@layer ${r.layer === 1 ? 'base' : 'theme'} { ` : ''}${escapeHtml(selectorPreview(r))} { color: ${r.color}${r.important ? ' !important' : ''}; }${r.layer ? ' }' : ''}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;font-size:0.74rem;font-family:var(--font-mono)">
        <label style="display:flex;align-items:center;gap:0.35rem;cursor:pointer"><input type="checkbox" data-cas="${keyName}" data-prop="important" ${r.important ? 'checked' : ''}/> !important</label>
        <label style="display:flex;align-items:center;gap:0.35rem;cursor:pointer"><input type="checkbox" data-cas="${keyName}" data-prop="inline" ${r.inline ? 'checked' : ''}/> inline style</label>
        <label style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:0.4rem">
          <span>Layer</span>
          <select data-cas="${keyName}" data-prop="layer" style="font-family:var(--font-mono);font-size:0.72rem;background:var(--bg-surface);color:var(--ink-primary);border:1px solid var(--border);border-radius:4px;padding:0.15rem 0.3rem">
            ${LAYER_NAMES.map((nm, idx) => `<option value="${idx}" ${r.layer === idx ? 'selected' : ''}>${nm}</option>`).join('')}
          </select>
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center">#id <input type="number" min="0" max="4" value="${r.ids}" data-cas="${keyName}" data-prop="ids" style="width:44px;font-family:var(--font-mono);font-size:0.72rem;background:var(--bg-surface);color:var(--ink-primary);border:1px solid var(--border);border-radius:4px;padding:0.1rem 0.25rem"/></label>
        <label style="display:flex;justify-content:space-between;align-items:center">.cls <input type="number" min="0" max="9" value="${r.classes}" data-cas="${keyName}" data-prop="classes" style="width:44px;font-family:var(--font-mono);font-size:0.72rem;background:var(--bg-surface);color:var(--ink-primary);border:1px solid var(--border);border-radius:4px;padding:0.1rem 0.25rem"/></label>
        <label style="display:flex;justify-content:space-between;align-items:center">tag <input type="number" min="0" max="5" value="${r.types}" data-cas="${keyName}" data-prop="types" style="width:44px;font-family:var(--font-mono);font-size:0.72rem;background:var(--bg-surface);color:var(--ink-primary);border:1px solid var(--border);border-radius:4px;padding:0.1rem 0.25rem"/></label>
        <span style="display:flex;align-items:center;justify-content:flex-end;color:var(--ink-muted)">order #${r.order}</span>
      </div>
    `;
  }

  function renderCascade() {
    const res = compareRules(ruleA, ruleB);
    renderRuleCard(container.querySelector('#dc-cas-a'), ruleA, 'a', res.winner === ruleA);
    renderRuleCard(container.querySelector('#dc-cas-b'), ruleB, 'b', res.winner === ruleB);
    container.querySelector('#dc-cas-swatch').style.background = res.winner.color;
    container.querySelector('#dc-cas-winner').textContent = `Winner: ${res.winner.label} (${res.winner.colorName})`;
    container.querySelector('#dc-cas-reason').textContent = res.reason;
    container.querySelector('#dc-cas-tuples').textContent = `A: [${cascadeKey(ruleA).join(',')}]  vs  B: [${cascadeKey(ruleB).join(',')}]`;

    container.querySelectorAll('[data-cas]').forEach((input) => {
      input.addEventListener('change', () => {
        const target = input.dataset.cas === 'a' ? ruleA : ruleB;
        const prop = input.dataset.prop;
        if (input.type === 'checkbox') target[prop] = input.checked;
        else target[prop] = Math.max(0, Number(input.value) || 0);
        renderCascade();
      });
    });
  }

  container.querySelector('#dc-cas-preset').addEventListener('click', () => {
    Object.assign(ruleA, { important: true, layer: 1, inline: false, ids: 0, classes: 1, types: 0, order: 1 });
    Object.assign(ruleB, { important: true, layer: 0, inline: true, ids: 2, classes: 0, types: 0, order: 2 });
    renderCascade();
  });
  renderCascade();

  // --- Lab 04C: Real Formatting Context & Containing Block Trap ---
  const fcParent = container.querySelector('#dc-fc-parent');
  const fcBox1 = container.querySelector('#dc-fc-box1');
  const fcBox2 = container.querySelector('#dc-fc-box2');
  const fcGapEl = container.querySelector('#dc-fc-gap');
  const fcFloat = container.querySelector('#dc-fc-float');
  const fcFloatOk = container.querySelector('#dc-fc-float-ok');
  const fcNote = container.querySelector('#dc-fc-note');

  function applyFc(mode) {
    if (mode === 'bfc') {
      fcParent.style.display = 'block';
      fcParent.style.flexDirection = '';
      fcFloat.style.display = 'block';
      fcNote.innerHTML = 'In a normal <strong>BFC</strong>, <code>margin-bottom: 24px</code> and <code>margin-top: 16px</code> <strong>collapse to max(24, 16) = 24px</strong>, and the floated badge pokes right past the bottom border of its parent!';
    } else if (mode === 'flow-root') {
      fcParent.style.display = 'flow-root';
      fcParent.style.flexDirection = '';
      fcFloat.style.display = 'block';
      fcNote.innerHTML = '<code>display: flow-root</code> creates a fresh <strong>Block Formatting Context</strong>: the float is now cleanly contained inside the dashed blue border (though sibling margins <em>inside</em> the same BFC still collapse to 24px!).';
    } else {
      fcParent.style.display = 'flex';
      fcParent.style.flexDirection = 'column';
      fcFloat.style.display = 'none';
      fcNote.innerHTML = 'In a <strong>Flexbox</strong> formatting context, <code>float</code> is ignored and adjacent vertical margins <strong>never collapse</strong>—so the live measured gap jumps from 24px to the full <strong>40px</strong> (24 + 16)!';
    }
    requestAnimationFrame(() => {
      const r1 = fcBox1.getBoundingClientRect();
      const r2 = fcBox2.getBoundingClientRect();
      const gap = Math.round(r2.top - r1.bottom);
      fcGapEl.textContent = `${gap} px`;
      fcGapEl.className = gap >= 38 ? 'metric-value teal' : 'metric-value ochre';
      if (mode === 'flex') {
        fcFloatOk.textContent = 'N/A (flex ignores float)';
        fcFloatOk.className = 'metric-value blue';
      } else {
        const pr = fcParent.getBoundingClientRect();
        const fr = fcFloat.getBoundingClientRect();
        const inside = fr.bottom <= pr.bottom + 1;
        fcFloatOk.textContent = inside ? 'Yes (enclosed!)' : 'No (overflows!)';
        fcFloatOk.className = inside ? 'metric-value teal' : 'metric-value warn';
      }
    });
  }

  container.querySelectorAll('#dc-fc-mode .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#dc-fc-mode .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyFc(btn.dataset.fc);
    });
  });
  applyFc('bfc');

  let cbTrap = false;
  const cbBtn = container.querySelector('#dc-cb-toggle');
  const cbCard = container.querySelector('#dc-cb-card');
  const cbLbl = container.querySelector('#dc-cb-lbl');
  const cbAnchor = container.querySelector('#dc-cb-anchor');
  const cbStatus = container.querySelector('#dc-cb-status');
  cbBtn.addEventListener('click', () => {
    cbTrap = !cbTrap;
    if (cbTrap) {
      cbCard.style.transform = 'translateZ(0)';
      cbCard.style.borderColor = 'var(--accent-vermilion)';
      cbLbl.textContent = 'transform: translateZ(0) — HIJACKED!';
      cbBtn.textContent = 'Ancestor transform: ON';
      cbAnchor.textContent = 'Parent Card';
      cbAnchor.className = 'metric-value warn';
      cbStatus.textContent = 'Trapped!';
      cbStatus.className = 'metric-value warn';
    } else {
      cbCard.style.transform = 'none';
      cbCard.style.borderColor = 'var(--accent-blue)';
      cbLbl.textContent = 'transform: none';
      cbBtn.textContent = 'Ancestor transform: OFF';
      cbAnchor.textContent = 'Viewport';
      cbAnchor.className = 'metric-value teal';
      cbStatus.textContent = 'Expected';
      cbStatus.className = 'metric-value teal';
    }
  });

  // --- Lab 04D: Stacking Context Trap + VRAM Estimator ---
  function setTrap(mode) {
    const pa = container.querySelector('#dc-parent-a');
    const head = container.querySelector('#dc-parent-a-head');
    const lbl = container.querySelector('#dc-parent-a-lbl');
    const exp = container.querySelector('#dc-stack-explain');
    const win = container.querySelector('#dc-stack-win');
    const lyr = container.querySelector('#dc-stack-layer');

    pa.style.transform = 'none';
    pa.style.opacity = '1';
    pa.style.isolation = 'auto';

    if (mode === 'off') {
      pa.style.zIndex = 'auto';
      head.textContent = 'Parent A · z-index: auto';
      lbl.textContent = 'No stacking context — descendants escape!';
      exp.innerHTML = '<strong>Now the Tooltip wins!</strong> Without a stacking context trigger and with <code>z-index: auto</code>, Parent A does not isolate its children. Tooltip (<strong>99999</strong>) compares directly against Modal (<strong>2</strong>) at the root level.';
      win.textContent = 'Yes (above Modal)';
      win.className = 'metric-value teal';
      lyr.textContent = 'No (merged)';
      lyr.className = 'metric-value teal';
      return;
    }

    pa.style.zIndex = '1';
    head.textContent = 'Parent A · z-index: 1';
    if (mode === 'transform') {
      pa.style.transform = 'translateZ(0)';
      lbl.textContent = 'Creates stacking context (transform)';
      exp.innerHTML = '<strong>Trapped by <code>transform</code>!</strong> Parent A (<strong>1</strong>) compares against Modal (<strong>2</strong>) at the root, trapping Tooltip (<strong>99999</strong>) inside Parent A—AND allocates a separate GPU backing texture.';
      lyr.textContent = 'Yes (GPU texture)';
      lyr.className = 'metric-value ochre';
    } else if (mode === 'opacity') {
      pa.style.opacity = '0.99';
      lbl.textContent = 'Creates stacking context (opacity: 0.99)';
      exp.innerHTML = '<strong>Trapped by <code>opacity &lt; 1</code>!</strong> To fade a group as a single atomic unit, CSS must flatten Parent A and all its children into a separate stacking context first—trapping <code>z-index: 99999</code>!';
      lyr.textContent = 'Often (Effect node)';
      lyr.className = 'metric-value ochre';
    } else {
      pa.style.isolation = 'isolate';
      lbl.textContent = 'Creates stacking context (isolation: isolate)';
      exp.innerHTML = '<strong>Trapped cleanly by <code>isolation: isolate</code>!</strong> This is the <em>recommended</em> way to isolate a component’s internal <code>z-index</code> values without paying for a permanent GPU texture or breaking <code>position: fixed</code>.';
      lyr.textContent = 'No (zero VRAM!)';
      lyr.className = 'metric-value teal';
    }
    win.textContent = 'No (loses to Modal)';
    win.className = 'metric-value warn';
  }

  container.querySelectorAll('#dc-stack-toggle .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#dc-stack-toggle .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      setTrap(btn.dataset.trap);
    });
  });
  setTrap('transform');

  // VRAM Calculator
  const vCount = container.querySelector('#dc-vram-count');
  const vDpr = container.querySelector('#dc-vram-dpr');
  let vPolicy = 'promote';

  function updateVram() {
    const n = Number(vCount.value);
    const dpr = Number(vDpr.value);
    container.querySelector('#dc-vram-count-val').textContent = String(n);
    container.querySelector('#dc-vram-dpr-val').textContent = dpr === 1 ? '1× (Standard)' : dpr === 2 ? '2× (Retina)' : '3× (Mobile OLED)';
    container.querySelector('#dc-vram-pol-val').textContent = vPolicy === 'promote' ? 'will-change' : 'Squashed';

    // Typical 320x320px card RGBA8888 (4 bytes/pixel) scaled by DPR²
    const oneMB = (320 * 320 * 4 * dpr * dpr) / (1024 * 1024);
    const layers = vPolicy === 'promote' ? n : Math.min(2, n);
    const totalMB = oneMB * (vPolicy === 'promote' ? n : Math.min(3.5, 1 + Math.sqrt(n) * 0.18));

    container.querySelector('#dc-vram-one').textContent = `${oneMB.toFixed(2)} MB`;
    container.querySelector('#dc-vram-layers').textContent = String(layers);
    const totEl = container.querySelector('#dc-vram-total');
    const verEl = container.querySelector('#dc-vram-verdict');
    totEl.textContent = `${totalMB.toFixed(1)} MB`;
    if (totalMB < 15) {
      totEl.className = 'metric-value teal';
      verEl.textContent = 'Healthy';
      verEl.className = 'metric-value teal';
    } else if (totalMB < 60) {
      totEl.className = 'metric-value ochre';
      verEl.textContent = 'Heavy on mobile';
      verEl.className = 'metric-value ochre';
    } else {
      totEl.className = 'metric-value warn';
      verEl.textContent = 'VRAM OOM risk!';
      verEl.className = 'metric-value warn';
    }
  }
  vCount.addEventListener('input', updateVram);
  vDpr.addEventListener('input', updateVram);
  container.querySelectorAll('#dc-vram-pol .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#dc-vram-pol .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      vPolicy = btn.dataset.pol;
      updateVram();
    });
  });
  updateVram();

  cleanup.add(() => {
    if (autoTimer) clearInterval(autoTimer);
  });
}
