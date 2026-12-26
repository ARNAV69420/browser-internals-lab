# Rust → WebAssembly Companion Crate

This folder contains the real, idiomatic **Rust** version of the Chapter 01 framebuffer renderer (`render_mandelbrot` and `render_plasma`).

## Build to `.wasm`

```bash
rustup target add wasm32-unknown-unknown
cargo build --target wasm32-unknown-unknown --release
```

This outputs:
`target/wasm32-unknown-unknown/release/browser_internals_wasm.wasm`

## Load from JavaScript (No Bundler Required)

```js
const { instance } = await WebAssembly.instantiateStreaming(
  fetch('./browser_internals_wasm.wasm')
);

const { memory, framebuffer_ptr, render_mandelbrot } = instance.exports;
render_mandelbrot(480, 300, -0.58, 0.0, 1.0, 140, 0);

const ptr = framebuffer_ptr();
const pixels = new Uint8ClampedArray(memory.buffer, ptr, 480 * 300 * 4);
ctx.putImageData(new ImageData(pixels, 480, 300), 0, 0);
```

## Scaling Up with `wasm-bindgen` & `wasm-pack`

For real apps that pass strings, structs, DOM references, or JS promises, install `wasm-pack` and annotate exported Rust functions with `#[wasm_bindgen]`:

```bash
cargo install wasm-pack
wasm-pack build --target web --release
```
