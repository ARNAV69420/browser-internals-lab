import { codeWell, deepDive, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'storage',
  num: '16',
  title: 'Browser Storage & OPFS',
  subtitle: 'Cookies, Web Storage, Cache API, IndexedDB & OPFS',
  cardDesc: 'Master every storage engine inside the browser—from Cookies and localStorage traps to transactional IndexedDB, Cache API, and near-native OPFS for SQLite-Wasm.',
  readTime: '17 min read',
  labsCount: '2 Live Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 16</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">17 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Persistence &amp; Quotas</span>
    </div>
    <h1 class="chapter-title">Browser Storage &amp; OPFS</h1>
    <p class="chapter-lead">
      JavaScript variables vanish the instant a user refreshes or closes a tab. Modern browsers ship <strong>six distinct persistent storage engines</strong>—from 4&nbsp;KiB HTTP cookies to multi-gigabyte, synchronous binary file systems backing in-browser SQLite. Picking the wrong one silently freezes the main thread, blows past quotas, or exposes session tokens to XSS.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>From basics: how <strong>Origins</strong> isolate storage, disk quotas, and <strong>Best-Effort vs. Persistent</strong> eviction.</li>
        <li>The exact trade-offs between <strong>Cookies</strong>, <code>localStorage</code>, <code>sessionStorage</code>, <strong>Cache API</strong>, <strong>IndexedDB</strong>, and <strong>OPFS</strong>.</li>
        <li>Why <code>localStorage</code> blocks the main thread and why <code>IndexedDB</code> transactions auto-commit when you <code>await fetch()</code>.</li>
        <li>How <strong>OPFS synchronous access handles</strong> inside Web Workers let <code>SQLite-Wasm</code> achieve near-native disk performance.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">16.0 Starting from Basics: Origins, Quotas &amp; Eviction</h2>
      <p>
        Every piece of browser storage is strictly partitioned by <strong>Origin</strong> = <code>(scheme, host, port)</code>. For example, <code>https://app.example.com</code> and <code>https://api.example.com</code> cannot read each other's <code>localStorage</code> or <code>IndexedDB</code>. (Cookies are the lone historical exception, allowing cross-subdomain scoping via the <code>Domain</code> attribute.)
      </p>
      <p>
        Instead of granting infinite disk space, browsers enforce <strong>dynamic quotas</strong>—typically <strong>10% to 80% of free disk space</strong> depending on the engine (Chrome/Edge allow up to ~60% per origin; Safari is stricter, especially for sites not visited in 7 days). By default, storage is <strong>Best-Effort</strong>: if the user's phone runs low on disk, the browser can silently evict an entire origin's data on an LRU (least-recently-used) basis unless you request persistence via <code>navigator.storage.persist()</code>.
      </p>

      <h2 class="section-heading">16.1 The Complete Browser Storage Comparison Matrix</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Storage Engine</th>
              <th>Typical Limit</th>
              <th>Sync / Async</th>
              <th>Workers?</th>
              <th>Data Model</th>
              <th>Sent on HTTP?</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Cookies</strong></td>
              <td>~4 KiB / cookie</td>
              <td>Sync (<code>document.cookie</code>)</td>
              <td>No (use Cookie Store API)</td>
              <td>Key/value strings</td>
              <td><strong>Yes!</strong> (every matching req)</td>
            </tr>
            <tr>
              <td><strong><code>localStorage</code></strong></td>
              <td>~5 MiB</td>
              <td><strong>Sync (blocks UI!)</strong></td>
              <td>No</td>
              <td>UTF-16 strings only</td>
              <td>No</td>
            </tr>
            <tr>
              <td><strong><code>sessionStorage</code></strong></td>
              <td>~5 MiB</td>
              <td>Sync (blocks UI)</td>
              <td>No</td>
              <td>UTF-16 strings (1 tab)</td>
              <td>No</td>
            </tr>
            <tr>
              <td><strong>Cache API</strong></td>
              <td>Origin quota (GiBs)</td>
              <td>Async (Promises)</td>
              <td>Yes (+ Service Worker)</td>
              <td>HTTP <code>Request → Response</code></td>
              <td>No</td>
            </tr>
            <tr>
              <td><strong>IndexedDB</strong></td>
              <td>Origin quota (GiBs)</td>
              <td>Async (Transactions)</td>
              <td>Yes</td>
              <td>Structured Clone + Blobs + Indexes</td>
              <td>No</td>
            </tr>
            <tr>
              <td><strong>OPFS</strong></td>
              <td>Origin quota (GiBs)</td>
              <td>Async main / <strong>Sync Worker!</strong></td>
              <td>Yes (fast handle)</td>
              <td>Raw byte files &amp; dirs</td>
              <td>No</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 16A · Live Browser Storage Inspector</div>
          <div class="lab-title">Real Quota Telemetry &amp; Read/Write Benchmark</div>
        </div>
        <select class="lab-select" id="st-engine-select">
          <option value="local">localStorage (Sync UTF-16)</option>
          <option value="session">sessionStorage (Tab-scoped)</option>
          <option value="idb">IndexedDB (Async Transactional)</option>
        </select>
      </div>
      <div class="lab-body">
        <div class="metrics-row" style="margin-top:0;margin-bottom:0.9rem">
          <div class="metric-box">
            <div class="metric-label">Origin Quota</div>
            <div class="metric-value blue" id="st-quota-val">Querying…</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Origin Usage</div>
            <div class="metric-value teal" id="st-usage-val">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Persistence Mode</div>
            <div class="metric-value ochre" id="st-persist-val">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Last Write Time</div>
            <div class="metric-value" id="st-write-ms">— ms</div>
          </div>
        </div>

        <div class="controls-grid" style="margin-top:0;padding-top:0;border-top:none;margin-bottom:0.85rem">
          <div class="control-item">
            <div class="control-label"><span>Test Key</span><span>Sandbox prefix</span></div>
            <input type="text" id="st-key-input" value="demo_note" maxlength="40" style="padding:0.45rem 0.65rem;font-family:var(--font-mono);font-size:0.82rem;border:1px solid var(--border-strong);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--ink-primary);" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Value / Payload</span><span id="st-bytes-lbl">24 bytes</span></div>
            <input type="text" id="st-val-input" value="hello browser storage!" maxlength="200" style="padding:0.45rem 0.65rem;font-family:var(--font-mono);font-size:0.82rem;border:1px solid var(--border-strong);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--ink-primary);" />
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.55rem">
          <button class="btn btn-sm btn-primary" id="st-save-btn">Write Entry</button>
          <button class="btn btn-sm btn-blue" id="st-bench-btn">Benchmark 64 KiB Write</button>
          <button class="btn btn-sm btn-warn" id="st-clear-btn">Delete Sandbox Keys</button>
        </div>

        <div class="hex-detail" id="st-status-log" style="margin-top:0.85rem;font-family:var(--font-mono);font-size:0.76rem">
          Ready. Click <strong>Write Entry</strong> or <strong>Benchmark 64 KiB Write</strong> to test real storage in your browser.
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">16.2 Cookies &amp; Web Storage (<code>localStorage</code> / <code>sessionStorage</code>)</h2>
      <p>
        <strong>Cookies</strong> exist to attach small authentication/session tokens onto every HTTP request automatically. That power comes with strict security flags you must get right:
      </p>
      <ul>
        <li><strong><code>HttpOnly</code></strong> — Hides the cookie from <code>document.cookie</code> so injected XSS scripts cannot steal your session ID.</li>
        <li><strong><code>Secure</code></strong> — Sends the cookie exclusively over HTTPS connections.</li>
        <li><strong><code>SameSite=Lax</code> / <code>Strict</code></strong> — Prevents Cross-Site Request Forgery (CSRF) by blocking cookies on unintended third-party form posts.</li>
        <li><strong><code>Partitioned</code> (CHIPS)</strong> — Scopes third-party cookies to the top-level site origin, preventing cross-site tracking without breaking legitimate embeds.</li>
      </ul>
      <p>
        <strong>The Hidden Cost of <code>localStorage</code>:</strong> Because <code>localStorage</code> is <em>synchronous</em> and stores UTF-16 strings only, calling <code>localStorage.getItem()</code> on a 3&nbsp;MiB cached JSON blob literally blocks the UI thread while reading disk, converting UTF-16 characters, and running <code>JSON.parse()</code>. Keep <code>localStorage</code> strictly for tiny preferences (theme, sidebar state, progress flags)—just like this Handbook does!
      </p>

      <h2 class="section-heading">16.3 IndexedDB Internals: Stores, Indexes &amp; Transaction Traps</h2>
      <p>
        <strong>IndexedDB</strong> is a full asynchronous, transactional NoSQL database (backed by LevelDB in Chromium and SQLite in Firefox/Safari) capable of storing gigabytes of nested JavaScript objects, <code>ArrayBuffer</code>s, <code>Blob</code>s, and <code>ImageBitmap</code>s directly via Structured Clone—plus fast secondary <strong>indexes</strong> and <code>IDBKeyRange</code> queries!
      </p>
      <p>
        <strong>The #1 IndexedDB Bug (Auto-Commit Trap):</strong> IDB transactions automatically close the moment the current microtask turn ends with no pending IDB request! If you start a <code>readwrite</code> transaction and then run <code>await fetch('/api')</code> inside it, the browser immediately commits the transaction—and your subsequent <code>store.put()</code> throws <strong><code>TransactionInactiveError</code></strong>. Always finish network fetches <em>before</em> opening the IDB transaction!
      </p>
    </div>

    ${codeWell(
      'Clean Promise-based IndexedDB read/write pattern',
      `function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('handbook_db', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      // Schema changes (object stores & indexes) are ONLY allowed here!
      const store = db.createObjectStore('notes', { keyPath: 'id' });
      store.createIndex('by_updated', 'updatedAt');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putNote(db, note) {
  const tx = db.transaction('notes', 'readwrite');
  tx.objectStore('notes').put(note);
  await new Promise((res, rej) => {
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">16.4 Cache API &amp; OPFS (Near-Native Files + SQLite-Wasm)</h2>
      <p>
        <strong>Cache API</strong> maps HTTP <code>Request</code> objects straight to <code>Response</code> objects (headers + streaming bodies)—perfect for offline PWAs caching HTML, JS, CSS, fonts, and compiled <code>.wasm</code> modules inside a Service Worker.
      </p>
      <p>
        <strong>OPFS (Origin Private File System)</strong> is the newest, fastest storage engine in browsers! Unlike IndexedDB (which wraps every write in B-tree record serialization), OPFS exposes a raw, invisible directory tree of byte files. Inside a <strong>Web Worker</strong>, calling <code>fileHandle.createSyncAccessHandle()</code> gives you <strong>synchronous, in-place byte-offset reads and writes</strong>—zero Structured Clone overhead, zero transaction wrapper bloat, and up to <strong>3–10× faster random writes than IndexedDB!</strong> That is exactly how <code>SQLite-Wasm</code> and <code>DuckDB-Wasm</code> run full relational databases directly inside a browser tab.
      </p>
    </div>

    ${codeWell(
      'OPFS Synchronous Access Handle inside a Web Worker (near-native speed)',
      `// Runs inside a dedicated Web Worker (createSyncAccessHandle is Worker-only!)
const root = await navigator.storage.getDirectory();
const fileHandle = await root.getFileHandle('database.sqlite', { create: true });
const access = await fileHandle.createSyncAccessHandle();

const encoder = new TextEncoder();
const bytes = encoder.encode('SQLite page bytes...');
// In-place random-access write at exact byte offset 4096!
access.write(bytes, { at: 4096 });
access.flush();

console.log('File size:', access.getSize(), 'bytes');
access.close(); // release exclusive lock when done`,
      'js'
    )}

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 16B · Interactive Architecture Picker</div>
          <div class="lab-title">Pick the Right Browser Storage Engine</div>
        </div>
      </div>
      <div class="lab-body">
        <p style="font-size:0.87rem;color:var(--ink-secondary);margin-top:0;margin-bottom:0.75rem">Toggle the requirements for your feature:</p>
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.95rem" id="st-req-chips">
          <button class="seg-btn" data-req="http" style="border:1px solid var(--border)">Sent on HTTP requests</button>
          <button class="seg-btn" data-req="tab" style="border:1px solid var(--border)">Scoped to 1 tab</button>
          <button class="seg-btn" data-req="tiny" style="border:1px solid var(--border)">Tiny (&lt; 100 KiB)</button>
          <button class="seg-btn" data-req="assets" style="border:1px solid var(--border)">Offline URL/asset cache</button>
          <button class="seg-btn" data-req="query" style="border:1px solid var(--border)">Structured objects / indexes</button>
          <button class="seg-btn" data-req="binary" style="border:1px solid var(--border)">Sync Worker byte I/O / SQLite</button>
        </div>
        <div class="hex-detail" id="st-rec-box" style="margin-top:0;padding:0.9rem 1rem">
          <strong>Recommendation:</strong> Select one or more requirements above to see the best browser storage engine and why.
        </div>
      </div>
    </div>

    ${deepDive(
      'Checking Storage Quotas & Requesting Persistent Storage',
      `<p>Always check how much space you actually have before caching gigabytes of video or ML weights—and remember browsers may deny <code>persist()</code> unless the site is bookmarked, installed as a PWA, or has high user engagement:</p>` +
        codeWell(
          'StorageManager API',
          `const { quota, usage } = await navigator.storage.estimate();
console.log(\`Using \${(usage / 1e6).toFixed(2)} MB of \${(quota / 1e9).toFixed(2)} GB\`);

const isPersistent = await navigator.storage.persisted();
if (!isPersistent) {
  const granted = await navigator.storage.persist();
  console.log('Persistent storage granted?', granted);
}`,
          'js'
        )
    )}

    ${quizHtml(
      'storage-q1',
      'Why does calling await fetch(...) inside an active IndexedDB readwrite transaction throw TransactionInactiveError?',
      [
        'IndexedDB forbids storing JSON returned from HTTP requests',
        'IDB transactions auto-commit once the event loop turn finishes with no pending IDB request',
        'fetch() automatically clears the browser origin quota',
        'IndexedDB only works inside Service Workers',
      ],
      1,
      'IndexedDB keeps a transaction alive only while IDB requests are queued. Yielding across an async fetch() lets the transaction auto-commit, making later writes fail.'
    )}

    <div class="prose">
      <h2 class="section-heading">16.5 Engine Internals: LevelDB/SQLite, Partitioning, BFCache &amp; OPFS VFS</h2>
      <p>
        Under the JavaScript APIs, browsers are running battle-tested embedded databases—and enforcing strict privacy and lifecycle rules that explain many subtle production bugs:
      </p>
      <ul>
        <li><strong>Backing Engines (LSM-Tree vs. B-Tree):</strong> Chromium backs <code>IndexedDB</code> with <strong>LevelDB</strong> (an append-heavy LSM-tree optimized for fast writes, periodically compacted into SSTables) while storing oversized Blobs as separate files. Firefox and Safari back <code>IndexedDB</code> with <strong>SQLite</strong> (a page-oriented B-tree using WAL journaling). That's why large range scans, transaction overhead, and multi-megabyte structured-clone latencies differ noticeably across engines!</li>
        <li><strong>Third-Party Storage Partitioning &amp; Safari ITP:</strong> Modern browsers key storage by <code>(top-level-site, frame-origin)</code> so an embedded widget on <code>site-a.com</code> cannot read the same <code>localStorage</code> or <code>IndexedDB</code> it wrote on <code>site-b.com</code>. On top of that, Safari's <strong>ITP</strong> can evict script-writable storage after <strong>7 days without user interaction</strong> on the origin—unless the app is installed to the Home Screen or re-hydrates from a server/sync layer.</li>
        <li><strong>BFCache Killers (Back/Forward Cache):</strong> Browsers freeze entire pages in memory for instant Back/Forward navigation. Holding an open <code>IndexedDB</code> transaction, active <code>WebSocket</code>, or <code>navigator.locks</code> lease blocks BFCache! Close or release handles in the <code>pagehide</code> event (never <code>unload</code>) and reopen them in <code>pageshow</code> when <code>e.persisted</code> is true.</li>
        <li><strong>How SQLite Runs at Native Speed Inside OPFS:</strong> Compiling SQLite to WebAssembly is easy; making <code>fsync()</code> and random 4&nbsp;KiB page writes fast is the hard part. Official <strong>sqlite3-wasm</strong> registers a custom <strong>VFS (Virtual File System)</strong> running inside a Worker that maps database file offsets straight onto <code>FileSystemSyncAccessHandle.read(buf, { at })</code> / <code>write(buf, { at })</code>. For multi-tab access, one leader tab holds the OPFS handle using <strong>Web Locks</strong> (or a <code>SharedArrayBuffer</code> + <code>Atomics</code> RPC proxy bridges requests from other tabs).</li>
      </ul>
    </div>

    ${codeWell(
      'Cross-tab leader election with Web Locks API (prevents OPFS corruption)',
      `// Only ONE tab at a time acquires the exclusive OPFS database lock.
// If the user closes that tab, the browser AUTOMATICALLY releases the lock
// and hands ownership to the next waiting tab—no fragile heartbeat timers!
await navigator.locks.request('app-opfs-db-writer', { mode: 'exclusive' }, async () => {
  const root = await navigator.storage.getDirectory();
  const file = await root.getFileHandle('app.sqlite', { create: true });

  // Inside a Worker: open SyncAccessHandle and serve SQL queries until tab closes
  const closePromise = new Promise((resolve) =>
    window.addEventListener('pagehide', resolve, { once: true })
  );
  await closePromise; // keep lock cleanly until BFCache / page unload
});`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  const PREFIX = 'bil_sandbox_';
  const engineSel = container.querySelector('#st-engine-select');
  const keyIn = container.querySelector('#st-key-input');
  const valIn = container.querySelector('#st-val-input');
  const bytesLbl = container.querySelector('#st-bytes-lbl');
  const logEl = container.querySelector('#st-status-log');
  const writeMsEl = container.querySelector('#st-write-ms');

  const updateBytesLbl = () => {
    bytesLbl.textContent = `${new TextEncoder().encode(valIn.value).length} bytes`;
  };
  valIn.addEventListener('input', updateBytesLbl);
  updateBytesLbl();

  // Query real navigator.storage telemetry
  if (navigator.storage && navigator.storage.estimate) {
    navigator.storage
      .estimate()
      .then(({ quota, usage }) => {
        const qEl = container.querySelector('#st-quota-val');
        const uEl = container.querySelector('#st-usage-val');
        if (qEl) qEl.textContent = quota ? `${(quota / (1024 * 1024 * 1024)).toFixed(2)} GiB` : 'N/A';
        if (uEl) uEl.textContent = usage !== undefined ? `${(usage / 1024).toFixed(1)} KiB` : 'N/A';
      })
      .catch(() => {});
  }
  if (navigator.storage && navigator.storage.persisted) {
    navigator.storage
      .persisted()
      .then((p) => {
        const pEl = container.querySelector('#st-persist-val');
        if (pEl) {
          pEl.textContent = p ? 'Persistent ✓' : 'Best-Effort';
          pEl.className = 'metric-value ' + (p ? 'teal' : 'ochre');
        }
      })
      .catch(() => {});
  }

  function openSandboxIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('bil_storage_sandbox', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function writeEntry(key, val) {
    const mode = engineSel.value;
    const t0 = performance.now();
    if (mode === 'local') {
      localStorage.setItem(PREFIX + key, val);
    } else if (mode === 'session') {
      sessionStorage.setItem(PREFIX + key, val);
    } else {
      const db = await openSandboxIDB();
      await new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(val, key);
        tx.oncomplete = res;
        tx.onerror = () => rej(tx.error);
      });
      db.close();
    }
    return performance.now() - t0;
  }

  container.querySelector('#st-save-btn').addEventListener('click', async () => {
    try {
      const key = (keyIn.value || 'item').trim();
      const ms = await writeEntry(key, valIn.value);
      writeMsEl.textContent = `${ms.toFixed(2)} ms`;
      logEl.innerHTML = `Saved <strong>${engineSel.options[engineSel.selectedIndex].text.split(' ')[0]}</strong> key <code>${key}</code> (${new TextEncoder().encode(valIn.value).length} B) in <strong>${ms.toFixed(2)} ms</strong>.`;
    } catch (err) {
      logEl.innerHTML = `<span style="color:var(--accent-vermilion)">Write failed: ${err.message}</span>`;
    }
  });

  container.querySelector('#st-bench-btn').addEventListener('click', async () => {
    try {
      const payload = 'X'.repeat(65536); // 64 KiB ASCII payload
      const ms = await writeEntry('bench_64k', payload);
      writeMsEl.textContent = `${ms.toFixed(2)} ms`;
      logEl.innerHTML = `Wrote <strong>64 KiB</strong> to <strong>${engineSel.options[engineSel.selectedIndex].text.split(' ')[0]}</strong> in <strong>${ms.toFixed(2)} ms</strong>. (Compare sync <code>localStorage</code> vs async <code>IndexedDB</code>!)`;
    } catch (err) {
      logEl.innerHTML = `<span style="color:var(--accent-vermilion)">Benchmark failed: ${err.message}</span>`;
    }
  });

  container.querySelector('#st-clear-btn').addEventListener('click', async () => {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
    Object.keys(sessionStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => sessionStorage.removeItem(k));
    try {
      const db = await openSandboxIDB();
      await new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').clear();
        tx.oncomplete = res;
        tx.onerror = () => rej(tx.error);
      });
      db.close();
    } catch {}
    logEl.innerHTML = 'Deleted all sandbox test keys from localStorage, sessionStorage, and IndexedDB. (Handbook reading progress was untouched!)';
  });

  // --- Lab 16B: Decision Finder ---
  const selected = new Set();
  const recBox = container.querySelector('#st-rec-box');

  function updateRec() {
    if (!selected.size) {
      recBox.innerHTML = '<strong>Recommendation:</strong> Toggle one or more requirements above to see the best storage API.';
      return;
    }
    let rec = 'IndexedDB', why = 'Default choice for async, durable, non-blocking client storage across main thread and Workers.';
    if (selected.has('http')) {
      rec = 'HTTP Cookies (HttpOnly + Secure + SameSite=Lax)';
      why = 'Only cookies are automatically attached by the browser onto matching HTTP requests and hidden from XSS via HttpOnly.';
    } else if (selected.has('binary')) {
      rec = 'OPFS (Origin Private File System)';
      why = 'createSyncAccessHandle() inside a Web Worker delivers near-native byte-offset random I/O—ideal for SQLite-Wasm, DuckDB, and video editing.';
    } else if (selected.has('assets')) {
      rec = 'Cache API';
      why = 'Purpose-built for storing HTTP Request/Response pairs (JS, CSS, fonts, WASM, API GET caches) seamlessly with Service Workers.';
    } else if (selected.has('tab') && selected.has('tiny')) {
      rec = 'sessionStorage';
      why = 'Isolated per browser tab and automatically cleared when the tab closes—great for multi-step form drafts.';
    } else if (selected.has('tiny') && !selected.has('query')) {
      rec = 'localStorage';
      why = 'Simple synchronous key/value API for tiny UI preferences like dark mode or sidebar state (< 100 KiB).';
    } else if (selected.has('query')) {
      rec = 'IndexedDB';
      why = 'Supports secondary indexes, key-range scans, Blobs, and atomic transactions without blocking rendering.';
    }
    recBox.innerHTML = `<strong>Best fit → ${rec}</strong><div style="margin-top:0.25rem;color:var(--ink-secondary)">${why}</div>`;
  }

  container.querySelectorAll('#st-req-chips .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = btn.dataset.req;
      if (selected.has(r)) {
        selected.delete(r);
        btn.classList.remove('active');
        btn.style.background = '';
        btn.style.color = '';
      } else {
        selected.add(r);
        btn.classList.add('active');
        btn.style.background = 'var(--accent-blue)';
        btn.style.color = '#fff';
      }
      updateRec();
    });
  });

  cleanup.add(() => {});
}
