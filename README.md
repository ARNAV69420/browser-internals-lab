# The Browser Internals Handbook

An interactive, first-principles engineering handbook teaching the low-level engines inside modern browsers and GPU-first software—built with zero UI frameworks (pure Vite + ES Modules + Vanilla CSS) and real runnable labs.

## Handbook Chapters & Interactive Labs

| Ch | Topic | Live Labs Included |
|---:|---|---|
| **01** | **WebAssembly & Linear Memory** | Starts from basics (stack machines, typing), real 1,743-byte `.wasm` framebuffer renderer (Mandelbrot, Plasma, Wave Tank), WASM vs. JS benchmark, hex dissector, memory probe, **plus real Rust → WASM crate (`rust-wasm/`)** |
| **02** | **Canvas 2D & Pixel Pipelines** | 2D affine matrix & multiplication order studio, winding rules (`nonzero` vs `evenodd`), Porter-Duff blend modes, live 3×3 `ImageData` convolution studio |
| **03** | **WebGL, GPU Pipelines & GLSL** | Live editable WebGL fragment shader lab (3D raymarched SDFs, warped fBM, Voronoi, caustics), draggable barycentric rasterizer, 3D MVP matrix visualizer |
| **04** | **Web Workers & Concurrency** | Main-thread freeze vs. real multi-worker OS thread pool, Structured Clone vs. Transferable latency benchmark, race condition vs. `Atomics.add()` simulator |
| **05** | **Web Audio API & Real-Time DSP** | Live Biquad filter synthesizer with real-time oscilloscope & FFT spectrum, interactive Nyquist sampling & aliasing visualizer |
| **06** | **Event Loop & Frame Pipeline** | Step-by-step Call Stack / Microtask / rAF / Task Queue stepper, live 120-element compositor vs. layout vs. forced synchronous reflow arena |
| **07** | **Procedural Noise & Spatial Math** | First-principles lattice noise, multi-octave fBM heightfield with domain warping, Marching Squares contour isolines, 1D octave slice, and biome/ridge recipes |
| **08** | **GPU-Accelerated UI & GPUI** | Zed’s GPUI hybrid 3-phase frame pipeline, Rust `Render` trait example, live SDF rounded-card/border/shadow shader lab, and Glyph Atlas draw-call batching visualizer |
| **09** | **WebGPU & Compute Shaders** | Command buffers & WGSL vs. WebGL, interactive workgroup dispatch tiling visualizer, live parallel flow-field particle simulation, and WebLLM context |
| **10** | **Local-First Sync & CRDTs** | Offline sync laws, interactive two-peer PN-Counter CRDT merge sandbox vs. naive Last-Write-Wins, and OPFS / IndexedDB storage overview |
| **11** | **WebSockets, SSE & WebTransport** | RFC 6455 binary frame encoder (FIN, Opcode, XOR mask), SSE/WebRTC/QUIC comparison, and live TCP vs. QUIC head-of-line blocking simulator |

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
