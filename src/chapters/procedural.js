import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'procedural',
  num: '12',
  title: 'Procedural Noise & Spatial Math',
  subtitle: 'fBM, domain warping & Marching Squares contours',
  cardDesc: 'Generate organic terrain maps using quintic Perlin/value noise, fractal Brownian motion, domain warping, and live Marching Squares topographic isolines.',
  readTime: '11 min read',
  labsCount: '2 Live Views',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 12</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">11 min read</span>
    </div>
    <h1 class="chapter-title">Procedural Noise &amp; Spatial Math</h1>
    <p class="chapter-lead">
      Pure <code>Math.random()</code> looks like television static because neighboring samples share zero correlation. Procedural worlds—clouds, mountains, marble, oceans—build coherent randomness by smoothly interpolating a lattice of pseudorandom gradients and layering multiple frequencies together.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>Why Ken Perlin's quintic fade curve <code>6t⁵ − 15t⁴ + 10t³</code> eliminates grid-boundary creases.</li>
        <li>How <strong>Fractal Brownian Motion (fBM)</strong> combines octaves via <em>lacunarity</em> and <em>persistence</em>.</li>
        <li>How <strong>domain warping</strong> <code>f(p + f(p))</code> folds noise back onto itself for fluid contours.</li>
        <li>Using <strong>Marching Squares</strong> to extract crisp vector elevation contours from any scalar field.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">12.0 Starting from Basics: Making Randomness Look Natural</h2>
      <p>
        If you pick a random brightness for every pixel using <code>Math.random()</code>, you get harsh TV static—neighboring pixels have zero relationship with each other. Real mountains, clouds, and coastlines have <strong>spatial coherence</strong>: if you are standing on a high mountain peak, taking one step east almost always keeps you high up!
      </p>
      <p>
        <strong>Value / Perlin Noise</strong> solves this in three easy steps:
      </p>
      <ol>
        <li>Lay down a coarse checkerboard grid and pick a deterministic random height (or slope vector) at each grid corner using a hash function of <code>(x, y, seed)</code>.</li>
        <li>For any pixel inside a square cell, smoothly blend between its 4 corner values using a gentle S-curve (<strong>Perlin's quintic fade</strong>) so you can't see boxy grid seams.</li>
        <li><strong>Layer multiple copies (Octaves):</strong> one blurry wave builds big continents; add a second wave at <em>2× frequency and ½ height</em> for hills; add a third at <em>4× frequency and ¼ height</em> for boulders and ridges! That sum is <strong>Fractal Brownian Motion (fBM)</strong>.</li>
      </ol>

      <h2 class="section-heading">12.1 Topographic fBM, Domain Warping &amp; Marching Squares</h2>
      <p>
        Slide <strong>Octaves</strong> from 1 to 6 and watch rolling hills sharpen into craggy ridges. Enable <strong>Domain Warp</strong> to distort the input coordinates using a second fBM field—immediately turning gentle bumps into swirling marble veins and ocean currents. Toggle <strong>Contour Isolines</strong> to overlay live <strong>Marching Squares</strong> elevation bands directly on top of the scalar heightfield.
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 12A · Interactive Heightfield Atlas</div>
          <div class="lab-title">fBM Terrain, Domain Warping &amp; Marching Squares</div>
        </div>
        <div style="display:flex;gap:0.45rem;align-items:center">
          <button class="btn btn-sm" id="pn-contour-btn">Contours: ON</button>
          <button class="btn btn-sm" id="pn-seed-btn">New Seed</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="pn-canvas" width="460" height="270"></canvas>
        </div>

        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>Octaves</span><span id="pn-oct-lbl">4</span></div>
            <input type="range" id="pn-oct" min="1" max="6" value="4" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Lacunarity (Freq×)</span><span id="pn-lac-lbl">2.05</span></div>
            <input type="range" id="pn-lac" min="1.4" max="3.0" step="0.05" value="2.05" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Persistence (Amp×)</span><span id="pn-per-lbl">0.50</span></div>
            <input type="range" id="pn-per" min="0.2" max="0.75" step="0.05" value="0.50" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Domain Warp</span><span id="pn-warp-lbl">0.45</span></div>
            <input type="range" id="pn-warp" min="0" max="1.6" step="0.05" value="0.45" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Palette</span><span>Heightmap</span></div>
            <select class="lab-select" id="pn-palette">
              <option value="atlas">Topographic Atlas</option>
              <option value="ink">Archival Blueprint</option>
              <option value="thermal">Volcanic Thermal</option>
              <option value="mono">Pure Elevation</option>
            </select>
          </div>
        </div>

        <div style="margin-top:1.1rem">
          <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--ink-muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.35rem">
            1D Cross-Section Slice (y = 50%) — Faint lines show individual octaves; solid line shows their fBM sum
          </div>
          <div class="lab-stage-light">
            <canvas id="pn-slice-canvas" width="680" height="125"></canvas>
          </div>
        </div>
      </div>
    </div>

    <div class="formula-block">
      <span>fade(t) = 6t⁵ − 15t⁴ + 10t³ &nbsp;&nbsp;|&nbsp;&nbsp; fBM(p) = ∑<sub>i=0</sub><sup>n−1</sup> pⁱ · noise(Lⁱ · p)</span>
      <span class="formula-note">p = persistence, L = lacunarity</span>
    </div>

    ${deepDive(
      'Why smoothstep(t) leaves subtle grid artifacts vs. Perlin’s quintic fade',
      `<p>Cubic Hermite interpolation (<code>3t² − 2t³</code>) has zero first derivative at <code>t = 0</code> and <code>t = 1</code>, so slopes connect smoothly—but its <strong>second derivative (curvature) jumps abruptly</strong> across every integer cell boundary! Ken Perlin replaced it with <code>6t⁵ − 15t⁴ + 10t³</code>, whose first <em>and</em> second derivatives are zero at both ends, making surface normals seamless even under shiny specular lighting.</p>`
    )}

    ${codeWell(
      'Fractal Brownian Motion (fBM) with domain warping',
      `function fbm(x, y, octaves, lacunarity, persistence) {
  let sum = 0, amp = 0.5, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    norm += amp;
    freq *= lacunarity;
    amp *= persistence;
  }
  return sum / norm;
}

// Feed noise output back into its own coordinates for organic flow!
const warp = fbm(x + 3.1, y + 1.7, octaves, lacunarity, persistence);
const height = fbm(x + warpStrength * warp, y + warpStrength * warp, octaves, lacunarity, persistence);`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">12.2 Noise Families &amp; Practical Procedural Recipes</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Algorithm</th>
              <th>Visual Character</th>
              <th>Common Use Case</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Value Noise</strong></td>
              <td>Soft cloudy blobs interpolated between corner heights</td>
              <td>Quick heightmaps, simple fog, UI textures</td>
            </tr>
            <tr>
              <td><strong>Perlin / Gradient</strong></td>
              <td>Interpolated corner slopes—fewer flat spots</td>
              <td>Clouds, wood grain, rolling hills</td>
            </tr>
            <tr>
              <td><strong>Simplex / OpenSimplex</strong></td>
              <td>Triangle/tetrahedron lattice—fewer axis artifacts &amp; faster in 3D/4D</td>
              <td>Volumetric clouds, caves, large open-world terrain</td>
            </tr>
            <tr>
              <td><strong>Worley / Voronoi</strong></td>
              <td>Distance to nearest random seed points</td>
              <td>Water caustics, cracked mud, stone cobbles, scales</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul>
        <li><strong>Ridged Mountains:</strong> Replace <code>n</code> with <code>1.0 − abs(n * 2.0 − 1.0)</code> to fold valleys sharply upward into knife-edge alpine peaks!</li>
        <li><strong>Marble Veins:</strong> Feed fBM into a sine wave: <code>0.5 + 0.5 * sin(x * 0.08 + 6.0 * fbm(x, y))</code>.</li>
        <li><strong>Biome Maps (Minecraft-style):</strong> Sample two independent fBM fields—one for <em>temperature</em> and one for <em>humidity</em>—and look up Desert, Forest, Tundra, or Swamp from a 2D table!</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading">12.3 True Gradient Noise, Surface Normals &amp; Seamless Tiling</h2>
      <p>
        While Value Noise assigns a random <em>height</em> to each grid corner, true <strong>Perlin Gradient Noise</strong> assigns a random unit <em>direction vector</em> <code>g</code> and computes the dot product <code>dot(g, p − corner)</code>. Because the dot product equals zero at every grid corner, gradients cross zero naturally—eliminating blocky "plateau" artifacts!
      </p>
      <div class="formula-block">
        <span>N = normalize(vec3(h(x−ε, y) − h(x+ε, y), 2ε, h(x, y−ε) − h(x, y+ε)))</span>
        <span class="formula-note">Central-difference surface normal for 3D terrain lighting</span>
      </div>
      <ul>
        <li><strong>Lit 3D Terrain from a 2D Heightmap:</strong> Compute the slope vector <code>N</code> above, then take <code>max(dot(N, sunDir), 0.0)</code> (Chapter 05!) to shade crisp sun-facing cliffs and cool shadow valleys—turning a flat grayscale heightmap into a relief map instantly!</li>
        <li><strong>Seamless Tileable Textures:</strong> To wrap noise around a texture edge without a visible seam, map 2D coordinates <code>(u, v)</code> onto <strong>two circles inside 4D space</strong>: <code>(cos 2πu, sin 2πu, cos 2πv, sin 2πv)</code> and sample 4D Simplex noise!</li>
        <li><strong>Blue Noise &amp; Poisson-Disc Sampling:</strong> White noise clumps randomly when placing trees or dithering gradients. <strong>Blue noise</strong> pushes samples evenly apart while staying organic—eliminating banding in 8-bit skies and unnatural forests.</li>
      </ul>
    </div>

    ${quizHtml(
      'noise-q1',
      'In Fractal Brownian Motion (fBM), what does increasing lacunarity from 2.0 to 3.0 do?',
      [
        'Each successive octave adds finer, higher-frequency detail faster',
        'Each successive octave has a larger overall height amplitude',
        'It converts the terrain from 2D into a 3D signed distance field',
        'It removes the need for a random seed',
      ],
      0,
      'Lacunarity controls the frequency multiplier per octave (typically ~2.0), while persistence controls the amplitude decay multiplier (typically ~0.5).'
    )}

    <div class="prose">
      <h2 class="section-heading">12.4 Integer Hashes, Divergence-Free Curl Noise &amp; Erosion</h2>
      <ul>
        <li><strong>Why <code>fract(sin(dot(...)) * 43758.5)</code> Breaks Across GPUs:</strong> Classic Shadertoy sine hashes produce visibly different patterns on Apple M-series vs. NVIDIA vs. Intel GPUs (and lose precision far from the origin!). In production shaders and procedural games, use a deterministic <strong>integer bit-mixing hash</strong> (like <strong>PCG / Wang / xxHash</strong>) operating on <code>u32</code> grid coordinates.</li>
        <li><strong>Curl Noise (Incompressible Swirls):</strong> If you push particles along raw noise vectors, they awkwardly clump into dark "sinks" and explode out of "sources". Taking the <strong>2D Curl</strong> <code>v = (∂N/∂y, −∂N/∂x)</code> guarantees <strong>zero divergence</strong> (<code>∇·v = 0</code>)—fluid, smoke, and magic dust flow cleanly around obstacles forever without clumping!</li>
        <li><strong>True Perlin Output Range:</strong> 2D gradient Perlin noise rarely hits <code>−1</code> or <code>+1</code>—its theoretical bounds are <code>[−√2/2, +√2/2] ≈ [−0.707, +0.707]</code> (and even narrower in 3D). Rescale or apply smooth contrast curves if your biomes seem overly concentrated near sea level.</li>
        <li><strong>Hydraulic Erosion (Beyond Pure fBM):</strong> Pure fBM always looks slightly "melted" and symmetric. Dropping 20,000 simulated rain droplets onto your heightmap—tracking velocity, sediment capacity, eroding steep slopes, and depositing silt in valleys—produces astonishingly realistic river deltas and sharp mountain ridges!</li>
      </ul>
    </div>

    ${codeWell(
      'Cross-GPU deterministic 32-bit PCG integer hash (zero sin() drift)',
      `function pcgHash(input) {
  let state = Math.imul(input >>> 0, 747796405) + 2891336453 >>> 0;
  let word = Math.imul(((state >>> ((state >>> 28) + 4)) ^ state) >>> 0, 277803737) >>> 0;
  return ((word >>> 22) ^ word) >>> 0; // uniform full-range uint32!
}
const hash01 = (ix, iy, seed = 0) =>
  pcgHash(pcgHash(ix ^ seed) ^ (iy + 0x9e3779b9)) / 4294967296;`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  const canvas = container.querySelector('#pn-canvas');
  const sliceCanvas = container.querySelector('#pn-slice-canvas');
  const W = 460, H = 270;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const field = new Float32Array(W * H);

  let seed = 42.19;
  let showContours = true;

  function hash2(ix, iy) {
    const h = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
    return h - Math.floor(h);
  }

  function fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = fade(x - ix), fy = fade(y - iy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  function fbm(x, y, oct, lac, per) {
    let sum = 0, amp = 0.5, freq = 1.0, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += amp * vnoise(x * freq, y * freq);
      norm += amp;
      freq *= lac;
      amp *= per;
    }
    return sum / norm;
  }

  function lerpCol(c1, c2, t) {
    const k = Math.max(0, Math.min(1, t));
    return [c1[0] + (c2[0] - c1[0]) * k, c1[1] + (c2[1] - c1[1]) * k, c1[2] + (c2[2] - c1[2]) * k];
  }

  function samplePalette(name, v) {
    if (name === 'mono') {
      const g = v * 255;
      return [g, g, g];
    }
    if (name === 'ink') {
      if (v < 0.45) return lerpCol([16, 36, 56], [28, 78, 108], v / 0.45);
      if (v < 0.72) return lerpCol([28, 78, 108], [134, 178, 196], (v - 0.45) / 0.27);
      return lerpCol([134, 178, 196], [244, 240, 232], (v - 0.72) / 0.28);
    }
    if (name === 'thermal') {
      if (v < 0.4) return lerpCol([18, 18, 22], [110, 40, 28], v / 0.4);
      if (v < 0.72) return lerpCol([110, 40, 28], [204, 102, 42], (v - 0.4) / 0.32);
      return lerpCol([204, 102, 42], [248, 222, 165], (v - 0.72) / 0.28);
    }
    // Topographic Atlas
    if (v < 0.38) return lerpCol([24, 58, 86], [56, 118, 146], v / 0.38);
    if (v < 0.46) return lerpCol([56, 118, 146], [202, 188, 150], (v - 0.38) / 0.08);
    if (v < 0.68) return lerpCol([84, 128, 92], [164, 168, 122], (v - 0.46) / 0.22);
    if (v < 0.84) return lerpCol([148, 122, 92], [122, 96, 76], (v - 0.68) / 0.16);
    return lerpCol([210, 206, 198], [248, 246, 242], (v - 0.84) / 0.16);
  }

  function redraw() {
    const oct = Number(container.querySelector('#pn-oct').value);
    const lac = Number(container.querySelector('#pn-lac').value);
    const per = Number(container.querySelector('#pn-per').value);
    const warp = Number(container.querySelector('#pn-warp').value);
    const pal = container.querySelector('#pn-palette').value;

    container.querySelector('#pn-oct-lbl').textContent = oct;
    container.querySelector('#pn-lac-lbl').textContent = lac.toFixed(2);
    container.querySelector('#pn-per-lbl').textContent = per.toFixed(2);
    container.querySelector('#pn-warp-lbl').textContent = warp.toFixed(2);

    const scale = 0.014;
    const data = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = x * scale;
        const ny = y * scale;
        let wx = nx, wy = ny;
        if (warp > 0.001) {
          const w1 = fbm(nx + 3.2, ny + 1.4, Math.min(oct, 3), lac, per);
          const w2 = fbm(nx + 7.9, ny + 5.1, Math.min(oct, 3), lac, per);
          wx += warp * (w1 - 0.5) * 2.2;
          wy += warp * (w2 - 0.5) * 2.2;
        }
        const v = fbm(wx, wy, oct, lac, per);
        field[y * W + x] = v;
        const [r, g, b] = samplePalette(pal, v);
        const o = (y * W + x) * 4;
        data[o] = r;
        data[o + 1] = g;
        data[o + 2] = b;
        data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Marching Squares isoline contour overlay
    if (showContours) {
      const levels = [0.28, 0.38, 0.46, 0.56, 0.66, 0.76, 0.86];
      const step = 4;
      ctx.strokeStyle = 'rgba(24, 23, 21, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (const lvl of levels) {
        for (let y = 0; y < H - step; y += step) {
          for (let x = 0; x < W - step; x += step) {
            const v0 = field[y * W + x];
            const v1 = field[y * W + x + step];
            const v2 = field[(y + step) * W + x + step];
            const v3 = field[(y + step) * W + x];
            const mask = (v0 > lvl ? 8 : 0) | (v1 > lvl ? 4 : 0) | (v2 > lvl ? 2 : 0) | (v3 > lvl ? 1 : 0);
            if (mask === 0 || mask === 15) continue;
            const interp = (a, b) => (lvl - a) / (b - a || 0.0001);
            const top = [x + interp(v0, v1) * step, y];
            const right = [x + step, y + interp(v1, v2) * step];
            const bot = [x + interp(v3, v2) * step, y + step];
            const left = [x, y + interp(v0, v3) * step];
            const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
            if (mask === 1 || mask === 14) seg(left, bot);
            else if (mask === 2 || mask === 13) seg(bot, right);
            else if (mask === 3 || mask === 12) seg(left, right);
            else if (mask === 4 || mask === 11) seg(top, right);
            else if (mask === 5) { seg(left, top); seg(bot, right); }
            else if (mask === 6 || mask === 9) seg(top, bot);
            else if (mask === 7 || mask === 8) seg(left, top);
            else if (mask === 10) { seg(left, bot); seg(top, right); }
          }
        }
      }
      ctx.stroke();
    }

    // 1D Cross-Section Octave Decomposition Slice
    const { ctx: sc, w: sw, h: sh } = fitCanvas(sliceCanvas, 680, 125);
    sc.fillStyle = '#f6f3ec';
    sc.fillRect(0, 0, sw, sh);
    sc.strokeStyle = '#d5cfc1';
    sc.beginPath(); sc.moveTo(0, sh / 2); sc.lineTo(sw, sh / 2); sc.stroke();

    const midY = 135 * scale;
    // Draw individual octaves
    for (let o = 0; o < oct; o++) {
      const freq = Math.pow(lac, o);
      const amp = Math.pow(per, o) * 0.5;
      sc.strokeStyle = `rgba(27, 77, 107, ${0.14 + 0.25 * (1 - o / 6)})`;
      sc.lineWidth = 1;
      sc.beginPath();
      for (let i = 0; i <= 180; i++) {
        const u = i / 180;
        const val = (vnoise(u * W * scale * freq, midY * freq) - 0.5) * amp * 130;
        const px = u * sw;
        const py = sh / 2 - val;
        if (i === 0) sc.moveTo(px, py); else sc.lineTo(px, py);
      }
      sc.stroke();
    }

    // Draw summed fBM ridge from actual middle row of the heightfield
    sc.strokeStyle = '#b84a27';
    sc.lineWidth = 2.2;
    sc.beginPath();
    for (let x = 0; x < W; x++) {
      const px = (x / (W - 1)) * sw;
      const py = sh - 14 - field[135 * W + x] * (sh - 28);
      if (x === 0) sc.moveTo(px, py); else sc.lineTo(px, py);
    }
    sc.stroke();
  }

  ['#pn-oct', '#pn-lac', '#pn-per', '#pn-warp', '#pn-palette'].forEach((s) => {
    container.querySelector(s).addEventListener('input', redraw);
    container.querySelector(s).addEventListener('change', redraw);
  });
  container.querySelector('#pn-contour-btn').addEventListener('click', (e) => {
    showContours = !showContours;
    e.target.textContent = `Contours: ${showContours ? 'ON' : 'OFF'}`;
    redraw();
  });
  container.querySelector('#pn-seed-btn').addEventListener('click', () => {
    seed = Math.random() * 1000;
    redraw();
  });

  redraw();
  cleanup.add(() => {});
}
