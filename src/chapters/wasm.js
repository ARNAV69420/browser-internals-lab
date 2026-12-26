import { codeWell, deepDive, quizHtml, highlightCode } from '../components/ui.js';
import { WASM_SIZE, WASM_SECTIONS, WASM_WAT, WASM_BASE64 } from '../data/wasmMeta.js';

export const meta = {
  id: 'wasm',
  num: '03',
  title: 'WebAssembly & Linear Memory',
  subtitle: 'Stack machines, WAT syntax, Rust & zero-copy memory',
  cardDesc: 'Dissect a real 1,743-byte .wasm binary, learn WAT syntax with an interactive stack stepper, compile Rust to WASM, and benchmark Mandelbrot rendering.',
  readTime: '22 min read',
  labsCount: '4 Live Labs',
};

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function loadWasmModule() {
  let bytes;
  try {
    const res = await fetch('./wasm/renderer.wasm');
    if (res.ok) {
      bytes = new Uint8Array(await res.arrayBuffer());
    }
  } catch {
    // Fall back to embedded exact bytes (useful for offline or unusual origins)
  }
  if (!bytes || !WebAssembly.validate(bytes)) {
    bytes = decodeBase64(WASM_BASE64);
  }
  const { instance } = await WebAssembly.instantiate(bytes);
  return { instance, bytes };
}

// Equivalent JS implementations so learners can compare real runtime speed fairly
function jsFastSin(x) {
  const TWO_PI = Math.PI * 2;
  const wrapped = x - Math.floor((x + Math.PI) / TWO_PI) * TWO_PI;
  const y = (4 / Math.PI) * wrapped - (4 / (Math.PI * Math.PI)) * wrapped * Math.abs(wrapped);
  return 0.225 * (y * Math.abs(y) - y) + y;
}

function jsPackPalette(t, palette) {
  const TWO_PI = Math.PI * 2;
  let rf, gf, bf;
  if (palette === 0) {
    rf = 118 + 112 * jsFastSin(TWO_PI * (t + 0.62));
    gf = 128 + 118 * jsFastSin(TWO_PI * (t + 0.72));
    bf = 142 + 108 * jsFastSin(TWO_PI * (t + 0.85));
  } else if (palette === 1) {
    rf = 130 + 126 * jsFastSin(TWO_PI * (t + 0.15));
    gf = 92 + 98 * jsFastSin(TWO_PI * (t + 0.02));
    bf = 62 + 66 * jsFastSin(TWO_PI * (t + 0.88));
  } else {
    rf = 122 + 110 * jsFastSin(TWO_PI * (t + 0.72));
    gf = 134 + 116 * jsFastSin(TWO_PI * (t + 0.75));
    bf = 128 + 112 * jsFastSin(TWO_PI * (t + 0.78));
  }
  const r = rf < 0 ? 0 : rf > 255 ? 255 : rf | 0;
  const g = gf < 0 ? 0 : gf > 255 ? 255 : gf | 0;
  const b = bf < 0 ? 0 : bf > 255 ? 255 : bf | 0;
  return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}

function jsRenderMandelbrot(outU32, w, h, cx, cy, zoom, maxIter, palette) {
  const scale = 3.2 / (zoom * h);
  const hw = w * 0.5;
  const hh = h * 0.5;
  let ptr = 0;
  for (let y = 0; y < h; y++) {
    const ci = cy + (y - hh) * scale;
    for (let x = 0; x < w; x++) {
      const cr = cx + (x - hw) * scale;
      let zr = 0, zi = 0, zr2 = 0, zi2 = 0, iter = 0;
      while (zr2 + zi2 <= 4.0 && iter < maxIter) {
        zi = 2 * zr * zi + ci;
        zr = zr2 - zi2 + cr;
        zr2 = zr * zr;
        zi2 = zi * zi;
        iter++;
      }
      outU32[ptr++] = iter === maxIter ? 0xff181411 : jsPackPalette(iter * 0.065, palette);
    }
  }
}

function jsRenderPlasma(outU32, w, h, time, freq, palette) {
  const invH = 1 / h;
  let ptr = 0;
  for (let y = 0; y < h; y++) {
    const ny = y * invH - 0.5;
    for (let x = 0; x < w; x++) {
      const nx = x * invH - (w * invH) * 0.5;
      const v =
        (jsFastSin(nx * freq + time) +
          jsFastSin(ny * freq * 1.2 - time * 0.7) +
          jsFastSin((nx + ny) * freq * 0.8 + time * 0.5) +
          jsFastSin(Math.sqrt(nx * nx + ny * ny + 0.001) * freq * 1.8 - time * 1.3)) *
          0.125 +
        0.5;
      outU32[ptr++] = jsPackPalette(v, palette);
    }
  }
}

function jsRenderWaves(outU32, w, h, time, freq, palette) {
  const invH = 1 / h;
  const s1x = jsFastSin(time * 0.45) * 0.28;
  const s2x = -s1x;
  let ptr = 0;
  for (let y = 0; y < h; y++) {
    const ny = y * invH - 0.5;
    for (let x = 0; x < w; x++) {
      const nx = x * invH - (w * invH) * 0.5;
      const d1 = Math.sqrt((nx - s1x) * (nx - s1x) + (ny - 0.14) * (ny - 0.14));
      const d2 = Math.sqrt((nx - s2x) * (nx - s2x) + (ny + 0.14) * (ny + 0.14));
      const t =
        0.5 +
        0.22 * (jsFastSin(d1 * freq * 4.2 - time * 3.2) + jsFastSin(d2 * freq * 4.2 - time * 3.2));
      outU32[ptr++] = jsPackPalette(t, palette);
    }
  }
}

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 03</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">22 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Real ${WASM_SIZE}-byte binary</span>
    </div>
    <h1 class="chapter-title">WebAssembly &amp; Linear Memory</h1>
    <p class="chapter-lead">
      JavaScript excels at coordinating UI and dynamic data, but tight numeric loops pay for boxed values, hidden-class guards, and garbage collection. WebAssembly gives the browser a compact, strongly typed stack-machine bytecode that compiles straight to native machine code—and shares raw bytes with Canvas via zero-copy linear memory.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>From first principles: why JavaScript needs guards, what a <strong>stack machine</strong> is, and how browsers safely run compiled code.</li>
        <li>The exact byte-level anatomy of a <code>.wasm</code> binary (Magic, Version, LEB128 sections, stack opcodes).</li>
        <li><strong>WAT (WebAssembly Text Format):</strong> S-expressions, folded vs. flat stack syntax, functions, locals, imports/exports, memory, loops, and tables—plus an interactive stack stepper.</li>
        <li>How linear memory works in 64&nbsp;KiB pages and zero-copy Canvas rendering via <code>Uint8ClampedArray</code>.</li>
        <li><strong>Rust → WebAssembly:</strong> how real production apps compile Rust (<code>Cargo.toml</code>, <code>extern "C"</code>, <code>wasm-bindgen</code>) into tiny <code>.wasm</code> modules.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">3.0 Starting from Basics: What Is WebAssembly?</h2>
      <p>
        Every time a browser runs JavaScript like <code>function add(a, b) { return a + b; }</code>, it faces a mystery: <strong>what types are <code>a</code> and <code>b</code>?</strong> On one call they might be two integers (<code>2 + 3 = 5</code>); on the next call they might be strings (<code>"2" + "3" = "23"</code>) or objects. Before running fast machine code, the JS engine has to parse text, guess types, insert safety checks (<em>type guards</em>), and throw away compiled code whenever a guess turns out wrong—plus pause periodically to clean up unused objects with a <strong>garbage collector</strong>.
      </p>
      <p>
        <strong>WebAssembly (WASM)</strong> solves that by giving the browser a second, low-level language—not meant to be typed by humans, but to be a <strong>portable compilation target</strong> for languages like Rust, C++, Go, and Zig. Every value has a fixed, unchanging type (<code>i32</code>, <code>i64</code>, <code>f32</code>, <code>f64</code>, or <code>v128</code>), no hidden object boxing, and no surprise garbage-collection pauses. Think of JavaScript as the <em>orchestrator</em> (DOM, network, user events) and WebAssembly as the <em>power tool</em> you hand heavy math, video codecs, physics engines, or CAD kernels to.
      </p>
      <h3 class="sub-heading">How a Stack Machine Works (The Mental Model)</h3>
      <p>
        Instead of naming dozens of CPU registers, WebAssembly imagines a simple vertical stack of plates. To compute <code>(2 + 3) × 4</code>:
      </p>
      <ol>
        <li><code>i32.const 2</code> — push <code>2</code> onto the stack. Stack: <code>[2]</code></li>
        <li><code>i32.const 3</code> — push <code>3</code> onto the stack. Stack: <code>[2, 3]</code></li>
        <li><code>i32.add</code> — pop top two values, add them, push result. Stack: <code>[5]</code></li>
        <li><code>i32.const 4</code> — push <code>4</code>. Stack: <code>[5, 4]</code></li>
        <li><code>i32.mul</code> — pop top two, multiply, push result. Stack: <code>[20]</code></li>
      </ol>
      <p>
        Because every instruction declares exact stack types, the browser can verify in <em>one single pass</em> that your program never overflows a type, never jumps into random code, and never reads memory outside its private sandbox—before converting those stack instructions into real x86-64 or ARM64 CPU instructions!
      </p>

      <h2 class="section-heading">3.1 The Zero-Copy Framebuffer Lab</h2>
      <p>
        The canvas below is rendered by a <strong>real compiled WebAssembly binary</strong> (${WASM_SIZE} bytes total). We hand-assembled it in <code>scripts/build-wasm.mjs</code> purely so you can inspect every single byte in Lab 3B—later in Section 3.5 we'll write the <strong>exact same renderer in real Rust</strong>, which is how you build WASM in practice.
      </p>
      <p>
        WASM writes every pixel directly into its own 16-page (1&nbsp;MiB) <code>WebAssembly.Memory</code> using hardware IEEE-754 <code>f64</code> math and a single <code>i32.store</code> per pixel. JavaScript simply wraps a typed-array view over those exact bytes and hands them to <code>ctx.putImageData()</code>—zero per-pixel copying.
      </p>
      <p>
        Hover or drag over the canvas to probe the <strong>live memory address</strong> and exact 4 little-endian RGBA bytes inside <code>wasm.memory.buffer</code>. On Mandelbrot mode, drag to pan and tap/click to zoom in (Shift+click to zoom out).
      </p>
    </div>

    <div class="lab" id="wasm-render-lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 3A · Live Framebuffer &amp; Memory Probe</div>
          <div class="lab-title">Real WebAssembly vs. JavaScript Pixel Renderer</div>
        </div>
        <div class="seg-group" id="wasm-mode-group">
          <button class="seg-btn active" data-mode="mandelbrot">Mandelbrot (f64)</button>
          <button class="seg-btn" data-mode="plasma">Plasma (WASM sin)</button>
          <button class="seg-btn" data-mode="waves">Wave Tank (sqrt)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage" style="cursor:crosshair;">
          <canvas id="wasm-canvas" class="touch-canvas" width="480" height="300"></canvas>
        </div>

        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">Engine</div>
            <div class="metric-value blue" id="wasm-engine-val">WASM</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Render Time</div>
            <div class="metric-value teal" id="wasm-time-val">— ms</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">WASM vs JS</div>
            <div class="metric-value" id="wasm-speedup-val">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Memory Pages</div>
            <div class="metric-value ochre" id="wasm-pages-val">16 (1 MiB)</div>
          </div>
        </div>

        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>Execution Runtime</span><span id="wasm-runtime-lbl">WebAssembly</span></div>
            <div class="seg-group" id="wasm-engine-group">
              <button class="seg-btn active" data-engine="wasm">WASM</button>
              <button class="seg-btn" data-engine="js">JavaScript</button>
            </div>
          </div>
          <div class="control-item">
            <div class="control-label"><span>Color Palette</span><span>u32 ABGR</span></div>
            <select class="lab-select" id="wasm-palette">
              <option value="0">Prussian Blueprint</option>
              <option value="1">Vermilion Charcoal</option>
              <option value="2">Viridian Slate</option>
            </select>
          </div>
          <div class="control-item" id="wasm-iter-wrap">
            <div class="control-label"><span>Max Iterations</span><span id="wasm-iter-lbl">140</span></div>
            <input type="range" id="wasm-iter" min="24" max="380" value="140" />
          </div>
          <div class="control-item" id="wasm-freq-wrap" style="display:none">
            <div class="control-label"><span>Wave Frequency</span><span id="wasm-freq-lbl">10.0</span></div>
            <input type="range" id="wasm-freq" min="3" max="24" step="0.5" value="10" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Actions</span><span id="wasm-zoom-lbl">1.0×</span></div>
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem">
              <button class="btn btn-sm" id="wasm-bench-btn">Benchmark Both</button>
              <button class="btn btn-sm" id="wasm-reset-btn">Reset View</button>
            </div>
          </div>
        </div>

        <div class="hex-detail" id="wasm-mem-probe" style="margin-top:0.9rem;font-family:var(--font-mono);font-size:0.76rem;">
          Hover the canvas to inspect a live pixel inside <strong>wasm.memory.buffer</strong> (little-endian RGBA at byte offset <code>(y × w + x) × 4</code>).
        </div>

        <div class="lab-caption">
          Note: Modern V8 TurboFan compiles tight monomorphic JS loops aggressively too—so click <strong>Benchmark Both</strong> to see the honest head-to-head timing in your exact browser right now (typically averaged over 8 frames after warmup).
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">3.2 Anatomy of a WebAssembly Binary</h2>
      <p>
        Unlike JavaScript, WebAssembly is designed to be decoded in a <strong>single linear streaming pass</strong> while bytes are still downloading over the network. Every valid module starts with an 8-byte preamble: the ASCII magic bytes <code>00 61 73 6d</code> (<code>\\0asm</code>) followed by version <code>01 00 00 00</code>. After that come numbered sections, each prefixed by its section ID and byte length encoded in <strong>LEB128</strong> (Little-Endian Base 128—a variable-length integer encoding where the high bit signals "another byte follows").
      </p>
      <p>
        Because sections arrive in strictly ascending order—<em>Types → Functions → Memory → Exports → Code</em>—browsers can compile every function body to native CPU instructions the moment the Code section bytes stream in, using a fast baseline compiler (like V8's <strong>Liftoff</strong>) before optimizing hot functions on a background thread (<strong>TurboFan</strong>).
      </p>
    </div>

    <div class="lab" id="wasm-binary-lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 3B · Live Bytecode Dissector</div>
          <div class="lab-title">Inspect Every Byte of renderer.wasm (${WASM_SIZE} Bytes)</div>
        </div>
        <div class="seg-group" id="wasm-view-toggle">
          <button class="seg-btn active" data-view="hex">Binary Hex Map</button>
          <button class="seg-btn" data-view="wat">Readable WAT</button>
        </div>
      </div>
      <div class="lab-body">
        <div id="wasm-hex-panel">
          <div class="hex-legend" id="wasm-sec-pills">
            <button class="hex-pill active" data-sec="all">All Sections (${WASM_SIZE}B)</button>
            ${WASM_SECTIONS.map(
              (s) => `<button class="hex-pill" data-sec="${s.id}">${s.name.split(' ')[0]} (${s.length}B)</button>`
            ).join('')}
          </div>
          <div class="hex-dump" id="wasm-hex-dump"></div>
          <div class="hex-detail" id="wasm-sec-detail">
            Click any section pill or byte above to inspect its exact byte offset, size, and role in the WebAssembly specification.
          </div>
        </div>
        <div id="wasm-wat-panel" style="display:none">
          ${codeWell('renderer.wat — Text representation of the running module', WASM_WAT, 'wat')}
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">3.3 What Is WAT? (WebAssembly Text Format)</h2>
      <p>
        Reading raw hex bytes like <code>20 00 20 01 6A 0B</code> in Lab 3B is impossible for humans. <strong>WAT (WebAssembly Text Format, file extension <code>.wat</code>)</strong> is the official, human-readable text representation of a WebAssembly binary—just like <code>mov</code> and <code>add</code> are readable assembly mnemonics for raw x86 machine code.
      </p>
      <p>
        Crucially, <strong>WAT is a 1-to-1 lossless mirror of <code>.wasm</code></strong>. There is no fancy optimizer or hidden runtime rewriting your logic:
      </p>
      <ul>
        <li>You can convert <strong><code>.wat → .wasm</code></strong> using <code>wat2wasm</code> (from the WABT toolkit) to produce exact binary bytes.</li>
        <li>You can convert <strong>any <code>.wasm → .wat</code></strong> using <code>wasm2wat</code>—which is what Chrome/Firefox DevTools automatically show when you open a compiled WebAssembly module in the Debugger tab!</li>
        <li><strong>When do you use WAT?</strong> Even when you write Rust or C++, learning to <em>read</em> WAT lets you inspect what LLVM actually emitted, check whether SIMD instructions kicked in, spot accidental bounds-checks or panic paths, and debug low-level crashes.</li>
      </ul>

      <h3 class="sub-heading">3.3.1 S-Expressions: Folded vs. Flat Stack Syntax</h3>
      <p>
        WAT uses Lisp-style <strong>S-expressions</strong>—everything lives inside matching parentheses <code>(keyword ...)</code>, and comments start with <code>;;</code> (line comment) or <code>(; ... ;)</code> (block comment). You can write instructions in <em>two completely equivalent styles</em> that compile to the <strong>exact same bytes</strong>:
      </p>
    </div>

    <div class="split-2" style="margin:1rem 0 1.4rem">
      ${codeWell(
        'Flat stack syntax (matches binary execution order)',
        `(func $add (param $a i32) (param $b i32) (result i32)
  local.get $a   ;; push $a onto stack
  local.get $b   ;; push $b onto stack
  i32.add        ;; pop both, push sum
)`,
        'wat'
      )}
      ${codeWell(
        'Folded S-expression (nested tree, easier to read)',
        `(func $add (param $a i32) (param $b i32) (result i32)
  (i32.add
    (local.get $a)
    (local.get $b)
  )
)`,
        'wat'
      )}
    </div>

    <div class="prose">
      <h3 class="sub-heading">3.3.2 Interactive WAT Reference: Types, Variables &amp; Sections</h3>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>WAT Concept</th>
              <th>Syntax Example</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Value Types</strong></td>
              <td><code>i32</code>, <code>i64</code>, <code>f32</code>, <code>f64</code>, <code>v128</code></td>
              <td>32/64-bit integers (signedness is on the <em>op</em>, e.g. <code>i32.lt_s</code> vs <code>i32.lt_u</code>), IEEE-754 floats, 128-bit SIMD vector</td>
            </tr>
            <tr>
              <td><strong>Named vs. Index</strong></td>
              <td><code>$width</code> or <code>0</code></td>
              <td>Dollar-prefixed names are purely syntactic sugar for humans—the assembler converts <code>$a</code> to index <code>0</code>, <code>$b</code> to <code>1</code></td>
            </tr>
            <tr>
              <td><strong>Function &amp; Locals</strong></td>
              <td><code>(local $sum i32)</code></td>
              <td>Declares a function-scoped variable initialized to zero. Read with <code>local.get</code>, write with <code>local.set</code>, write+keep on stack with <code>local.tee</code></td>
            </tr>
            <tr>
              <td><strong>Imports</strong></td>
              <td><code>(import "env" "log" (func $log (param i32)))</code></td>
              <td>Calls a host JavaScript function (since WASM has no built-in <code>console.log</code> or DOM access)</td>
            </tr>
            <tr>
              <td><strong>Exports</strong></td>
              <td><code>(export "add" (func $add))</code></td>
              <td>Exposes a function, memory, table, or global on <code>instance.exports</code> in JavaScript</td>
            </tr>
            <tr>
              <td><strong>Globals</strong></td>
              <td><code>(global $count (mut i32) (i32.const 0))</code></td>
              <td>Module-wide variable (add <code>mut</code> to allow <code>global.set</code>; omit for immutable constants)</td>
            </tr>
            <tr>
              <td><strong>Memory &amp; Data</strong></td>
              <td><code>(memory 1 16)</code> · <code>(data (i32.const 0) "hi")</code></td>
              <td>Allocates 1 initial (64&nbsp;KiB) to 16 max (1&nbsp;MiB) pages and pre-populates initial bytes at offset 0</td>
            </tr>
            <tr>
              <td><strong>Loads &amp; Stores</strong></td>
              <td><code>i32.store offset=4 align=2</code></td>
              <td>Reads/writes linear memory using a base pointer on the stack plus a constant byte offset</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 class="sub-heading">3.3.3 Complete Annotated WAT Module (Memory, Imports, Loops &amp; Exports)</h3>
      <p>
        Notice the trickiest rule in WAT control flow: <strong><code>br $label</code> jumps to the <em>END</em> of a <code>block</code> (breaks out), but jumps to the <em>TOP</em> of a <code>loop</code> (continues)!</strong> That's why every loop wraps a <code>(loop $continue ...)</code> inside an outer <code>(block $exit ...)</code>:
      </p>
    </div>

    ${codeWell(
      'sum_and_store.wat — Full module showing imports, memory, data, loop & exports',
      `(module
  ;; 1. Import a JS logger function (must be supplied in WebAssembly.instantiate imports)
  (import "env" "log" (func $log (param i32)))

  ;; 2. Define 1 page (64 KiB) of linear memory & export it to JavaScript
  (memory (export "memory") 1)

  ;; 3. Pre-load UTF-8 bytes "Hi" at memory address 0
  (data (i32.const 0) "Hi")

  ;; 4. Mutable module-wide global counter
  (global $calls (mut i32) (i32.const 0))

  ;; 5. Compute 1 + 2 + ... + n, store result at mem[8], log it, and return it
  (func (export "sumTo") (param $n i32) (result i32)
    (local $i i32)      ;; auto-initialized to 0
    (local $sum i32)

    ;; Increment call counter global
    (global.set $calls (i32.add (global.get $calls) (i32.const 1)))

    (block $exit        ;; branching to $exit jumps FORWARD out of the loop
      (loop $again      ;; branching to $again jumps BACKWARD to loop start
        ;; if ($i > $n) break out to $exit
        (br_if $exit (i32.gt_s (local.get $i) (local.get $n)))

        ;; $sum = $sum + $i
        (local.set $sum (i32.add (local.get $sum) (local.get $i)))
        ;; $i = $i + 1
        (local.set $i (i32.add (local.get $i) (i32.const 1)))

        (br $again)     ;; jump back to top of loop
      )
    )

    ;; Write final 32-bit sum to linear memory byte offset 8
    (i32.store (i32.const 8) (local.get $sum))
    ;; Call imported JS logger
    (call $log (local.get $sum))
    ;; Whatever remains on top of the stack is the return value
    (local.get $sum)
  )
)`,
      'wat'
    )}

    <div class="lab" id="wat-stepper-lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 3C · Interactive WAT Trace</div>
          <div class="lab-title">WAT Operand Stack &amp; Locals Stepper</div>
        </div>
        <div class="seg-group" id="wat-prog-group">
          <button class="seg-btn active" data-prog="add_scaled">Scaled Add</button>
          <button class="seg-btn" data-prog="pixel_addr">Pixel Offset</button>
          <button class="seg-btn" data-prog="loop_sum">Countdown Loop</button>
        </div>
      </div>
      <div class="lab-body">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.6rem;margin-bottom:0.8rem">
          <div class="seg-group" id="wat-syntax-group">
            <button class="seg-btn active" data-syn="flat">Flat Stack Instructions</button>
            <button class="seg-btn" data-syn="folded">Folded S-Expression</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem">
            <button class="btn btn-sm" id="wat-prev-btn">← Prev</button>
            <button class="btn btn-sm btn-primary" id="wat-next-btn">Next Step →</button>
            <button class="btn btn-sm" id="wat-reset-btn">Reset</button>
          </div>
        </div>

        <div class="hex-detail" id="wat-step-desc" style="margin-top:0;margin-bottom:0.85rem"></div>

        <div class="split-lab">
          <div class="code-well" style="margin:0">
            <div class="code-header">
              <span id="wat-code-title">add_scaled.wat</span>
              <span id="wat-step-counter">Step 1 / 6</span>
            </div>
            <pre id="wat-code-view" style="min-height:190px;font-size:0.78rem;line-height:1.68"></pre>
          </div>

          <div style="display:grid;gap:0.75rem">
            <div style="background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-sm);padding:0.75rem">
              <div style="font-family:var(--font-mono);font-size:0.67rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--ink-muted);margin-bottom:0.45rem">Operand Stack (top → right)</div>
              <div id="wat-stack-view" style="display:flex;flex-wrap:wrap;gap:0.4rem;min-height:36px;align-items:center"></div>
            </div>

            <div style="background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-sm);padding:0.75rem">
              <div style="font-family:var(--font-mono);font-size:0.67rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--ink-muted);margin-bottom:0.45rem">Function Locals</div>
              <div id="wat-locals-view" style="font-family:var(--font-mono);font-size:0.78rem;display:grid;gap:0.3rem"></div>
            </div>
          </div>
        </div>
        <div class="lab-caption">
          Notice how every <code>i32.add</code> or <code>i32.mul</code> pops the exact operands it needs and pushes one typed result back—and at the final instruction, the single remaining stack value becomes the return value.
        </div>
      </div>
    </div>

    ${codeWell(
      'Round-tripping WAT <-> WASM on the command line (WABT toolkit)',
      `# Assemble human-readable .wat into a binary .wasm module
wat2wasm sum_and_store.wat -o sum_and_store.wasm

# Disassemble ANY .wasm binary back into readable .wat (even from Rust/C++!)
wasm2wat renderer.wasm -o renderer.wat

# Validate module types, stack balance & memory limits without running it
wasm-validate sum_and_store.wasm`,
      'sh'
    )}

    ${deepDive(
      'Tables, br_table & indirect calls in WAT (how switch statements & v-tables work)',
      `<p>Two advanced WAT instructions power compiled languages cleanly:</p>
      <ul>
        <li><strong><code>br_table $c0 $c1 $c2 $default</code></strong> — Pops an integer index and jumps directly to one of many enclosing blocks in O(1), compiling C/Rust <code>switch</code> / <code>match</code> expressions into jump tables!</li>
        <li><strong><code>(table 4 funcref)</code> + <code>(elem (i32.const 0) $f0 $f1)</code> + <code>call_indirect</code></strong> — Stores function references in a safe integer-indexed table so languages can call dynamic function pointers or trait objects without raw code addresses.</li>
      </ul>`
    )}

    <div class="prose">
      <h2 class="section-heading">3.4 Linear Memory, Endianness &amp; Zero-Copy Views</h2>
      <p>
        WebAssembly has <strong>no direct access to the DOM, the browser heap, or JavaScript objects</strong>. Instead, it operates on a contiguous, bounds-checked byte array called <em>linear memory</em>, sized in <strong>64&nbsp;KiB pages</strong> (65,536 bytes). For a <code>480 × 300</code> RGBA framebuffer:
      </p>
      <div class="formula-block">
        <span>bytes = width × height × 4 = 480 × 300 × 4 = 576,000 B</span>
        <span class="formula-note">≈ 8.79 pages (fits inside 16 pages = 1 MiB)</span>
      </div>
      <p>
        On little-endian CPUs (x86-64, ARM64), Canvas <code>ImageData</code> stores bytes in memory as <code>[R, G, B, A]</code>. When WebAssembly executes a single 32-bit store <code>i32.store</code> at byte offset <code>ptr</code>, the least-significant byte lands at <code>ptr + 0</code> (Red), and the most-significant byte lands at <code>ptr + 3</code> (Alpha). That is why packed colors are written in reverse order as <strong><code>0xAABBGGRR</code></strong>!
      </p>
    </div>

    ${codeWell(
      'Zero-copy bridge between WebAssembly linear memory and Canvas 2D',
      `// 1. Call exported WASM function — writes directly into linear memory offset 0
wasm.exports.renderMandelbrot(w, h, cx, cy, zoom, maxIter, palette);

// 2. Wrap a zero-copy view (DO NOT cache across memory.grow() — it detaches!)
const pixelBytes = new Uint8ClampedArray(wasm.exports.memory.buffer, 0, w * h * 4);

// 3. Hand the raw slice to Canvas ImageData
const imageData = new ImageData(pixelBytes, w, h);
ctx.putImageData(imageData, 0, 0);`,
      'js'
    )}

    ${deepDive(
      'Under the hood: What happens if WASM calls memory.grow()?',
      `<p>Calling <code>memory.grow(n)</code> asks the runtime to extend linear memory by <code>n</code> 64&nbsp;KiB pages. Because the underlying OS allocation may move to a new virtual address, JavaScript's old <code>ArrayBuffer</code> reference is immediately <strong>detached</strong> (its <code>byteLength</code> drops to 0), and any cached <code>Uint8ClampedArray</code> or <code>Float32Array</code> throws or reads empty memory. Always construct typed-array views fresh after a grow—or pre-allocate enough pages upfront like our 16-page framebuffer does.</p>`
    )}

    ${deepDive(
      'Modern WebAssembly: SIMD (v128), Threads & WasmGC',
      `<p>Beyond MVP scalar math, modern browsers ship <strong>128-bit SIMD</strong> (<code>v128</code> registers processing 4 floats or 16 bytes in a single CPU instruction), <strong>Threads</strong> backed by <code>SharedArrayBuffer</code> + atomic instructions, and <strong>WasmGC</strong>, which lets languages like Kotlin, Dart, and Java share the browser's own garbage collector instead of shipping their own runtime inside every <code>.wasm</code> bundle.</p>`
    )}

    <div class="data-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Operation</th>
            <th>Cost</th>
            <th>Why</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Passing <code>i32</code>/<code>f64</code> pointer</strong></td>
            <td>~1–3 ns</td>
            <td>Maps directly to CPU register arguments.</td>
          </tr>
          <tr>
            <td><strong>Calling JS DOM API per pixel</strong></td>
            <td>Expensive (100×+)</td>
            <td>Crosses WASM↔JS boundary, boxes values, checks types.</td>
          </tr>
          <tr>
            <td><strong>Batch write to linear memory</strong></td>
            <td>Optimal</td>
            <td>Zero boundary crossings inside hot loop; single <code>ImageData</code> blit.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="prose">
      <h2 class="section-heading">3.5 Writing WebAssembly in Rust (The Real-World Workflow)</h2>
      <p>
        Let's be honest: <strong>nobody writes raw WebAssembly opcodes or WAT by hand in production.</strong> We built our 1,743-byte binary manually only so you could pop the hood and see every section, LEB128 length, and memory store. In real products—Figma, Photopea, DuckDB-Wasm, Rive, SQLite-in-the-browser—you write a high-level systems language like <strong>Rust</strong> (or C++/Zig) and let the compiler emit optimized WebAssembly for you.
      </p>
      <p>
        <strong>Why is Rust the most popular language for browser WebAssembly?</strong> Languages like Go, C#, or Python rely on a heavy garbage collector and runtime, so even a "Hello World" binary can weigh megabytes. Rust manages memory statically at compile time via its <em>borrow checker</em>—there is <strong>no garbage collector to ship</strong>, zero hidden runtime pauses, full access to LLVM's aggressive optimizer, and a mature ecosystem (<code>wasm-bindgen</code> + <code>wasm-pack</code>) for calling straight into browser APIs.
      </p>
    </div>

    <div class="diagram-card">
      <svg viewBox="0 0 820 112" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rust to WebAssembly build pipeline">
        <g font-family="JetBrains Mono, monospace" font-size="11">
          <rect x="6" y="20" width="128" height="62" rx="6" fill="#f7eae4" stroke="#b84a27" stroke-width="1.4"/>
          <text x="70" y="47" text-anchor="middle" fill="#b84a27" font-weight="600">src/lib.rs</text>
          <text x="70" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">#[no_mangle] Rust</text>

          <path d="M136 51 H162" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="162,47 169,51 162,55" fill="#4a463f"/>

          <rect x="171" y="20" width="142" height="62" rx="6" fill="#ede9df" stroke="#bab2a2"/>
          <text x="242" y="47" text-anchor="middle" fill="#181715" font-weight="600">rustc + LLVM</text>
          <text x="242" y="64" text-anchor="middle" fill="#767066" font-size="9.5">wasm32-unknown</text>

          <path d="M315 51 H341" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="341,47 348,51 341,55" fill="#4a463f"/>

          <rect x="350" y="20" width="146" height="62" rx="6" fill="#e6eff4" stroke="#1b4d6b" stroke-width="1.4"/>
          <text x="423" y="47" text-anchor="middle" fill="#1b4d6b" font-weight="600">renderer.wasm</text>
          <text x="423" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">opt-level="z" + LTO</text>

          <path d="M498 51 H524" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="524,47 531,51 524,55" fill="#4a463f"/>

          <rect x="533" y="20" width="128" height="62" rx="6" fill="#f6efe0" stroke="#9a6510"/>
          <text x="597" y="47" text-anchor="middle" fill="#9a6510" font-weight="600">JS Glue</text>
          <text x="597" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">instantiateStreaming</text>

          <path d="M663 51 H689" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="689,47 696,51 689,55" fill="#4a463f"/>

          <rect x="698" y="20" width="116" height="62" rx="6" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="756" y="47" text-anchor="middle" fill="#1f6e5c" font-weight="600">Canvas 2D</text>
          <text x="756" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">Zero-copy view</text>
        </g>
        <text x="242" y="101" text-anchor="middle" font-family="IBM Plex Sans, sans-serif" font-size="10" fill="#767066">Runs on your machine / CI</text>
        <text x="597" y="101" text-anchor="middle" font-family="IBM Plex Sans, sans-serif" font-size="10" fill="#767066">Runs inside the user's browser</text>
      </svg>
      <div class="diagram-caption">This repository includes the full compilable crate under <code>rust-wasm/</code> (unit-tested with <code>rustc</code>).</div>
    </div>

    <div class="prose">
      <h3 class="sub-heading">Step 1 — Configure <code>Cargo.toml</code> for Tiny Browser Binaries</h3>
      <p>
        By default, Cargo builds a desktop executable optimized for compile speed. For the web, we tell Cargo to emit a <code>cdylib</code> (a standalone library exporting C-compatible symbols into <code>.wasm</code>) and tune the release profile to strip dead code and shrink binary size:
      </p>
    </div>

    ${codeWell(
      'rust-wasm/Cargo.toml — Real crate config in this repository',
      `[package]
name = "browser-internals-wasm"
version = "0.1.0"
edition = "2021"

[lib]
# cdylib produces a standalone .wasm dynamic library with exported functions
crate-type = ["cdylib"]

[profile.release]
opt-level = "z"    # Optimize aggressively for download size over raw size
lto = true         # Link-Time Optimization: remove unused code across crates
codegen-units = 1  # Better cross-module inlining & smaller binary
panic = "abort"    # Omit heavy stack-unwinding machinery
strip = true       # Drop debug symbol names from the shipped binary`,
      'toml'
    )}

    <div class="prose">
      <h3 class="sub-heading">Step 2 — Write the Mandelbrot Renderer in Rust</h3>
      <p>
        Notice how readable this is compared to raw opcodes! Two small attributes do the magic:
      </p>
      <ul>
        <li><strong><code>#[no_mangle]</code></strong> stops Rust from renaming your function (e.g., <code>_ZN14render_mandelbrot...</code>) so JavaScript can call it by its exact name.</li>
        <li><strong><code>pub extern "C"</code></strong> exports the function using the standard C calling convention that WebAssembly expects (numbers and pointers only).</li>
      </ul>
      <p>
        Because we store pixels in a fixed <code>static mut FRAMEBUFFER: [u32; BUF_LEN]</code>, Rust owns the memory safely inside WASM linear memory and simply hands JavaScript its starting byte offset via <code>framebuffer_ptr()</code>:
      </p>
    </div>

    ${codeWell(
      'rust-wasm/src/lib.rs — Zero-dependency Mandelbrot & pointer export',
      `const MAX_WIDTH: usize = 480;
const MAX_HEIGHT: usize = 300;
static mut FRAMEBUFFER: [u32; MAX_WIDTH * MAX_HEIGHT] = [0; MAX_WIDTH * MAX_HEIGHT];

// Hand JavaScript the exact byte offset of FRAMEBUFFER inside linear memory
#[no_mangle]
pub extern "C" fn framebuffer_ptr() -> *const u32 {
    unsafe { FRAMEBUFFER.as_ptr() }
}

// Pack RGBA bytes into a single little-endian 0xAABBGGRR store
#[inline]
fn pack_abgr(r: f64, g: f64, b: f64) -> u32 {
    let clamp = |v: f64| -> u32 { v.clamp(0.0, 255.0) as u32 };
    0xFF00_0000 | (clamp(b) << 16) | (clamp(g) << 8) | clamp(r)
}

#[no_mangle]
pub extern "C" fn render_mandelbrot(
    w: usize, h: usize, cx: f64, cy: f64, zoom: f64, max_iter: i32, palette: i32,
) {
    let width = w.min(MAX_WIDTH);
    let height = h.min(MAX_HEIGHT);
    let scale = 3.2 / (zoom * height as f64);
    let buf = unsafe { &mut FRAMEBUFFER[..width * height] };

    for y in 0..height {
        let ci = cy + (y as f64 - height as f64 * 0.5) * scale;
        for x in 0..width {
            let cr = cx + (x as f64 - width as f64 * 0.5) * scale;
            let (mut zr, mut zi, mut zr2, mut zi2) = (0.0, 0.0, 0.0, 0.0);
            let mut iter = 0;

            while zr2 + zi2 <= 4.0 && iter < max_iter {
                zi = 2.0 * zr * zi + ci;
                zr = zr2 - zi2 + cr;
                zr2 = zr * zr;
                zi2 = zi * zi;
                iter += 1;
            }
            buf[y * width + x] = if iter == max_iter {
                0xFF18_1411
            } else {
                pack_palette(iter as f64 * 0.065, palette)
            };
        }
    }
}`,
      'rust'
    )}

    <div class="prose">
      <h3 class="sub-heading">Step 3 — Compile &amp; Load in the Browser</h3>
      <p>
        With one toolchain target installed, Cargo compiles the crate directly into a browser-ready <code>.wasm</code> binary—no Emscripten required:
      </p>
    </div>

    ${codeWell(
      'Compile Rust -> .wasm and stream it straight into the browser',
      `// Terminal:
//   rustup target add wasm32-unknown-unknown
//   cargo build --target wasm32-unknown-unknown --release

// JavaScript (streams & compiles while downloading!):
const { instance } = await WebAssembly.instantiateStreaming(
  fetch('./browser_internals_wasm.wasm')
);

const { memory, framebuffer_ptr, render_mandelbrot } = instance.exports;
render_mandelbrot(480, 300, -0.58, 0.0, 1.0, 140, 0);

const ptr = framebuffer_ptr();
const pixels = new Uint8ClampedArray(memory.buffer, ptr, 480 * 300 * 4);
ctx.putImageData(new ImageData(pixels, 480, 300), 0, 0);`,
      'js'
    )}

    <div class="data-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Approach</th>
            <th>When to Use It</th>
            <th>Strings, Structs &amp; DOM?</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Raw <code>extern "C"</code></strong> (shown above)</td>
            <td>Pure math, audio DSP, pixel buffers, ultra-tiny modules</td>
            <td>Manual — numbers &amp; pointers only</td>
          </tr>
          <tr>
            <td><strong><code>wasm-bindgen</code> + <code>wasm-pack</code></strong></td>
            <td>Full web apps, Rust libraries published to npm, WebGL/Canvas glue</td>
            <td>Automatic! Generates typed JS/TS wrappers for strings, structs, Promises &amp; DOM</td>
          </tr>
        </tbody>
      </table>
    </div>

    ${deepDive(
      'What does #[wasm_bindgen] look like when you DO want strings & structs?',
      `<p>Adding <code>wasm-bindgen = "0.2"</code> to <code>Cargo.toml</code> and building with <code>wasm-pack build --target web --release</code> automatically generates a tiny ES module wrapper (plus TypeScript <code>.d.ts</code> definitions!) that encodes JS UTF-16 strings into Rust UTF-8 linear memory and back for you:</p>` +
        codeWell(
          'Example with wasm-bindgen',
          `use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn greet(name: &str) -> String {
    format!("Hello from Rust WASM, {}!", name)
}`,
          'rust'
        )
    )}

    <div class="prose">
      <h2 class="section-heading">3.6 Worked Example: Encoding LEB128 &amp; Real-World Case Studies</h2>
      <p>
        In Lab 3B, every section length was compressed with <strong>Unsigned LEB128</strong> (7 data bits per byte; top bit <code>1</code> means "keep reading"). Let's encode the number <strong><code>624,485</code></strong> by hand:
      </p>
      <ol>
        <li>Binary of <code>624,485</code>: <code>10011000 01110110 0101</code> (20 bits).</li>
        <li>Split from right to left into <strong>7-bit groups</strong>: <code>0100110</code> | <code>0001110</code> | <code>1100101</code>.</li>
        <li>Reverse into little-endian order and prepend continuation bit <code>1</code> to every group except the last: <code><strong>1</strong>1100101</code> (<code>0xE5</code>), <code><strong>1</strong>0001110</code> (<code>0x8E</code>), <code><strong>0</strong>0100110</code> (<code>0x26</code>).</li>
      </ol>
      <p>
        Notice small numbers like <code>5</code> fit in <strong>1 byte</strong> (<code>0x05</code>) instead of 4 bytes—keeping real <code>.wasm</code> modules remarkably compact!
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Real Product</th>
              <th>Language → WASM</th>
              <th>What Runs in WebAssembly</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Figma</strong></td>
              <td>C++ → WASM</td>
              <td>Vector scene graph, Boolean path ops, and custom WebGL canvas engine</td>
            </tr>
            <tr>
              <td><strong>DuckDB-Wasm</strong></td>
              <td>C++ → WASM + OPFS</td>
              <td>Full columnar SQL analytics directly over Parquet/CSV files in the browser</td>
            </tr>
            <tr>
              <td><strong>Typst / Squoosh</strong></td>
              <td>Rust → WASM</td>
              <td>Fast document layout &amp; SIMD image codecs (AVIF, WebP, MozJPEG)</td>
            </tr>
            <tr>
              <td><strong>Rive / Photoshop Web</strong></td>
              <td>C++ / Rust → WASM</td>
              <td>Real-time vector skeletal animation &amp; heavy raster brush pipelines</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">3.7 Control Flow, ABI Nuances &amp; Indirect Function Tables</h2>
      <p>
        Under the hood, WebAssembly intentionally forbids arbitrary <code>goto</code> jumps. Every branch must target an enclosing structured <strong><code>block</code></strong> (jumps forward to <code>end</code>), <strong><code>loop</code></strong> (jumps backward to loop start), or <strong><code>if</code></strong>. That guarantee prevents irreducible spaghetti control flow, enabling single-pass streaming validation and fast compiler register allocation.
      </p>
      <ul>
        <li><strong>Operand Stack vs. Shadow Stack:</strong> The WASM operand stack cannot have its address taken (no pointer to a local variable—keeping the VM safe from buffer-overflow return-address attacks!). When Rust or C++ takes <code>&amp;my_struct</code>, the compiler allocates a separate <strong>shadow stack</strong> inside linear memory tracked by a mutable global <code>__stack_pointer</code>.</li>
        <li><strong>Function Tables &amp; <code>call_indirect</code>:</strong> How do C function pointers or Rust trait objects (<code>dyn Draw</code>) work when WASM forbids raw code pointers? The module keeps an integer-indexed <code>Table</code> of function references. Calling a trait method invokes <code>call_indirect</code> with a table index and runtime signature check—so even a corrupted index can only trap, never jump into arbitrary bytes!</li>
        <li><strong>Real-World Size &amp; Profiling Toolchain:</strong> Use <code>wasm-opt -Oz</code> (Binaryen) to shave 15–30% off release binaries, <code>twiggy top app.wasm</code> to spot bloated Rust crates (like regex or formatting tables), and <code>wasm-objdump -x</code> to audit imported/exported symbols and section sizes.</li>
      </ul>
    </div>

    ${codeWell(
      'Essential WebAssembly inspection & optimization commands',
      `# 1. Inspect every section, import, export, and table entry
wasm-objdump -x target/wasm32-unknown-unknown/release/app.wasm

# 2. Find which Rust functions contribute the most bytes
twiggy top -n 15 target/wasm32-unknown-unknown/release/app.wasm

# 3. Post-process with Binaryen for maximum size reduction
wasm-opt -Oz --strip-debug app.wasm -o app.opt.wasm

# 4. Serve with Brotli/Gzip — typical 200 KiB .wasm shrinks to ~70 KiB!`,
      'sh'
    )}

    ${deepDive(
      'Debugging Checklist: The 4 Most Common WebAssembly Bugs',
      `<ul>
        <li><strong>Detached <code>ArrayBuffer</code> after <code>memory.grow()</code>:</strong> Re-create <code>Uint8Array</code> / <code>Float32Array</code> views whenever memory grows (never stash them in a global variable).</li>
        <li><strong>Wrong MIME type on hosting:</strong> <code>WebAssembly.instantiateStreaming()</code> throws if the server doesn't send <code>Content-Type: application/wasm</code>.</li>
        <li><strong>Boundary chatty loops:</strong> Calling a JS function 100,000 times from WASM loses to pure JS; batch results into linear memory and pass <em>one</em> pointer + length.</li>
        <li><strong>Forgetting <code>COOP/COEP</code> for WASM Threads:</strong> Multi-threaded WASM using <code>SharedArrayBuffer</code> fails unless the page is cross-origin isolated.</li>
      </ul>`
    )}

    ${quizHtml(
      'wasm-q1',
      'On a little-endian machine, if WebAssembly writes the 32-bit integer 0xFF112233 at byte offset 0 of an RGBA framebuffer, what color does Canvas display?',
      [
        'Red = 0xFF, Green = 0x11, Blue = 0x22, Alpha = 0x33',
        'Red = 0x33, Green = 0x22, Blue = 0x11, Alpha = 0xFF (opaque dark navy)',
        'Red = 0x11, Green = 0x22, Blue = 0x33, Alpha = 0xFF (big-endian RGBA)',
        'Invalid — WebAssembly stores pixels as floating-point vec4 values',
      ],
      1,
      'Little-endian writes the least-significant byte (0x33) to the lowest address (offset 0 = Red), 0x22 to Green, 0x11 to Blue, and 0xFF to Alpha (fully opaque).'
    )}

    ${quizHtml(
      'wasm-q2',
      'Why do real-world Rust WebAssembly projects set opt-level = "z" and panic = "abort" inside Cargo.toml?',
      [
        'They enable WebGL hardware acceleration automatically',
        'They shrink the downloaded .wasm binary by optimizing for size and dropping stack-unwinding code',
        'They allow Rust to mutate the DOM directly without JavaScript',
        'They disable bounds checking on WebAssembly linear memory',
      ],
      1,
      'Every kilobyte of .wasm must be downloaded before use. opt-level = "z" prioritizes compact bytecode, and panic = "abort" eliminates heavy stack-unwinding tables.'
    )}

    ${quizHtml(
      'wasm-q3',
      'In WAT, what is the difference between branching with (br $label) to a (block $label ...) versus a (loop $label ...)?',
      [
        'There is no difference — both restart execution at the top of the label',
        'Branching to a block jumps FORWARD to its end (break), while branching to a loop jumps BACKWARD to its start (continue)',
        'Branching to a loop exits the entire WebAssembly module immediately',
        'Blocks can only contain f64 math, while loops only allow i32 math',
      ],
      1,
      'This is the #1 WAT gotcha: br $exit jumps past the end of a block (breaking out), whereas br $again jumps back to the top of a loop (next iteration).'
    )}

    <div class="prose">
      <h2 class="section-heading">3.8 Inside the Engine: Guard Pages, Memory Layout, SIMD &amp; WASI</h2>
      <ul>
        <li><strong>Zero-Cost Bounds Checking (MMU Guard Pages):</strong> Every WASM memory access must trap if out of bounds—yet checking <code>if (addr + 4 &gt; memSize) trap()</code> before every load would slow hot loops down! On 64-bit OSes, V8/Wasmtime reserve a giant <strong>4–10&nbsp;GiB virtual address range</strong> after linear memory marked <code>PROT_NONE</code> (unmapped). Any valid 32-bit pointer + offset lands safely inside real RAM; any invalid offset faults directly in CPU silicon (<code>SIGSEGV</code>), caught and turned into a JS <code>RuntimeError: memory access out of bounds</code>—<strong>0 extra CPU instructions on the fast path!</strong></li>
        <li><strong>Typical Rust/C++ Linear Memory Map:</strong> Address <code>0</code> is left unmapped or reserved; next come <strong>Static Data / Read-Only Strings</strong>, then the <strong>Shadow Stack</strong> (growing downward so stack overflow hits address 0 and traps cleanly instead of corrupting the heap!), and finally the <strong>Dynamic Heap</strong> (managed by <code>dlmalloc</code> / <code>talc</code> / <code>wee_alloc</code>) growing upward via <code>memory.grow()</code>.</li>
        <li><strong>128-Bit SIMD (<code>v128</code>):</strong> One <code>f32x4.mul</code> instruction multiplies <strong>four 32-bit floats simultaneously</strong> using native SSE/AVX/NEON registers—regularly delivering 2–4× extra speedups on image filters, audio FFTs, matrix multiplies, and physics!</li>
        <li><strong>WASI &amp; The Component Model (WASM Outside Browsers):</strong> With <strong>WASI (WebAssembly System Interface)</strong>, the same sandboxed bytecode runs on edge CDNs (Cloudflare Workers, Fastly Compute), Kubernetes, and safe plugin hosts (Figma/Shopify/Envoy). The <strong>Component Model</strong> adds <strong>WIT</strong> interface files so a Rust component can seamlessly talk to a Python, Go, or JS component with strongly typed records and lists—no manual pointer math!</li>
      </ul>
    </div>

    ${codeWell(
      'WAT SIMD (v128) example — adding 4 floats in a single CPU instruction',
      `(func $add4 (param $a v128) (param $b v128) (result v128)
  local.get $a
  local.get $b
  f32x4.add   ;; compiles to 1 hardware ADDPS (x86) or FADD V (ARM64) instruction!
)

;; Or load 4 consecutive f32 pixels from linear memory at once:
(func $scale_rgba (param $ptr i32) (param $gain f32)
  (v128.store (local.get $ptr)
    (f32x4.mul
      (v128.load (local.get $ptr))
      (f32x4.splat (local.get $gain))))  ;; duplicate scalar gain into all 4 lanes!
)`,
      'wat'
    )}
  `;
}

export async function mount(container, cleanup) {
  const canvas = container.querySelector('#wasm-canvas');
  const ctx = canvas.getContext('2d');
  const W = 480;
  const H = 300;
  const jsBuf = new Uint32Array(W * H);
  const jsBytes = new Uint8ClampedArray(jsBuf.buffer);
  const jsImg = new ImageData(jsBytes, W, H);

  let mode = 'mandelbrot';
  let engine = 'wasm';
  let palette = 0;
  let maxIter = 140;
  let freq = 10.0;
  let cx = -0.58;
  let cy = 0.0;
  let zoom = 1.0;
  let time = 0;
  let rafId = 0;
  let alive = true;
  let lastMemBytes = jsBytes;

  const { instance, bytes } = await loadWasmModule();
  if (!alive) return;

  const exports = instance.exports;
  const wasmView = () => new Uint8ClampedArray(exports.memory.buffer, 0, W * H * 4);

  const engineValEl = container.querySelector('#wasm-engine-val');
  const timeValEl = container.querySelector('#wasm-time-val');
  const speedupEl = container.querySelector('#wasm-speedup-val');
  const probeEl = container.querySelector('#wasm-mem-probe');
  const zoomLbl = container.querySelector('#wasm-zoom-lbl');
  const runtimeLbl = container.querySelector('#wasm-runtime-lbl');

  function renderFrame(forceEngine = engine) {
    const t0 = performance.now();
    if (forceEngine === 'wasm') {
      if (mode === 'mandelbrot') exports.renderMandelbrot(W, H, cx, cy, zoom, maxIter, palette);
      else if (mode === 'plasma') exports.renderPlasma(W, H, time, freq, palette);
      else exports.renderWaves(W, H, time, freq, palette);
      const view = wasmView();
      lastMemBytes = view;
      ctx.putImageData(new ImageData(view, W, H), 0, 0);
    } else {
      if (mode === 'mandelbrot') jsRenderMandelbrot(jsBuf, W, H, cx, cy, zoom, maxIter, palette);
      else if (mode === 'plasma') jsRenderPlasma(jsBuf, W, H, time, freq, palette);
      else jsRenderWaves(jsBuf, W, H, time, freq, palette);
      lastMemBytes = jsBytes;
      ctx.putImageData(jsImg, 0, 0);
    }
    const elapsed = performance.now() - t0;
    engineValEl.textContent = forceEngine === 'wasm' ? 'WASM' : 'JavaScript';
    engineValEl.className = 'metric-value ' + (forceEngine === 'wasm' ? 'blue' : 'ochre');
    timeValEl.textContent = `${elapsed.toFixed(2)} ms`;
    return elapsed;
  }

  function updateVisibility() {
    container.querySelector('#wasm-iter-wrap').style.display = mode === 'mandelbrot' ? '' : 'none';
    container.querySelector('#wasm-freq-wrap').style.display = mode === 'mandelbrot' ? 'none' : '';
    zoomLbl.textContent = mode === 'mandelbrot' ? `${zoom.toFixed(zoom > 10 ? 0 : 1)}×` : 'Live';
  }

  function loop(now) {
    if (!alive) return;
    if (mode !== 'mandelbrot') {
      time = now * 0.0014;
      renderFrame();
      rafId = requestAnimationFrame(loop);
    }
  }

  function restartLoop() {
    cancelAnimationFrame(rafId);
    updateVisibility();
    if (mode === 'mandelbrot') {
      renderFrame();
    } else {
      rafId = requestAnimationFrame(loop);
    }
  }

  // Controls
  container.querySelectorAll('#wasm-mode-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#wasm-mode-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      restartLoop();
    });
  });

  container.querySelectorAll('#wasm-engine-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#wasm-engine-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      engine = btn.dataset.engine;
      runtimeLbl.textContent = engine === 'wasm' ? 'WebAssembly' : 'JavaScript';
      if (mode === 'mandelbrot') renderFrame();
    });
  });

  container.querySelector('#wasm-palette').addEventListener('change', (e) => {
    palette = Number(e.target.value);
    if (mode === 'mandelbrot') renderFrame();
  });

  container.querySelector('#wasm-iter').addEventListener('input', (e) => {
    maxIter = Number(e.target.value);
    container.querySelector('#wasm-iter-lbl').textContent = maxIter;
    if (mode === 'mandelbrot') renderFrame();
  });

  container.querySelector('#wasm-freq').addEventListener('input', (e) => {
    freq = Number(e.target.value);
    container.querySelector('#wasm-freq-lbl').textContent = freq.toFixed(1);
  });

  container.querySelector('#wasm-reset-btn').addEventListener('click', () => {
    cx = -0.58;
    cy = 0.0;
    zoom = 1.0;
    updateVisibility();
    if (mode === 'mandelbrot') renderFrame();
  });

  container.querySelector('#wasm-bench-btn').addEventListener('click', () => {
    // Warm up both runtimes briefly
    for (let i = 0; i < 2; i++) {
      renderFrame('wasm');
      renderFrame('js');
    }
    const N = 8;
    const tW0 = performance.now();
    for (let i = 0; i < N; i++) {
      if (mode === 'mandelbrot') exports.renderMandelbrot(W, H, cx, cy, zoom, maxIter, palette);
      else if (mode === 'plasma') exports.renderPlasma(W, H, time + i * 0.01, freq, palette);
      else exports.renderWaves(W, H, time + i * 0.01, freq, palette);
    }
    const wasmAvg = (performance.now() - tW0) / N;

    const tJ0 = performance.now();
    for (let i = 0; i < N; i++) {
      if (mode === 'mandelbrot') jsRenderMandelbrot(jsBuf, W, H, cx, cy, zoom, maxIter, palette);
      else if (mode === 'plasma') jsRenderPlasma(jsBuf, W, H, time + i * 0.01, freq, palette);
      else jsRenderWaves(jsBuf, W, H, time + i * 0.01, freq, palette);
    }
    const jsAvg = (performance.now() - tJ0) / N;
    const ratio = jsAvg / Math.max(wasmAvg, 0.01);
    speedupEl.innerHTML = `${ratio.toFixed(2)}× <span style="display:block;font-size:0.68rem;font-weight:400;color:var(--ink-muted)">${wasmAvg.toFixed(1)} vs ${jsAvg.toFixed(1)} ms</span>`;
    speedupEl.className = 'metric-value ' + (ratio >= 1.0 ? 'teal' : 'ochre');
    renderFrame();
  });

  function updateMemProbe(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(W - 1, Math.floor(((e.clientX - rect.left) / rect.width) * W)));
    const y = Math.max(0, Math.min(H - 1, Math.floor(((e.clientY - rect.top) / rect.height) * H)));
    const ptr = (y * W + x) * 4;
    const r = lastMemBytes[ptr];
    const g = lastMemBytes[ptr + 1];
    const b = lastMemBytes[ptr + 2];
    const a = lastMemBytes[ptr + 3];
    const abgr = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    const hx = (n) => n.toString(16).toUpperCase().padStart(2, '0');
    probeEl.innerHTML =
      `<span style="display:inline-block;width:11px;height:11px;border-radius:2px;background:rgb(${r},${g},${b});border:1px solid rgba(0,0,0,.25);vertical-align:middle;margin-right:6px"></span>` +
      `<strong>pixel(${x}, ${y})</strong> → addr <strong>0x${ptr.toString(16).padStart(5, '0')}</strong> (${ptr}) · ` +
      `bytes [${hx(r)} ${hx(g)} ${hx(b)} ${hx(a)}] · rgba(${r}, ${g}, ${b}, ${a}) · ` +
      `packed u32 <strong>0x${abgr.toString(16).toUpperCase().padStart(8, '0')}</strong>`;
  }

  // Unified pointer/touch handlers: drag pans Mandelbrot, tap/click zooms, move probes linear memory
  let dragState = null;
  canvas.addEventListener('pointerdown', (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    dragState = {
      startX: e.clientX,
      startY: e.clientY,
      startCx: cx,
      startCy: cy,
      moved: false,
      pointerId: e.pointerId,
    };
    updateMemProbe(e);
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    updateMemProbe(e);
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    if (Math.hypot(dx, dy) > 6) dragState.moved = true;
    if (mode === 'mandelbrot' && dragState.moved) {
      const rect = canvas.getBoundingClientRect();
      const scale = 3.2 / (zoom * H);
      cx = dragState.startCx - (dx / rect.width) * W * scale;
      cy = dragState.startCy - (dy / rect.height) * H * scale;
      renderFrame();
    }
    e.preventDefault();
  });

  const endWasmPointer = (e) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const wasTap = !dragState.moved;
    dragState = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch {}
    if (wasTap && mode === 'mandelbrot' && e.type === 'pointerup') {
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * W;
      const py = ((e.clientY - rect.top) / rect.height) * H;
      const scale = 3.2 / (zoom * H);
      cx += (px - W * 0.5) * scale;
      cy += (py - H * 0.5) * scale;
      zoom = e.shiftKey ? Math.max(0.5, zoom / 2.2) : zoom * 2.2;
      updateVisibility();
      renderFrame();
    }
  };
  canvas.addEventListener('pointerup', endWasmPointer);
  canvas.addEventListener('pointercancel', endWasmPointer);

  // --- Lab 3B: Binary Hex Map ---
  const hexDump = container.querySelector('#wasm-hex-dump');
  const secDetail = container.querySelector('#wasm-sec-detail');

  function findSection(byteIdx) {
    return WASM_SECTIONS.find((s) => byteIdx >= s.start && byteIdx < s.end) || WASM_SECTIONS[0];
  }

  const frag = document.createDocumentFragment();
  for (let i = 0; i < bytes.length; i++) {
    const sec = findSection(i);
    const span = document.createElement('span');
    span.className = `hex-byte sec-${sec.id}`;
    span.dataset.sec = sec.id;
    span.textContent = bytes[i].toString(16).toUpperCase().padStart(2, '0');
    span.title = `Offset 0x${i.toString(16).padStart(4, '0')} (${i}): ${sec.name}`;
    span.addEventListener('click', () => {
      secDetail.innerHTML = `<strong>${sec.name}</strong> · byte <strong>0x${i.toString(16).padStart(4, '0')}</strong> = <code>0x${span.textContent}</code> (${bytes[i]}) — Range [0x${sec.start.toString(16)}..0x${(sec.end - 1).toString(16)}] (${sec.length} bytes). ${sec.desc}`;
    });
    frag.appendChild(span);
  }
  hexDump.appendChild(frag);

  container.querySelectorAll('#wasm-sec-pills .hex-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      container.querySelectorAll('#wasm-sec-pills .hex-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      const target = pill.dataset.sec;
      hexDump.querySelectorAll('.hex-byte').forEach((el) => {
        el.classList.toggle('dim', target !== 'all' && el.dataset.sec !== target);
      });
      if (target === 'all') {
        secDetail.innerHTML = `Showing all <strong>${bytes.length} bytes</strong> of <code>renderer.wasm</code> across ${WASM_SECTIONS.length} sections.`;
      } else {
        const s = WASM_SECTIONS.find((x) => x.id === target);
        secDetail.innerHTML = `<strong>${s.name}</strong> · Offset [0x${s.start.toString(16)}..0x${(s.end - 1).toString(16)}] · <strong>${s.length} bytes</strong>. ${s.desc}`;
      }
    });
  });

  container.querySelectorAll('#wasm-view-toggle .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#wasm-view-toggle .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const isHex = btn.dataset.view === 'hex';
      container.querySelector('#wasm-hex-panel').style.display = isHex ? '' : 'none';
      container.querySelector('#wasm-wat-panel').style.display = isHex ? 'none' : '';
    });
  });

  // --- Lab 3C: Interactive WAT Operand Stack & Locals Stepper ---
  const WAT_PROGS = {
    add_scaled: {
      file: 'add_scaled.wat',
      flat: [
        '(func $add_scaled (param $a i32) (param $b i32) (result i32)',
        '  local.get $a',
        '  local.get $b',
        '  i32.add',
        '  i32.const 4',
        '  i32.mul',
        ')',
      ],
      folded: [
        '(func $add_scaled (param $a i32) (param $b i32) (result i32)',
        '  (i32.mul',
        '    (i32.add',
        '      (local.get $a)',
        '      (local.get $b))',
        '    (i32.const 4))',
        ')',
      ],
      steps: [
        { lineFlat: 0, lineFolded: 0, stack: [], locals: { '$a': 3, '$b': 5 }, desc: 'Enter <code>$add_scaled(3, 5)</code>. Operand stack starts empty.' },
        { lineFlat: 1, lineFolded: 3, stack: ['i32: 3'], locals: { '$a': 3, '$b': 5 }, desc: '<code>local.get $a</code> pushes <code>3</code> onto the stack.' },
        { lineFlat: 2, lineFolded: 4, stack: ['i32: 3', 'i32: 5'], locals: { '$a': 3, '$b': 5 }, desc: '<code>local.get $b</code> pushes <code>5</code> onto the stack.' },
        { lineFlat: 3, lineFolded: 2, stack: ['i32: 8'], locals: { '$a': 3, '$b': 5 }, desc: '<code>i32.add</code> pops <code>5</code> and <code>3</code>, pushes sum <code>8</code>.' },
        { lineFlat: 4, lineFolded: 5, stack: ['i32: 8', 'i32: 4'], locals: { '$a': 3, '$b': 5 }, desc: '<code>i32.const 4</code> pushes constant <code>4</code>.' },
        { lineFlat: 5, lineFolded: 1, stack: ['i32: 32'], locals: { '$a': 3, '$b': 5 }, desc: '<code>i32.mul</code> pops <code>4</code> and <code>8</code>, pushes <code>32</code>.' },
        { lineFlat: 6, lineFolded: 6, stack: ['i32: 32 → RETURN'], locals: { '$a': 3, '$b': 5 }, desc: 'Function exits and returns the single remaining value: <strong>32</strong>!' },
      ],
    },
    pixel_addr: {
      file: 'pixel_addr.wat',
      flat: [
        '(func $pixel_addr (param $x i32) (param $y i32) (param $w i32) (result i32)',
        '  local.get $y',
        '  local.get $w',
        '  i32.mul',
        '  local.get $x',
        '  i32.add',
        '  i32.const 2',
        '  i32.shl        ;; multiply by 4 (RGBA bytes per pixel)',
        ')',
      ],
      folded: [
        '(func $pixel_addr (param $x i32) (param $y i32) (param $w i32) (result i32)',
        '  (i32.shl',
        '    (i32.add',
        '      (i32.mul (local.get $y) (local.get $w))',
        '      (local.get $x))',
        '    (i32.const 2))',
        ')',
      ],
      steps: [
        { lineFlat: 0, lineFolded: 0, stack: [], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: 'Compute byte offset of pixel <code>(12, 5)</code> in a 480px-wide RGBA framebuffer.' },
        { lineFlat: 1, lineFolded: 3, stack: ['i32: 5'], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: 'Push row index <code>$y = 5</code>.' },
        { lineFlat: 2, lineFolded: 3, stack: ['i32: 5', 'i32: 480'], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: 'Push row width <code>$w = 480</code>.' },
        { lineFlat: 3, lineFolded: 3, stack: ['i32: 2400'], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: '<code>i32.mul</code> computes starting pixel of row 5: <code>5 × 480 = 2400</code>.' },
        { lineFlat: 4, lineFolded: 4, stack: ['i32: 2400', 'i32: 12'], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: 'Push column index <code>$x = 12</code>.' },
        { lineFlat: 5, lineFolded: 2, stack: ['i32: 2412'], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: '<code>i32.add</code> gives linear pixel index <code>2412</code>.' },
        { lineFlat: 6, lineFolded: 5, stack: ['i32: 2412', 'i32: 2'], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: 'Push shift amount <code>2</code> (shifting left by 2 multiplies by <code>2² = 4</code>).' },
        { lineFlat: 7, lineFolded: 1, stack: ['i32: 9648 → 0x25B0'], locals: { '$x': 12, '$y': 5, '$w': 480 }, desc: '<code>i32.shl</code> produces final linear-memory address <strong>9,648 (0x25B0)</strong>!' },
      ],
    },
    loop_sum: {
      file: 'loop_sum.wat',
      flat: [
        '(func $sum (param $n i32) (result i32)',
        '  (local $acc i32)',
        '  (block $exit',
        '    (loop $again',
        '      local.get $n',
        '      i32.eqz          ;; is $n == 0?',
        '      br_if $exit      ;; jump FORWARD out of block!',
        '      local.get $acc   ;; acc = acc + n',
        '      local.get $n',
        '      i32.add',
        '      local.set $acc',
        '      local.get $n     ;; n = n - 1',
        '      i32.const 1',
        '      i32.sub',
        '      local.set $n',
        '      br $again        ;; jump BACKWARD to top of loop!',
        '    )',
        '  )',
        '  local.get $acc',
        ')',
      ],
      folded: [
        '(func $sum (param $n i32) (result i32)',
        '  (local $acc i32)',
        '  (block $exit',
        '    (loop $again',
        '      (br_if $exit (i32.eqz (local.get $n)))',
        '      (local.set $acc (i32.add (local.get $acc) (local.get $n)))',
        '      (local.set $n (i32.sub (local.get $n) (i32.const 1)))',
        '      (br $again)',
        '    ))',
        '  (local.get $acc)',
        ')',
      ],
      steps: [
        { lineFlat: 1, lineFolded: 1, stack: [], locals: { '$n': 3, '$acc': 0 }, desc: 'Enter <code>$sum(3)</code>. Declared local <code>$acc</code> is auto-initialized to <code>0</code>.' },
        { lineFlat: 6, lineFolded: 4, stack: [], locals: { '$n': 3, '$acc': 0 }, desc: 'Iter 1: <code>$n = 3 ≠ 0</code>, so <code>br_if $exit</code> does NOT jump.' },
        { lineFlat: 10, lineFolded: 5, stack: [], locals: { '$n': 3, '$acc': 3 }, desc: 'Iter 1: <code>$acc</code> becomes <code>0 + 3 = 3</code>.' },
        { lineFlat: 14, lineFolded: 6, stack: [], locals: { '$n': 2, '$acc': 3 }, desc: 'Iter 1: <code>$n</code> decrements to <code>2</code>.' },
        { lineFlat: 15, lineFolded: 7, stack: [], locals: { '$n': 2, '$acc': 3 }, desc: '<code>br $again</code> jumps BACKWARD to the top of <code>(loop $again)</code>.' },
        { lineFlat: 10, lineFolded: 5, stack: [], locals: { '$n': 2, '$acc': 5 }, desc: 'Iter 2: <code>$n = 2 ≠ 0</code> → <code>$acc = 3 + 2 = 5</code>.' },
        { lineFlat: 14, lineFolded: 6, stack: [], locals: { '$n': 1, '$acc': 5 }, desc: 'Iter 2: <code>$n</code> decrements to <code>1</code>; loops back.' },
        { lineFlat: 10, lineFolded: 5, stack: [], locals: { '$n': 1, '$acc': 6 }, desc: 'Iter 3: <code>$n = 1 ≠ 0</code> → <code>$acc = 5 + 1 = 6</code>.' },
        { lineFlat: 14, lineFolded: 6, stack: [], locals: { '$n': 0, '$acc': 6 }, desc: 'Iter 3: <code>$n</code> hits <code>0</code>; loops back one last time.' },
        { lineFlat: 6, lineFolded: 4, stack: [], locals: { '$n': 0, '$acc': 6 }, desc: '<code>i32.eqz</code> returns <code>1</code>! <code>br_if $exit</code> jumps FORWARD past <code>block $exit</code>!' },
        { lineFlat: 18, lineFolded: 9, stack: ['i32: 6 → RETURN'], locals: { '$n': 0, '$acc': 6 }, desc: '<code>local.get $acc</code> pushes <strong>6</strong> and returns it to JavaScript!' },
      ],
    },
  };

  let watProg = 'add_scaled';
  let watSyn = 'flat';
  let watStep = 0;

  function renderWatStepper() {
    const prog = WAT_PROGS[watProg];
    const st = prog.steps[watStep];
    const lines = watSyn === 'flat' ? prog.flat : prog.folded;
    const activeLine = watSyn === 'flat' ? st.lineFlat : st.lineFolded;

    container.querySelector('#wat-code-title').textContent = `${prog.file} (${watSyn})`;
    container.querySelector('#wat-step-counter').textContent = `Step ${watStep + 1} / ${prog.steps.length}`;
    container.querySelector('#wat-step-desc').innerHTML = `<strong>Step ${watStep + 1}:</strong> ${st.desc}`;

    container.querySelector('#wat-code-view').innerHTML = lines
      .map((line, idx) => {
        const isAct = idx === activeLine;
        const style = isAct
          ? 'display:block;background:rgba(184,74,39,0.22);border-left:3px solid #d4623d;padding:0 0.5rem;margin:0 -0.5rem;border-radius:2px;'
          : 'display:block;padding:0 0.5rem;margin:0 -0.5rem;';
        return `<span style="${style}">${highlightCode(line, 'wat')}</span>`;
      })
      .join('');

    const stackEl = container.querySelector('#wat-stack-view');
    stackEl.innerHTML = st.stack.length
      ? st.stack
          .map(
            (v) =>
              `<span style="font-family:var(--font-mono);font-size:0.74rem;padding:0.28rem 0.55rem;background:var(--bg-surface);border:1px solid var(--accent-blue);color:var(--accent-blue);border-radius:4px;font-weight:600">${v}</span>`
          )
          .join('')
      : `<span style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-muted)">(empty)</span>`;

    container.querySelector('#wat-locals-view').innerHTML = Object.entries(st.locals)
      .map(
        ([k, v]) =>
          `<div style="display:flex;justify-content:space-between;padding:0.2rem 0;border-bottom:1px solid var(--border-light)"><span style="color:var(--accent-teal)">${k}</span><strong>${v}</strong></div>`
      )
      .join('');

    container.querySelector('#wat-prev-btn').disabled = watStep === 0;
    container.querySelector('#wat-next-btn').disabled = watStep === prog.steps.length - 1;
  }

  container.querySelectorAll('#wat-prog-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#wat-prog-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      watProg = btn.dataset.prog;
      watStep = 0;
      renderWatStepper();
    });
  });
  container.querySelectorAll('#wat-syntax-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#wat-syntax-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      watSyn = btn.dataset.syn;
      renderWatStepper();
    });
  });
  container.querySelector('#wat-prev-btn').addEventListener('click', () => {
    if (watStep > 0) { watStep--; renderWatStepper(); }
  });
  container.querySelector('#wat-next-btn').addEventListener('click', () => {
    if (watStep < WAT_PROGS[watProg].steps.length - 1) { watStep++; renderWatStepper(); }
  });
  container.querySelector('#wat-reset-btn').addEventListener('click', () => {
    watStep = 0;
    renderWatStepper();
  });
  renderWatStepper();

  restartLoop();
  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
