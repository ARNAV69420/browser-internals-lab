// Zero-dependency WebAssembly binary assembler & validator.
// Emits public/wasm/renderer.wasm and src/data/wasmMeta.js with exact section
// offsets and WAT disassembly so the browser UI can inspect every real byte.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// --- LEB128 & WASM primitive encoders ---
function uleb(value) {
  const out = [];
  let v = value >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
  return out;
}

function sleb(value) {
  const out = [];
  let v = value | 0;
  let more = true;
  while (more) {
    let byte = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (byte & 0x40) === 0) || (v === -1 && (byte & 0x40) !== 0)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    out.push(byte);
  }
  return out;
}

function f64Bytes(val) {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, val, true);
  return Array.from(new Uint8Array(buf));
}

function str(s) {
  const bytes = Array.from(Buffer.from(s, 'utf8'));
  return [...uleb(bytes.length), ...bytes];
}

function vec(items) {
  return [...uleb(items.length), ...items.flat()];
}

function section(id, payload) {
  return [id, ...uleb(payload.length), ...payload];
}

// --- Value types ---
const T = {
  i32: 0x7f,
  f64: 0x7c,
  void: 0x40,
};

// --- Opcodes ---
const OP = {
  block: 0x02,
  loop: 0x03,
  if: 0x04,
  else: 0x05,
  end: 0x0b,
  br: 0x0c,
  br_if: 0x0d,
  call: 0x10,
  local_get: 0x20,
  local_set: 0x21,
  local_tee: 0x22,
  i32_store: 0x36,
  i32_const: 0x41,
  f64_const: 0x44,
  i32_eqz: 0x45,
  i32_eq: 0x46,
  i32_lt_s: 0x48,
  i32_lt_u: 0x49,
  i32_gt_s: 0x4a,
  i32_ge_s: 0x4e,
  f64_lt: 0x63,
  f64_gt: 0x64,
  i32_add: 0x6a,
  i32_sub: 0x6b,
  i32_mul: 0x6c,
  i32_and: 0x71,
  i32_or: 0x72,
  i32_shl: 0x74,
  f64_abs: 0x99,
  f64_floor: 0x9c,
  f64_sqrt: 0x9f,
  f64_add: 0xa0,
  f64_sub: 0xa1,
  f64_mul: 0xa2,
  f64_div: 0xa3,
  i32_trunc_f64_s: 0xaa,
  f64_convert_i32_s: 0xb7,
  f64_convert_i32_u: 0xb8,
};

const localGet = (i) => [OP.local_get, ...uleb(i)];
const localSet = (i) => [OP.local_set, ...uleb(i)];
const localTee = (i) => [OP.local_tee, ...uleb(i)];
const i32Const = (n) => [OP.i32_const, ...sleb(n)];
const f64Const = (x) => [OP.f64_const, ...f64Bytes(x)];
const callFn = (i) => [OP.call, ...uleb(i)];
const br = (d) => [OP.br, ...uleb(d)];
const brIf = (d) => [OP.br_if, ...uleb(d)];
const i32Store = (align = 2, offset = 0) => [OP.i32_store, ...uleb(align), ...uleb(offset)];

function encodeFunc(localGroups, bodyBytes) {
  const localsEnc = vec(localGroups.map(([count, type]) => [...uleb(count), type]));
  const full = [...localsEnc, ...bodyBytes, OP.end];
  return [...uleb(full.length), ...full];
}

// Helper: clamp f64 in [0, 255] -> i32
function clampToU8(valLocal) {
  return [
    ...localGet(valLocal),
    ...f64Const(0),
    OP.f64_lt,
    OP.if, T.i32,
      ...i32Const(0),
    OP.else,
      ...localGet(valLocal),
      ...f64Const(255),
      OP.f64_gt,
      OP.if, T.i32,
        ...i32Const(255),
      OP.else,
        ...localGet(valLocal),
        OP.i32_trunc_f64_s,
      OP.end,
    OP.end,
  ];
}

// Helper: pack r, g, b (0..255 i32 locals) into ABGR little-endian u32 (alpha=255)
function packABGR(rL, gL, bL) {
  return [
    ...i32Const(0xff000000 | 0),
    ...localGet(bL), ...i32Const(16), OP.i32_shl, OP.i32_or,
    ...localGet(gL), ...i32Const(8), OP.i32_shl, OP.i32_or,
    ...localGet(rL), OP.i32_or,
  ];
}

// =========================================================================
// Function 0: fastSin(x: f64) -> f64
// Wraps x into [-PI, PI] and applies refined parabolic sine approximation
// (max error < 0.001, zero JS calls, pure hardware f64).
// =========================================================================
const TWO_PI = Math.PI * 2;
const INV_TWO_PI = 1 / TWO_PI;
const fastSinBody = [
  // wrapped = x - floor((x + PI) / (2*PI)) * (2*PI)
  ...localGet(0),
  ...localGet(0),
  ...f64Const(Math.PI),
  OP.f64_add,
  ...f64Const(INV_TWO_PI),
  OP.f64_mul,
  OP.f64_floor,
  ...f64Const(TWO_PI),
  OP.f64_mul,
  OP.f64_sub,
  ...localSet(0),

  // y = 4/pi * x - 4/pi^2 * x * |x|
  ...f64Const(4 / Math.PI),
  ...localGet(0),
  OP.f64_mul,
  ...f64Const(4 / (Math.PI * Math.PI)),
  ...localGet(0),
  OP.f64_mul,
  ...localGet(0),
  OP.f64_abs,
  OP.f64_mul,
  OP.f64_sub,
  ...localTee(1),

  // y = 0.225 * (y * |y| - y) + y
  ...localGet(1),
  OP.f64_abs,
  OP.f64_mul,
  ...localGet(1),
  OP.f64_sub,
  ...f64Const(0.225),
  OP.f64_mul,
  ...localGet(1),
  OP.f64_add,
];

// =========================================================================
// Function 1: packPalette(t: f64, palette: i32) -> i32 (ABGR)
// Palettes: 0 = Prussian Blueprint, 1 = Vermilion Ink, 2 = Botanical Teal
// Locals:
//   0: t (f64 param)
//   1: palette (i32 param)
//   2: rf (f64), 3: gf (f64), 4: bf (f64)
//   5: ri (i32), 6: gi (i32), 7: bi (i32)
// =========================================================================
function channelCos(tLocal, shift, phase, amp, offset) {
  // offset + amp * sin(6.28318 * (t + phase))
  return [
    ...f64Const(offset),
    ...f64Const(amp),
    ...localGet(tLocal),
    ...f64Const(phase + shift),
    OP.f64_add,
    ...f64Const(TWO_PI),
    OP.f64_mul,
    ...callFn(0),
    OP.f64_mul,
    OP.f64_add,
  ];
}

const packPaletteBody = [
  ...localGet(1),
  ...i32Const(0),
  OP.i32_eq,
  OP.if, T.void,
    // Palette 0: Deep Prussian Blueprint -> Ivory
    ...channelCos(0, 0.0, 0.62, 112, 118), ...localSet(2),
    ...channelCos(0, 0.0, 0.72, 118, 128), ...localSet(3),
    ...channelCos(0, 0.0, 0.85, 108, 142), ...localSet(4),
  OP.else,
    ...localGet(1),
    ...i32Const(1),
    OP.i32_eq,
    OP.if, T.void,
      // Palette 1: Charcoal -> Terracotta -> Warm Gold
      ...channelCos(0, 0.0, 0.15, 126, 130), ...localSet(2),
      ...channelCos(0, 0.0, 0.02, 98, 92),   ...localSet(3),
      ...channelCos(0, 0.0, 0.88, 66, 62),   ...localSet(4),
    OP.else,
      // Palette 2: Viridian Monochrome / Slate
      ...channelCos(0, 0.0, 0.72, 110, 122), ...localSet(2),
      ...channelCos(0, 0.0, 0.75, 116, 134), ...localSet(3),
      ...channelCos(0, 0.0, 0.78, 112, 128), ...localSet(4),
    OP.end,
  OP.end,
  ...clampToU8(2), ...localSet(5),
  ...clampToU8(3), ...localSet(6),
  ...clampToU8(4), ...localSet(7),
  ...packABGR(5, 6, 7),
];

// =========================================================================
// Function 2: renderMandelbrot(w:i32, h:i32, cx:f64, cy:f64, zoom:f64, maxIter:i32, palette:i32)
// Writes RGBA pixels directly to linear memory offset 0.
// Params:
//   0: w (i32), 1: h (i32), 2: cx (f64), 3: cy (f64), 4: zoom (f64), 5: maxIter (i32), 6: palette (i32)
// Locals (i32): 7: x, 8: y, 9: iter, 10: ptr, 11: color
// Locals (f64): 12: zr, 13: zi, 14: zr2, 15: zi2, 16: cr, 17: ci, 18: scale, 19: halfW, 20: halfH, 21: t
// =========================================================================
const mandelbrotBody = [
  // scale = 3.2 / (zoom * h)
  ...f64Const(3.2),
  ...localGet(4),
  ...localGet(1),
  OP.f64_convert_i32_s,
  OP.f64_mul,
  OP.f64_div,
  ...localSet(18),

  ...localGet(0), OP.f64_convert_i32_s, ...f64Const(0.5), OP.f64_mul, ...localSet(19),
  ...localGet(1), OP.f64_convert_i32_s, ...f64Const(0.5), OP.f64_mul, ...localSet(20),

  ...i32Const(0), ...localSet(10), // ptr = 0
  ...i32Const(0), ...localSet(8),  // y = 0

  OP.block, T.void,
  OP.loop, T.void,
    ...localGet(8), ...localGet(1), OP.i32_ge_s, ...brIf(1),

    // ci = cy + (y - halfH) * scale
    ...localGet(3),
    ...localGet(8), OP.f64_convert_i32_s, ...localGet(20), OP.f64_sub,
    ...localGet(18), OP.f64_mul,
    OP.f64_add,
    ...localSet(17),

    ...i32Const(0), ...localSet(7), // x = 0
    OP.block, T.void,
    OP.loop, T.void,
      ...localGet(7), ...localGet(0), OP.i32_ge_s, ...brIf(1),

      // cr = cx + (x - halfW) * scale
      ...localGet(2),
      ...localGet(7), OP.f64_convert_i32_s, ...localGet(19), OP.f64_sub,
      ...localGet(18), OP.f64_mul,
      OP.f64_add,
      ...localSet(16),

      ...f64Const(0), ...localSet(12), // zr = 0
      ...f64Const(0), ...localSet(13), // zi = 0
      ...f64Const(0), ...localSet(14), // zr2 = 0
      ...f64Const(0), ...localSet(15), // zi2 = 0
      ...i32Const(0), ...localSet(9),  // iter = 0

      // Inner escape-time loop: while (zr2 + zi2 <= 4.0 && iter < maxIter)
      OP.block, T.void,
      OP.loop, T.void,
        ...localGet(14), ...localGet(15), OP.f64_add, ...f64Const(4.0), OP.f64_gt, ...brIf(1),
        ...localGet(9), ...localGet(5), OP.i32_ge_s, ...brIf(1),

        // zi = 2 * zr * zi + ci
        ...localGet(12), ...localGet(13), OP.f64_mul, ...f64Const(2.0), OP.f64_mul, ...localGet(17), OP.f64_add,
        ...localSet(13),
        // zr = zr2 - zi2 + cr
        ...localGet(14), ...localGet(15), OP.f64_sub, ...localGet(16), OP.f64_add,
        ...localSet(12),

        // zr2 = zr*zr, zi2 = zi*zi
        ...localGet(12), ...localGet(12), OP.f64_mul, ...localSet(14),
        ...localGet(13), ...localGet(13), OP.f64_mul, ...localSet(15),

        // iter++
        ...localGet(9), ...i32Const(1), OP.i32_add, ...localSet(9),
        ...br(0),
      OP.end,
      OP.end,

      // Choose color
      ...localGet(9), ...localGet(5), OP.i32_eq,
      OP.if, T.i32,
        // Inside set: deep optical matte charcoal (#111418 -> ABGR 0xff181411)
        ...i32Const(0xff181411 | 0),
      OP.else,
        // Smooth fractional normalization
        ...localGet(9), OP.f64_convert_i32_s,
        ...f64Const(0.065),
        OP.f64_mul,
        ...localGet(6),
        ...callFn(1),
      OP.end,
      ...localSet(11),

      // memory[ptr] = color; ptr += 4
      ...localGet(10), ...localGet(11), ...i32Store(2, 0),
      ...localGet(10), ...i32Const(4), OP.i32_add, ...localSet(10),

      // x++
      ...localGet(7), ...i32Const(1), OP.i32_add, ...localSet(7),
      ...br(0),
    OP.end,
    OP.end,

    // y++
    ...localGet(8), ...i32Const(1), OP.i32_add, ...localSet(8),
    ...br(0),
  OP.end,
  OP.end,
];

// =========================================================================
// Function 3: renderPlasma(w:i32, h:i32, time:f64, freq:f64, palette:i32)
// Pure WASM trigonometric interference plasma.
// Params: 0:w, 1:h, 2:time, 3:freq, 4:palette
// Locals (i32): 5:x, 6:y, 7:ptr
// Locals (f64): 8:nx, 9:ny, 10:v, 11:invH, 12:cx, 13:cy
// =========================================================================
const plasmaBody = [
  ...f64Const(1.0), ...localGet(1), OP.f64_convert_i32_s, OP.f64_div, ...localSet(11),
  ...i32Const(0), ...localSet(7),
  ...i32Const(0), ...localSet(6),

  OP.block, T.void,
  OP.loop, T.void,
    ...localGet(6), ...localGet(1), OP.i32_ge_s, ...brIf(1),
    ...localGet(6), OP.f64_convert_i32_s, ...localGet(11), OP.f64_mul, ...f64Const(0.5), OP.f64_sub, ...localSet(9),

    ...i32Const(0), ...localSet(5),
    OP.block, T.void,
    OP.loop, T.void,
      ...localGet(5), ...localGet(0), OP.i32_ge_s, ...brIf(1),
      ...localGet(5), OP.f64_convert_i32_s, ...localGet(11), OP.f64_mul,
      ...localGet(0), OP.f64_convert_i32_s, ...localGet(11), OP.f64_mul, ...f64Const(0.5), OP.f64_mul, OP.f64_sub,
      ...localSet(8),

      // v = sin(nx*freq + time) + sin(ny*freq*1.2 - time*0.7)
      //   + sin((nx + ny)*freq*0.8 + time*0.5)
      //   + sin(sqrt(nx*nx + ny*ny + 0.001)*freq*1.8 - time*1.3)
      ...localGet(8), ...localGet(3), OP.f64_mul, ...localGet(2), OP.f64_add, ...callFn(0),
      ...localGet(9), ...localGet(3), OP.f64_mul, ...f64Const(1.2), OP.f64_mul, ...localGet(2), ...f64Const(0.7), OP.f64_mul, OP.f64_sub, ...callFn(0),
      OP.f64_add,
      ...localGet(8), ...localGet(9), OP.f64_add, ...localGet(3), OP.f64_mul, ...f64Const(0.8), OP.f64_mul, ...localGet(2), ...f64Const(0.5), OP.f64_mul, OP.f64_add, ...callFn(0),
      OP.f64_add,
      ...localGet(8), ...localGet(8), OP.f64_mul, ...localGet(9), ...localGet(9), OP.f64_mul, OP.f64_add, ...f64Const(0.001), OP.f64_add, OP.f64_sqrt,
      ...localGet(3), OP.f64_mul, ...f64Const(1.8), OP.f64_mul, ...localGet(2), ...f64Const(1.3), OP.f64_mul, OP.f64_sub, ...callFn(0),
      OP.f64_add,
      ...f64Const(0.125), OP.f64_mul, ...f64Const(0.5), OP.f64_add,
      ...localSet(10),

      ...localGet(7),
      ...localGet(10),
      ...localGet(4),
      ...callFn(1),
      ...i32Store(2, 0),

      ...localGet(7), ...i32Const(4), OP.i32_add, ...localSet(7),
      ...localGet(5), ...i32Const(1), OP.i32_add, ...localSet(5),
      ...br(0),
    OP.end,
    OP.end,

    ...localGet(6), ...i32Const(1), OP.i32_add, ...localSet(6),
    ...br(0),
  OP.end,
  OP.end,
];

// =========================================================================
// Function 4: renderWaves(w:i32, h:i32, time:f64, freq:f64, palette:i32)
// Dual-source physics ripple tank / double-slit wave interference.
// Params: 0:w, 1:h, 2:time, 3:freq, 4:palette
// Locals (i32): 5:x, 6:y, 7:ptr
// Locals (f64): 8:nx, 9:ny, 10:d1, 11:d2, 12:invH, 13:s1x, 14:s2x
// =========================================================================
const wavesBody = [
  ...f64Const(1.0), ...localGet(1), OP.f64_convert_i32_s, OP.f64_div, ...localSet(12),
  // Orbiting coherent sources
  ...localGet(2), ...f64Const(0.45), OP.f64_mul, ...callFn(0), ...f64Const(0.28), OP.f64_mul, ...localSet(13),
  ...localGet(13), ...f64Const(-1.0), OP.f64_mul, ...localSet(14),
  ...i32Const(0), ...localSet(7),
  ...i32Const(0), ...localSet(6),

  OP.block, T.void,
  OP.loop, T.void,
    ...localGet(6), ...localGet(1), OP.i32_ge_s, ...brIf(1),
    ...localGet(6), OP.f64_convert_i32_s, ...localGet(12), OP.f64_mul, ...f64Const(0.5), OP.f64_sub, ...localSet(9),

    ...i32Const(0), ...localSet(5),
    OP.block, T.void,
    OP.loop, T.void,
      ...localGet(5), ...localGet(0), OP.i32_ge_s, ...brIf(1),
      ...localGet(5), OP.f64_convert_i32_s, ...localGet(12), OP.f64_mul,
      ...localGet(0), OP.f64_convert_i32_s, ...localGet(12), OP.f64_mul, ...f64Const(0.5), OP.f64_mul, OP.f64_sub,
      ...localSet(8),

      // d1 = sqrt((nx - s1x)^2 + (ny - 0.14)^2)
      ...localGet(8), ...localGet(13), OP.f64_sub, ...localGet(8), ...localGet(13), OP.f64_sub, OP.f64_mul,
      ...localGet(9), ...f64Const(0.14), OP.f64_sub, ...localGet(9), ...f64Const(0.14), OP.f64_sub, OP.f64_mul,
      OP.f64_add, OP.f64_sqrt, ...localSet(10),

      // d2 = sqrt((nx - s2x)^2 + (ny + 0.14)^2)
      ...localGet(8), ...localGet(14), OP.f64_sub, ...localGet(8), ...localGet(14), OP.f64_sub, OP.f64_mul,
      ...localGet(9), ...f64Const(0.14), OP.f64_add, ...localGet(9), ...f64Const(0.14), OP.f64_add, OP.f64_mul,
      OP.f64_add, OP.f64_sqrt, ...localSet(11),

      // t = 0.5 + 0.25 * (sin(d1*freq*4 - time*3.2) + sin(d2*freq*4 - time*3.2)) * (1/(1+d1*1.4))
      ...localGet(7),
      ...localGet(10), ...localGet(3), OP.f64_mul, ...f64Const(4.2), OP.f64_mul, ...localGet(2), ...f64Const(3.2), OP.f64_mul, OP.f64_sub, ...callFn(0),
      ...localGet(11), ...localGet(3), OP.f64_mul, ...f64Const(4.2), OP.f64_mul, ...localGet(2), ...f64Const(3.2), OP.f64_mul, OP.f64_sub, ...callFn(0),
      OP.f64_add,
      ...f64Const(0.22), OP.f64_mul,
      ...f64Const(0.5), OP.f64_add,
      ...localGet(4),
      ...callFn(1),
      ...i32Store(2, 0),

      ...localGet(7), ...i32Const(4), OP.i32_add, ...localSet(7),
      ...localGet(5), ...i32Const(1), OP.i32_add, ...localSet(5),
      ...br(0),
    OP.end,
    OP.end,

    ...localGet(6), ...i32Const(1), OP.i32_add, ...localSet(6),
    ...br(0),
  OP.end,
  OP.end,
];

// =========================================================================
// Assemble module & record exact section byte ranges for the Binary Inspector
// =========================================================================
const typeSectionPayload = vec([
  // 0: (f64) -> f64   (fastSin)
  [0x60, 1, T.f64, 1, T.f64],
  // 1: (f64, i32) -> i32  (packPalette)
  [0x60, 2, T.f64, T.i32, 1, T.i32],
  // 2: (i32, i32, f64, f64, f64, i32, i32) -> void  (renderMandelbrot)
  [0x60, 7, T.i32, T.i32, T.f64, T.f64, T.f64, T.i32, T.i32, 0],
  // 3: (i32, i32, f64, f64, i32) -> void  (renderPlasma / renderWaves)
  [0x60, 5, T.i32, T.i32, T.f64, T.f64, T.i32, 0],
]);

const funcSectionPayload = vec([[0], [1], [2], [3], [3]]);

// Memory: 16 pages initial (1 MiB), 64 pages max (4 MiB)
const memorySectionPayload = vec([[0x01, ...uleb(16), ...uleb(64)]]);

const exportSectionPayload = vec([
  [...str('memory'), 0x02, ...uleb(0)],
  [...str('renderMandelbrot'), 0x00, ...uleb(2)],
  [...str('renderPlasma'), 0x00, ...uleb(3)],
  [...str('renderWaves'), 0x00, ...uleb(4)],
]);

const codeSectionPayload = vec([
  encodeFunc([[1, T.f64]], fastSinBody),
  encodeFunc([[3, T.f64], [3, T.i32]], packPaletteBody),
  encodeFunc([[5, T.i32], [10, T.f64]], mandelbrotBody),
  encodeFunc([[3, T.i32], [6, T.f64]], plasmaBody),
  encodeFunc([[3, T.i32], [7, T.f64]], wavesBody),
]);

const parts = [
  { id: 'magic', name: 'Magic Header', desc: 'Identifies binary as WebAssembly (\\0asm in ASCII)', bytes: [0x00, 0x61, 0x73, 0x6d] },
  { id: 'version', name: 'Version', desc: 'MVP binary specification version 1 (uint32 little-endian)', bytes: [0x01, 0x00, 0x00, 0x00] },
  { id: 'type', name: 'Type Section (0x01)', desc: 'Function signatures defining parameter and return types', bytes: section(1, typeSectionPayload) },
  { id: 'func', name: 'Function Section (0x03)', desc: 'Maps each defined function index to its Type index', bytes: section(3, funcSectionPayload) },
  { id: 'memory', name: 'Memory Section (0x05)', desc: 'Declares linear memory: 16 pages initial (1 MiB), 64 max (4 MiB)', bytes: section(5, memorySectionPayload) },
  { id: 'export', name: 'Export Section (0x07)', desc: 'Exposes memory and 3 renderer functions to JavaScript', bytes: section(7, exportSectionPayload) },
  { id: 'code', name: 'Code Section (0x0A)', desc: 'Compressed locals declarations + stack-machine opcodes for all 5 functions', bytes: section(10, codeSectionPayload) },
];

const sections = [];
const allBytes = [];
for (const part of parts) {
  const start = allBytes.length;
  allBytes.push(...part.bytes);
  sections.push({
    id: part.id,
    name: part.name,
    desc: part.desc,
    start,
    end: allBytes.length,
    length: part.bytes.length,
  });
}

const wasmBytes = new Uint8Array(allBytes);

// Validate with V8 WebAssembly engine!
if (!WebAssembly.validate(wasmBytes)) {
  throw new Error('Generated WebAssembly binary failed WebAssembly.validate()!');
}

// Smoke-test instantiation and pixel write
const { instance } = await WebAssembly.instantiate(wasmBytes);
instance.exports.renderMandelbrot(32, 32, -0.5, 0, 1.0, 48, 0);
instance.exports.renderPlasma(32, 32, 1.0, 8.0, 1);
instance.exports.renderWaves(32, 32, 1.0, 6.0, 2);

const samplePx = new Uint32Array(instance.exports.memory.buffer, 0, 4);
console.log(`✓ Validated renderer.wasm (${wasmBytes.length} bytes), sample ABGR pixels:`, Array.from(samplePx).map(v => '0x' + (v >>> 0).toString(16)));

// Write public/wasm/renderer.wasm
const wasmOutDir = path.join(rootDir, 'public', 'wasm');
fs.mkdirSync(wasmOutDir, { recursive: true });
fs.writeFileSync(path.join(wasmOutDir, 'renderer.wasm'), wasmBytes);

// Write src/data/wasmMeta.js (section map + base64 inline fallback + WAT view)
const dataOutDir = path.join(rootDir, 'src', 'data');
fs.mkdirSync(dataOutDir, { recursive: true });

const watSource = `(module
  ;; 16 pages (1 MiB) initial, 64 pages (4 MiB) max linear memory
  ;; RGBA framebuffer lives at byte offset 0..width*height*4
  (memory (export "memory") 16 64)

  ;; Helper: fast polynomial sin(x) using only native f64 ops
  (func $fastSin (param $x f64) (result f64)
    (local $y f64)
    ;; Wrap x into [-π, π]
    (local.set $x
      (f64.sub (local.get $x)
        (f64.mul (f64.floor (f64.mul (f64.add (local.get $x) (f64.const 3.14159265))
                                     (f64.const 0.15915494)))
                 (f64.const 6.28318530))))
    ;; Parabolic approximation + error refinement (< 0.001 max error)
    (local.set $y
      (f64.sub (f64.mul (f64.const 1.27323954) (local.get $x))
               (f64.mul (f64.mul (f64.const 0.40528473) (local.get $x))
                        (f64.abs (local.get $x)))))
    (f64.add
      (f64.mul (f64.const 0.225)
               (f64.sub (f64.mul (local.get $y) (f64.abs (local.get $y)))
                        (local.get $y)))
      (local.get $y)))

  ;; Helper: map scalar t -> packed little-endian ABGR u32 pixel
  (func $packPalette (param $t f64) (param $palette i32) (result i32) ...)

  ;; Exported Mandelbrot escape-time renderer (IEEE-754 f64 precision)
  (func (export "renderMandelbrot")
    (param $w i32) (param $h i32) (param $cx f64) (param $cy f64)
    (param $zoom f64) (param $maxIter i32) (param $palette i32)
    ;; For each (x, y) pixel:
    ;;   while (zr*zr + zi*zi <= 4.0 && iter < maxIter) { ... }
    ;;   i32.store align=2 offset=0 (ptr, abgrColor)
    ;;   ptr += 4
    ...)

  ;; Exported interference plasma renderer
  (func (export "renderPlasma")
    (param $w i32) (param $h i32) (param $time f64) (param $freq f64) (param $palette i32) ...)

  ;; Exported dual-source wave ripple renderer (uses hardware f64.sqrt)
  (func (export "renderWaves")
    (param $w i32) (param $h i32) (param $time f64) (param $freq f64) (param $palette i32) ...)
)`;

const metaContent = `// Auto-generated by scripts/build-wasm.mjs — do not edit manually.
export const WASM_SIZE = ${wasmBytes.length};
export const WASM_SECTIONS = ${JSON.stringify(sections, null, 2)};
export const WASM_WAT = ${JSON.stringify(watSource)};
export const WASM_BASE64 = ${JSON.stringify(Buffer.from(wasmBytes).toString('base64'))};
`;

fs.writeFileSync(path.join(dataOutDir, 'wasmMeta.js'), metaContent);
console.log(`✓ Wrote public/wasm/renderer.wasm & src/data/wasmMeta.js`);
