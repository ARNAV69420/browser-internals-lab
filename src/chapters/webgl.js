import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'webgl',
  num: '10',
  title: 'WebGL, GPU Pipelines & GLSL',
  subtitle: 'Shaders, barycentrics, 3D matrices & raymarching',
  cardDesc: 'Edit live GLSL fragment shaders including a zero-triangle 3D raymarched SDF scene, drag triangle vertices to see barycentric interpolation, and inspect a live 4×4 MVP matrix.',
  readTime: '16 min read',
  labsCount: '3 Live Labs',
};

const SHADER_PRESETS = {
  sdf: {
    name: '3D Raymarched SDF',
    code: `precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_scale;

float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float map(vec3 p) {
  float t = u_time;
  vec3 s1 = p - vec3(sin(t * 0.9) * 0.85, cos(t * 0.7) * 0.25, 0.0);
  vec3 q = p;
  float ang = t * 0.45;
  q.yz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q.yz;
  float d1 = sdTorus(q, vec2(0.72, 0.22));
  float d2 = sdSphere(s1, 0.42);
  float floorD = p.y + 1.15;
  return min(floorD, smin(d1, d2, 0.42));
}
vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.002, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)
  ));
}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float yaw = (u_mouse.x - 0.5) * 2.4;
  vec3 ro = vec3(sin(yaw) * 3.1, 0.7 + (u_mouse.y - 0.5) * 1.1, cos(yaw) * 3.1);
  vec3 f = normalize(-ro);
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  vec3 u = cross(f, r);
  vec3 rd = normalize(f * (1.5 * u_scale) + r * uv.x + u * uv.y);

  float d = 0.0;
  for (int i = 0; i < 64; i++) {
    float h = map(ro + rd * d);
    if (h < 0.002 || d > 18.0) break;
    d += h;
  }
  vec3 col = vec3(0.07, 0.08, 0.095);
  if (d < 18.0) {
    vec3 p = ro + rd * d;
    vec3 n = calcNormal(p);
    vec3 l = normalize(vec3(1.8, 2.6, 2.2));
    float diff = max(dot(n, l), 0.0);
    float spec = pow(max(dot(reflect(-l, n), -rd), 0.0), 28.0);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    vec3 base = p.y < -1.14
      ? mix(vec3(0.14, 0.16, 0.19), vec3(0.24, 0.27, 0.30), step(0.0, sin(p.x * 5.0) * sin(p.z * 5.0)))
      : mix(vec3(0.15, 0.38, 0.52), vec3(0.84, 0.37, 0.22), 0.5 + 0.5 * n.x);
    col = base * (0.2 + diff * 0.9) + vec3(1.0, 0.96, 0.9) * spec * 0.45 + vec3(0.45, 0.72, 0.85) * fres * 0.32;
    col = mix(col, vec3(0.07, 0.08, 0.095), smoothstep(4.0, 16.0, d));
  }
  gl_FragColor = vec4(pow(col, vec3(0.88)), 1.0);
}`,
  },
  fbm: {
    name: 'Domain-Warped fBM',
    code: `precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_scale;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03;
    a *= 0.5;
  }
  return v;
}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y * (2.6 * u_scale);
  uv += (u_mouse - 0.5) * 1.4;
  float t = u_time * 0.25;
  vec2 q = vec2(fbm(uv + t), fbm(uv + vec2(5.2, 1.3) - t * 0.7));
  vec2 r = vec2(fbm(uv + 2.8 * q + vec2(1.7, 9.2) + t), fbm(uv + 2.8 * q + vec2(8.3, 2.8)));
  float f = fbm(uv + 2.4 * r);
  vec3 col = mix(vec3(0.07, 0.14, 0.22), vec3(0.14, 0.44, 0.49), clamp(f * f * 2.2, 0.0, 1.0));
  col = mix(col, vec3(0.82, 0.36, 0.20), clamp(length(q) * 0.75, 0.0, 1.0) * 0.55);
  col = mix(col, vec3(0.95, 0.91, 0.83), clamp(f * f * f * 2.1, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`,
  },
  voronoi: {
    name: 'Voronoi Cells',
    code: `precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_scale;

vec2 hash2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
void main() {
  vec2 uv = (gl_FragCoord.xy / u_res.y) * (5.0 * u_scale);
  uv += (u_mouse - 0.5) * 1.2;
  vec2 i = floor(uv), f = fract(uv);
  float minD = 10.0, secondD = 10.0;
  vec2 bestId = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash2(i + g);
      o = 0.5 + 0.44 * sin(u_time + 6.2831 * o);
      float d = length(g + o - f);
      if (d < minD) { secondD = minD; minD = d; bestId = o; }
      else if (d < secondD) { secondD = d; }
    }
  }
  float edge = smoothstep(0.02, 0.09, secondD - minD);
  vec3 cellCol = mix(vec3(0.11, 0.28, 0.39), vec3(0.76, 0.37, 0.22), bestId.x);
  cellCol = mix(cellCol, vec3(0.14, 0.46, 0.38), bestId.y * 0.45);
  vec3 col = mix(vec3(0.95, 0.92, 0.85), cellCol * (0.75 + 0.35 * (1.0 - minD)), edge);
  gl_FragColor = vec4(col, 1.0);
}`,
  },
  caustics: {
    name: 'Optical Caustics',
    code: `precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_scale;

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y * (4.2 * u_scale);
  p += (u_mouse - 0.5) * 2.0;
  float t = u_time * 0.65;
  vec2 i = p;
  float c = 0.0;
  float inten = 0.04;
  for (int n = 0; n < 5; n++) {
    float k = t * (1.0 - 2.2 / float(n + 2));
    i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + k) / inten), p.y / (cos(i.y + k) / inten)));
  }
  c /= 5.0;
  c = 1.18 - pow(clamp(c, 0.0, 2.5), 1.35);
  vec3 col = vec3(pow(abs(c), 6.0));
  col = clamp(col * vec3(0.72, 0.94, 1.0) + vec3(0.06, 0.16, 0.24), 0.0, 1.0);
  gl_FragColor = vec4(col, 1.0);
}`,
  },
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 10</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">16 min read</span>
    </div>
    <h1 class="chapter-title">WebGL, GPU Pipelines &amp; GLSL</h1>
    <p class="chapter-lead">
      A modern CPU runs 8 to 16 out-of-order cores optimized for branching logic. A GPU trades single-thread speed for <strong>thousands of tiny arithmetic lanes</strong> running the exact same instruction across millions of pixels simultaneously. WebGL puts that silicon directly in the browser via programmable shaders written in GLSL.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>From basics: why GPUs run thousands of pixels at once, and what <strong>attributes, uniforms, and varyings</strong> actually are.</li>
        <li>The full WebGL rasterization pipeline from vertex buffers to framebuffer blending.</li>
        <li>How barycentric coordinates smoothly interpolate colors across every pixel inside a triangle.</li>
        <li>The Model → View → Projection (<code>MVP</code>) matrix chain, perspective divide (<code>/ w</code>), and live GLSL 3D raymarching.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">10.0 Starting from Basics: What Is a Shader?</h2>
      <p>
        Think of drawing a 1920×1080 image (over <strong>2 million pixels</strong>) 60 times a second—that's <strong>124 million pixels every second</strong>. A CPU is like a brilliant professor solving one hard equation at a time; a GPU is like an auditorium of 5,000 students each solving a simple equation at the exact same instant—one student per pixel!
      </p>
      <p>
        A <strong>shader</strong> is simply a tiny program (written in C-like <strong>GLSL</strong>) that you upload to the GPU so those thousands of lanes can run it in parallel. You always write a pair:
      </p>
      <ul>
        <li><strong>Vertex Shader:</strong> Runs once per corner (vertex) of a triangle. Its main job is outputting <code>gl_Position</code>—where that corner lands on screen.</li>
        <li><strong>Fragment Shader:</strong> Runs once per pixel covered by that triangle. Its main job is outputting <code>gl_FragColor</code>—a single RGBA color from <code>0.0</code> to <code>1.0</code>.</li>
      </ul>
      <h3 class="sub-heading">The Three Kinds of Variables in GLSL</h3>
      <ul>
        <li><strong><code>attribute</code></strong> — Per-vertex input data from a buffer (position, normal, texture UV). Only the vertex shader reads it.</li>
        <li><strong><code>uniform</code></strong> — A read-only global constant shared by <em>every</em> vertex and pixel in a draw call (e.g., <code>u_time</code>, <code>u_mouse</code>, screen resolution).</li>
        <li><strong><code>varying</code></strong> — A value passed from the vertex shader to the fragment shader that the GPU <strong>automatically blends smoothly</strong> across the triangle's surface!</li>
      </ul>
    </div>

    <div class="diagram-card">
      <svg viewBox="0 0 820 112" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="WebGL graphics pipeline stages">
        <g font-family="JetBrains Mono, monospace" font-size="11">
          <rect x="6" y="20" width="96" height="62" rx="6" fill="#ede9df" stroke="#bab2a2"/>
          <text x="54" y="47" text-anchor="middle" fill="#181715" font-weight="600">VBO</text>
          <text x="54" y="64" text-anchor="middle" fill="#767066" font-size="9.5">Attributes</text>

          <path d="M104 51 H124" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="124,47 131,51 124,55" fill="#4a463f"/>

          <rect x="133" y="20" width="118" height="62" rx="6" fill="#e6eff4" stroke="#1b4d6b" stroke-width="1.4"/>
          <text x="192" y="47" text-anchor="middle" fill="#1b4d6b" font-weight="600">Vertex Shader</text>
          <text x="192" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">gl_Position</text>

          <path d="M253 51 H273" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="273,47 280,51 273,55" fill="#4a463f"/>

          <rect x="282" y="20" width="108" height="62" rx="6" fill="#ede9df" stroke="#bab2a2"/>
          <text x="336" y="47" text-anchor="middle" fill="#181715" font-weight="600">Clip / ÷ w</text>
          <text x="336" y="64" text-anchor="middle" fill="#767066" font-size="9.5">NDC [−1, +1]</text>

          <path d="M392 51 H412" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="412,47 419,51 412,55" fill="#4a463f"/>

          <rect x="421" y="20" width="112" height="62" rx="6" fill="#f6efe0" stroke="#9a6510"/>
          <text x="477" y="47" text-anchor="middle" fill="#9a6510" font-weight="600">Rasterizer</text>
          <text x="477" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">Barycentrics</text>

          <path d="M535 51 H555" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="555,47 562,51 555,55" fill="#4a463f"/>

          <rect x="564" y="20" width="128" height="62" rx="6" fill="#f7eae4" stroke="#b84a27" stroke-width="1.4"/>
          <text x="628" y="47" text-anchor="middle" fill="#b84a27" font-weight="600">Fragment Shader</text>
          <text x="628" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">gl_FragColor</text>

          <path d="M694 51 H714" stroke="#4a463f" stroke-width="1.5"/>
          <polygon points="714,47 721,51 714,55" fill="#4a463f"/>

          <rect x="723" y="20" width="90" height="62" rx="6" fill="#e4f1ed" stroke="#1f6e5c"/>
          <text x="768" y="47" text-anchor="middle" fill="#1f6e5c" font-weight="600">ROP / FB</text>
          <text x="768" y="64" text-anchor="middle" fill="#4a463f" font-size="9.5">Depth &amp; Blend</text>
        </g>
        <text x="192" y="101" text-anchor="middle" font-family="IBM Plex Sans, sans-serif" font-size="10" fill="#767066">Programmable (per vertex)</text>
        <text x="628" y="101" text-anchor="middle" font-family="IBM Plex Sans, sans-serif" font-size="10" fill="#767066">Programmable (millions of pixels in parallel)</text>
      </svg>
      <div class="diagram-caption">Blue and vermilion stages run user-supplied GLSL programs; all other stages execute in fixed-function GPU hardware.</div>
    </div>

    <div class="prose">
      <h2 class="section-heading">10.1 Live Editable GLSL Shader Studio</h2>
      <p>
        In this lab, the vertex shader draws just <strong>two flat triangles</strong> covering the canvas (a <em>full-screen quad</em>)—and every single pixel is shaded independently on the GPU by the GLSL fragment program on the right.
      </p>
      <p>
        Try the <strong>3D Raymarched SDF</strong> preset: there is no 3D mesh anywhere! Instead, think of a blindfolded hiker taking careful steps forward. At any 3D point <code>p</code>, a <strong>Signed Distance Function (SDF)</strong> like <code>sdSphere(p, r) = length(p) - r</code> tells you the exact shortest distance to the surface (positive outside, 0 on the surface, negative inside). Each pixel marches its camera ray forward in safe jumps until it touches an object, estimates the surface slope (<em>normal</em>), and lights it with diffuse + specular + rim reflection!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 10A · Live GPU WebGL Context</div>
          <div class="lab-title">Editable GLSL Fragment Shader Lab</div>
        </div>
        <div class="seg-group" id="gl-preset-group">
          <button class="seg-btn active" data-preset="sdf">3D SDF</button>
          <button class="seg-btn" data-preset="fbm">Warped fBM</button>
          <button class="seg-btn" data-preset="voronoi">Voronoi</button>
          <button class="seg-btn" data-preset="caustics">Caustics</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-lab">
          <div>
            <div class="lab-stage" style="cursor:move;">
              <canvas id="gl-canvas" class="touch-canvas" width="460" height="320"></canvas>
            </div>
            <div class="controls-grid" style="margin-top:0.85rem;padding-top:0.75rem">
              <div class="control-item">
                <div class="control-label"><span>Speed (u_time)</span><span id="gl-speed-lbl">1.0×</span></div>
                <input type="range" id="gl-speed" min="0" max="2.5" step="0.05" value="1.0" />
              </div>
              <div class="control-item">
                <div class="control-label"><span>Zoom / FOV (u_scale)</span><span id="gl-scale-lbl">1.00</span></div>
                <input type="range" id="gl-scale" min="0.5" max="2.2" step="0.05" value="1.0" />
              </div>
            </div>
            <div class="lab-caption">Drag (touch/mouse) or move your cursor over the shader viewport to drive the <code>u_mouse</code> uniform (orbits the camera in 3D SDF mode).</div>
          </div>

          <div class="shader-editor-wrap">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem">
              <span style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted);text-transform:uppercase;letter-spacing:0.08em">fragment.glsl</span>
              <button class="btn btn-sm btn-blue" id="gl-compile-btn">Compile Shader</button>
            </div>
            <textarea class="shader-editor" id="gl-editor" spellcheck="false"></textarea>
            <div class="shader-ok" id="gl-status">Compiled cleanly · WebGL active</div>
          </div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">10.2 Barycentric Coordinates &amp; Rasterization</h2>
      <p>
        How does the GPU know which pixels fall inside a triangle—and what color to give each pixel when only the 3 corner vertices have colors? It uses <strong>edge functions</strong> and <strong>barycentric coordinates</strong> (α, β, γ):
      </p>
      <div class="formula-block">
        <span>α + β + γ = 1 &nbsp;&nbsp;|&nbsp;&nbsp; Color(P) = α·Cₐ + β·Cᵦ + γ·Cᵧ</span>
        <span class="formula-note">Inside triangle iff α ≥ 0, β ≥ 0, γ ≥ 0</span>
      </div>
      <p>
        Drag the three vertices <strong>A</strong>, <strong>B</strong>, or <strong>C</strong> across the magnified pixel grid below. Hover anywhere inside to read the exact interpolated RGB and barycentric weights!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 10B · Discrete Fragment Coverage</div>
          <div class="lab-title">Interactive Barycentric Triangle Rasterizer</div>
        </div>
        <button class="btn btn-sm" id="bary-reset-btn">Reset Triangle</button>
      </div>
      <div class="lab-body">
        <div class="lab-stage" style="cursor:grab;">
          <canvas id="bary-canvas" class="touch-canvas" width="680" height="310"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label"><span style="text-transform:none;font-size:0.78rem">α</span> (Vertex A · Vermilion)</div>
            <div class="metric-value warn" id="bary-a">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label"><span style="text-transform:none;font-size:0.78rem">β</span> (Vertex B · Teal)</div>
            <div class="metric-value teal" id="bary-b">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label"><span style="text-transform:none;font-size:0.78rem">γ</span> (Vertex C · Blue)</div>
            <div class="metric-value blue" id="bary-c">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Pixels Covered</div>
            <div class="metric-value" id="bary-count">—</div>
          </div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">10.3 The 3D MVP Matrix &amp; Perspective Divide</h2>
      <p>
        To project a 3D point <code>(x, y, z, 1)</code> onto a flat 2D monitor, every vertex shader multiplies it through three 4×4 matrices: <strong>Model</strong> (object → world), <strong>View</strong> (world → camera), and <strong>Projection</strong> (camera → frustum clip space). Finally, the GPU divides <code>xyz</code> by <code>w</code>—the <strong>perspective divide</strong>—which makes distant objects shrink inversely with depth!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 10C · 3D Coordinate Pipeline</div>
          <div class="lab-title">Model × View × Projection &amp; Live 4×4 Matrix</div>
        </div>
      </div>
      <div class="lab-body">
        <div class="split-lab">
          <div class="lab-stage">
            <canvas id="mvp-canvas" width="440" height="290"></canvas>
          </div>
          <div>
            <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.45rem;">Composed 4×4 MVP Matrix</div>
            <div class="matrix-box m4" id="mvp-matrix-out"></div>
            <div class="controls-grid" style="grid-template-columns:1fr;margin-top:0.9rem;padding-top:0.8rem">
              <div class="control-item">
                <div class="control-label"><span>Camera Yaw</span><span id="mvp-yaw-lbl">38°</span></div>
                <input type="range" id="mvp-yaw" min="-180" max="180" value="38" />
              </div>
              <div class="control-item">
                <div class="control-label"><span>Camera Pitch</span><span id="mvp-pitch-lbl">24°</span></div>
                <input type="range" id="mvp-pitch" min="-75" max="75" value="24" />
              </div>
              <div class="control-item">
                <div class="control-label"><span>Vertical FOV</span><span id="mvp-fov-lbl">50°</span></div>
                <input type="range" id="mvp-fov" min="20" max="110" value="50" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    ${deepDive(
      'WebGL vs. WebGPU: Why is the industry transitioning?',
      `<p>WebGL was designed in 2011 around OpenGL ES, relying on a global mutable state machine with high CPU driver overhead. <strong>WebGPU</strong> replaces it with explicit command buffers, immutable pipeline state objects, and first-class <strong>compute shaders</strong> (general-purpose GPU math not tied to triangles or pixels)—enabling client-side AI inference, fluid solvers, and particle physics over millions of bodies.</p>`
    )}

    <div class="prose">
      <h2 class="section-heading">10.4 Essential GLSL Math Recipes &amp; Real-World Traps</h2>
      <p>
        Almost every shader you write relies on four tiny built-in math primitives:
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>GLSL Function</th>
              <th>Example</th>
              <th>Visual Meaning</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong><code>dot(n, l)</code></strong></td>
              <td><code>max(dot(normal, lightDir), 0.0)</code></td>
              <td>1.0 when surface faces light head-on; 0.0 when perpendicular or facing away (Lambert diffuse!).</td>
            </tr>
            <tr>
              <td><strong><code>smoothstep(a, b, x)</code></strong></td>
              <td><code>smoothstep(0.49, 0.50, dist)</code></td>
              <td>Crisp anti-aliased edge transition with zero jagged aliasing pixels.</td>
            </tr>
            <tr>
              <td><strong><code>mix(c1, c2, t)</code></strong></td>
              <td><code>mix(navy, terracotta, uv.x)</code></td>
              <td>Linear blend (lerp) between two colors, vectors, or floats.</td>
            </tr>
            <tr>
              <td><strong>Swizzling</strong></td>
              <td><code>vec3 bgr = col.bgr;</code></td>
              <td>Zero-cost reordering/duplicating of vector channels in hardware.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        <strong>Common WebGL Production Traps:</strong> Always listen for <code>webglcontextlost</code> (mobile OSes reclaim GPU memory when backgrounded), prefer <code>highp float</code> in raymarching shaders so distant geometry doesn't jitter on mobile GPUs, and remember that <strong>branching (<code>if/else</code>) inside a GPU warp</strong> forces threads in the same group to execute <em>both</em> branches if even one pixel disagrees!
      </p>
    </div>

    <div class="prose">
      <h2 class="section-heading">10.5 VAOs, Instancing, FBO Post-Processing &amp; Perspective Correction</h2>
      <ul>
        <li><strong>Vertex Array Objects (VAOs):</strong> WebGL 2 bundles all attribute bindings (<code>vertexAttribPointer</code>, buffer links, enabled flags) inside a single VAO handle. Switching meshes drops from ~10 API calls to <strong>1 call</strong> (<code>gl.bindVertexArray(vao)</code>).</li>
        <li><strong>Instanced Rendering (<code>drawArraysInstanced</code>):</strong> Drawing 10,000 trees or particles with 10,000 draw calls saturates the CPU driver. Instancing uploads a single tree mesh plus a flat buffer of per-instance positions/colors with <code>vertexAttribDivisor(loc, 1)</code>, rendering <strong>all 10,000 copies in 1 GPU call</strong>!</li>
        <li><strong>Framebuffer Objects (FBOs / Render-to-Texture):</strong> Instead of rendering straight to the screen, draw your 3D scene into an offscreen color + depth texture. Then draw a full-screen quad sampling that texture to add <strong>bloom, Gaussian blur, depth-of-field, chromatic aberration, or film grain</strong>!</li>
        <li><strong>Mipmaps &amp; Anisotropic Filtering:</strong> Shrinking a 1024×1024 checkerboard texture onto a distant floor causes shimmering moiré noise. <code>gl.generateMipmap()</code> pre-builds a pyramid of half-res copies (512, 256, 128…) so distant pixels smoothly sample the matching resolution!</li>
      </ul>
      <div class="formula-block">
        <span>attr(P) = (α·(a₀/w₀) + β·(a₁/w₁) + γ·(a₂/w₂)) / (α/w₀ + β/w₁ + γ/w₂)</span>
        <span class="formula-note">Perspective-correct interpolation prevents warping textures in 3D</span>
      </div>
      <p>
        <strong>Why doesn't the GPU linearly interpolate textures on screen?</strong> On a tilted 3D floor, equal pixel steps correspond to unequal depth steps. PlayStation 1 skipped dividing by <code>w</code>, which made walls visibly wobble and swim as you walked! Modern GPUs automatically interpolate <code>attr / w</code> and divide back by interpolated <code>1 / w</code> at every fragment.
      </p>
    </div>

    ${codeWell(
      'Handling WebGL context loss & restoration cleanly in production',
      `canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); // tell the browser we intend to recover!
  cancelAnimationFrame(rafId);
  showToast('GPU context paused — recovering...');
});

canvas.addEventListener('webglcontextrestored', () => {
  // Rebuild shaders, VBOs, VAOs, and textures (previous GPU handles are invalid)
  initGLResources();
  rafId = requestAnimationFrame(render);
});`,
      'js'
    )}

    ${quizHtml(
      'webgl-q1',
      'What creates the illusion of perspective depth (distant objects appearing smaller) inside the GPU pipeline?',
      [
        'The fragment shader blurs pixels far from the origin',
        'Dividing clip-space (x, y, z) coordinates by the homogeneous component w',
        'Sorting triangles from back to front before compiling GLSL',
        'Converting 8-bit colors into linear sRGB space',
      ],
      1,
      'After multiplying by the projection matrix, the GPU performs the perspective divide (gl_Position.xyz / gl_Position.w). Because w scales with camera distance, dividing by w shrinks distant geometry proportionally.'
    )}

    <div class="prose">
      <h2 class="section-heading">10.6 GPU Execution Silicon: 2×2 Quads, Overdraw, TBDR &amp; PBR</h2>
      <ul>
        <li><strong>2×2 Fragment Quads &amp; Hardware Derivatives:</strong> GPUs never execute a lone pixel. Even on a 1-pixel sliver, they launch a <strong>2×2 quad (4 fragments)</strong> so adjacent threads can subtract neighboring UVs in 1 cycle (<code>dFdx</code> / <code>dFdy</code>) to pick the right mipmap level! Tiny sub-pixel triangles therefore waste up to 75% of GPU lanes (<em>quad overdraw</em>).</li>
        <li><strong>Early-Z &amp; Front-to-Back Sorting:</strong> If a distant wall is hidden behind a close pillar, running its expensive lighting shader is pure waste. Render opaque meshes <strong>front-to-back</strong> so the GPU's <strong>Early-Z test</strong> rejects occluded fragments <em>before</em> the fragment shader executes. (Caveat: writing <code>discard;</code> or <code>gl_FragDepth</code> disables Early-Z!)</li>
        <li><strong>Mobile TBDR vs. Desktop IMR GPUs:</strong> Desktop GPUs stream triangles directly to VRAM (Immediate Mode). Apple Silicon and mobile GPUs (<strong>Tile-Based Deferred Rendering</strong>) bin geometry into tiny on-chip tiles first, perform hidden-surface removal in SRAM, and only write the final winning pixel to power-hungry DRAM—saving massive battery life.</li>
        <li><strong>Physically Based Rendering (PBR) Essentials:</strong> Modern shaders replace ad-hoc Phong shininess with energy-conserving terms: <strong>Albedo</strong> (base color without baked shadows), <strong>Metallic</strong> (0 = dielectric plastic/wood with white specular, 1 = metal tinting specular), <strong>Roughness</strong> (microfacet scattering width), and <strong>Schlick Fresnel</strong>: <code>F = F₀ + (1 − F₀)(1 − cos θ)⁵</code> (why glancing reflections turn mirror-bright even on asphalt!).</li>
      </ul>
    </div>
  `;
}

export function mount(container, cleanup) {
  // --- Lab 10A: Live WebGL Fragment Shader Studio ---
  const glCanvas = container.querySelector('#gl-canvas');
  const editor = container.querySelector('#gl-editor');
  const statusEl = container.querySelector('#gl-status');
  const compileBtn = container.querySelector('#gl-compile-btn');
  let alive = true;
  let glRaf = 0;

  let speed = 1.0;
  let scale = 1.0;
  let mouseX = 0.5;
  let mouseY = 0.5;
  let elapsed = 0;
  let lastNow = performance.now();

  editor.value = SHADER_PRESETS.sdf.code;

  const gl = glCanvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: false });
  if (!gl) {
    statusEl.className = 'shader-error';
    statusEl.textContent = 'WebGL is unavailable in this browser environment. Try Labs 3B & 3C below!';
  } else {
    const vertSrc = `
      attribute vec2 a_pos;
      void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
    `;
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    let program = null;
    let uniforms = {};

    function compile(fragSrc) {
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, vertSrc);
      gl.compileShader(vs);

      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, fragSrc);
      gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(fs);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        statusEl.className = 'shader-error';
        statusEl.textContent = log || 'Fragment shader compile error';
        return;
      }

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        statusEl.className = 'shader-error';
        statusEl.textContent = gl.getProgramInfoLog(prog) || 'Program link error';
        return;
      }

      if (program) gl.deleteProgram(program);
      program = prog;
      gl.useProgram(program);
      const posLoc = gl.getAttribLocation(program, 'a_pos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      uniforms = {
        res: gl.getUniformLocation(program, 'u_res'),
        time: gl.getUniformLocation(program, 'u_time'),
        mouse: gl.getUniformLocation(program, 'u_mouse'),
        scale: gl.getUniformLocation(program, 'u_scale'),
      };
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      statusEl.className = 'shader-ok';
      statusEl.textContent = 'Compiled cleanly · running live on WebGL';
    }

    compile(editor.value);

    compileBtn.addEventListener('click', () => compile(editor.value));
    editor.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') compile(editor.value);
    });

    container.querySelectorAll('#gl-preset-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('#gl-preset-group .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        editor.value = SHADER_PRESETS[btn.dataset.preset].code;
        compile(editor.value);
      });
    });

    function updateGLMouse(e) {
      const r = glCanvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      mouseX = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      mouseY = Math.max(0, Math.min(1, 1.0 - (e.clientY - r.top) / r.height));
    }

    let glDragging = false;
    glCanvas.addEventListener('pointerdown', (e) => {
      glDragging = true;
      try { glCanvas.setPointerCapture(e.pointerId); } catch {}
      updateGLMouse(e);
      e.preventDefault();
    });
    glCanvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || glDragging) {
        updateGLMouse(e);
        if (glDragging) e.preventDefault();
      }
    });
    const endGLDrag = (e) => {
      glDragging = false;
      try { glCanvas.releasePointerCapture(e.pointerId); } catch {}
    };
    glCanvas.addEventListener('pointerup', endGLDrag);
    glCanvas.addEventListener('pointercancel', endGLDrag);

    container.querySelector('#gl-speed').addEventListener('input', (e) => {
      speed = Number(e.target.value);
      container.querySelector('#gl-speed-lbl').textContent = `${speed.toFixed(2)}×`;
    });
    container.querySelector('#gl-scale').addEventListener('input', (e) => {
      scale = Number(e.target.value);
      container.querySelector('#gl-scale-lbl').textContent = scale.toFixed(2);
    });

    function renderGL(now) {
      if (!alive) return;
      const dt = Math.min((now - lastNow) * 0.001, 0.1);
      lastNow = now;
      elapsed += dt * speed;
      if (program) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.uniform2f(uniforms.res, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.time, elapsed);
        gl.uniform2f(uniforms.mouse, mouseX, mouseY);
        gl.uniform1f(uniforms.scale, scale);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      glRaf = requestAnimationFrame(renderGL);
    }
    glRaf = requestAnimationFrame(renderGL);

    cleanup.add(() => {
      cancelAnimationFrame(glRaf);
      if (program) gl.deleteProgram(program);
      gl.deleteBuffer(quadBuf);
    });
  }

  // --- Lab 10B: Interactive Barycentric Rasterizer ---
  const bCanvas = container.querySelector('#bary-canvas');
  const CELL = 16;
  const BW = 680, BH = 310;
  let verts = [
    { x: 185, y: 245, label: 'A', color: [204, 82, 46] },
    { x: 525, y: 230, label: 'B', color: [34, 138, 114] },
    { x: 335, y: 55, label: 'C', color: [52, 122, 168] },
  ];
  let dragging = -1;
  let probe = { x: 345, y: 175 };

  function baryWeights(px, py, a, b, c) {
    const denom = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (Math.abs(denom) < 0.001) return [-1, -1, -1];
    const wA = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / denom;
    const wB = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / denom;
    const wC = 1 - wA - wB;
    return [wA, wB, wC];
  }

  function drawBary() {
    const { ctx } = fitCanvas(bCanvas, BW, BH);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, BW, BH);

    const [A, B, C] = verts;
    let covered = 0;

    // Draw magnified discrete fragment grid
    for (let y = 0; y < BH; y += CELL) {
      for (let x = 0; x < BW; x += CELL) {
        const cx = x + CELL * 0.5;
        const cy = y + CELL * 0.5;
        const [wA, wB, wC] = baryWeights(cx, cy, A, B, C);
        if (wA >= 0 && wB >= 0 && wC >= 0) {
          covered++;
          const r = Math.round(wA * A.color[0] + wB * B.color[0] + wC * C.color[0]);
          const g = Math.round(wA * A.color[1] + wB * B.color[1] + wC * C.color[1]);
          const b = Math.round(wA * A.color[2] + wB * B.color[2] + wC * C.color[2]);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        } else {
          ctx.fillStyle = '#181b20';
          ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        }
      }
    }

    // Crisp continuous triangle wireframe
    ctx.strokeStyle = 'rgba(247, 245, 240, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.closePath();
    ctx.stroke();

    // Probe crosshair
    const [pA, pB, pC] = baryWeights(probe.x, probe.y, A, B, C);
    container.querySelector('#bary-a').textContent = pA.toFixed(2);
    container.querySelector('#bary-b').textContent = pB.toFixed(2);
    container.querySelector('#bary-c').textContent = pC.toFixed(2);
    container.querySelector('#bary-count').textContent = `${covered} fragments`;

    if (pA >= 0 && pB >= 0 && pC >= 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(probe.x, probe.y, 6, 0, Math.PI * 2); ctx.stroke();
    }

    // Draggable vertex handles
    verts.forEach((v) => {
      ctx.fillStyle = `rgb(${v.color.join(',')})`;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(v.x, v.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(v.label, v.x, v.y + 0.5);
    });
  }

  function canvasPt(e) {
    const r = bCanvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * BW, y: ((e.clientY - r.top) / r.height) * BH };
  }

  bCanvas.addEventListener('pointerdown', (e) => {
    const p = canvasPt(e);
    const hitR = e.pointerType === 'mouse' ? 20 : 36;
    dragging = verts.findIndex((v) => Math.hypot(v.x - p.x, v.y - p.y) < hitR);
    probe = p;
    try { bCanvas.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
    drawBary();
  });
  bCanvas.addEventListener('pointermove', (e) => {
    const p = canvasPt(e);
    probe = p;
    if (dragging >= 0) {
      verts[dragging].x = Math.max(18, Math.min(BW - 18, p.x));
      verts[dragging].y = Math.max(18, Math.min(BH - 18, p.y));
      e.preventDefault();
    }
    drawBary();
  });
  const endBaryDrag = (e) => {
    dragging = -1;
    try { bCanvas.releasePointerCapture(e.pointerId); } catch {}
  };
  bCanvas.addEventListener('pointerup', endBaryDrag);
  bCanvas.addEventListener('pointercancel', endBaryDrag);
  container.querySelector('#bary-reset-btn').addEventListener('click', () => {
    verts = [
      { x: 185, y: 245, label: 'A', color: [204, 82, 46] },
      { x: 525, y: 230, label: 'B', color: [34, 138, 114] },
      { x: 335, y: 55, label: 'C', color: [52, 122, 168] },
    ];
    drawBary();
  });
  drawBary();

  // --- Lab 10C: 3D MVP Matrix Visualizer ---
  const mvpCanvas = container.querySelector('#mvp-canvas');
  const mvpOut = container.querySelector('#mvp-matrix-out');

  const cubeVerts = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ];
  const cubeFaces = [
    { idx: [0, 1, 2, 3], col: 'rgba(27, 77, 107, 0.72)' },
    { idx: [4, 5, 6, 7], col: 'rgba(184, 74, 39, 0.72)' },
    { idx: [0, 1, 5, 4], col: 'rgba(31, 110, 92, 0.72)' },
    { idx: [2, 3, 7, 6], col: 'rgba(154, 101, 16, 0.72)' },
    { idx: [0, 3, 7, 4], col: 'rgba(72, 100, 120, 0.72)' },
    { idx: [1, 2, 6, 5], col: 'rgba(120, 96, 82, 0.72)' },
  ];

  function mul4(a, b) {
    const o = new Float32Array(16);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + a[r * 4 + 3] * b[12 + c];
      }
    }
    return o;
  }

  function drawMVP() {
    const yawDeg = Number(container.querySelector('#mvp-yaw').value);
    const pitchDeg = Number(container.querySelector('#mvp-pitch').value);
    const fovDeg = Number(container.querySelector('#mvp-fov').value);
    container.querySelector('#mvp-yaw-lbl').textContent = `${yawDeg}°`;
    container.querySelector('#mvp-pitch-lbl').textContent = `${pitchDeg}°`;
    container.querySelector('#mvp-fov-lbl').textContent = `${fovDeg}°`;

    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const fov = (fovDeg * Math.PI) / 180;
    const aspect = 440 / 290;
    const near = 0.5, far = 20;
    const f = 1 / Math.tan(fov * 0.5);

    const ry = [Math.cos(yaw), 0, Math.sin(yaw), 0, 0, 1, 0, 0, -Math.sin(yaw), 0, Math.cos(yaw), 0, 0, 0, 0, 1];
    const rx = [1, 0, 0, 0, 0, Math.cos(pitch), -Math.sin(pitch), 0, 0, Math.sin(pitch), Math.cos(pitch), 0, 0, 0, 0, 1];
    const T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -4.6, 0, 0, 0, 1];
    const P = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), (2 * far * near) / (near - far), 0, 0, -1, 0];

    const mv = mul4(T, mul4(rx, ry));
    const mvp = mul4(P, mv);

    mvpOut.innerHTML = Array.from(mvp)
      .map((v) => `<div class="matrix-cell">${v.toFixed(2)}</div>`)
      .join('');

    const { ctx, w, h } = fitCanvas(mvpCanvas, 440, 290);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    const projected = cubeVerts.map(([x, y, z]) => {
      const cx = mvp[0] * x + mvp[1] * y + mvp[2] * z + mvp[3];
      const cy = mvp[4] * x + mvp[5] * y + mvp[6] * z + mvp[7];
      const cz = mvp[8] * x + mvp[9] * y + mvp[10] * z + mvp[11];
      const cw = mvp[12] * x + mvp[13] * y + mvp[14] * z + mvp[15];
      const ndcX = cx / cw;
      const ndcY = cy / cw;
      return { x: (ndcX * 0.5 + 0.5) * w, y: (-ndcY * 0.5 + 0.5) * h, z: cz / cw };
    });

    // Painter's depth sort for clean translucent cube preview
    const sorted = cubeFaces
      .map((face) => ({
        ...face,
        depth: face.idx.reduce((s, i) => s + projected[i].z, 0) / 4,
      }))
      .sort((a, b) => b.depth - a.depth);

    sorted.forEach((face) => {
      ctx.beginPath();
      face.idx.forEach((vi, i) => {
        const pt = projected[vi];
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = face.col;
      ctx.fill();
      ctx.strokeStyle = 'rgba(247, 245, 240, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });
  }

  ['#mvp-yaw', '#mvp-pitch', '#mvp-fov'].forEach((s) => container.querySelector(s).addEventListener('input', drawMVP));
  drawMVP();

  cleanup.add(() => {
    alive = false;
  });
}
