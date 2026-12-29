import { codeWell, deepDive, fitCanvas, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'networking',
  num: '19',
  title: 'Networking: DNS, TLS & HTTP/3',
  subtitle: 'TCP vs. QUIC, HPACK/QPACK, caching & Service Workers',
  readTime: '16 min',
  cardDesc:
    'Trace every millisecond before a WebSocket even opens: DNS lookups, TLS 1.3 1-RTT/0-RTT handshakes, HTTP/1.1 vs HTTP/2 vs HTTP/3 waterfalls, Cache-Control revalidation, and Service Workers.',
  labsCount: '1 Interactive Waterfall Lab',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 19</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">16 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">DNS · TLS 1.3 · HTTP/3</span>
    </div>
    <h1 class="chapter-title">Networking Below WebSockets: DNS, TLS 1.3 &amp; HTTP/3</h1>
    <p class="chapter-lead">
      Before a single byte of HTML, CSS, or JS executes, packets have to survive radio waves, fiber hops, DNS resolvers, certificate validation, and congestion windows. Understanding the full transport waterfall explains why modern sites feel instant—or stall for seconds.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll learn</div>
      <ul>
        <li>Full cold-start sequence: <strong>DNS → TCP (1 RTT) → TLS 1.3 (1 RTT) → HTTP Request</strong> vs. <strong>QUIC / HTTP/3</strong>.</li>
        <li>Why <strong>HTTP/1.1</strong> capped browsers at 6 connections per origin—and how <strong>HTTP/2 multiplexing + HPACK</strong> vs. <strong>HTTP/3 + QPACK</strong> solved it.</li>
        <li>HTTP caching mechanics: <code>immutable</code>, <code>ETag</code>, <code>stale-while-revalidate</code>, and <strong>Service Worker</strong> intercept routing.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">19.0 First Principles: Latency Beats Bandwidth on Small Assets</h2>
      <p>
        Most developers assume a 1&nbsp;Gbps fiber line loads pages 10× faster than 100&nbsp;Mbps. In reality, small JS/CSS files finish inside one packet—their speed is dominated by <strong>RTT (Round-Trip Time)</strong>, the speed-of-light travel time from your device to the server and back (~20&nbsp;ms regional, ~150&nbsp;ms intercontinental).
      </p>
      <p>
        Every extra handshake (DNS + TCP + TLS + HTTP redirect) multiplies that RTT. That's why every major protocol upgrade from HTTP/1.1 → HTTP/2 → HTTP/3 focused obsessively on <strong>fewer round trips</strong> and <strong>killing head-of-line blocking</strong>!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 19A · Interactive Waterfall Simulator</span>
          <span class="lab-title">HTTP/1.1 vs. HTTP/2 vs. HTTP/3 (6 Assets)</span>
        </div>
        <div class="seg-group" id="net-proto">
          <button class="seg-btn active" data-p="h1">HTTP/1.1 (2 conn)</button>
          <button class="seg-btn" data-p="h2">HTTP/2 (TCP mux)</button>
          <button class="seg-btn" data-p="h3">HTTP/3 (QUIC/UDP)</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="net-waterfall-canvas" width="780" height="260"></canvas>
        </div>
        <div class="controls-grid">
          <label class="control-item">
            <div class="control-label"><span>Network RTT</span><span id="net-rtt-lbl">50 ms</span></div>
            <input type="range" id="net-rtt" min="15" max="150" step="5" value="50">
          </label>
          <label class="control-item">
            <div class="control-label"><span>Simulate 1 Lost Packet?</span></div>
            <select class="lab-select" id="net-loss">
              <option value="0">Clean network (0% loss)</option>
              <option value="1">Drop packet in asset #2!</option>
            </select>
          </label>
        </div>
        <div class="metrics-row">
          <div class="metric-box"><div class="metric-label">Handshake Time</div><div class="metric-value ochre" id="net-hs">—</div></div>
          <div class="metric-box"><div class="metric-label">Total Page Load</div><div class="metric-value blue" id="net-tot">—</div></div>
          <div class="metric-box"><div class="metric-label">Head-of-Line Stalls?</div><div class="metric-value" id="net-hol">—</div></div>
        </div>
        <div class="lab-caption">Toggle <strong>"Drop packet in asset #2"</strong> and flip between <strong>HTTP/2</strong> and <strong>HTTP/3</strong>! Notice how TCP pauses <em>every</em> multiplexed stream behind #2 until retransmission completes, while QUIC delivers #3–#6 right on schedule.</div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">19.1 Caching Strategy &amp; Service Worker Interception</h2>
      <table class="data-table">
        <thead>
          <tr><th>Header Pattern</th><th>Browser Behavior</th><th>Best For</th></tr>
        </thead>
        <tbody>
          <tr><td><code>public, max-age=31536000, immutable</code></td><td>Zero network checks for 1 full year!</td><td>Content-hashed JS/CSS/WASM bundles (e.g. <code>index-C9d8h.js</code>)</td></tr>
          <tr><td><code>no-cache</code> + <code>ETag</code></td><td>Stores copy locally, asks server <code>If-None-Match</code> → tiny <code>304</code></td><td><code>index.html</code> (always fresh bundle pointers!)</td></tr>
          <tr><td><code>max-age=60, stale-while-revalidate=86400</code></td><td>Serves instant cached copy while silently refreshing in background</td><td>Semi-dynamic API payloads, avatars, feeds</td></tr>
          <tr><td><code>no-store</code></td><td>Never written to disk or HTTP cache</td><td>Sensitive auth/banking payloads</td></tr>
        </tbody>
      </table>
    </div>

    ${codeWell(
      'Service Worker stale-while-revalidate fetch interceptor',
      `self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open('app-shell-v1');
    const cached = await cache.match(event.request);
    const networkPromise = fetch(event.request).then((res) => {
      if (res.ok) cache.put(event.request, res.clone());
      return res;
    }).catch(() => cached);
    return cached || networkPromise; // instant hit, silently updates!
  })());
});`,
      'js'
    )}

    ${deepDive(
      'Why does HPACK (HTTP/2) become QPACK (HTTP/3)?',
      `<p>HTTP/2 compresses repetitive headers (cookies, user-agent, <code>:authority</code>) using a shared ordered dynamic table—fine over TCP because packets always arrive in strict order. Over QUIC/UDP, stream B can arrive <em>before</em> stream A! <strong>QPACK</strong> splits the table into dedicated unidirectional encoder/decoder streams and tracks acknowledgements so header compression never stalls unrelated streams.</p>`
    )}

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 19B · Clickable Handshake Diagram</span>
          <span class="lab-title">DNS + TLS 1.3 1-RTT Handshake Sequence</span>
        </div>
        <div class="seg-group" id="net-tls-pick">
          <button class="seg-btn active" data-t="0">1. DNS Lookup</button>
          <button class="seg-btn" data-t="1">2. ClientHello</button>
          <button class="seg-btn" data-t="2">3. ServerHello + Cert</button>
          <button class="seg-btn" data-t="3">4. App Data + 0-RTT</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage" style="padding:0.85rem;background:#0e1116">
          <div id="net-tls-svg"></div>
          <div id="net-tls-note" style="font-family:var(--font-mono);font-size:0.75rem;color:#cfd5df;margin-top:0.55rem;padding:0.45rem 0.65rem;background:#161a21;border-radius:4px;border:1px solid #262c36"></div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">19.2 Congestion Control (CUBIC vs. BBR), Anycast CDNs &amp; DoH</h2>
      <ul>
        <li><strong>Why Packet Loss Kills Throughput (CUBIC vs. BBR):</strong> Classic TCP (<strong>CUBIC</strong>) assumes every dropped packet means the router is full—so it slams the brakes and halves its congestion window (<code>cwnd</code>), even on noisy cafe Wi-Fi! Google's <strong>BBR</strong> instead models true bottleneck bandwidth and minimum RTT, keeping high throughput over flaky cellular links without inflating bufferbloat latency.</li>
        <li><strong>Anycast CDNs (Beating Speed of Light):</strong> Fiber optics move light at ~200,000&nbsp;km/s (so NYC ↔ Tokyo always costs ≥130&nbsp;ms RTT physically!). CDNs announce the <em>same IP address</em> from 300+ edge cities via BGP Anycast so your TLS handshake terminates 15&nbsp;ms away in your city while cache misses pull from origin over warm backbone pools.</li>
        <li><strong>DNS-over-HTTPS (DoH) &amp; Speculative Preconnect:</strong> Encrypts DNS queries inside HTTPS so ISPs can't snoop or spoof domains. In HTML, <code>&lt;link rel="preconnect" href="https://api.example.com"&gt;</code> completes DNS+TCP+TLS <em>before</em> your JS calls <code>fetch()</code>—shaving 100–300&nbsp;ms straight off startup!</li>
        <li><strong>QUIC Connection Migration:</strong> Because QUIC identifies connections by a cryptographic <strong>Connection ID</strong> rather than <code>(srcIP, srcPort)</code>, switching from Wi-Fi to 5G mid-scroll keeps your HTTP/3 stream alive with zero handshake stall.</li>
      </ul>
    </div>

    ${quizHtml(
      'net-q1',
      'What does "Cache-Control: no-cache" actually tell the browser to do?',
      [
        'Never store the response in the browser cache at all',
        'Store the response, but revalidate it with the origin server (e.g. via ETag / 304) before reusing it',
        'Force the connection to downgrade to HTTP/1.1',
        'Bypass TLS encryption for speed',
      ],
      1,
      'no-cache allows storage but requires revalidation (cheap 304 Not Modified). "no-store" is the directive that forbids caching altogether.'
    )}
  `;
}

export function mount(container, cleanup) {
  const canvas = container.querySelector('#net-waterfall-canvas');
  let proto = 'h1';

  function draw() {
    const rtt = Number(container.querySelector('#net-rtt').value);
    const loss = container.querySelector('#net-loss').value === '1';
    container.querySelector('#net-rtt-lbl').textContent = `${rtt} ms`;

    const W = 780, H = 260;
    const { ctx } = fitCanvas(canvas, W, H);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, W, H);

    // Build waterfall bars [label, startMs, durMs, color]
    const bars = [];
    const dns = rtt;
    bars.push(['DNS Lookup', 0, dns, '#9b9589']);
    let hsEnd = dns;
    if (proto === 'h1' || proto === 'h2') {
      bars.push(['TCP 3-way HS', hsEnd, rtt, '#6eafd2']);
      hsEnd += rtt;
      bars.push(['TLS 1.3 HS', hsEnd, rtt, '#e0b45c']);
      hsEnd += rtt;
    } else {
      bars.push(['QUIC + TLS 1.3 (1-RTT)', hsEnd, rtt, '#52ba9f']);
      hsEnd += rtt;
    }

    let hol = 'None';
    let holCls = 'metric-value teal';

    if (proto === 'h1') {
      // 2 parallel slots
      const slotEnd = [hsEnd, hsEnd];
      for (let i = 1; i <= 6; i++) {
        const s = slotEnd[0] <= slotEnd[1] ? 0 : 1;
        const start = slotEnd[s];
        const stalled = loss && i === 2;
        const dur = rtt + (stalled ? rtt * 1.4 : 0);
        bars.push([`Asset #${i}${stalled ? ' (RETX)' : ''}`, start, dur, stalled ? '#e0724c' : '#6eafd2']);
        slotEnd[s] = start + dur;
      }
      if (loss) { hol = 'Queue slot blocked'; holCls = 'metric-value ochre'; }
    } else if (proto === 'h2') {
      for (let i = 1; i <= 6; i++) {
        const start = hsEnd + (i - 1) * 4;
        if (loss && i >= 2) {
          bars.push([`Asset #${i} (TCP HOL stall)`, start, rtt + rtt * 1.3, '#e0724c']);
        } else {
          bars.push([`Asset #${i}`, start, rtt, '#52ba9f']);
        }
      }
      if (loss) { hol = 'YES — ALL streams stalled!'; holCls = 'metric-value warn'; }
    } else {
      for (let i = 1; i <= 6; i++) {
        const start = hsEnd + (i - 1) * 4;
        const stalled = loss && i === 2;
        bars.push([`Asset #${i}${stalled ? ' (only #2 retx)' : ''}`, start, stalled ? rtt + rtt * 1.1 : rtt, stalled ? '#e0724c' : '#52ba9f']);
      }
      if (loss) { hol = 'NO — Isolated stream!'; holCls = 'metric-value teal'; }
    }

    const maxT = Math.max(...bars.map((b) => b[1] + b[2])) * 1.08;
    const leftPad = 175, rightPad = 24;
    const trackW = W - leftPad - rightPad;

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.fillStyle = '#767066';
    ctx.font = '10px "JetBrains Mono", monospace';
    for (let g = 0; g <= 5; g++) {
      const gx = leftPad + (g / 5) * trackW;
      ctx.beginPath(); ctx.moveTo(gx, 16); ctx.lineTo(gx, H - 22); ctx.stroke();
      ctx.fillText(`${Math.round((g / 5) * maxT)} ms`, gx - 14, H - 8);
    }

    const rowH = (H - 44) / bars.length;
    bars.forEach(([label, s, d, col], idx) => {
      const y = 20 + idx * rowH;
      ctx.fillStyle = '#ece8df';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(label, 12, y + rowH * 0.62);
      const bx = leftPad + (s / maxT) * trackW;
      const bw = Math.max(4, (d / maxT) * trackW);
      ctx.fillStyle = col;
      ctx.fillRect(bx, y + 3, bw, Math.max(8, rowH - 7));
    });

    const total = Math.max(...bars.map((b) => b[1] + b[2]));
    container.querySelector('#net-hs').textContent = `${hsEnd} ms`;
    container.querySelector('#net-tot').textContent = `${Math.round(total)} ms`;
    const holEl = container.querySelector('#net-hol');
    holEl.textContent = hol;
    holEl.className = holCls;
  }

  container.querySelectorAll('#net-proto .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#net-proto .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      proto = btn.dataset.p;
      draw();
    });
  });
  container.querySelector('#net-rtt').addEventListener('input', draw);
  container.querySelector('#net-loss').addEventListener('change', draw);
  draw();

  // --- Lab 19B: DNS + TLS 1.3 Sequence SVG ---
  const tlsSvg = container.querySelector('#net-tls-svg');
  const tlsNote = container.querySelector('#net-tls-note');
  const TLS_STEPS = [
    { label: 'DNS Resolver: "What IP is app.dev?"', sub: 'Cached locally or encrypted via DNS-over-HTTPS (DoH)', dir: 'r', col: '#9b9589', detail: 'Step 1 (DNS): Resolves hostname to an Anycast edge IP (e.g. 104.21.x.x). Browser caches the TTL and respects <link rel="preconnect">.' },
    { label: 'ClientHello (KeyShare + SNI + ALPN: h3)', sub: 'Browser sends supported cipher suites + ECDHE public key immediately!', dir: 'r', col: '#6eafd2', detail: 'Step 2 (TLS 1.3 0.5 RTT): Unlike old TLS 1.2 (2 full RTTs!), TLS 1.3 guesses the curve and sends its key share right inside ClientHello.' },
    { label: 'ServerHello + KeyShare + Cert + Finished', sub: 'Shared AES-GCM/ChaCha20 key derived! Server identity verified via X.509.', dir: 'l', col: '#e0b45c', detail: 'Step 3 (TLS 1.3 1.0 RTT): Both sides now hold the symmetric session key. All certificates are encrypted from prying eyes!' },
    { label: 'Encrypted GET /index.html (or 0-RTT Early Data)', sub: 'Full forward secrecy. Caution: never mutate state inside replayable 0-RTT!', dir: 'r', col: '#52ba9f', detail: 'Step 4 (App Data): Real HTTP/2 or HTTP/3 bytes flow! Resumed sessions can send idempotent GETs on 0-RTT with zero wait.' },
  ];
  function renderTls(idx) {
    const s = TLS_STEPS[idx];
    const arrows = TLS_STEPS.map((st, i) => {
      const active = i === idx;
      const done = i < idx;
      const y = 52 + i * 32;
      const op = active ? '1' : done ? '0.62' : '0.24';
      const x1 = st.dir === 'r' ? 140 : 620;
      const x2 = st.dir === 'r' ? 616 : 144;
      const head = st.dir === 'r' ? '610,−5 622,0 610,5' : '150,−5 138,0 150,5';
      return `<g opacity="${op}">
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${st.col}" stroke-width="${active ? 2.6 : 1.5}"/>
        <polygon points="${head.replaceAll('−5', String(y - 5)).replaceAll(',0', ',' + y).replaceAll(',5', ',' + (y + 5))}" fill="${st.col}"/>
        <text x="380" y="${y - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="${active ? '700' : '400'}" fill="${active ? '#f2efe9' : '#b9b3a7'}">${st.label}</text>
      </g>`;
    }).join('');

    tlsSvg.innerHTML = `<svg viewBox="0 0 760 182" width="100%" role="img" aria-label="TLS 1.3 handshake sequence diagram">
      <rect x="64" y="10" width="144" height="24" rx="5" fill="#1b4d6b"/><text x="136" y="26" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="#fff">BROWSER</text>
      <rect x="552" y="10" width="144" height="24" rx="5" fill="#1f6e5c"/><text x="624" y="26" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="#fff">EDGE SERVER</text>
      <line x1="136" y1="34" x2="136" y2="174" stroke="#303642" stroke-width="2" stroke-dasharray="4 3"/>
      <line x1="624" y1="34" x2="624" y2="174" stroke="#303642" stroke-width="2" stroke-dasharray="4 3"/>
      ${arrows}
    </svg>`;
    tlsNote.textContent = s.detail;
  }
  container.querySelectorAll('#net-tls-pick .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#net-tls-pick .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderTls(Number(btn.dataset.t));
    });
  });
  renderTls(0);

  cleanup.add(() => {});
}
