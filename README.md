# The Browser Internals Handbook

An interactive, first-principles engineering handbook teaching the low-level engines inside modern browsers and GPU-first software—built with zero UI frameworks (pure Vite + ES Modules + Vanilla CSS) and real runnable labs.

## Handbook Chapters & Interactive Labs

| Ch | Topic | Live Labs & Highlights |
|---:|---|---|
| **01** | **Event Loop & Frame Pipeline** | Call Stack / Microtask / rAF / Task Queue stepper, live 120-element compositor vs. layout vs. forced reflow arena, INP/CLS |
| **02** | **Web Workers & Concurrency** | Main-thread freeze vs. real multi-worker OS thread pool, Clone vs. Transferable benchmark, `Atomics.add()`, lock-free SPSC ring buffer |
| **03** | **WebAssembly, WAT & Rust** | Real 1,743-byte `.wasm` renderer, hex dissector, **full WAT guide + interactive stack stepper**, Rust companion crate (`rust-wasm/`) |
| **04** | **Canvas 2D & Pixel Pipelines** | 2D affine matrix studio, winding rules, Porter-Duff blend modes, live 3×3 `ImageData` convolution, `OffscreenCanvas` |
| **05** | **WebGL, GPU Pipelines & GLSL** | Live editable GLSL shader lab (3D raymarched SDFs, warped fBM, Voronoi, caustics), draggable barycentric rasterizer, 3D MVP cube |
| **06** | **WebGPU & Compute Shaders** | Command buffers & WGSL vs. WebGL, interactive workgroup dispatch tiling visualizer, live parallel flow-field particle simulation |
| **07** | **GPU-Accelerated UI & GPUI** | Zed’s GPUI hybrid 3-phase frame, Rust `Render` trait example, live SDF rounded-card/shadow shader lab, Glyph Atlas batching |
| **08** | **Procedural Noise & Spatial Math** | Quintic lattice noise, fBM heightfield with domain warping, Marching Squares contours, 1D octave slice, biome/ridge recipes |
| **09** | **Web Audio API & Real-Time DSP** | Live Biquad filter synth with oscilloscope & FFT spectrum, Nyquist sampling & aliasing visualizer, `AudioWorklet` |
| **10** | **Browser Storage & OPFS** | Cookies, `localStorage`, `sessionStorage`, Cache API, `IndexedDB`, **OPFS**, live quota telemetry & API benchmark, decision finder |
| **11** | **Local-First Sync & CRDTs** | Offline merge laws, two-peer PN-Counter CRDT sandbox vs. naive Last-Write-Wins, vector clocks & delta CRDTs |
| **12** | **WebSockets, SSE & WebTransport** | RFC 6455 binary frame encoder, SSE/WebRTC/QUIC comparison, live TCP vs. QUIC head-of-line blocking simulator |

Features **Dark Mode** (persisted via `localStorage`, respecting `prefers-color-scheme`), **Reset Progress** (two-click confirmation clearing `bil_visited_chapters` & `bil_quizzes`), full **mobile responsiveness**, and **touch-drag canvases**.

## Local Development

```bash
npm install
npm run dev
```

Build production bundle (automatically compiles & validates `public/wasm/renderer.wasm` via Node's V8 WebAssembly engine):

```bash
npm run build
npm run preview
```

## WebAssembly: Hand-Assembled (`scripts/`) vs. Real Rust (`rust-wasm/`)

- **`scripts/build-wasm.mjs`** encodes a tiny, V8-validated `.wasm` binary directly from opcodes & LEB128 encoders with zero toolchain overhead so CI builds in <1 second and Chapter 01 can inspect every real byte.
- **`rust-wasm/`** contains the real, idiomatic **Rust** companion crate (`Cargo.toml` + `src/lib.rs`, unit-tested via `rustc --test`) showing how production web apps compile Rust to WebAssembly via `cargo build --target wasm32-unknown-unknown --release` or `wasm-pack`.

## Hosting

### GitHub Pages (Configured)
This repository ships with `.github/workflows/deploy.yml` and `base: './'` in `vite.config.js`. Every push to `main` automatically builds and deploys `dist/` to GitHub Pages.

### Vercel (One-Click Ready)
Import this repository in Vercel—`vercel.json` is preconfigured with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers so `SharedArrayBuffer` works out of the box.
