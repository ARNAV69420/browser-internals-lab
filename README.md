# The Browser Internals Handbook

**[Live Handbook →](https://arnav69420.github.io/browser-internals-lab/)**

An interactive, first-principles **22-chapter engineering handbook** built with zero UI frameworks (Vite + ES Modules + Vanilla CSS). Assumes you **only know JavaScript** and nothing about browsers—then takes you all the way from OS processes, RenderingNG, and monitor VSync through WebAssembly, WebGL/WebGPU, audio/video DSP, local AI, OPFS, Site Isolation, CRDTs, and HTTP/3.

## Highlights
- **22 Chronological Chapters & 45+ Interactive Labs**, each honestly badged **`REAL API`** (running real hardware WebGL, WebAssembly, Workers, Web Audio, Storage, CSS layout, or JS benchmarks) or **`SIMULATION`**.
- **Exact Unminified Live Source Code (`</> LIVE SOURCE`)** on every single page, automatically extracted per chapter at build time and lazy-loaded on click with a 1-click Copy button.
- **Code-Split Fast Startup:** Eager metadata shell + per-chapter dynamic `import()` chunks + lazy search & live-source chunks.
- **Inline Hover / Tap Glossary:** 49 plain-English definitions linked directly back to their home chapter.
- **Full-Text Search (`⌘K` / `Ctrl+K` / `/`):** Instant client-side search across titles, headings, prose, and code.
- **Local Annotations & Comments:** Select any text inside a chapter to highlight, tag, comment, remove, and export as **Markdown** or **JSON** (`localStorage`).
- **Dark Mode, Mobile & Touch-Drag Ready, Adaptive 120 Hz / 60 Hz, Progress Reset, and Printable Cheat Sheet.**

## Curriculum (22 Chapters)

| Ch | Topic | Highlights & Labs |
|---:|---|---|
| **01** | **What Is a Browser? (JS → Screen)** | Interactive 5-process / 22-thread explorer with **highlighting browser SVG map**, IPC/Mojo, VSync tearing simulator |
| **02** | **The Event Loop & Queues** | 2-puzzle Call Stack / Microtask / `async-await` / rAF / Task stepper, live blocking vs. yielded frame-time monitor |
| **03** | **Anatomy of a Rendered Frame** | Unified 5-swimlane Event Loop + Frame Pipeline SVG with **22 hover/tap node popups**, exact handoff table, `256×256` tile rasterizer, 120-box Reflow arena |
| **04** | **DOM, CSS Layout & Compositor** | Engine comparison table, HTML5 tokenization, **16-slot Counting Bloom filter**, Cascade/`@layer` duel, real `flow-root`/Flex/`fixed` trap lab, VRAM calculator |
| **05** | **RenderingNG Architecture** | Full **12-stage dual-thread pipeline**, Site Isolation & Viz threads, **Local Frame Tree Fragments**, Sync Tokens & **4 multi-tab end-to-end traces** |
| **06** | **JS Engine Internals (V8, JIT & GC)** | Hidden Class / Inline Cache transition visualizer, live 8M-lookup mono vs. mega benchmark, pointer compression, Orinoco GC |
| **07** | **Web Workers & Concurrency** | Real multi-worker OS thread pool, Clone vs. Transferable benchmark, `Atomics`, cache lines & false sharing |
| **08** | **WebAssembly, WAT & Rust** | Real 1,743-byte `.wasm` renderer, hex dissector, full WAT guide + stack stepper, SIMD, WASI, `rust-wasm/` crate |
| **09** | **Canvas 2D & Pixel Pipelines** | Affine matrix studio, winding rules, Porter-Duff modes, 3×3 `ImageData` convolution, linear light & color picking |
| **10** | **WebGL, GPU Pipelines & GLSL** | Live editable GLSL shaders, draggable barycentric rasterizer, 3D MVP cube, 2×2 quads, TBDR & PBR |
| **11** | **WebGPU & Compute Shaders** | Workgroup dispatch tiling visualizer, flow-field particle simulation, shared memory barriers & `drawIndirect` |
| **12** | **GPU-Accelerated UI & GPUI** | Zed's hybrid 3-phase frame, live SDF rounded-card/shadow shader, glyph atlas batching, HarfBuzz & Ropes |
| **13** | **Procedural Noise & Spatial Math** | Quintic lattice noise, fBM heightfield, domain warping, Marching Squares, PCG hashes, Curl Noise & erosion |
| **14** | **Web Audio API & Real-Time DSP** | Live Biquad synth + oscilloscope + FFT, Nyquist aliasing visualizer, `AudioWorklet`, PolyBLEP & LUFS |
| **15** | **WebCodecs & Media Pipelines** | Live 4:4:4 / 4:2:2 / 4:2:0 chroma subsampling canvas, I/P/B GOP seeking scrubber, zero-copy `VideoFrame` |
| **16** | **In-Browser AI: WebGPU & WebNN** | Live INT8/INT4/INT2/1-bit quantization error visualizer, LLM VRAM & KV-cache calculator, NPU graph runtimes |
| **17** | **Browser Storage & OPFS** | Live `navigator.storage` telemetry, `localStorage`/`IndexedDB` benchmark, LevelDB vs. SQLite, BFCache, Web Locks & OPFS VFS |
| **18** | **Security, Isolation & COOP/COEP** | COOP/COEP/CORP header matrix, CORS preflight inspector, **clickable Site Isolation / CORB / CSRF boundary SVG**, SameSite & WebAuthn |
| **19** | **Local-First Sync & CRDTs** | Two-peer PN-Counter sandbox vs. LWW, YATA/RGA tie-breaking, RLE compaction, state-vector delta sync |
| **20** | **Networking: DNS, TLS & HTTP/3** | HTTP/1.1 vs. H2 vs. H3 waterfall simulator with packet loss, **clickable DNS + TLS 1.3 handshake SVG**, CUBIC vs. BBR & DoH |
| **21** | **WebSockets, SSE & WebTransport** | RFC 6455 binary frame encoder, TCP vs. QUIC HOL simulator, Slow Start, `TCP_NODELAY`, binary `DataView` framing |
| **22** | **Capstone: Collaborative Canvas** | End-to-end action tracer, **Production Symptom Debugger**, printable Browser Numbers cheat sheet & reading list |

## Local Development & Verification

```bash
npm install
npm run dev      # builds renderer.wasm + split live sources + starts Vite
npm run build    # production build (code-split per chapter)
npm run verify   # validates 01–22 order, HTML balance, glossary, WASM & entry budget
npm run preview
```

## Hosting

- **GitHub Pages (Live):** `.github/workflows/deploy.yml` runs `npm run build && npm run verify` and deploys `dist/` on every push to `main`.
- **Vercel Ready:** `vercel.json` preconfigures `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` so `SharedArrayBuffer` works out of the box.
