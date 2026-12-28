import { codeWell, deepDive, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'security',
  num: '17',
  title: 'Security, Isolation & COOP/COEP',
  subtitle: 'Same-Origin Policy, Site Isolation, CORS, CSP & Spectre',
  readTime: '17 min',
  cardDesc:
    'Understand why the browser is the world’s toughest sandbox: Site Isolation processes, Spectre timer coarsening, COOP/COEP/CORP headers that unlock SharedArrayBuffer, CORS preflight, and CSP.',
  labsCount: '2 Interactive Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 17</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">17 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Sandbox · Spectre · Headers</span>
    </div>
    <h1 class="chapter-title">Browser Security, Site Isolation &amp; Same-Origin Policy</h1>
    <p class="chapter-lead">
      Every day you click links to untrusted code written by strangers—and it runs directly on your CPU &amp; GPU without reading your bank tab or encrypting your drive. That safety relies on layered boundaries from OS processes all the way up to HTTP response headers.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you'll learn</div>
      <ul>
        <li><strong>Same-Origin Policy (SOP):</strong> exact tuple <code>(scheme, host, port)</code>—and why <em>embedding</em> differs from <em>reading</em>.</li>
        <li><strong>Site Isolation</strong>: why browsers put cross-site <code>&lt;iframe&gt;</code>s into separate OS processes to block <strong>Spectre</strong> CPU cache side-channels.</li>
        <li>How <strong>COOP + COEP</strong> unlock <code>crossOriginIsolated</code>, high-res timers, and <code>SharedArrayBuffer</code> (tying back to Chapter 04!).</li>
        <li><strong>CORS preflight</strong> (<code>OPTIONS</code>), <strong>CSP</strong> nonces, CSRF <code>SameSite</code> cookies, XSS sinks, and iframe <code>sandbox</code>.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">17.0 First Principles: What Is an "Origin" vs. a "Site"?</h2>
      <p>
        Two terms get mixed up constantly—getting them wrong causes broken cookies, blocked workers, and CORS headaches:
      </p>
      <ul>
        <li><strong>Origin</strong> = <code>(scheme, host, port)</code>. <code>https://app.example.com</code> and <code>https://api.example.com</code> are <strong>different origins</strong> (and <code>http://</code> vs <code>https://</code> are different origins!).</li>
        <li><strong>Site</strong> = <code>(scheme, eTLD+1)</code>. Both <code>app.example.com</code> and <code>api.example.com</code> share the <strong>same site</strong> (<code>https://example.com</code>). Cookies (<code>SameSite</code>) and Chromium's <strong>Site Isolation</strong> process boundaries are keyed by <em>site</em> (thanks to the Public Suffix List so <code>a.github.io</code> and <code>b.github.io</code> stay isolated!).</li>
      </ul>

      <h2 class="section-heading">17.1 Spectre, Site Isolation &amp; Why SharedArrayBuffer Needs Headers</h2>
      <p>
        In 2018, the <strong>Spectre</strong> vulnerability proved that even sandboxed JavaScript could read secrets from <em>other</em> data sitting in the same OS process via speculative execution and CPU cache timing. Browsers responded on two fronts:
      </p>
      <ol>
        <li><strong>Site Isolation:</strong> Never put two untrusted sites in the same renderer process! Now even a full renderer exploit cannot read another site's memory directly.</li>
        <li><strong>Cross-Origin Isolation (<code>COOP</code> + <code>COEP</code>):</strong> High-resolution timers and <strong><code>SharedArrayBuffer</code></strong> (which lets JS build a picosecond-resolution counter thread!) are disabled unless the document proves it shares its process with <em>no unconsented cross-origin bytes</em> by sending both <code>COOP: same-origin</code> and <code>COEP: require-corp</code> (or <code>credentialless</code>).</li>
      </ol>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 17A · Interactive Header Matrix</span>
          <span class="lab-title">COOP / COEP / CORP Cross-Origin Isolation Simulator</span>
        </div>
        <div class="seg-group" id="sec-preset">
          <button class="seg-btn active" data-p="default">Default Web</button>
          <button class="seg-btn" data-p="sab">Unlock SharedArrayBuffer</button>
          <button class="seg-btn" data-p="cred">COEP credentialless</button>
        </div>
      </div>
      <div class="lab-body">
        <div class="controls-grid" style="margin-top:0;padding-top:0;border-top:none">
          <label class="control-item">
            <div class="control-label"><span>Cross-Origin-Opener-Policy (COOP)</span></div>
            <select class="lab-select" id="sec-coop">
              <option value="unsafe-none">unsafe-none (default)</option>
              <option value="same-origin-allow-popups">same-origin-allow-popups</option>
              <option value="same-origin">same-origin</option>
            </select>
          </label>
          <label class="control-item">
            <div class="control-label"><span>Cross-Origin-Embedder-Policy (COEP)</span></div>
            <select class="lab-select" id="sec-coep">
              <option value="unsafe-none">unsafe-none (default)</option>
              <option value="credentialless">credentialless</option>
              <option value="require-corp">require-corp</option>
            </select>
          </label>
          <label class="control-item">
            <div class="control-label"><span>Remote CDN &lt;img&gt; Header</span></div>
            <select class="lab-select" id="sec-corp">
              <option value="none">No CORP / CORS header</option>
              <option value="cross-origin">CORP: cross-origin</option>
              <option value="cors">Access-Control-Allow-Origin: *</option>
            </select>
          </label>
        </div>
        <div class="metrics-row" style="margin-top:1rem">
          <div class="metric-box"><div class="metric-label" style="text-transform:none">crossOriginIsolated</div><div class="metric-value" id="sec-coi">false</div></div>
          <div class="metric-box"><div class="metric-label">SharedArrayBuffer</div><div class="metric-value warn" id="sec-sab">Blocked</div></div>
          <div class="metric-box"><div class="metric-label">performance.now() precision</div><div class="metric-value" id="sec-timer">~100 µs (coarsened)</div></div>
          <div class="metric-box"><div class="metric-label">Remote CDN &lt;img&gt;</div><div class="metric-value teal" id="sec-img">Allowed</div></div>
          <div class="metric-box"><div class="metric-label">OAuth popup window.opener</div><div class="metric-value teal" id="sec-popup">Connected</div></div>
        </div>
        <div class="lab-caption" id="sec-note"></div>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <span class="lab-kicker">Lab 17B · CORS Preflight Inspector</span>
          <span class="lab-title">Simple Request vs. OPTIONS Preflight</span>
        </div>
        <div class="seg-group" id="sec-cors-mode">
          <button class="seg-btn active" data-m="simple">GET /data (simple)</button>
          <button class="seg-btn" data-m="json">POST JSON + Auth Header</button>
          <button class="seg-btn" data-m="delete">DELETE /item/7</button>
        </div>
      </div>
      <div class="lab-body">
        <div id="sec-cors-flow" class="lab-stage" style="padding:1rem;font-family:var(--font-mono);font-size:0.78rem;line-height:1.65;color:#ece8df"></div>
        <div class="lab-caption">Note: A <strong>blocked</strong> CORS response still often <em>reaches</em> the server if it wasn't preflighted! CORS protects the user's browser from letting attacker JS <em>read</em> the reply—CSRF protection still requires <code>SameSite</code> cookies and/or CSRF tokens.</div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">17.2 Defense in Depth: CSP, XSS, CSRF &amp; Modern Defenses</h2>
      <ul>
        <li><strong>Content Security Policy (CSP):</strong> Use strict nonce-based policies (<code>script-src 'nonce-xyz' 'strict-dynamic'</code>) instead of brittle domain allowlists—blocks injected inline <code>&lt;script&gt;</code> even if an XSS bug slips through!</li>
        <li><strong>DOM XSS &amp; Trusted Types:</strong> Assigning untrusted text to <code>el.innerHTML</code> executes HTML/JS. Prefer <code>el.textContent</code> (or enforce <strong>Trusted Types</strong> so raw strings throw on dangerous sinks).</li>
        <li><strong>Clickjacking &amp; Framing:</strong> Set <code>Content-Security-Policy: frame-ancestors 'none'</code> (modern replacement for <code>X-Frame-Options: DENY</code>) so attackers can't overlay an invisible bank button over a fake game.</li>
        <li><strong><code>&lt;iframe sandbox&gt;</code>:</strong> Strips scripts, forms, popups, and same-origin privileges by default—grant back only the minimum (e.g., <code>sandbox="allow-scripts"</code> without <code>allow-same-origin</code>!).</li>
      </ul>
    </div>

    ${codeWell(
      'Production security headers (mirrors this repo’s vercel.json for SharedArrayBuffer)',
      `Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-RANDOM'; frame-ancestors 'none';
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin`,
      'sh'
    )}

    ${deepDive(
      'Why does COEP: credentialless beat require-corp for third-party images?',
      `<p>With <code>require-corp</code>, a single avatar image from a third-party server that forgot to send <code>Cross-Origin-Resource-Policy: cross-origin</code> breaks hard. <strong><code>COEP: credentialless</code></strong> tells the browser to load unannotated cross-origin subresources <em>without cookies or client certs</em>—preventing private credentialed data from entering your process while letting public images load cleanly! (Supported in Chromium &amp; Firefox.)</p>`
    )}

    ${quizHtml(
      'security-q1',
      'Which combination of HTTP response headers enables window.crossOriginIsolated and unlocks SharedArrayBuffer?',
      [
        'Access-Control-Allow-Origin: * alone',
        'Cross-Origin-Opener-Policy: same-origin AND Cross-Origin-Embedder-Policy: require-corp (or credentialless)',
        'X-Frame-Options: DENY AND Strict-Transport-Security',
        'Cache-Control: no-store AND Content-Type: application/wasm',
      ],
      1,
      'COOP isolates your browsing context group from cross-origin popups; COEP guarantees no unconsented cross-origin resources enter your renderer process.'
    )}
  `;
}

export function mount(container, cleanup) {
  const coopEl = container.querySelector('#sec-coop');
  const coepEl = container.querySelector('#sec-coep');
  const corpEl = container.querySelector('#sec-corp');

  function updateMatrix() {
    const coop = coopEl.value;
    const coep = coepEl.value;
    const corp = corpEl.value;

    const isolated = coop === 'same-origin' && (coep === 'require-corp' || coep === 'credentialless');
    const coiEl = container.querySelector('#sec-coi');
    const sabEl = container.querySelector('#sec-sab');
    const timEl = container.querySelector('#sec-timer');
    const imgEl = container.querySelector('#sec-img');
    const popEl = container.querySelector('#sec-popup');
    const noteEl = container.querySelector('#sec-note');

    coiEl.textContent = isolated ? 'true' : 'false';
    coiEl.className = isolated ? 'metric-value teal' : 'metric-value warn';
    sabEl.textContent = isolated ? 'Unlocked ✓' : 'Blocked';
    sabEl.className = isolated ? 'metric-value teal' : 'metric-value warn';
    timEl.textContent = isolated ? '~5 µs (high-res)' : '~100 µs (coarsened)';
    timEl.className = isolated ? 'metric-value blue' : 'metric-value';

    const imgOk = coep === 'unsafe-none' || coep === 'credentialless' || corp !== 'none';
    imgEl.textContent = !imgOk
      ? 'BLOCKED (needs CORP)'
      : coep === 'credentialless' && corp === 'none'
        ? 'Allowed (no cookies)'
        : 'Allowed';
    imgEl.className = imgOk ? 'metric-value teal' : 'metric-value warn';

    popEl.textContent = coop === 'same-origin' ? 'Severed (null)' : 'Connected';
    popEl.className = coop === 'same-origin' ? 'metric-value ochre' : 'metric-value teal';

    noteEl.innerHTML = isolated
      ? 'Process is <strong>cross-origin isolated</strong>: <code>SharedArrayBuffer</code> and high-resolution timers are enabled. Note that cross-origin OAuth popups lose <code>window.opener</code> when <code>COOP: same-origin</code> is active.'
      : 'Not isolated yet. Both <code>COOP: same-origin</code> and <code>COEP: require-corp</code> (or <code>credentialless</code>) are required before the browser enables <code>SharedArrayBuffer</code>.';
  }

  [coopEl, coepEl, corpEl].forEach((el) => el.addEventListener('change', updateMatrix));
  container.querySelectorAll('#sec-preset .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#sec-preset .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (btn.dataset.p === 'default') { coopEl.value = 'unsafe-none'; coepEl.value = 'unsafe-none'; corpEl.value = 'none'; }
      if (btn.dataset.p === 'sab') { coopEl.value = 'same-origin'; coepEl.value = 'require-corp'; corpEl.value = 'cross-origin'; }
      if (btn.dataset.p === 'cred') { coopEl.value = 'same-origin'; coepEl.value = 'credentialless'; corpEl.value = 'none'; }
      updateMatrix();
    });
  });
  updateMatrix();

  const corsFlows = {
    simple: `<div style="color:#52ba9f">1. Direct GET (no OPTIONS preflight — simple method &amp; headers)</div>
<div>→ GET /data HTTP/1.1 | Origin: https://app.example.com</div>
<div>← 200 OK | Access-Control-Allow-Origin: https://app.example.com</div>
<div style="color:#9b9589">Total cost: 1 round trip (RTT).</div>`,
    json: `<div style="color:#e0b45c">1. Preflight triggered (Content-Type: application/json + Authorization)</div>
<div>→ <span style="color:#e28767">OPTIONS</span> /api/save | Access-Control-Request-Method: POST</div>
<div>← 204 No Content | Allow-Headers: Authorization, Content-Type | Max-Age: 86400</div>
<div style="color:#52ba9f">2. Actual request proceeds</div>
<div>→ POST /api/save | Authorization: Bearer ...</div>
<div>← 200 OK | Access-Control-Allow-Origin: https://app.example.com</div>
<div style="color:#9b9589">Total cost: 2 RTT (cached for 24h by Max-Age!).</div>`,
    delete: `<div style="color:#e0724c">1. Preflight mandatory (DELETE is never a "simple" method)</div>
<div>→ <span style="color:#e28767">OPTIONS</span> /item/7 | Access-Control-Request-Method: DELETE</div>
<div>← 204 No Content | Access-Control-Allow-Methods: DELETE</div>
<div style="color:#52ba9f">2. Browser allows destructive request ONLY after server consent</div>
<div>→ DELETE /item/7</div>
<div>← 204 No Content</div>`,
  };
  const flowEl = container.querySelector('#sec-cors-flow');
  flowEl.innerHTML = corsFlows.simple;
  container.querySelectorAll('#sec-cors-mode .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#sec-cors-mode .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      flowEl.innerHTML = corsFlows[btn.dataset.m];
    });
  });

  cleanup.add(() => {});
}
