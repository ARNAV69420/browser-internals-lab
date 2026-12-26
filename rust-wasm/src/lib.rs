//! Real Rust -> WebAssembly framebuffer renderer (zero external crates).
//!
//! Compile to .wasm with:
//!   rustup target add wasm32-unknown-unknown
//!   cargo build --target wasm32-unknown-unknown --release
//!
//! Output binary:
//!   target/wasm32-unknown-unknown/release/browser_internals_wasm.wasm
//!
//! Because we write into a static `FRAMEBUFFER`, JavaScript can read the exact
//! pixels directly out of `instance.exports.memory.buffer` using the pointer
//! returned by `framebuffer_ptr()` — zero copying per frame!

#![allow(static_mut_refs)]

use core::f64::consts::PI;

// Maximum supported canvas size (480 x 300 RGBA = 576,000 bytes < 10 WASM pages)
pub const MAX_WIDTH: usize = 480;
pub const MAX_HEIGHT: usize = 300;
const BUF_LEN: usize = MAX_WIDTH * MAX_HEIGHT;

// Contiguous ABGR pixel buffer stored inside WASM linear memory.
// Single-threaded WASM has no data races across JS calls.
static mut FRAMEBUFFER: [u32; BUF_LEN] = [0; BUF_LEN];

/// Returns the byte offset (pointer) of FRAMEBUFFER inside linear memory.
#[no_mangle]
pub extern "C" fn framebuffer_ptr() -> *const u32 {
    unsafe { FRAMEBUFFER.as_ptr() }
}

/// Fast wrapped polynomial sin(x) (matches the Chapter 01 renderer).
#[inline]
fn fast_sin(x: f64) -> f64 {
    let two_pi = 2.0 * PI;
    let wrapped = x - ((x + PI) / two_pi).floor() * two_pi;
    let y = (4.0 / PI) * wrapped - (4.0 / (PI * PI)) * wrapped * wrapped.abs();
    0.225 * (y * y.abs() - y) + y
}

/// Packs (r, g, b, alpha=255) into a single little-endian u32 (0xAABBGGRR).
#[inline]
fn pack_abgr(r: f64, g: f64, b: f64) -> u32 {
    let clamp = |v: f64| -> u32 { v.clamp(0.0, 255.0) as u32 };
    0xFF00_0000 | (clamp(b) << 16) | (clamp(g) << 8) | clamp(r)
}

#[inline]
fn pack_palette(t: f64, palette: i32) -> u32 {
    let two_pi = 2.0 * PI;
    let (r, g, b) = match palette {
        0 => (
            118.0 + 112.0 * fast_sin(two_pi * (t + 0.62)),
            128.0 + 118.0 * fast_sin(two_pi * (t + 0.72)),
            142.0 + 108.0 * fast_sin(two_pi * (t + 0.85)),
        ),
        1 => (
            130.0 + 126.0 * fast_sin(two_pi * (t + 0.15)),
            92.0 + 98.0 * fast_sin(two_pi * (t + 0.02)),
            62.0 + 66.0 * fast_sin(two_pi * (t + 0.88)),
        ),
        _ => (
            122.0 + 110.0 * fast_sin(two_pi * (t + 0.72)),
            134.0 + 116.0 * fast_sin(two_pi * (t + 0.75)),
            128.0 + 112.0 * fast_sin(two_pi * (t + 0.78)),
        ),
    };
    pack_abgr(r, g, b)
}

/// Renders the Mandelbrot set directly into WASM linear memory.
#[no_mangle]
pub extern "C" fn render_mandelbrot(
    w: usize,
    h: usize,
    cx: f64,
    cy: f64,
    zoom: f64,
    max_iter: i32,
    palette: i32,
) {
    let width = w.min(MAX_WIDTH);
    let height = h.min(MAX_HEIGHT);
    let scale = 3.2 / (zoom * height as f64);
    let half_w = width as f64 * 0.5;
    let half_h = height as f64 * 0.5;

    let buf = unsafe { &mut FRAMEBUFFER[..width * height] };
    for y in 0..height {
        let ci = cy + (y as f64 - half_h) * scale;
        let row = y * width;
        for x in 0..width {
            let cr = cx + (x as f64 - half_w) * scale;
            let (mut zr, mut zi, mut zr2, mut zi2) = (0.0_f64, 0.0_f64, 0.0_f64, 0.0_f64);
            let mut iter = 0;

            while zr2 + zi2 <= 4.0 && iter < max_iter {
                zi = 2.0 * zr * zi + ci;
                zr = zr2 - zi2 + cr;
                zr2 = zr * zr;
                zi2 = zi * zi;
                iter += 1;
            }

            buf[row + x] = if iter == max_iter {
                0xFF18_1411
            } else {
                pack_palette(iter as f64 * 0.065, palette)
            };
        }
    }
}

/// Renders an animated interference plasma directly into WASM linear memory.
#[no_mangle]
pub extern "C" fn render_plasma(w: usize, h: usize, time: f64, freq: f64, palette: i32) {
    let width = w.min(MAX_WIDTH);
    let height = h.min(MAX_HEIGHT);
    let inv_h = 1.0 / height as f64;
    let half_aspect = (width as f64 * inv_h) * 0.5;

    let buf = unsafe { &mut FRAMEBUFFER[..width * height] };
    for y in 0..height {
        let ny = y as f64 * inv_h - 0.5;
        let row = y * width;
        for x in 0..width {
            let nx = x as f64 * inv_h - half_aspect;
            let v = (fast_sin(nx * freq + time)
                + fast_sin(ny * freq * 1.2 - time * 0.7)
                + fast_sin((nx + ny) * freq * 0.8 + time * 0.5)
                + fast_sin((nx * nx + ny * ny + 0.001).sqrt() * freq * 1.8 - time * 1.3))
                * 0.125
                + 0.5;
            buf[row + x] = pack_palette(v, palette);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn renders_nonzero_pixels() {
        render_mandelbrot(32, 32, -0.5, 0.0, 1.0, 48, 0);
        let px = unsafe { FRAMEBUFFER[0] };
        assert_eq!(px >> 24, 0xFF);
    }
}
