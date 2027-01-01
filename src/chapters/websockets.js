import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'websockets',
  num: '21',
  title: 'WebSockets, SSE & WebTransport',
  subtitle: 'RFC 6455 frames, QUIC streams & head-of-line blocking',
  cardDesc: 'Learn real-time web networking from first principles: inspect live RFC 6455 WebSocket binary frames, compare SSE/WebRTC/WebTransport, and simulate TCP vs. QUIC packet loss.',
  readTime: '14 min read',
  labsCount: '2 Live Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 21</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">14 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Modern Real-Time Networking</span>
    </div>
    <h1 class="chapter-title">WebSockets, SSE &amp; WebTransport</h1>
    <p class="chapter-lead">
      Classic HTTP works like mailing letters: the browser asks, the server replies, and the conversation ends. Real-time apps—collaborative cursors, live trading feeds, multiplayer games, and streaming AI tokens—need <strong>persistent, low-latency pipes</strong>. Here is how WebSockets work down to the single bit, plus the modern HTTP/3 alternatives replacing them.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>From basics: why polling wastes bandwidth and how HTTP upgrades into a full-duplex WebSocket via status <code>101</code>.</li>
        <li>The exact <strong>RFC 6455 binary frame layout</strong> (FIN, Opcode, MASK bit, payload length, and 4-byte XOR masking).</li>
        <li>When to pick <strong>WebSocket</strong> vs. <strong>SSE</strong> (LLM token streaming) vs. <strong>WebRTC</strong> vs. <strong>WebTransport (HTTP/3 / QUIC)</strong>.</li>
        <li>Why a single dropped packet stalls WebSockets (<strong>TCP head-of-line blocking</strong>) while WebTransport keeps flowing.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">21.0 Starting from Basics: From Polling to Full-Duplex</h2>
      <p>
        Suppose you are building a chat app. With ordinary <code>fetch()</code>, the server has <strong>no way to call the browser first</strong> when a friend sends a message. Historically, developers tried workarounds:
      </p>
      <ul>
        <li><strong>Short Polling:</strong> Browser sends <code>GET /messages</code> every 1 second. Most responses are empty, yet every request pays ~300–800 bytes of HTTP headers!</li>
        <li><strong>Long Polling:</strong> Server holds the request open until a message arrives, sends it, and immediately waits for the browser to reopen another request.</li>
        <li><strong>WebSocket (2011, RFC 6455):</strong> Browser and server upgrade a single TCP connection into a permanent, two-way (<strong>full-duplex</strong>) stream where either side can push messages anytime with only <strong>2–6 bytes</strong> of framing overhead!</li>
      </ul>

      <h2 class="section-heading">21.1 The HTTP 101 Upgrade Handshake &amp; Frame Header</h2>
      <p>
        Every WebSocket begins as a plain HTTP/1.1 request carrying <code>Upgrade: websocket</code> and a random base64 nonce (<code>Sec-WebSocket-Key</code>). The server concatenates that key with the fixed RFC GUID <code>258EAFA5-E914-47DA-95CA-C5AB0DC85B11</code>, hashes it with SHA-1, base64-encodes the result into <code>Sec-WebSocket-Accept</code>, and responds <strong><code>HTTP/1.1 101 Switching Protocols</code></strong>. From that millisecond on, HTTP disappears and raw binary frames flow in both directions:
      </p>
      <div class="formula-block">
        <span>Byte 0: [FIN | RSV1-3 | Opcode (4b)] &nbsp;&nbsp;|&nbsp;&nbsp; Byte 1: [MASK (1b) | Len (7b)]</span>
        <span class="formula-note">Client → Server MUST XOR-mask payload bytes with 4 random bytes</span>
      </div>
      <p>
        <strong>Why does the browser mask client-to-server bytes?</strong> To prevent buggy older HTTP proxies from being tricked into caching raw WebSocket payload bytes that happen to look like a forged <code>GET /admin HTTP/1.1</code> request (cache-poisoning attacks)!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 21A · Wire-Level Inspector</div>
          <div class="lab-title">Live RFC 6455 WebSocket Binary Frame Encoder</div>
        </div>
        <select class="lab-select" id="ws-opcode">
          <option value="1" selected>0x1 · Text (UTF-8)</option>
          <option value="2">0x2 · Binary</option>
          <option value="9">0x9 · Ping Control</option>
          <option value="8">0x8 · Close Control</option>
        </select>
      </div>
      <div class="lab-body">
        <div class="controls-grid" style="margin-top:0;padding-top:0;border-top:none;margin-bottom:0.85rem">
          <div class="control-item">
            <div class="control-label"><span>Payload Message</span><span id="ws-len-lbl">5 bytes</span></div>
            <input type="text" id="ws-msg-input" value="hello" maxlength="40" style="padding:0.45rem 0.65rem;font-family:var(--font-mono);font-size:0.82rem;border:1px solid var(--border-strong);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--ink-primary);" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Direction</span><span id="ws-dir-lbl">Client → Server</span></div>
            <div class="seg-group" id="ws-mask-group">
              <button class="seg-btn active" data-mask="1">Masked (Client)</button>
              <button class="seg-btn" data-mask="0">Unmasked (Server)</button>
            </div>
          </div>
        </div>

        <div class="hex-legend">
          <span class="hex-pill" style="background:rgba(184,74,39,0.16);border-color:#b84a27">Byte 0: FIN + Opcode</span>
          <span class="hex-pill" style="background:rgba(27,77,107,0.16);border-color:#1b4d6b">Byte 1: MASK + Len</span>
          <span class="hex-pill" style="background:rgba(154,101,16,0.18);border-color:#9a6510">Masking Key (4B)</span>
          <span class="hex-pill" style="background:rgba(31,110,92,0.16);border-color:#1f6e5c">Payload (XOR'd)</span>
        </div>

        <div class="hex-dump" id="ws-frame-bytes" style="min-height:70px;align-items:center"></div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">Header Overhead</div>
            <div class="metric-value blue" id="ws-hdr-val">6 bytes</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Total Frame Size</div>
            <div class="metric-value teal" id="ws-tot-val">11 bytes</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">HTTP GET Equivalent</div>
            <div class="metric-value warn">~400+ bytes</div>
          </div>
        </div>
        <div class="lab-caption" id="ws-bit-detail"></div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">21.2 Modern Real-Time Stack: SSE, WebRTC &amp; WebTransport</h2>
      <p>
        WebSockets are great—but in 2026 you have <strong>four distinct tools</strong> depending on whether you need server-push only, peer-to-peer UDP, or multiplexed HTTP/3 streams:
      </p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Protocol</th>
              <th>Transport</th>
              <th>Direction</th>
              <th>Head-of-Line Blocking?</th>
              <th>Sweet Spot</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>SSE (<code>EventSource</code>)</strong></td>
              <td>HTTP/2 or HTTP/3</td>
              <td>Server → Client</td>
              <td>None on HTTP/2+</td>
              <td><strong>AI token streaming</strong>, live dashboards, notifications (built-in auto-reconnect!)</td>
            </tr>
            <tr>
              <td><strong>WebSocket</strong></td>
              <td>TCP (RFC 6455)</td>
              <td>Full-duplex</td>
              <td><strong>Yes!</strong> (1 lost packet stalls all messages)</td>
              <td>Chat apps, collaborative docs, universal browser support</td>
            </tr>
            <tr>
              <td><strong>WebRTC DataChannel</strong></td>
              <td>UDP + SCTP/ICE</td>
              <td>Peer-to-Peer</td>
              <td>Optional</td>
              <td>Voice/video calls, P2P file transfer, low-latency multiplayer</td>
            </tr>
            <tr>
              <td><strong>WebTransport</strong></td>
              <td><strong>HTTP/3 (QUIC / UDP)</strong></td>
              <td>Multiplexed + Datagrams</td>
              <td><strong>No!</strong> Independent streams</td>
              <td>Next-gen multiplayer games, live media, ultra-low-latency feeds</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 class="section-heading">21.3 Live Simulation: TCP Head-of-Line Blocking vs. QUIC</h2>
      <p>
        Because WebSocket runs over a single ordered TCP byte stream, if packet <strong>#1</strong> on Stream A gets dropped by Wi-Fi interference, the OS <em>holds back</em> packets on Streams B and C even though they arrived safely! Click <strong>Drop 1 Packet</strong> below to watch WebSocket stall while <strong>WebTransport (QUIC)</strong> keeps delivering independent streams immediately.
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 21B · Transport Layer Comparison</div>
          <div class="lab-title">WebSocket (TCP) vs. WebTransport (HTTP/3 QUIC)</div>
        </div>
        <button class="btn btn-sm btn-warn" id="ws-drop-btn">Drop 1 Packet (Simulate Loss)</button>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="ws-hol-canvas" width="680" height="205"></canvas>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">WebSocket Delivered</div>
            <div class="metric-value warn" id="ws-tcp-cnt">0</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">WebTransport Delivered</div>
            <div class="metric-value teal" id="ws-quic-cnt">0</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">TCP Stream Status</div>
            <div class="metric-value" id="ws-tcp-state">Flowing</div>
          </div>
        </div>
      </div>
    </div>

    ${codeWell(
      'Production WebSocket Reconnect + Modern SSE & WebTransport Snippets',
      `// 1. WebSocket with exponential backoff reconnect
function connectWS(url, attempt = 0) {
  const ws = new WebSocket(url);
  ws.binaryType = 'arraybuffer'; // skip Blob wrapping for fast binary frames
  ws.onclose = () => {
    const delay = Math.min(30000, 500 * 2 ** attempt);
    setTimeout(() => connectWS(url, attempt + 1), delay);
  };
  return ws;
}

// 2. Server-Sent Events (perfect for LLM / AI streaming tokens!)
const es = new EventSource('/api/stream');
es.onmessage = (e) => appendToken(e.data);

// 3. WebTransport (HTTP/3 QUIC) — unreliable datagrams for games!
const transport = new WebTransport('https://example.com:443/live');
await transport.ready;
const writer = transport.datagrams.writable.getWriter();
await writer.write(new Uint8Array([1, 42, 99]));`,
      'js'
    )}

    ${deepDive(
      'What about heartbeat Ping / Pong frames & zombie connections?',
      `<p>Mobile switches from Wi-Fi to 5G frequently leave TCP sockets "half-open"—neither side notices until sending fails. Servers send RFC 6455 <strong>Ping (<code>0x9</code>)</strong> control frames every 20–30 seconds; browsers automatically reply with <strong>Pong (<code>0xA</code>)</strong> at the protocol layer (even if JavaScript is busy!). If no Pong arrives within a timeout, the server cleanly closes and frees the socket.</p>`
    )}

    <div class="prose">
      <h2 class="section-heading">21.4 Extended Lengths, Backpressure &amp; Horizontal Scaling</h2>
      <ul>
        <li><strong>RFC 6455 Payload Length Tiers:</strong> The 7-bit length field handles tiny messages directly (<code>0–125 bytes</code>). Value <strong><code>126</code></strong> signals that the next <strong>2 bytes</strong> hold a 16-bit length (up to 65&nbsp;KiB). Value <strong><code>127</code></strong> signals the next <strong>8 bytes</strong> hold a 64-bit length—allowing gigabyte binary frames inside the exact same protocol!</li>
        <li><strong>Backpressure (<code>ws.bufferedAmount</code>):</strong> Streaming 60 frames/sec to a user on a slow 3G train silently piles unsent megabytes into RAM until the tab or server crashes with OOM. Always check <code>if (ws.bufferedAmount &lt; MAX_BUF) ws.send(chunk)</code> (dropping or coalescing stale state frames when congested!).</li>
        <li><strong>Compression &amp; Security (<code>permessage-deflate</code>):</strong> Cuts repetitive JSON bandwidth by 60–80%, but watch CPU cost under thousands of connections—and never compress secret cookies alongside attacker-controlled text (CRIME/BREACH length-oracle risk).</li>
        <li><strong>Scaling Beyond 1 Server:</strong> Unlike stateless REST APIs, every client holds a live TCP socket pinned to <em>one</em> backend node. Scale horizontally by putting a fast Pub/Sub backplane (<strong>Redis Streams, NATS, or Kafka</strong>) behind your WebSocket fleet so Server A can broadcast messages to users connected to Server B!</li>
        <li><strong>QUIC Connection Migration (WebTransport):</strong> Every QUIC connection carries a cryptographic <strong>Connection ID</strong> instead of relying solely on <code>(IP, port)</code>. Walk out of your house switching from Wi-Fi to 5G and a WebTransport session keeps flowing without dropping or redoing the TLS handshake!</li>
      </ul>
    </div>

    ${quizHtml(
      'ws-q1',
      'Why does WebTransport (HTTP/3 over QUIC) handle packet loss better than a WebSocket (TCP) when sending independent real-time streams?',
      [
        'WebTransport compresses JSON twice as tightly as WebSockets',
        'QUIC multiplexes independent streams over UDP so one lost packet only pauses its own stream—no TCP head-of-line blocking',
        'WebTransport disables TLS encryption to save CPU time',
        'WebSockets cannot send binary ArrayBuffers',
      ],
      1,
      'TCP enforces strict global ordering across every byte on the connection. QUIC separates streams independently (and also offers unreliable datagrams), eliminating cross-stream head-of-line blocking.'
    )}

    <div class="prose">
      <h2 class="section-heading">21.5 Wire-Level Realities: Slow Start, Nagle/Delayed-ACK, Fragmentation &amp; Close Codes</h2>
      <p>
        Once a WebSocket or WebTransport stream is open, your app's perceived snappiness is governed by kernel TCP/QUIC timers and binary framing choices far below JavaScript:
      </p>
      <ul>
        <li><strong>Handshake Latency (TCP+TLS vs. QUIC 1-RTT / 0-RTT):</strong> A fresh WebSocket over HTTPS needs TCP's 3-way handshake (1&nbsp;RTT) + TLS 1.3 handshake (1&nbsp;RTT) + HTTP <code>Upgrade</code> (1&nbsp;RTT) = <strong>3&nbsp;RTT</strong> before the first app byte flows. QUIC fuses transport and crypto into <strong>1&nbsp;RTT</strong> (and <strong>0-RTT</strong> on resumed sessions—though never send non-idempotent state mutations in 0-RTT, because attackers can <em>replay</em> captured early-data packets!).</li>
        <li><strong>TCP Slow Start &amp; Congestion Window (<code>cwnd</code>):</strong> New TCP connections begin conservatively at an initial window of ~<strong>10 packets (IW10 ≈ 14&nbsp;KB)</strong> and double each RTT until hitting bandwidth limits or loss—meaning a single lost packet halves <code>cwnd</code> and stalls real-time bursts behind head-of-line retransmission.</li>
        <li><strong>Nagle's Algorithm + Delayed ACK (The 40&nbsp;ms Stall Trap):</strong> Sending lots of tiny 20-byte game/cursor frames over TCP can hit a brutal interaction: <strong>Nagle's algorithm</strong> buffers small writes waiting for an ACK, while the receiver's <strong>Delayed ACK</strong> timer waits up to <strong>40&nbsp;ms</strong> for return data before sending the ACK. Always set <strong><code>TCP_NODELAY</code></strong> on real-time WebSocket servers!</li>
        <li><strong>RFC 6455 Message Fragmentation:</strong> Large messages can be split across frames so urgent control frames (like Ping) can cut in line between chunks: Frame 1 carries <code>FIN=0, opcode=0x2</code> (binary); middle chunks carry <code>FIN=0, opcode=0x0</code> (continuation); the final chunk carries <code>FIN=1, opcode=0x0</code>.</li>
        <li><strong>Key Close Codes, Draining &amp; Binary Framing:</strong> Always inspect <code>event.code</code> on disconnect: <code>1000</code> (normal close), <code>1001</code> (going away/tab reload/deploys—reconnect with jittered exponential backoff to avoid thundering herds!), <code>1006</code> (abnormal drop—no close frame, typical network loss), <code>1008</code> (policy/auth violation), <code>1011</code> (server error). And for high-frequency state updates, replacing JSON strings (<code>{"x":123.45,"y":67.89}</code> ≈ 24&nbsp;bytes + UTF-8/parse overhead) with fixed binary layouts (<strong>DataView / Protobuf / FlatBuffers</strong>) shrinks payloads 3–5× with zero GC churn.</li>
      </ul>
    </div>

    ${codeWell(
      'Zero-allocation 13-byte binary player-state packet using DataView',
      `// Layout: [u8 type=1][u32 playerId][f32 x][f32 y] = 13 bytes total (little-endian)
function encodePos(buf, type, playerId, x, y) {
  const view = new DataView(buf);
  view.setUint8(0, type);
  view.setUint32(1, playerId, true);
  view.setFloat32(5, x, true);
  view.setFloat32(9, y, true);
  return buf; // pass directly to ws.send(buf) or datagram writer!
}

function decodePos(buf) {
  const view = new DataView(buf);
  return {
    type: view.getUint8(0),
    playerId: view.getUint32(1, true),
    x: view.getFloat32(5, true),
    y: view.getFloat32(9, true),
  };
}`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  // --- Lab 21A: RFC 6455 Frame Encoder ---
  const msgInput = container.querySelector('#ws-msg-input');
  const opcodeSel = container.querySelector('#ws-opcode');
  const bytesEl = container.querySelector('#ws-frame-bytes');
  const detailEl = container.querySelector('#ws-bit-detail');
  let masked = true;
  const maskKey = [0x37, 0xfa, 0x21, 0x3d]; // Classic RFC 6455 Section 5.7 example key!

  function encodeFrame() {
    const opcode = Number(opcodeSel.value);
    const enc = new TextEncoder().encode(msgInput.value || '');
    const payload = enc.slice(0, 125); // keep in 7-bit length range for clarity
    const b0 = 0x80 | opcode; // FIN = 1, RSV = 0, Opcode
    const b1 = (masked ? 0x80 : 0x00) | payload.length;

    const chips = [];
    const hx = (n) => n.toString(16).toUpperCase().padStart(2, '0');
    const bin = (n) => n.toString(2).padStart(8, '0');

    chips.push(`<span class="hex-byte sec-magic" title="FIN=1 RSV=000 Opcode=0x${opcode.toString(16)}">0x${hx(b0)}</span>`);
    chips.push(`<span class="hex-byte sec-type" title="MASK=${masked ? 1 : 0} PayloadLen=${payload.length}">0x${hx(b1)}</span>`);
    if (masked) {
      maskKey.forEach((k, i) => {
        chips.push(`<span class="hex-byte sec-memory" title="Mask Key byte ${i}">0x${hx(k)}</span>`);
      });
    }
    payload.forEach((p, i) => {
      const out = masked ? p ^ maskKey[i % 4] : p;
      chips.push(`<span class="hex-byte sec-func" title="raw 0x${hx(p)} ${masked ? `XOR 0x${hx(maskKey[i % 4])} = 0x${hx(out)}` : ''}">0x${hx(out)}</span>`);
    });

    const hdrLen = masked ? 6 : 2;
    bytesEl.innerHTML = chips.join('');
    container.querySelector('#ws-len-lbl').textContent = `${payload.length} bytes`;
    container.querySelector('#ws-hdr-val').textContent = `${hdrLen} bytes`;
    container.querySelector('#ws-tot-val').textContent = `${hdrLen + payload.length} bytes`;
    container.querySelector('#ws-dir-lbl').textContent = masked ? 'Client → Server' : 'Server → Client';
    detailEl.innerHTML =
      `Byte 0 = <code>${bin(b0)}</code> (FIN=<code>1</code>, Opcode=<code>0x${opcode.toString(16)}</code>) · ` +
      `Byte 1 = <code>${bin(b1)}</code> (MASK=<code>${masked ? 1 : 0}</code>, Len=<code>${payload.length}</code>)` +
      (masked ? ` · XOR key = <code>[37 FA 21 3D]</code> (RFC 6455 §5.7)` : ` · Unmasked server frame`);
  }

  msgInput.addEventListener('input', encodeFrame);
  opcodeSel.addEventListener('change', encodeFrame);
  container.querySelectorAll('#ws-mask-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#ws-mask-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      masked = btn.dataset.mask === '1';
      encodeFrame();
    });
  });
  encodeFrame();

  // --- Lab 21B: Head-of-Line Blocking Simulator ---
  const holCanvas = container.querySelector('#ws-hol-canvas');
  let alive = true;
  let rafId = 0;
  let tcpPkts = [];
  let quicPkts = [];
  let spawnTimer = 0;
  let tcpDelivered = 0;
  let quicDelivered = 0;
  let tcpFreezeUntil = 0;
  let lastT = performance.now();
  const STREAM_COLS = ['#d4623d', '#6da8c9', '#4fb096'];

  container.querySelector('#ws-drop-btn').addEventListener('click', () => {
    const now = performance.now();
    tcpFreezeUntil = now + 1700;
    // Mark earliest in-flight stream-0 packet on both sides as lost/retransmitting
    const tLost = tcpPkts.find((p) => p.stream === 0 && !p.lost);
    if (tLost) tLost.lost = true;
    const qLost = quicPkts.find((p) => p.stream === 0 && !p.lost);
    if (qLost) {
      qLost.lost = true;
      qLost.resumeAt = now + 1700;
    }
  });

  function tick(now) {
    if (!alive) return;
    const dt = Math.min((now - lastT) * 0.001, 0.06);
    lastT = now;
    spawnTimer += dt;

    if (spawnTimer > 0.36) {
      spawnTimer = 0;
      const stream = Math.floor(Math.random() * 3);
      tcpPkts.push({ x: 96, stream, lost: false });
      quicPkts.push({ x: 96, stream, lost: false, resumeAt: 0 });
    }

    const tcpBlocked = now < tcpFreezeUntil;
    const speed = 135 * dt;

    // Update TCP (GLOBAL stall if any packet lost!)
    if (!tcpBlocked) {
      tcpPkts.forEach((p) => { p.x += speed; p.lost = false; });
      tcpPkts = tcpPkts.filter((p) => {
        if (p.x > 610) { tcpDelivered++; return false; }
        return true;
      });
    }

    // Update QUIC (ONLY stream 0 pauses when stream 0 loses a packet!)
    quicPkts.forEach((p) => {
      if (p.lost && now < p.resumeAt) return;
      if (p.lost && now >= p.resumeAt) p.lost = false;
      p.x += speed;
    });
    quicPkts = quicPkts.filter((p) => {
      if (p.x > 610) { quicDelivered++; return false; }
      return true;
    });

    const { ctx, w, h } = fitCanvas(holCanvas, 680, 205);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);

    // Dividers
    ctx.strokeStyle = '#2b2f36';
    ctx.beginPath(); ctx.moveTo(14, 102); ctx.lineTo(w - 14, 102); ctx.stroke();

    // Labels
    ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = tcpBlocked ? '#e0724c' : '#9b9589';
    ctx.fillText(tcpBlocked ? 'WEBSOCKET (TCP) · STALLED!' : 'WEBSOCKET (TCP)', 16, 26);
    ctx.fillStyle = '#6db8a3';
    ctx.fillText('WEBTRANSPORT (QUIC)', 16, 124);

    // Draw rails
    for (let s = 0; s < 3; s++) {
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.beginPath();
      ctx.moveTo(96, 44 + s * 18); ctx.lineTo(612, 44 + s * 18);
      ctx.moveTo(96, 140 + s * 18); ctx.lineTo(612, 140 + s * 18);
      ctx.stroke();
    }

    // Draw TCP packets
    tcpPkts.forEach((p) => {
      ctx.fillStyle = p.lost ? '#ff5f40' : STREAM_COLS[p.stream];
      ctx.globalAlpha = tcpBlocked && !p.lost ? 0.55 : 1;
      ctx.fillRect(p.x, 38 + p.stream * 18, 18, 11);
      if (p.lost) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x, 38 + p.stream * 18, 18, 11);
      }
    });
    ctx.globalAlpha = 1;

    // Draw QUIC packets
    quicPkts.forEach((p) => {
      ctx.fillStyle = p.lost ? '#ff5f40' : STREAM_COLS[p.stream];
      ctx.fillRect(p.x, 134 + p.stream * 18, 18, 11);
      if (p.lost) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x, 134 + p.stream * 18, 18, 11);
      }
    });

    // Receiver bar
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(612, 32, 52, 60);
    ctx.fillRect(612, 128, 52, 60);
    ctx.fillStyle = '#f2efe9';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RX', 638, 65);
    ctx.fillText('RX', 638, 161);
    ctx.textAlign = 'left';

    container.querySelector('#ws-tcp-cnt').textContent = tcpDelivered;
    container.querySelector('#ws-quic-cnt').textContent = quicDelivered;
    const st = container.querySelector('#ws-tcp-state');
    st.textContent = tcpBlocked ? 'Blocked (HOL)' : 'Flowing';
    st.className = 'metric-value ' + (tcpBlocked ? 'warn' : 'teal');

    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
  });
}
