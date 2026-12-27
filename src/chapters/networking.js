import { codeWell, deepDive, fitCanvas, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'networking',
  num: '17',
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
      <span>Chapter 17</span>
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
      <h2 class="section-heading first">17.0 First Principles: Latency Beats Bandwidth on Small Assets</h2>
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
          <span class="lab-kicker">Lab 17A · Interactive Waterfall Simulator</span>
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
      <h2 class="section-heading">17.1 Caching Strategy &amp; Service Worker Interception</h2>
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

  cleanup.add(() => {});
}
