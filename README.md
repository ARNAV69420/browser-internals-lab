# Browser Internals Lab

An interactive, visually rich technical monograph teaching the low-level engines inside modern web browsers—built with zero UI frameworks (pure Vite + ES Modules + Vanilla CSS) and real runnable labs.

## Curriculum & Interactive Labs

| Ch | Topic | Live Labs Included |
|---:|---|---|
| **01** | **WebAssembly & Linear Memory** | Real 1,743-byte hand-assembled `.wasm` framebuffer renderer (Mandelbrot, Plasma, Wave Tank), WASM vs. JS benchmark, interactive hex section dissector, live byte-level memory probe |
| **02** | **Canvas 2D & Pixel Pipelines** | 2D affine matrix & multiplication order studio, winding rules (`nonzero` vs `evenodd`), Porter-Duff blend modes, live 3×3 `ImageData` convolution studio |
| **03** | **WebGL, GPU Pipelines & GLSL** | Live editable WebGL fragment shader lab (3D raymarched SDFs, warped fBM, Voronoi, caustics), draggable barycentric rasterizer, 3D MVP matrix visualizer |
| **04** | **Web Workers & Concurrency** | Main-thread freeze vs. real multi-worker OS thread pool, Structured Clone vs. Transferable latency benchmark, race condition vs. `Atomics.add()` simulator |
| **05** | **Web Audio API & Real-Time DSP** | Live Biquad filter synthesizer with real-time oscilloscope & FFT spectrum, interactive Nyquist sampling & aliasing visualizer |
| **06** | **Event Loop & Frame Pipeline** | Step-by-step Call Stack / Microtask / rAF / Task Queue stepper, live 120-element compositor vs. layout vs. forced synchronous reflow arena |
| **07** | **Procedural Noise & Spatial Math** | Multi-octave fBM heightfield with domain warping, Marching Squares contour isolines, and 1D octave decomposition slice |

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

## Hand-Assembled WebAssembly (`scripts/build-wasm.mjs`)

Instead of requiring Emscripten or Rust, `scripts/build-wasm.mjs` encodes a genuine, V8-validated WebAssembly binary (`public/wasm/renderer.wasm`) directly from typed opcodes and LEB128 encoders, recording exact byte offsets for every section so Chapter 01 can dissect the live running module byte-for-byte.

## Hosting

### GitHub Pages (Configured)
This repository ships with `.github/workflows/deploy.yml` and `base: './'` in `vite.config.js`. Every push to `main` automatically builds and deploys `dist/` to GitHub Pages.

### Vercel (One-Click Ready)
Import this repository in Vercel—`vercel.json` is preconfigured with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers so `SharedArrayBuffer` works out of the box.
