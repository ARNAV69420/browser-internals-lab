import { codeWell, deepDive, fitCanvas, liveCodeDrawer, quizHtml } from '../components/ui.js';
import { getTargetHz } from '../components/refreshRate.js';

export const meta = {
  id: 'browser-arch',
  num: '01',
  title: 'What Is a Browser? (JS → Screen)',
  subtitle: 'Processes, threads, DOM bindings, pixels, VSync & tearing',
  cardDesc: 'Zero browser background assumed: start from plain JavaScript and learn how OS processes, threads, C++ bindings, monitor scanout, and double buffering put a single pixel on your screen.',
  readTime: '22 min',
  labsCount: '2 Live Labs',
};

const VSYNC_LIVE_SRC = `function drawFrame(now) {
  const dt = Math.min(0.05, (now - lastT) * 0.001);
  lastT = now;

  // Move the vertical bar smoothly across the simulated screen
  const speed = 260; // px/sec
  barX = (barX + speed * dt) % (w + 60);

  if (mode === 'single') {
    // NO double buffer: monitor scans while CPU/GPU overwrites halfway down!
    // Top half shows old frame; bottom half shows new frame => SCREEN TEARING.
    const tearY = 50 + Math.sin(now * 0.0025) * 40 + 40;
    const oldX = (barX - 38 + w + 60) % (w + 60);
    ctx.fillStyle = '#e6eff4';
    ctx.fillRect(oldX - 30, 0, 56, tearY);          // top = stale frame N-1
    ctx.fillStyle = '#6eafd2';
    ctx.fillRect(barX - 30, tearY, 56, h - tearY);  // bottom = new frame N
    ctx.strokeStyle = '#e0724c';
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(0, tearY); ctx.lineTo(w, tearY); ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // DOUBLE / TRIPLE BUFFER (VSync ON):
    // Draw the entire frame into a hidden BACK BUFFER, then flip atomically!
    ctx.fillStyle = '#52ba9f';
    ctx.fillRect(barX - 30, 0, 56, h);
    // Triple buffering adds 1 extra queued frame (higher throughput, +1 frame lag)
    const ghostX = (barX - 32 + w + 60) % (w + 60);
    if (mode === 'triple') {
      ctx.fillStyle = 'rgba(224, 180, 92, 0.35)';
      ctx.fillRect(ghostX - 30, 0, 56, h);
    }
  }
  rafId = requestAnimationFrame(drawFrame);
}`;

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 01 · Foundations</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">22 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Zero Prior Browser Knowledge</span>
    </div>
    <h1 class="chapter-title">What Even Is a Browser? (From JavaScript to Pixels)</h1>
    <p class="chapter-lead">
      Forget everything you think you know about browsers. If you only know plain JavaScript—variables, functions, loops, arrays—this chapter builds your complete mental model from scratch: what runs your code, why <code>document</code> isn't JavaScript, and how electricity turns into a moving picture on glass.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>Why <strong>JavaScript itself has no screen, no timers, and no DOM</strong>—everything visual comes from the C++/Rust browser shell wrapping it.</li>
        <li>How a modern browser splits work across <strong>5 OS Process types</strong> and the exact <strong>threads inside each one</strong>.</li>
        <li>What a <strong>pixel</strong>, <strong>framebuffer</strong>, and <strong>monitor scanout (60 Hz / 120 Hz VSync)</strong> physically do.</li>
        <li>Why <strong>double buffering</strong> prevents <em>screen tearing</em>—and the latency trade-off of <strong>triple buffering</strong>.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">1.0 JavaScript Knows Nothing About Web Pages</h2>
      <p>
        Here is the single biggest "aha" moment when moving from writing JS to understanding browsers: <strong>the JavaScript language specification (ECMAScript) does not include:</strong>
      </p>
      <ul>
        <li><code>document</code>, <code>window</code>, or <code>HTMLButtonElement</code></li>
        <li><code>setTimeout()</code>, <code>fetch()</code>, or <code>console.log()</code></li>
        <li><code>requestAnimationFrame()</code>, <code>&lt;canvas&gt;</code>, WebGL, or pixels</li>
      </ul>
      <p>
        Pure JavaScript only knows math, strings, objects, arrays, functions, and Promises—it runs inside a <strong>JS Engine</strong> (like V8 in Chrome, SpiderMonkey in Firefox, JavaScriptCore in Safari). When you write <code>document.body.style.color = 'red'</code>, JavaScript calls across a thin C++/Rust bridge called <strong>Web IDL bindings</strong> into the <em>browser's rendering engine</em> (Blink, Gecko, or WebKit).
      </p>
      <p>
        That explains why DOM operations are noticeably slower than plain JS arrays: every property read like <code>el.offsetHeight</code> crosses the boundary between your JS heap and the browser's C++ layout objects!
      </p>

      <h2 class="section-heading">1.1 Inside the Browser: Processes vs. Threads</h2>
      <p>
        Think of an <strong>OS Process</strong> as a locked apartment with its own private memory—if a program inside crashes or gets hacked, the neighbor apartment survives untouched. Think of a <strong>Thread</strong> as a worker <em>inside</em> that apartment sharing the same kitchen table (memory)—super fast to pass data between workers, but one bad crash or data race can corrupt the whole apartment.
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Property</th><th>OS Process</th><th>Thread (inside a Process)</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>Memory</strong></td><td>Completely isolated private RAM</td><td>Shared address space with sibling threads</td></tr>
            <tr><td><strong>Crash / Security</strong></td><td>Crash kills <em>only</em> this process (sandboxed!)</td><td>Crash takes down the entire parent process</td></tr>
            <tr><td><strong>How They Talk</strong></td><td><strong>IPC</strong> (Mojo pipes / shared memory buffers)</td><td>Direct pointers, queues, or <code>Atomics</code> locks</td></tr>
            <tr><td><strong>Startup &amp; RAM Cost</strong></td><td>Heavier (~20–80&nbsp;MB per Chrome tab process)</td><td>Light (~1–2&nbsp;MB stack; fast to spawn)</td></tr>
          </tbody>
        </table>
      </div>
      <p>
        A modern browser isn't one giant program; it's a <strong>city of cooperating OS processes</strong>. Click any process below—and then click any <strong>individual thread inside it</strong>—to see its exact job, JS-only analogy, what freezes it, and how it talks to its neighbors:
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 1A · Clickable Process &amp; Thread Explorer</div>
          <div class="lab-title">Explore Browser Processes &amp; Every Thread Inside Them</div>
        </div>
        <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted)">1. Pick a process → 2. Click a thread</span>
      </div>
      <div class="lab-body">
        <div id="ba-proc-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:0.55rem;margin-bottom:0.9rem"></div>
        <div class="lab-stage" style="padding:1.05rem;color:#ece8df;font-size:0.86rem;line-height:1.6" id="ba-proc-detail"></div>
      </div>
    </div>

    <div class="prose">
      <h3 class="sub-heading">How Do Separate Processes Pass Data Without Being Slow? (IPC &amp; Shared Memory)</h3>
      <p>
        If the <strong>Renderer</strong> is locked in a sandbox with zero access to Wi-Fi, disk, or the graphics card, how does <code>fetch()</code> or a 120&nbsp;fps animation stay fast?
      </p>
      <ul>
        <li><strong>Control Messages (Mojo IPC):</strong> Tiny typed messages sent over OS pipes—like <em>"Network Process, please GET <code>/api/user</code>"</em> or <em>"Browser Process, show a camera permission popup"</em>. Handled asynchronously on each process's <strong>IO Thread</strong> so nothing stalls waiting for a reply.</li>
        <li><strong>Bulk Data (Shared Memory Ring Buffers):</strong> Copying an 8&nbsp;MB video frame or 100,000 WebGL draw commands byte-by-byte through a pipe would be way too slow. Instead, both processes map the <em>exact same chunk of physical RAM</em> and just send a tiny pointer offset over Mojo!</li>
      </ul>
      <p style="font-size:0.9rem;color:var(--ink-muted)">
        <strong>Tip:</strong> Want to see these real processes live on your own machine? In Chrome/Edge press <strong><code>Shift + Esc</code></strong> to open the built-in <strong>Browser Task Manager</strong>—you'll literally see the Browser Process, GPU Process, Network Service, Utility Services, and every tab's Renderer PID and RAM!
      </p>

      <h2 class="section-heading">1.2 What Happens in the First Milliseconds of Opening a Page?</h2>
      <ol>
        <li><strong>URL → Browser UI Thread → Network Process:</strong> You press Enter. The Browser Process validates the URL and sends a Mojo message via its IO Thread to the Network Process to resolve DNS, open a TLS connection, and stream back raw HTML bytes.</li>
        <li><strong>HTML Bytes → DOM Tree (in C++):</strong> Inside your tab's Renderer Process, the Main Thread parser reads characters like <code>&lt;div&gt;&lt;p&gt;Hi&lt;/p&gt;&lt;/div&gt;</code> and builds a tree of C++ node objects in memory—the <strong>DOM</strong>.</li>
        <li><strong>CSS Bytes → CSSOM Tree:</strong> Simultaneously, CSS rules are parsed into a second lookup structure—the <strong>CSSOM</strong>.</li>
        <li><strong>JS Engine Runs <code>&lt;script&gt;</code>:</strong> When the parser hits a script, V8 compiles and runs your JS on the <strong>Main Thread</strong>. Your JS can read and mutate the DOM tree before it ever hits the screen.</li>
        <li><strong>Turn Trees into Pixels:</strong> The Main Thread computes styles, box positions, and records vector commands; Raster Worker threads turn tiles into pixels; the GPU Process's Viz thread merges all tabs and flips the final image onto your monitor. (We unpack <em>every single micro-step</em> in Chapter 03!)</li>
      </ol>

      <h2 class="section-heading">1.3 What Is a Pixel, a Framebuffer, and VSync?</h2>
      <p>
        Your laptop or phone screen is just a giant 2D grid of tiny glowing RGB LEDs—e.g. <strong>1920 × 1080 = 2,073,600 pixels</strong>. Each pixel holds 4 bytes (<strong>Red, Green, Blue, Alpha</strong>, 0–255 each). One complete screen image—called a <strong>framebuffer</strong>—is literally a flat array of <strong>8.3&nbsp;MB</strong> sitting inside video memory (VRAM).
      </p>
      <p>
        Monitors don't update all 2 million pixels instantaneously. They scan them <strong>row by row from top to bottom</strong>, repeating either <strong>60 times per second (60&nbsp;Hz = every 16.67&nbsp;ms)</strong> or <strong>120 times per second (120&nbsp;Hz = every 8.33&nbsp;ms)</strong>. The instant the scan returns to row 0 at the top is called <strong>VSync (Vertical Synchronization)</strong>.
      </p>
      <ul>
        <li><strong>Single Buffer (No VSync):</strong> If the GPU overwrites the screen buffer <em>while</em> the monitor is halfway down row 540, the top half shows Frame <em>N−1</em> and the bottom half shows Frame <em>N</em>. Vertical lines visibly slice in half: <strong>screen tearing!</strong></li>
        <li><strong>Double Buffering (VSync ON):</strong> Two buffers exist: the <strong>Front Buffer</strong> (locked, currently displayed) and the <strong>Back Buffer</strong> (hidden, being drawn into). Only at the exact VSync tick does the GPU swap two pointers atomically—zero tearing!</li>
        <li><strong>Triple Buffering:</strong> Adds a <em>second</em> Back Buffer so the GPU never sits idle waiting for a swap. Smooth frame pacing, at the cost of ~1 extra frame of visual lag (8.3–16.7&nbsp;ms).</li>
      </ul>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 1B · Live Visual Simulation</span>
          <span class="lab-title">Screen Tearing vs. Double &amp; Triple Buffering</span>
        </div>
        <div class="seg-group" id="ba-vsync-mode">
          <button class="seg-btn active" data-mode="single">Single Buffer (Tearing!)</button>
          <button class="seg-btn" data-mode="double">Double Buffer (VSync)</button>
          <button class="seg-btn" data-mode="triple">Triple Buffer (+1 Frame Lag)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="ba-vsync-canvas" width="760" height="190"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Tearing?</div><div class="metric-value warn" id="ba-tear-val">YES (mid-scan swap)</div></div>
          <div class="metric-box"><div class="metric-label">Extra Lag</div><div class="metric-value teal" id="ba-lag-val">0 frames</div></div>
          <div class="metric-box"><div class="metric-label">VRAM Buffers</div><div class="metric-value blue" id="ba-buf-val">1 (8.3 MB @ 1080p)</div></div>
          <div class="metric-box"><div class="metric-label">Your Display Target</div><div class="metric-value" id="ba-hz-val">—</div></div>
        </div>
      </div>
    </div>

    ${liveCodeDrawer('Lab 1B — Exact live VSync & tearing render loop', VSYNC_LIVE_SRC, 'js')}

    ${deepDive(
      'Wait: Why do browsers use a separate GPU Process instead of letting a tab talk to Metal/Vulkan directly?',
      `<p>Two reasons: <strong>Security</strong> and <strong>Stability</strong>. Graphics drivers have enormous C++ attack surfaces—isolating the GPU inside its own sandboxed OS process stops a malicious WebGL/WebGPU shader from crashing your whole laptop or reading another app's screen memory. Plus, one shared GPU Process can cleanly composite tiles from 30 different tabs onto the same monitor!</p>`
    )}

    ${quizHtml(
      'ba-q1',
      'Which of the following is actually built into the core JavaScript (ECMAScript) language itself?',
      [
        'document.querySelector()',
        'setTimeout()',
        'Promises, arrays, functions, and objects',
        'requestAnimationFrame()',
      ],
      2,
      'ECMAScript only defines the core language (variables, functions, objects, arrays, Promises). DOM, timers, fetch(), and rAF are all provided by the browser host environment via Web APIs.'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 1A: Multi-Process & Thread Deep Explorer ---
  const procs = [
    {
      id: 'browser',
      title: 'Browser Process',
      tag: '1 per app (Privileged)',
      color: '#1b4d6b',
      soft: '#e6eff4',
      privilege: 'UNSANDBOXED — full OS access (disk, windows, permissions, mic/camera prompts)',
      ipc: 'Acts as the central switchboard: launches Renderer/GPU/Network processes, validates navigation requests, forwards keyboard/mouse events from the OS straight to the active tab, and brokers sensitive APIs.',
      body: '<strong>The Boss Process (also called the Chrome/Parent Process):</strong> Owns everything <em>outside</em> the web page rectangle—the window frame, tab strip, address bar (omnibox), back/forward buttons, bookmarks, downloads manager, and permission popups. Because web pages never run JS here, even if 10 tabs hang or leak 4&nbsp;GB of RAM, the Browser Process stays snappy so you can hit the × button!',
      crash: 'Entire browser window closes immediately (next launch offers "Restore tabs").',
      threads: [
        {
          name: 'UI Thread',
          role: 'The native desktop GUI event loop',
          detail: 'Draws the browser chrome (tabs, URL bar, buttons, native menus), receives raw OS mouse/touch/key events, decides which tab owns the event, and sends it onward. Also handles omnibox autocomplete and permission dialogs.',
          analogy: 'Like the single Main Thread of a desktop app—except it ONLY runs the browser’s own UI, never a website’s JavaScript.',
          blocks: 'Must NEVER wait on disk reads, network requests, or slow tab JS—blocking it freezes the entire browser window ("Not Responding").',
          talksTo: 'OS Window Server, IO Thread (via non-blocking queues), GPU Process (for browser toolbar pixels).',
        },
        {
          name: 'IO Thread (IPC Hub)',
          role: 'Asynchronous Mojo message router',
          detail: 'Despite the confusing historical name, it does <strong>NOT</strong> read files from disk! Its job is purely routing fast IPC (Mojo) messages between this Browser Process and every Renderer, GPU, Network, and Utility process.',
          analogy: 'Like a post office sorting desk that grabs every envelope and drops it in the right inbox without ever opening slow parcels itself.',
          blocks: 'Any synchronous blocking call here delays <em>every tab’s</em> IPC messages simultaneously—so Chromium forbids file/disk I/O on it!',
          talksTo: 'UI Thread, Network Process, every Renderer’s IO Thread, GPU Process.',
        },
        {
          name: 'ThreadPool / Storage',
          role: 'Background disk, SQLite & profile workers',
          detail: 'A pool of OS worker threads that safely reads/writes cookies, browsing history (SQLite), bookmarks, saved passwords, IndexedDB metadata, download files, and Safe Browsing lists without touching the UI or IO threads.',
          analogy: 'Like firing off an async worker function with <code>await</code> for every slow disk operation so your main UI never stalls.',
          blocks: 'Slow HDDs, giant SQLite history databases, or antivirus file scanners can delay individual tasks inside the pool—but never the UI Thread.',
          talksTo: 'UI Thread (posts results back), OS Filesystem.',
        },
        {
          name: 'Broker / Security Gates',
          role: 'Enforces OS-level permission checks',
          detail: 'Validates high-risk requests coming from sandboxed tabs: file picker dialogs, USB/Bluetooth/Serial access, clipboard reads, and webcam/mic grants. Even if an attacker compromises a tab, they still have to pass this gate!',
          analogy: 'Like a backend API auth middleware sitting in front of every privileged OS resource.',
          blocks: 'Waits asynchronously on human clicks ("Allow / Block") without freezing any running threads.',
          talksTo: 'UI Thread (shows prompt), OS Permission APIs, Renderer IO Thread.',
        },
      ],
    },
    {
      id: 'renderer',
      title: 'Renderer Process',
      tag: '1 per site (Sandboxed)',
      color: '#1f6e5c',
      soft: '#e4f1ed',
      privilege: 'HEAVILY SANDBOXED — zero direct OS disk, raw sockets, or GPU driver access',
      ipc: 'Talks to the outside world exclusively over Mojo IPC to the Browser, Network, and GPU processes. Under <strong>Site Isolation</strong>, even a cross-site <code>&lt;iframe&gt;</code> (e.g. a YouTube embed inside a blog) runs in its own separate Renderer Process!',
      body: '<strong>Where Your Web App Actually Lives:</strong> Houses the HTML parser, CSS engine, Blink/Gecko/WebKit layout &amp; paint engine, and the V8/SpiderMonkey/JSC JavaScript engine. One runaway <code>while(true){}</code> loop or malicious exploit is trapped inside this apartment—neighbor tabs stay untouched!',
      crash: 'Only that tab (or iframe) shows "Aw, Snap!" — every other tab keeps running.',
      threads: [
        {
          name: 'Main Thread',
          role: 'Runs JS + Event Loop + DOM + Layout + Paint',
          detail: 'The famous single thread inside every tab! Executes your JavaScript (via V8), drains Microtasks/Tasks, runs HTML &amp; CSS parsers, builds the DOM &amp; CSSOM trees, calculates <strong>Style</strong> &amp; <strong>Layout</strong> geometry, and records vector <strong>Display Lists</strong> during Paint.',
          analogy: 'Literally the single thread where all your JS functions, <code>Promise.then()</code>, <code>click</code> handlers, and <code>rAF</code> callbacks live.',
          blocks: 'Any slow JS loop, giant JSON parse, forced reflow (reading <code>offsetHeight</code> after writing styles), or GC pause stalls <em>everything</em> on this thread.',
          talksTo: 'Compositor Thread (commits Display Lists), IO Thread (for network/input), Web Workers (<code>postMessage</code>).',
        },
        {
          name: 'Compositor Thread (cc)',
          role: 'Independent scrolling, pinch-zoom & CSS animations',
          detail: 'Keeps its own thread-safe snapshot of the page’s <strong>Transform, Scroll, Clip, and Effect trees</strong> plus finished GPU tiles. When you scroll with a trackpad or run a CSS <code>transform</code> / <code>opacity</code> animation, this thread updates the matrix and draws a new frame <em>even if the Main Thread is 100% frozen!</em>',
          analogy: 'Imagine a camera operator sliding around over a printed poster—moving the camera takes zero effort from the artist still sketching the next poster.',
          blocks: 'Non-passive <code>wheel</code>/<code>touchstart</code> listeners (forces it to wait for JS in case you call <code>e.preventDefault()</code>!) or heavy tile uploads.',
          talksTo: 'Main Thread (receives Commits &amp; triggers <code>BeginMainFrame</code>), Raster Worker Pool, GPU Viz Thread.',
        },
        {
          name: 'Raster Worker Pool',
          role: 'Turns vector Display Lists into pixel tiles',
          detail: 'A team of background threads (often 2–8 depending on CPU cores) running <strong>Skia</strong>. Takes tall pages sliced into <code>256×256</code> or <code>512×512</code> tiles, sorts visible tiles first, and converts vector draw commands (<code>drawRect</code>, text glyphs, gradients, blur shadows) into RGBA bitmap textures (or GPU command buffers via Ganesh/Graphite).',
          analogy: 'Like multiple photo printers simultaneously printing square pieces of a giant wall mural—visible center pieces first.',
          blocks: 'Heavy CSS filters (<code>blur(40px)</code>), giant unoptimized SVGs, or ultra-fast scrolling faster than workers finish (causes brief white <em>checkerboarding</em>!).',
          talksTo: 'Compositor Thread (receives tile jobs &amp; reports finished textures), GPU Process (uploads tile textures).',
        },
        {
          name: 'Renderer IO Thread',
          role: 'Fast inbox between this tab & other processes',
          detail: 'Receives raw keyboard/touch events from the Browser Process and finished <code>fetch()</code> chunks from the Network Process. Gives priority scroll/touch events straight to the <strong>Compositor Thread</strong> immediately without waiting in line behind heavy JavaScript!',
          analogy: 'Like a receptionist who routes urgent packages straight to the right desk without waiting for the CEO to finish a meeting.',
          blocks: 'Kept completely non-blocking—never executes website JavaScript.',
          talksTo: 'Browser IO Thread, Network Process, Main Thread, Compositor Thread.',
        },
        {
          name: 'Web Workers (Optional)',
          role: 'Extra JS threads spawned by your app',
          detail: 'Created when your code calls <code>new Worker(...)</code>. Each gets its own isolated V8 heap, Event Loop, and OS CPU core—with <strong>zero DOM access</strong>. Ideal for heavy parsing, physics, image/video encoding, WASM/Rust crunching, or OPFS SQLite! (Deep dive in Ch 06.)',
          analogy: 'Hiring a second chef in a separate room who only talks to you by passing notes (<code>postMessage</code>) or writing to a shared whiteboard (<code>SharedArrayBuffer</code>).',
          blocks: 'Only blocks itself—your Main Thread stays 60–120&nbsp;Hz even if a Worker burns 100% CPU for 5 seconds!',
          talksTo: 'Main Thread or other Workers via <code>MessagePort</code> / <code>SharedArrayBuffer</code>.',
        },
        {
          name: 'AudioWorklet Thread',
          role: 'Real-time OS-priority sound synthesis',
          detail: 'Dedicated high-priority thread woken up by your sound card clock every <strong>128 samples (~2.67&nbsp;ms @ 48&nbsp;kHz)</strong>. Runs custom DSP JavaScript/WASM with strict no-allocation rules so audio never crackles or pops. (Deep dive in Ch 13.)',
          analogy: 'A drummer locked to a quartz metronome—if they miss even one beat, your ears immediately hear a glitch.',
          blocks: 'Garbage collection, locks, or heavy math inside <code>process()</code> causes instant audible buffer underruns (pops/clicks).',
          talksTo: 'Main Thread (parameter messages / <code>AudioParam</code>), Audio Service utility process.',
        },
      ],
    },
    {
      id: 'gpu',
      title: 'GPU Process',
      tag: '1 shared (Driver Sandbox)',
      color: '#b84a27',
      soft: '#f7eae4',
      privilege: 'SEMI-SANDBOXED — sole process allowed to call OS graphics drivers (Metal / D3D12 / Vulkan)',
      ipc: 'Receives finished <code>CompositorFrame</code> DrawQuads from <em>every</em> visible tab + Browser UI chrome, plus serialized WebGL/WebGPU commands written into shared-memory ring buffers. Validates every command before touching the real GPU driver!',
      body: '<strong>The Hardware Pixel Assembler:</strong> Graphics drivers are huge, complex C++ codebases with frequent security bugs. Putting all GPU calls inside <em>one</em> isolated process means (1) a malicious WebGL shader can’t exploit the OS or peek into another tab’s VRAM, and (2) the GPU smoothly blends pixels from 30 tabs, videos, and the browser toolbar into one single monitor frame!',
      crash: 'Screen flashes black briefly (~0.5–1 s) while the browser automatically restarts the GPU Process and restores textures.',
      threads: [
        {
          name: 'GPU Main / Cmd Buffer',
          role: 'Translates & executes WebGL/WebGPU/Skia commands',
          detail: 'Reads batches of graphics commands pushed by Renderer tabs into shared-memory ring buffers, strictly validates sizes/bounds/shaders (preventing out-of-bounds GPU reads), and translates them via <strong>ANGLE / Dawn</strong> into native Metal, Direct3D&nbsp;12, or Vulkan calls.',
          analogy: 'Like a security-checked compiler/translator sitting between JS draw calls and the actual graphics card silicon.',
          blocks: 'Giant shader compilations, massive texture uploads, or submitting thousands of tiny WebGL draw calls per frame.',
          talksTo: 'GPU hardware driver, Viz Display Compositor, Renderer Processes (via shared memory).',
        },
        {
          name: 'Viz Display Compositor',
          role: 'Merges all tabs + toolbar into 1 screen buffer',
          detail: 'Runs at the monitor’s VSync heartbeat. Collects DrawQuads from the active tab, cross-site iframes, DevTools panel, picture-in-picture video, and the Browser UI toolbar, composites them into the hidden <strong>Back Buffer</strong>, and schedules the atomic VSync swap!',
          analogy: 'Like a live TV director switching and layering video feeds from multiple studios onto one broadcast output.',
          blocks: 'Slow full-screen <code>backdrop-filter: blur()</code> stacks, excessive overlapping compositor layers, or stalled video textures.',
          talksTo: 'Every tab’s Compositor Thread, Browser UI, OS Display/Swapchain.',
        },
        {
          name: 'Video Decode / Encode',
          role: 'Hardware H.264 / VP9 / AV1 acceleration',
          detail: 'Feeds compressed video bytes straight into dedicated silicon chips on your GPU (Apple VideoToolbox, NVIDIA NVDEC, Intel QuickSync, VAAPI). Outputs zero-copy GPU <code>VideoFrame</code> textures directly for WebCodecs &amp; <code>&lt;video&gt;</code> so 4K60 barely touches your CPU! (Ch 14.)',
          analogy: 'A specialized hardware VCR bolted onto your GPU so the main CPU doesn’t have to do millions of math ops per video frame.',
          blocks: 'Forgetting to call <code>frame.close()</code> in WebCodecs pins hardware surfaces and stalls the decoder pool!',
          talksTo: 'Renderer/WebCodecs, Viz Display Compositor (zero-copy texture sharing).',
        },
        {
          name: 'Watchdog Thread',
          role: 'Kills hung GPU shaders before OS freezes',
          detail: 'A tiny supervisor thread that pings the GPU Main thread periodically. If an infinite loop inside a WebGL/WebGPU fragment shader locks up the graphics chip for ~10–15 seconds, the Watchdog intentionally crashes the GPU Process so the Browser can reset it cleanly.',
          analogy: 'Like an automatic circuit breaker that trips one room before your whole house loses power.',
          blocks: 'Never does heavy work—only monitors heartbeats.',
          talksTo: 'GPU Main Thread, Browser Process (reports reset/context lost → triggers <code>webglcontextlost</code> event in JS!).',
        },
      ],
    },
    {
      id: 'network',
      title: 'Network Process',
      tag: '1 shared (Socket Sandbox)',
      color: '#9a6510',
      soft: '#f6efe0',
      privilege: 'RESTRICTED — owns network sockets & HTTP cache, no tab JS, limited disk access',
      ipc: 'Renderer tabs have zero access to raw TCP/UDP sockets. Every <code>fetch()</code>, <code>&lt;img&gt;</code>, <code>&lt;script&gt;</code>, WebSocket, and WebTransport request travels via Mojo IPC here first, where cookies, CORS, and HSTS are enforced before bytes ever flow back!',
      body: '<strong>All Bytes On The Wire:</strong> Centralizing networking in one process lets all tabs reuse pooled HTTP/2 &amp; HTTP/3 connections, share DNS caches, enforce strict browser security headers, and keep TLS private keys &amp; HttpOnly cookies completely out of tab memory (protecting them from Spectre attacks!).',
      crash: 'Restarts automatically within a second; in-flight fetches fail or retry transparently.',
      threads: [
        {
          name: 'Socket Event Loop',
          role: 'Non-blocking epoll/kqueue/IOCP multiplexer',
          detail: 'Handles hundreds of simultaneous TCP and QUIC/UDP sockets on <strong>one super-fast OS thread</strong> using async kernel notifications—zero thread-per-connection overhead! Runs DNS state machines, HTTP/2 &amp; HTTP/3 framing, congestion control, and WebSocket Ping/Pong replies.',
          analogy: 'Like Node.js’s event loop, tuned in C++ solely to pump network packets at gigabit speeds.',
          blocks: 'Never touches disk or slow parsing—must return immediately to keep packet ACKs flowing.',
          talksTo: 'OS Kernel TCP/UDP stack, Disk Cache Thread Pool, Renderer IO Threads.',
        },
        {
          name: 'Disk Cache Thread Pool',
          role: 'Reads/writes cached assets & HTTP validation',
          detail: 'Persists images, CSS, JS, fonts, and WASM blobs inside the HTTP disk cache, evaluates <code>Cache-Control</code> / <code>ETag</code> / <code>stale-while-revalidate</code> headers, and evicts old entries asynchronously so live sockets never wait on SSD/HDD latency.',
          analogy: 'Like a local warehouse clerk checking if an item is already on the shelf before placing a shipping order.',
          blocks: 'Huge fragmented cache directories or slow spinning drives (only delays that one request, not other sockets!).',
          talksTo: 'Socket Event Loop, OS Filesystem.',
        },
        {
          name: 'TLS / Crypto Workers',
          role: 'TLS 1.3 handshakes & certificate verification',
          detail: 'Performs public-key cryptography and X.509 certificate chain validation (checking expiration, hostname, Certificate Transparency logs) off the hot socket loop so a spike of new HTTPS connections never stalls active video/WebSocket streams.',
          analogy: 'Like dedicated ID-check desks at an airport so security screening doesn’t block travelers already inside.',
          blocks: 'Slow OS certificate revocation checks (OCSP/CRL) or hundreds of simultaneous cold TLS handshakes.',
          talksTo: 'Socket Event Loop, OS Trust Store.',
        },
        {
          name: 'Security & Cookie Gate',
          role: 'Enforces CORS, CORP, SameSite & HSTS',
          detail: 'Before forwarding any HTTP response back to a Renderer Process, checks <code>SameSite</code> cookies, <code>Access-Control-Allow-Origin</code> (CORS), <code>Cross-Origin-Resource-Policy</code> (CORP), and <strong>CORB/ORB</strong> (prevents cross-origin secrets from ever entering a tab’s RAM where Spectre could sniff them!).',
          analogy: 'Like a border customs checkpoint inside the browser itself—unauthorized bytes get stopped before entering the tab apartment.',
          blocks: 'Fast in-memory rule checks; rarely waits except during async cookie store lookup.',
          talksTo: 'Browser Process cookie store, Socket Event Loop, Renderer IO Thread.',
        },
      ],
    },
    {
      id: 'utility',
      title: 'Utility Processes',
      tag: 'Spawned as needed',
      color: '#7a64a6',
      soft: '#efeaf6',
      privilege: 'TIGHTEST SANDBOX — minimal single-purpose throwaway processes',
      ipc: 'Browser Process spawns these on demand for risky or specialized jobs (audio mixing, parsing untrusted files, extensions, camera capture), communicating strictly over narrow Mojo interfaces.',
      body: '<strong>Specialized Micro-Services:</strong> Instead of stuffing every risky parser or hardware driver into the privileged Browser Process, modern browsers spin up tiny single-job sandboxed processes. If a weird corrupted PNG or buggy extension crashes, nothing else even blinks!',
      crash: 'Only that isolated feature restarts (e.g. audio resets briefly, or one extension reloads).',
      threads: [
        {
          name: 'Audio Service',
          role: 'OS audio hardware mixer',
          detail: 'Pulls mixed audio streams from all tabs and feeds them into CoreAudio (macOS), WASAPI (Windows), or PipeWire/PulseAudio (Linux) at ultra-low latency with OS real-time thread priority. Also powers acoustic echo cancellation for video calls.',
          analogy: 'Like a hardware DJ mixing desk combining sound from every tab before sending one signal to your speakers.',
          blocks: 'System CPU starvation or audio device switches (e.g. unplugging Bluetooth headphones).',
          talksTo: 'Renderer AudioWorklet Threads, OS Audio Driver.',
        },
        {
          name: 'Data Decoder',
          role: 'Throwaway sandbox for untrusted bytes',
          detail: 'Safely parses complex formats like untrusted JSON manifests, XML, ZIP archives, or image headers inside a locked-down process with zero network or file access. If a crafted file hits a memory bug, the sandbox stops it cold.',
          analogy: 'Opening suspicious mail inside a glass glovebox instead of on your bare desk.',
          blocks: 'Isolated per parse job—dies right after finishing.',
          talksTo: 'Browser Process IO Thread (receives raw bytes, returns clean parsed data).',
        },
        {
          name: 'Extension Host',
          role: 'Runs installed browser extensions',
          detail: 'Isolates extension background Service Workers and scripts away from your actual web pages so a buggy or compromised ad-blocker cannot crash tabs or corrupt your app’s JS heap.',
          analogy: 'Putting plugin apps in their own separate guest rooms with keycards limited to their declared permissions.',
          blocks: 'Heavy content-script injection on every navigation (still touches target tab Main Thread if misused!).',
          talksTo: 'Browser Process (permissioned APIs), targeted Renderer Tabs.',
        },
        {
          name: 'Video Capture Service',
          role: 'Camera & screen-share frame broker',
          detail: 'Reads raw webcam or screen-capture frames from the OS safely, enforces the OS green/red recording privacy light, and shares frames via zero-copy memory to tabs granted <code>getUserMedia()</code> / <code>getDisplayMedia()</code> permission.',
          analogy: 'A security guard holding the camera lens and handing copies only to approved tabs.',
          blocks: 'OS camera driver warm-up or slow format conversion.',
          talksTo: 'OS Camera API, Browser permission UI, Renderer WebRTC/Canvas.',
        },
      ],
    },
  ];

  let activeProc = 'renderer';
  let activeThreadIdx = 0;
  const grid = container.querySelector('#ba-proc-grid');
  const detail = container.querySelector('#ba-proc-detail');

  function renderProcs() {
    grid.innerHTML = procs
      .map((p) => {
        const sel = p.id === activeProc;
        return `<button type="button" data-proc="${p.id}" style="text-align:left;padding:0.72rem 0.85rem;border-radius:6px;border:2px solid ${sel ? p.color : 'var(--border)'};background:${sel ? p.soft : 'var(--bg-page)'};color:${sel ? '#181715' : 'var(--ink-primary)'};cursor:pointer">
          <div style="font-family:var(--font-mono);font-size:0.62rem;color:${p.color};font-weight:700;text-transform:uppercase">${p.tag}</div>
          <div style="font-family:var(--font-serif);font-size:1.02rem;font-weight:600;margin-top:0.12rem">${p.title}</div>
          <div style="font-family:var(--font-mono);font-size:0.65rem;color:${sel ? '#4a463f' : 'var(--ink-muted)'};margin-top:0.18rem">${p.threads.length} key threads</div>
        </button>`;
      })
      .join('');
    grid.querySelectorAll('[data-proc]').forEach((b) => {
      b.addEventListener('click', () => {
        activeProc = b.dataset.proc;
        activeThreadIdx = 0;
        renderProcs();
      });
    });

    const p = procs.find((x) => x.id === activeProc);
    if (activeThreadIdx >= p.threads.length) activeThreadIdx = 0;
    const th = p.threads[activeThreadIdx];

    const threadButtons = p.threads
      .map((t, i) => {
        const sel = i === activeThreadIdx;
        return `<button type="button" data-th="${i}" style="text-align:left;padding:0.42rem 0.7rem;border-radius:5px;border:1px solid ${sel ? '#6eafd2' : '#2f343d'};background:${sel ? 'rgba(110,175,210,0.18)' : '#1a1d22'};color:${sel ? '#f2efe9' : '#b9b3a7'};font-family:var(--font-mono);font-size:0.73rem;font-weight:${sel ? '600' : '400'};cursor:pointer">${t.name}</button>`;
      })
      .join('');

    detail.innerHTML = `
      <div style="margin-bottom:0.55rem">${p.body}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:0.5rem 1rem;font-family:var(--font-mono);font-size:0.73rem;color:#b9b3a7;padding:0.6rem 0.75rem;background:#1a1d22;border:1px solid #2b2f36;border-radius:6px;margin:0.75rem 0">
        <div><strong style="color:#52ba9f">Privilege:</strong> ${p.privilege}</div>
        <div><strong style="color:#e0724c">If it crashes:</strong> ${p.crash}</div>
      </div>
      <div style="font-size:0.81rem;color:#b9b3a7;margin-bottom:0.9rem"><strong style="color:#e0b45c">IPC / Communication:</strong> ${p.ipc}</div>

      <div style="border-top:1px solid #2b2f36;padding-top:0.8rem">
        <div style="font-family:var(--font-mono);font-size:0.68rem;text-transform:uppercase;letter-spacing:0.08em;color:#9b9589;margin-bottom:0.48rem">Threads inside ${p.title} — click to inspect:</div>
        <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.75rem">${threadButtons}</div>
        <div style="padding:0.85rem 0.95rem;background:#16191e;border:1px solid #303640;border-left:3px solid #6eafd2;border-radius:6px">
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.4rem">
            <strong style="font-family:var(--font-mono);font-size:0.88rem;color:#6eafd2">${th.name}</strong>
            <span style="font-family:var(--font-mono);font-size:0.7rem;color:#9b9589">${th.role}</span>
          </div>
          <div style="font-size:0.84rem;color:#ece8df;margin-bottom:0.55rem">${th.detail}</div>
          <div style="display:grid;gap:0.32rem;font-size:0.79rem;color:#b9b3a7">
            <div><strong style="color:#52ba9f">JS-Only Analogy:</strong> ${th.analogy}</div>
            <div><strong style="color:#e0724c">What Blocks It:</strong> ${th.blocks}</div>
            <div><strong style="color:#e0b45c">Talks To:</strong> ${th.talksTo}</div>
          </div>
        </div>
      </div>
    `;

    detail.querySelectorAll('[data-th]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeThreadIdx = Number(btn.dataset.th);
        renderProcs();
      });
    });
  }
  renderProcs();

  // --- Lab 1B: VSync & Tearing Simulator ---
  const canvas = container.querySelector('#ba-vsync-canvas');
  let mode = 'single';
  let barX = 120;
  let lastT = performance.now();
  let alive = true;
  let rafId = 0;

  container.querySelector('#ba-hz-val').textContent = `${getTargetHz()} Hz`;

  container.querySelectorAll('#ba-vsync-mode .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#ba-vsync-mode .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      const tEl = container.querySelector('#ba-tear-val');
      const lEl = container.querySelector('#ba-lag-val');
      const bEl = container.querySelector('#ba-buf-val');
      if (mode === 'single') {
        tEl.textContent = 'YES (mid-scan swap)'; tEl.className = 'metric-value warn';
        lEl.textContent = '0 frames (fastest)'; lEl.className = 'metric-value teal';
        bEl.textContent = '1 (8.3 MB @ 1080p)';
      } else if (mode === 'double') {
        tEl.textContent = 'NO (atomic flip)'; tEl.className = 'metric-value teal';
        lEl.textContent = '~1 frame (8–16 ms)'; lEl.className = 'metric-value ochre';
        bEl.textContent = '2 (16.6 MB @ 1080p)';
      } else {
        tEl.textContent = 'NO (atomic flip)'; tEl.className = 'metric-value teal';
        lEl.textContent = '~2 frames (16–33 ms)'; lEl.className = 'metric-value warn';
        bEl.textContent = '3 (24.9 MB @ 1080p)';
      }
    });
  });

  function drawFrame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - lastT) * 0.001);
    lastT = now;

    const { ctx, w, h } = fitCanvas(canvas, 760, 190);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    // Subtle scanline grid representing monitor rows
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 12) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const speed = 260;
    barX = (barX + speed * dt) % (w + 60);

    if (mode === 'single') {
      const tearY = 50 + Math.sin(now * 0.0025) * 40 + 40;
      const oldX = (barX - 38 + w + 60) % (w + 60);
      ctx.fillStyle = '#e6eff4';
      ctx.fillRect(oldX - 30, 0, 56, tearY);
      ctx.fillStyle = '#6eafd2';
      ctx.fillRect(barX - 30, tearY, 56, h - tearY);
      ctx.strokeStyle = '#e0724c';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(0, tearY); ctx.lineTo(w, tearY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#e0724c';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText('← TEAR LINE (monitor scanned mid-write!)', 14, Math.max(16, tearY - 8));
    } else {
      if (mode === 'triple') {
        const ghostX = (barX - 36 + w + 60) % (w + 60);
        ctx.fillStyle = 'rgba(224, 180, 92, 0.32)';
        ctx.fillRect(ghostX - 30, 0, 56, h);
      }
      ctx.fillStyle = '#52ba9f';
      ctx.fillRect(barX - 30, 0, 56, h);
      ctx.fillStyle = '#9bc99b';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText(mode === 'double' ? 'ATOMIC VSYNC SWAP — ZERO TEARING' : 'TRIPLE BUFFERED — +1 QUEUED FRAME (gold = earlier input)', 14, 22);
    }

    // Simulated scan beam indicator at right edge
    const scanY = ((now * 0.22) % h);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(w - 6, 0, 6, h);
    ctx.fillStyle = '#e0b45c';
    ctx.fillRect(w - 10, scanY - 3, 10, 6);

    rafId = requestAnimationFrame(drawFrame);
  }
  rafId = requestAnimationFrame(drawFrame);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
