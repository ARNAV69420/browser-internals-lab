import { codeWell, deepDive, quizHtml } from '../components/ui.js';

export const meta = {
  id: 'crdt',
  num: '19',
  title: 'Local-First Sync & CRDTs',
  subtitle: 'Offline editing, OPFS, PN-Counters & eventual consistency',
  cardDesc: 'Explore how Figma, Linear, and Zed sync offline edits conflict-free using CRDTs, merging two disconnected peers live against naive last-write-wins.',
  readTime: '13 min read',
  labsCount: '1 Live Sandbox',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 19</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">13 min read</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">Distributed Browser Data</span>
    </div>
    <h1 class="chapter-title">Local-First Sync &amp; CRDTs</h1>
    <p class="chapter-lead">
      Modern web apps feel instant because they write straight to local memory or browser storage (<code>IndexedDB</code> / <strong>OPFS</strong>) first, then sync with peers in the background. But what happens when two users edit the <em>exact same document offline</em> and reconnect an hour later?
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>From basics: why naive <strong>Last-Write-Wins (LWW)</strong> silently destroys offline edits.</li>
        <li>The 3 mathematical laws of <strong>CRDTs</strong>: Commutative, Associative, and Idempotent merges.</li>
        <li>How a <strong>PN-Counter</strong> and <strong>OR-Set</strong> merge replicas with zero central server lock!</li>
        <li>How modern local-first stacks pair CRDTs with <code>SQLite-Wasm</code> and the Origin Private File System (<strong>OPFS</strong>).</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">19.0 Starting from Basics: Why Merging Offline State Is Hard</h2>
      <p>
        Suppose a shopping counter starts at <code>10</code> on both your laptop and your phone. You step onto a subway (offline!). On your phone you tap <strong>+2</strong> (seeing <code>12</code>). On your laptop your teammate taps <strong>+3</strong> (seeing <code>13</code>).
      </p>
      <p>
        When both reconnect, what happens if the server stores a single integer and uses naive <strong>Last-Write-Wins (LWW)</strong>? Whichever device uploads last overwrites the other—so the final count becomes <code>12</code> or <code>13</code> instead of the true sum <strong><code>15</code></strong>! Someone's offline work vanished silently.
      </p>
      <p>
        <strong>CRDTs (Conflict-free Replicated Data Types)</strong> eliminate that problem by designing the data structure so that <em>every possible merge order yields the exact same correct answer</em>, obeying three simple algebra laws:
      </p>
      <ol>
        <li><strong>Commutative:</strong> <code>merge(A, B) === merge(B, A)</code> — arrival order doesn't matter.</li>
        <li><strong>Associative:</strong> <code>merge(merge(A, B), C) === merge(A, merge(B, C))</code> — grouping doesn't matter.</li>
        <li><strong>Idempotent:</strong> <code>merge(A, A) === A</code> — duplicate network packets never double-count!</li>
      </ol>

      <h2 class="section-heading">19.1 How a PN-Counter Never Loses an Edit</h2>
      <p>
        Instead of storing one integer <code>count = 10</code>, a <strong>PN-Counter</strong> stores <em>two tiny maps</em> keyed by Replica ID: one map of total increments <code>P</code> and one map of total decrements <code>N</code>. Each peer only ever writes to its <em>own</em> slot!
      </p>
      <div class="formula-block">
        <span>value = ∑ P[peer] − ∑ N[peer] &nbsp;&nbsp;|&nbsp;&nbsp; merge: P′[k] = max(Pₐ[k], Pᵦ[k])</span>
        <span class="formula-note">Element-wise max() is commutative, associative &amp; idempotent!</span>
      </div>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 19A · Two-Peer Offline Sync</div>
          <div class="lab-title">Naive LWW vs. PN-Counter CRDT Merge Sandbox</div>
        </div>
        <button class="btn btn-sm" id="crdt-reset-btn">Reset Both Peers</button>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div style="background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-md);padding:1rem">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">
              <strong style="font-family:var(--font-mono);font-size:0.82rem;color:var(--accent-blue)">PEER A (Laptop · Offline)</strong>
              <span id="crdt-a-val" style="font-family:var(--font-mono);font-weight:700;font-size:1.1rem">0</span>
            </div>
            <div style="display:flex;gap:0.45rem;margin-bottom:0.65rem">
              <button class="btn btn-sm btn-teal" id="crdt-a-inc">+1</button>
              <button class="btn btn-sm" id="crdt-a-dec">−1</button>
            </div>
            <div id="crdt-a-state" style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-secondary);background:var(--bg-surface);padding:0.55rem;border-radius:4px;border:1px solid var(--border-light)"></div>
          </div>

          <div style="background:var(--bg-page);border:1px solid var(--border);border-radius:var(--radius-md);padding:1rem">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">
              <strong style="font-family:var(--font-mono);font-size:0.82rem;color:var(--accent-vermilion)">PEER B (Phone · Offline)</strong>
              <span id="crdt-b-val" style="font-family:var(--font-mono);font-weight:700;font-size:1.1rem">0</span>
            </div>
            <div style="display:flex;gap:0.45rem;margin-bottom:0.65rem">
              <button class="btn btn-sm btn-teal" id="crdt-b-inc">+1</button>
              <button class="btn btn-sm" id="crdt-b-dec">−1</button>
            </div>
            <div id="crdt-b-state" style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-secondary);background:var(--bg-surface);padding:0.55rem;border-radius:4px;border:1px solid var(--border-light)"></div>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-top:0.95rem">
          <button class="btn btn-blue" id="crdt-sync-ab">Sync CRDT (A ↔ B)</button>
          <button class="btn" id="crdt-sync-dup">Duplicate Packet (Merge A→B Twice)</button>
          <button class="btn btn-warn" id="crdt-lww-btn">Compare Naive Last-Write-Wins</button>
        </div>

        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">True Net Total (All Edits)</div>
            <div class="metric-value teal" id="crdt-true-val">0</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Naive LWW Result</div>
            <div class="metric-value warn" id="crdt-lww-val">—</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Synced Status</div>
            <div class="metric-value blue" id="crdt-status-val">In sync</div>
          </div>
        </div>
        <div class="lab-caption" id="crdt-log">
          Edit both Peer A and Peer B offline, then try <strong>Duplicate Packet</strong> to prove idempotency, or compare against <strong>Naive Last-Write-Wins</strong>!
        </div>
      </div>
    </div>

    ${codeWell(
      'Minimal PN-Counter CRDT in 18 lines of JavaScript',
      `function createCounter(peerId) {
  return { peerId, P: {}, N: {} };
}

const inc = (c, d = 1) => { c.P[c.peerId] = (c.P[c.peerId] || 0) + d; };
const dec = (c, d = 1) => { c.N[c.peerId] = (c.N[c.peerId] || 0) + d; };

const value = (c) =>
  Object.values(c.P).reduce((a, b) => a + b, 0) -
  Object.values(c.N).reduce((a, b) => a + b, 0);

// Commutative, associative & idempotent merge!
function merge(target, incoming) {
  for (const [k, v] of Object.entries(incoming.P))
    target.P[k] = Math.max(target.P[k] || 0, v);
  for (const [k, v] of Object.entries(incoming.N))
    target.N[k] = Math.max(target.N[k] || 0, v);
}`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">19.2 Where Local-First Apps Store Data in the Browser</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Storage API</th>
              <th>Best For</th>
              <th>Why It Matters</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong><code>localStorage</code></strong></td>
              <td>Tiny preferences (&lt;5&nbsp;MiB)</td>
              <td>Synchronous strings only—blocks the main thread on big reads.</td>
            </tr>
            <tr>
              <td><strong><code>IndexedDB</code></strong></td>
              <td>Structured objects &amp; CRDT logs</td>
              <td>Asynchronous, transactional, stores binary <code>Uint8Array</code> deltas.</td>
            </tr>
            <tr>
              <td><strong>OPFS (Origin Private File System)</strong></td>
              <td><code>SQLite-Wasm</code>, DuckDB, video editors</td>
              <td>Near-native random-access byte files inside a Web Worker!</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    ${deepDive(
      'How do real text editors (Yjs / Automerge / Zed) do CRDTs for strings?',
      `<p>A string CRDT cannot just take <code>max()</code> of characters. Instead, libraries like <strong>Yjs</strong>, <strong>Automerge</strong>, and <strong>Loro</strong> assign every inserted character a globally unique <code>(replicaId, logicalClock)</code> ID and remember which character ID stood immediately to its left when typed. Deleted characters become invisible <em>tombstones</em> (or get compacted in binary runs) so concurrent inserts at the same cursor position sort deterministically by clock/ID across every device on Earth.</p>`
    )}

    <div class="prose">
      <h2 class="section-heading">19.3 Vector Clocks, Delta Sync, Tombstones &amp; List Ordering</h2>
      <ul>
        <li><strong>Wall Clocks Lie—Use Logical Clocks:</strong> Device clocks drift by seconds or minutes! <strong>Lamport Clocks</strong> increment a counter on every event (<code>ts = max(local, remote) + 1</code>). <strong>Vector Clocks</strong> store one counter <em>per peer</em> (<code>{ A: 3, B: 2 }</code>), letting you mathematically prove whether edit X <em>happened before</em> edit Y or happened <em>concurrently</em> offline!</li>
        <li><strong>Three CRDT Sync Strategies:</strong>
          <ul>
            <li><strong>State-based (CvRDT):</strong> Send the whole state and call <code>merge()</code>. Dead simple, resilient to packet loss, heavier bandwidth.</li>
            <li><strong>Operation-based (CmRDT):</strong> Send only tiny ops (<code>+1</code>). Tiny payloads, but requires reliable, exactly-once causal delivery.</li>
            <li><strong>Delta-state CRDT (Best of Both!):</strong> Used by Yjs/Automerge/Loro—ships only the compact changed <em>delta</em> while keeping idempotent <code>merge()</code> safety!</li>
          </ul>
        </li>
        <li><strong>Fractional Indexing (Reordering Kanban / Todo Lists):</strong> Instead of renumbering 1,000 items when dragging row 999 to the top, assign string keys between neighbors (e.g., inserting between <code>"a0"</code> and <code>"a1"</code> gives <code>"a0V"</code>)—<strong>O(1) single-row write!</strong></li>
        <li><strong>Tombstone Garbage Collection:</strong> Deleting an item in a CRDT usually marks it with a hidden tombstone so late offline peers don't resurrect it. Modern engines periodically compact old tombstones once all known peers acknowledge a causal watermark—and can <strong>end-to-end encrypt</strong> every delta so the sync relay never sees plaintext!</li>
      </ul>
    </div>

    ${quizHtml(
      'crdt-q1',
      'What does it mean for a CRDT merge() function to be idempotent?',
      [
        'Merging requires a central server to assign timestamps first',
        'Applying the same peer update twice produces the exact same state as applying it once',
        'Deletes always win over concurrent inserts',
        'Offline edits are discarded after 60 seconds',
      ],
      1,
      'Idempotency means merge(A, A) === A. Because networks frequently deliver duplicate packets during retries, idempotency prevents counters or edits from double-applying.'
    )}

    <div class="prose">
      <h2 class="section-heading">19.4 Under the Hood of Yjs &amp; Automerge: RGA, RLE, State Vectors &amp; Undo</h2>
      <p>
        Simple counters are easy to merge; merging two people editing the same 50,000-word document offline without garbling sentences ("<strong>he</strong>llo" + "<strong>wo</strong>rld" interleaving into "hweolrllod") requires clever sequence algorithms and aggressive memory engineering:
      </p>
      <ul>
        <li><strong>YATA / RGA Concurrent Insert Tie-Breaking:</strong> Every inserted item stores its <strong>originLeft</strong> (the ID of the char directly to its left when typed) and, in Yjs's YATA, <strong>originRight</strong> too. When Alice and Bob concurrently insert at the exact same gap, peers walk rightward skipping items with newer/different origins and deterministically break remaining ties by <strong>clientID</strong>. Result: typed words stay grouped intact instead of interleaving letter-by-letter!</li>
        <li><strong>Run-Length Encoding (RLE) Saves 100× Memory:</strong> Storing a full JS object (<code>{ client, clock, origin, char, deleted }</code>) per keystroke would burn ~100&nbsp;bytes per character (10&nbsp;MB for a 100&nbsp;KB essay!). Yjs and Automerge coalesce consecutive characters typed by the same peer into a single <strong>run struct</strong> (<code>clock: 40..51, text: "Hello world"</code>), cutting memory and wire overhead by orders of magnitude—only splitting a run if someone later edits in the middle.</li>
        <li><strong>State-Vector Delta Negotiation (2-Message Sync):</strong> Instead of sending the whole document on reconnect, Peer A sends its tiny <strong>state vector</strong>—just the highest clock seen per peer: <code>{ A: 42, B: 19 }</code>. Peer B immediately slices out only structs with clocks greater than A's vector and replies with a single compact binary delta. Merkle trees and Bloom filters extend this same idea to millions of records.</li>
        <li><strong>Local-Only Undo/Redo &amp; Hard Real-World Limits:</strong> Naive global Undo would erase a teammate's edit! A CRDT <code>UndoManager</code> tracks a stack of <em>only your clientID's</em> inverse operations (re-inserting a deleted item or tombstoning an inserted one) so Ctrl+Z never rewinds someone else. Meanwhile, keep in mind CRDTs solve <em>convergence</em>—not authorization (who is allowed to edit), cross-field invariants (e.g., bank balance &ge; 0), or schema migrations across old offline clients!</li>
      </ul>
    </div>

    ${codeWell(
      'Minimal State-Vector delta negotiation (exact pattern used by Yjs Sync Step 1/2)',
      `// Each item has id = { client, clock }. State vector stores next expected clock per peer.
function encodeStateVector(items) {
  const sv = {};
  for (const item of items) {
    sv[item.client] = Math.max(sv[item.client] || 0, item.clock + item.len);
  }
  return sv; // e.g. { A: 42, B: 19 } — just a few bytes!
}

// Compute ONLY the missing runs Peer A hasn't seen yet:
function diffSince(localItems, remoteSV) {
  return localItems.filter((item) => {
    const knownUpTo = remoteSV[item.client] || 0;
    return item.clock + item.len > knownUpTo;
  });
}`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  let peerA = { id: 'A', P: {}, N: {}, lwwVal: 0, lwwTs: 0 };
  let peerB = { id: 'B', P: {}, N: {}, lwwVal: 0, lwwTs: 0 };
  let logicalTs = 1;
  let trueOps = 0;

  const valOf = (p) =>
    Object.values(p.P).reduce((a, b) => a + b, 0) -
    Object.values(p.N).reduce((a, b) => a + b, 0);

  const fmtMap = (p) => `P: ${JSON.stringify(p.P)}\nN: ${JSON.stringify(p.N)}\nLWW scalar: ${p.lwwVal} (t=${p.lwwTs})`;

  function mergeInto(dst, src) {
    for (const [k, v] of Object.entries(src.P)) dst.P[k] = Math.max(dst.P[k] || 0, v);
    for (const [k, v] of Object.entries(src.N)) dst.N[k] = Math.max(dst.N[k] || 0, v);
  }

  function mapsEqual(a, b) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      if ((a[k] || 0) !== (b[k] || 0)) return false;
    }
    return true;
  }

  function renderUI(msg) {
    const aV = valOf(peerA);
    const bV = valOf(peerB);
    container.querySelector('#crdt-a-val').textContent = aV;
    container.querySelector('#crdt-b-val').textContent = bV;
    container.querySelector('#crdt-a-state').textContent = fmtMap(peerA);
    container.querySelector('#crdt-b-state').textContent = fmtMap(peerB);
    container.querySelector('#crdt-true-val').textContent = trueOps;

    const status = container.querySelector('#crdt-status-val');
    if (aV === bV && mapsEqual(peerA.P, peerB.P) && mapsEqual(peerA.N, peerB.N)) {
      status.textContent = 'Converged ✓';
      status.className = 'metric-value teal';
    } else {
      status.textContent = 'Diverged (offline)';
      status.className = 'metric-value ochre';
    }
    if (msg) container.querySelector('#crdt-log').innerHTML = msg;
  }

  function applyOp(peer, delta) {
    if (delta > 0) peer.P[peer.id] = (peer.P[peer.id] || 0) + delta;
    else peer.N[peer.id] = (peer.N[peer.id] || 0) + Math.abs(delta);
    peer.lwwVal = valOf(peer);
    peer.lwwTs = logicalTs++;
    trueOps += delta;
    renderUI(`<strong>Peer ${peer.id}</strong> applied <code>${delta > 0 ? '+1' : '−1'}</code> locally while offline.`);
  }

  container.querySelector('#crdt-a-inc').addEventListener('click', () => applyOp(peerA, 1));
  container.querySelector('#crdt-a-dec').addEventListener('click', () => applyOp(peerA, -1));
  container.querySelector('#crdt-b-inc').addEventListener('click', () => applyOp(peerB, 1));
  container.querySelector('#crdt-b-dec').addEventListener('click', () => applyOp(peerB, -1));

  container.querySelector('#crdt-sync-ab').addEventListener('click', () => {
    mergeInto(peerA, peerB);
    mergeInto(peerB, peerA);
    renderUI(`<strong>CRDT Sync complete:</strong> Both peers took element-wise <code>max()</code> across P &amp; N and converged to <strong>${valOf(peerA)}</strong> (zero lost edits!).`);
  });

  container.querySelector('#crdt-sync-dup').addEventListener('click', () => {
    mergeInto(peerB, peerA);
    mergeInto(peerB, peerA);
    renderUI(`<strong>Duplicate packet test:</strong> Merged A → B <em>twice in a row</em>. Because <code>max(x, x) = x</code>, Peer B did not double-count (value = <strong>${valOf(peerB)}</strong>).`);
  });

  container.querySelector('#crdt-lww-btn').addEventListener('click', () => {
    const winner = peerA.lwwTs >= peerB.lwwTs ? peerA : peerB;
    const lost = trueOps - winner.lwwVal;
    const lwwEl = container.querySelector('#crdt-lww-val');
    lwwEl.textContent = `${winner.lwwVal} (Peer ${winner.id})`;
    renderUI(
      lost !== 0
        ? `<strong>Naive LWW dropped edits!</strong> Peer ${winner.id} had newer timestamp t=${winner.lwwTs}, overwriting the other peer. Final count <code>${winner.lwwVal}</code> ≠ true total <code>${trueOps}</code>!`
        : `<strong>LWW got lucky this time</strong> (try editing both A and B offline before syncing to see silent data loss!).`
    );
  });

  container.querySelector('#crdt-reset-btn').addEventListener('click', () => {
    peerA = { id: 'A', P: {}, N: {}, lwwVal: 0, lwwTs: 0 };
    peerB = { id: 'B', P: {}, N: {}, lwwVal: 0, lwwTs: 0 };
    logicalTs = 1;
    trueOps = 0;
    container.querySelector('#crdt-lww-val').textContent = '—';
    renderUI('Both offline peers reset to 0.');
  });

  renderUI();
  cleanup.add(() => {});
}
