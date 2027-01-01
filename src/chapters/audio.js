import { codeWell, deepDive, quizHtml, fitCanvas } from '../components/ui.js';

export const meta = {
  id: 'audio',
  num: '14',
  title: 'Web Audio API & Real-Time DSP',
  subtitle: 'Oscillators, FFT spectra, filters & Nyquist aliasing',
  cardDesc: 'Synthesize sound live with a real Biquad filter graph, inspect time-domain waveforms alongside their FFT spectrum, and watch Nyquist aliasing fold frequencies backward.',
  readTime: '11 min read',
  labsCount: '2 Live Labs',
};

export function render() {
  return `
    <div class="chapter-kicker">
      <span>Chapter 14</span>
      <span class="meta-sep">·</span>
      <span class="meta-time">11 min read</span>
    </div>
    <h1 class="chapter-title">Web Audio API &amp; Real-Time DSP</h1>
    <p class="chapter-lead">
      Digital audio runs on its own dedicated, real-time OS thread completely decoupled from JavaScript garbage collection. Every <strong>128 samples</strong> (about 2.67&nbsp;ms at 48&nbsp;kHz), the audio engine pulls a quantum of floating-point PCM values through a directed graph of oscillators, filters, and analyzers before handing them to your speakers.
    </p>

    <div class="takeaways">
      <div class="takeaways-label">What you will master</div>
      <ul>
        <li>How the Web Audio node graph (<code>Oscillator → BiquadFilter → Gain → Analyser → Speakers</code>) processes 128-sample blocks.</li>
        <li>Viewing the same signal in the <strong>time domain</strong> (oscilloscope) vs. <strong>frequency domain</strong> (FFT spectrum).</li>
        <li>Why harmonic-rich waves (square, sawtooth) visibly lose upper overtones when swept with a lowpass filter.</li>
        <li>The Nyquist-Shannon sampling theorem (<em>f</em><sub>max</sub> = <em>f</em><sub>s</sub> / 2) and why undersampling creates ghost alias frequencies.</li>
      </ul>
    </div>

    <div class="prose">
      <h2 class="section-heading first">14.0 Starting from Basics: How Computers Turn Numbers into Sound</h2>
      <p>
        In the physical world, sound is just rapid air-pressure vibrations hitting your eardrum. A speaker cone mimics those vibrations by pushing forward and pulling back according to a single number between <code>−1.0</code> (fully back) and <code>+1.0</code> (fully forward).
      </p>
      <p>
        To store or synthesize sound digitally, the computer slices time into tiny uniform steps—typically <strong>48,000 snapshots per second (48&nbsp;kHz)</strong>. That list of floating-point numbers is called <strong>PCM (Pulse-Code Modulation)</strong>. If those numbers oscillate up and down 440 times every second, your ear hears the musical note <strong>A4</strong>!
      </p>
      <p>
        <strong>Time Domain vs. Frequency Domain:</strong> Looking at the raw numbers over time draws a wavy line (an <em>oscilloscope</em>). The <strong>Fast Fourier Transform (FFT)</strong> answers a different question: <em>"Which pure sine waves were added together to build that shape?"</em>—splitting one messy waveform into neat vertical bars sorted by pitch (Hz).
      </p>

      <h2 class="section-heading">14.1 Live Synthesizer, Filter &amp; Dual Scope</h2>
      <p>
        A pure sine wave contains a single fundamental frequency spike in the FFT spectrum. By contrast, a <strong>sawtooth wave</strong> packs every integer harmonic (<code>f, 2f, 3f, 4f…</code>) with amplitude falling off as <code>1/k</code>, while a <strong>square wave</strong> contains only odd harmonics (<code>f, 3f, 5f…</code>). Press <strong>Start Live Audio</strong> to hear the real Web Audio graph while dragging the filter cutoff and resonance Q. (Before starting, the dual scopes display an exact mathematical preview.)
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 14A · Web Audio Graph</div>
          <div class="lab-title">Real-Time Synth, Biquad Filter &amp; FFT Analyzer</div>
        </div>
        <button class="btn btn-sm btn-primary" id="aud-toggle-btn">Start Live Audio</button>
      </div>
      <div class="lab-body">
        <div class="split-2">
          <div>
            <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--ink-muted);text-transform:uppercase;margin-bottom:0.35rem">Time Domain (Oscilloscope)</div>
            <div class="lab-stage">
              <canvas id="aud-time-canvas" width="380" height="175"></canvas>
            </div>
          </div>
          <div>
            <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--ink-muted);text-transform:uppercase;margin-bottom:0.35rem">Frequency Domain (FFT Spectrum)</div>
            <div class="lab-stage">
              <canvas id="aud-freq-canvas" width="380" height="175"></canvas>
            </div>
          </div>
        </div>

        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>Waveform</span><span>Harmonics</span></div>
            <select class="lab-select" id="aud-wave">
              <option value="sawtooth">Sawtooth (All harmonics 1/k)</option>
              <option value="square">Square (Odd harmonics 1/k)</option>
              <option value="triangle">Triangle (Odd harmonics 1/k²)</option>
              <option value="sine">Sine (Pure fundamental)</option>
            </select>
          </div>
          <div class="control-item">
            <div class="control-label"><span>Fundamental Freq</span><span id="aud-freq-lbl">220 Hz</span></div>
            <input type="range" id="aud-freq" min="80" max="880" value="220" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Lowpass Cutoff</span><span id="aud-cut-lbl">1600 Hz</span></div>
            <input type="range" id="aud-cut" min="180" max="7500" value="1600" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Filter Resonance (Q)</span><span id="aud-q-lbl">4.0</span></div>
            <input type="range" id="aud-q" min="0.5" max="16" step="0.5" value="4.0" />
          </div>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">FFT Resolution (Δf = fₛ/N)</div>
            <div class="metric-value blue" id="aud-bin-val">≈ 46.9 Hz/bin</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Render Quantum</div>
            <div class="metric-value teal">128 samples</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Audio Context</div>
            <div class="metric-value" id="aud-state-val">Preview mode</div>
          </div>
        </div>
      </div>
    </div>

    <div class="prose">
      <h2 class="section-heading">14.2 Nyquist Sampling &amp; Frequency Aliasing</h2>
      <p>
        To reconstruct a continuous wave without ambiguity, the <strong>Nyquist-Shannon Theorem</strong> demands a sampling rate strictly greater than twice the highest signal frequency:
      </p>
      <div class="formula-block">
        <span>fₛ &gt; 2 · f<sub>signal</sub> &nbsp;&nbsp;⇒&nbsp;&nbsp; f<sub>Nyquist</sub> = fₛ / 2</span>
        <span class="formula-note">At 48 kHz audio, Nyquist = 24 kHz (above human hearing)</span>
      </div>
      <p>
        Push the signal frequency slider past the Nyquist line (half of the sample rate) below. The red sample dots can no longer tell the fast wave apart from a slower ghost sine wave—<strong>aliasing</strong> folds the frequency backward like the wagon-wheel illusion in cinema!
      </p>
    </div>

    <div class="lab">
      <div class="lab-header">
        <div class="lab-title-group">
          <div class="lab-kicker">Lab 14B · Sampling Theory</div>
          <div class="lab-title">Nyquist Limit &amp; Aliasing Visualizer</div>
        </div>
      </div>
      <div class="lab-body">
        <div class="lab-stage">
          <canvas id="nyq-canvas" width="680" height="210"></canvas>
        </div>
        <div class="controls-grid">
          <div class="control-item">
            <div class="control-label"><span>True Signal Frequency</span><span id="nyq-sig-lbl">3.0 Hz</span></div>
            <input type="range" id="nyq-sig" min="1" max="15" step="0.25" value="3.0" />
          </div>
          <div class="control-item">
            <div class="control-label"><span>Sample Rate (fₛ)</span><span id="nyq-fs-lbl">12.0 Hz</span></div>
            <input type="range" id="nyq-fs" min="6" max="24" step="1" value="12" />
          </div>
        </div>
        <div class="metrics-row">
          <div class="metric-box">
            <div class="metric-label">Nyquist Limit (fₛ / 2)</div>
            <div class="metric-value blue" id="nyq-lim-val">6.0 Hz</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Observed (Aliased) Freq</div>
            <div class="metric-value teal" id="nyq-obs-val">3.0 Hz (Exact)</div>
          </div>
        </div>
      </div>
    </div>

    ${deepDive(
      'Why does AudioWorklet exist alongside Web Workers?',
      `<p>The legacy <code>ScriptProcessorNode</code> ran audio DSP callbacks on the <strong>main thread</strong>—so any DOM layout or garbage-collection pause caused audible clicks and pops. <strong>AudioWorklet</strong> loads a dedicated JS/WASM processor class straight onto the OS audio rendering thread, processing exactly 128 samples per block with real-time priority.</p>`
    )}

    ${codeWell(
      'Minimal Web Audio Synth & FFT Graph',
      `const ctx = new AudioContext();
const osc = ctx.createOscillator();
const filter = ctx.createBiquadFilter();
const gain = ctx.createGain();
const analyser = ctx.createAnalyser();

osc.type = 'sawtooth';
filter.type = 'lowpass';
analyser.fftSize = 1024;
gain.gain.value = 0.14;

osc.connect(filter).connect(gain).connect(analyser).connect(ctx.destination);
osc.start();`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">14.3 Worked Audio Math &amp; Click-Free Envelopes</h2>
      <p>
        Two tiny formulas show up in almost every browser synthesizer:
      </p>
      <div class="formula-block">
        <span>f(midi) = 440 × 2<sup>(midi − 69) / 12</sup> &nbsp;&nbsp;|&nbsp;&nbsp; dB = 20 · log₁₀(gain)</span>
        <span class="formula-note">A4 = MIDI 69 (440 Hz) · C4 = MIDI 60 (261.6 Hz)</span>
      </div>
      <p>
        <strong>Why do sudden volume changes "click"?</strong> Setting <code>gain.gain.value = 0</code> instantly cuts the waveform mid-cycle—creating a sharp vertical cliff full of high-frequency energy that your speaker reproduces as a pop! Always ramp smoothly over 5–15&nbsp;ms using <code>linearRampToValueAtTime()</code> or <code>setTargetAtTime()</code>.
      </p>
    </div>

    ${codeWell(
      'Real AudioWorkletProcessor — Running custom DSP off the main thread',
      `// processor.js — loaded via audioCtx.audioWorklet.addModule('./processor.js')
class SoftClipProcessor extends AudioWorkletProcessor {
  process(inputs, outputs) {
    const inp = inputs[0][0];
    const out = outputs[0][0];
    if (!inp) return true;
    // Exactly 128 samples per quantum on a real-time OS thread!
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.tanh(inp[i] * 2.5); // warm analog-style saturation
    }
    return true;
  }
}
registerProcessor('soft-clip', SoftClipProcessor);`,
      'js'
    )}

    <div class="prose">
      <h2 class="section-heading">14.4 Windowing, Biquad Filter Math &amp; Clock-Accurate Scheduling</h2>
      <div class="formula-block">
        <span>y[n] = b₀·x[n] + b₁·x[n−1] + b₂·x[n−2] − a₁·y[n−1] − a₂·y[n−2]</span>
        <span class="formula-note">Direct Form I Biquad — just 5 multiplies &amp; 4 adds per sample!</span>
      </div>
      <ul>
        <li><strong>Spectral Leakage &amp; Windowing:</strong> An FFT assumes the 1,024-sample slice loops forever. If the wave doesn't end at the exact height it started, that sudden jump smears fake energy across neighboring frequency bins (<em>spectral leakage</em>). Multiplying the slice by a smooth bell curve—like a <strong>Hann window</strong> (<code>0.5·(1 − cos(2πn/N))</code>)—fades both ends cleanly to zero!</li>
        <li><strong>Never Schedule Notes with <code>setTimeout()</code>:</strong> JavaScript timers jitter by ±10–30&nbsp;ms whenever the main thread is busy—ruining musical rhythm! Always schedule notes in advance using <strong><code>audioCtx.currentTime</code></strong> (hardware-locked to the audio card's quartz clock), using a tiny look-ahead loop (every 25&nbsp;ms, schedule everything due in the next 100&nbsp;ms).</li>
        <li><strong>3D Spatial Audio &amp; Dynamics:</strong> <code>PannerNode</code> with <code>panningModel = 'HRTF'</code> simulates tiny inter-aural time and volume differences between your left and right ears for convincing 3D sound, while <code>DynamicsCompressorNode</code> gently prevents clipping when many oscillators play at once.</li>
      </ul>
    </div>

    ${quizHtml(
      'audio-q1',
      'If a signal of 9 kHz is sampled at 12 kHz without an anti-aliasing filter, what frequency does the reconstructed wave appear to have?',
      [
        '9 kHz (exact capture)',
        '3 kHz (folded symmetrically across the 6 kHz Nyquist limit)',
        '21 kHz (sum of signal and sample rate)',
        '0 Hz (completely silenced)',
      ],
      1,
      'Nyquist is fₛ / 2 = 6 kHz. Frequencies above 6 kHz fold back as |fₛ − f| = |12 − 9| = 3 kHz.'
    )}

    <div class="prose">
      <h2 class="section-heading">14.5 Sample-Accurate DSP: PolyBLEP, Convolution Reverb &amp; Loudness (LUFS)</h2>
      <p>
        Building a browser synthesizer or DAW means fighting discrete-time artifacts that don't exist in analog circuits. Four fundamentals separate toy Web Audio demos from studio-grade engines:
      </p>
      <ul>
        <li><strong>Why Naive Sawtooth &amp; Square Waves Alias:</strong> A mathematically sharp vertical jump contains <em>infinite</em> harmonics. In a 48&nbsp;kHz digital buffer, every harmonic above <strong>24&nbsp;kHz</strong> folds back across Nyquist as harsh, metallic, inharmonic grit. The standard real-time fix is <strong>PolyBLEP (Polynomial Band-Limited Step)</strong>: smooth only the 1–2 samples immediately flanking each phase wrap with a tiny quadratic correction polynomial. Virtually zero CPU cost, dramatic aliasing reduction!</li>
        <li><strong>FIR vs. IIR &amp; FFT Convolution Reverb:</strong> Biquads are <strong>IIR</strong> (infinite impulse response—cheap feedback filters that can resonate or go unstable near Nyquist). Realistic room reverb uses an <strong>FIR</strong> impulse response recorded inside a cathedral (often 2&nbsp;seconds = 96,000 taps!). Naive time-domain convolution takes 96,000 multiplies <em>per sample</em> (4.6 billion/sec!). Instead, <code>ConvolverNode</code> uses <strong>partitioned FFT overlap-add convolution</strong>, multiplying spectra in <code>O(N log N)</code>.</li>
        <li><strong>Sample-Accurate <code>AudioParam</code> Automation:</strong> Assigning <code>gain.value = 0</code> causes an audible click because it jumps mid-wave. The engine's timeline methods—<code>setValueAtTime()</code>, <code>linearRampToValueAtTime()</code>, and <code>setTargetAtTime(target, t, tau)</code>—interpolate per sample inside the real-time thread, giving analog-style exponential envelopes with zero zipper noise.</li>
        <li><strong>Peak vs. RMS vs. LUFS Loudness:</strong> Digital full-scale peak (<code>0 dBFS</code>) only catches clipping, not how loud audio <em>feels</em> (human ears are far more sensitive at 2–5&nbsp;kHz than at 60&nbsp;Hz). Broadcast and streaming platforms normalize to <strong>LUFS (ITU-R BS.1770)</strong>: apply a K-weighting filter mimicking ear sensitivity, compute gated mean-square energy over 400&nbsp;ms blocks, and target roughly <code>−14 LUFS</code>.</li>
      </ul>
    </div>

    ${codeWell(
      'Anti-aliased sawtooth oscillator using phase accumulation + PolyBLEP',
      `function polyBlep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;          // right after wrap (0 → dt)
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;          // right before wrap (1 - dt → 1)
  }
  return 0;
}

let phase = 0; // persistent [0, 1) accumulator (never sin(2π·f·t)!)
function nextSawSample(freqHz, sampleRate) {
  const dt = freqHz / sampleRate;      // normalized phase increment
  let sample = 2 * phase - 1;          // naive ramp [-1, +1]
  sample -= polyBlep(phase, dt);       // suppress wrap discontinuity
  phase += dt;
  if (phase >= 1) phase -= 1;
  return sample;
}`,
      'js'
    )}
  `;
}

export function mount(container, cleanup) {
  const tCanvas = container.querySelector('#aud-time-canvas');
  const fCanvas = container.querySelector('#aud-freq-canvas');
  const toggleBtn = container.querySelector('#aud-toggle-btn');
  const stateEl = container.querySelector('#aud-state-val');
  const binEl = container.querySelector('#aud-bin-val');

  let alive = true;
  let rafId = 0;
  let audioCtx = null;
  let osc = null;
  let filter = null;
  let gainNode = null;
  let analyser = null;
  let timeBuf = null;
  let freqBuf = null;
  let playing = false;

  const getParams = () => ({
    wave: container.querySelector('#aud-wave').value,
    freq: Number(container.querySelector('#aud-freq').value),
    cutoff: Number(container.querySelector('#aud-cut').value),
    q: Number(container.querySelector('#aud-q').value),
  });

  function syncLabels() {
    const p = getParams();
    container.querySelector('#aud-freq-lbl').textContent = `${p.freq} Hz`;
    container.querySelector('#aud-cut-lbl').textContent = `${p.cutoff} Hz`;
    container.querySelector('#aud-q-lbl').textContent = p.q.toFixed(1);
    if (playing && osc && filter) {
      osc.type = p.wave;
      osc.frequency.setTargetAtTime(p.freq, audioCtx.currentTime, 0.015);
      filter.frequency.setTargetAtTime(p.cutoff, audioCtx.currentTime, 0.015);
      filter.Q.setTargetAtTime(p.q, audioCtx.currentTime, 0.015);
    }
  }

  ['#aud-wave', '#aud-freq', '#aud-cut', '#aud-q'].forEach((s) => {
    container.querySelector(s).addEventListener('input', syncLabels);
    container.querySelector(s).addEventListener('change', syncLabels);
  });

  toggleBtn.addEventListener('click', async () => {
    if (!playing) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      osc = audioCtx.createOscillator();
      filter = audioCtx.createBiquadFilter();
      gainNode = audioCtx.createGain();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.78;
      filter.type = 'lowpass';
      gainNode.gain.value = 0.12;
      osc.connect(filter).connect(gainNode).connect(analyser).connect(audioCtx.destination);
      timeBuf = new Uint8Array(analyser.fftSize);
      freqBuf = new Uint8Array(analyser.frequencyBinCount);
      playing = true;
      syncLabels();
      osc.start();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      toggleBtn.textContent = 'Stop Live Audio';
      toggleBtn.className = 'btn btn-sm btn-warn';
      stateEl.textContent = `Running (${audioCtx.sampleRate} Hz)`;
      stateEl.className = 'metric-value teal';
      binEl.textContent = `${(audioCtx.sampleRate / analyser.fftSize).toFixed(1)} Hz/bin`;
    } else {
      stopAudio();
    }
  });

  function stopAudio() {
    playing = false;
    if (osc) { try { osc.stop(); } catch {} osc = null; }
    if (audioCtx) { try { audioCtx.close(); } catch {} audioCtx = null; }
    toggleBtn.textContent = 'Start Live Audio';
    toggleBtn.className = 'btn btn-sm btn-primary';
    stateEl.textContent = 'Preview mode';
    stateEl.className = 'metric-value';
  }

  function evalMathWave(wave, phase) {
    const p = phase - Math.floor(phase);
    if (wave === 'sine') return Math.sin(p * Math.PI * 2);
    if (wave === 'square') return p < 0.5 ? 0.8 : -0.8;
    if (wave === 'sawtooth') return (p * 2 - 1) * 0.85;
    return (p < 0.5 ? p * 4 - 1 : 3 - p * 4) * 0.85;
  }

  function drawScopes(now) {
    if (!alive) return;
    const p = getParams();
    const tSec = now * 0.001;

    // Time domain scope
    const { ctx: tc, w: tw, h: th } = fitCanvas(tCanvas, 380, 175);
    tc.fillStyle = '#111316'; tc.fillRect(0, 0, tw, th);
    tc.strokeStyle = 'rgba(255,255,255,0.08)';
    tc.beginPath(); tc.moveTo(0, th / 2); tc.lineTo(tw, th / 2); tc.stroke();
    tc.strokeStyle = '#6da8c9';
    tc.lineWidth = 2;
    tc.beginPath();

    if (playing && analyser && timeBuf) {
      analyser.getByteTimeDomainData(timeBuf);
      for (let i = 0; i < timeBuf.length; i += 2) {
        const x = (i / timeBuf.length) * tw;
        const y = ((timeBuf[i] - 128) / 128) * (th * 0.42) + th / 2;
        if (i === 0) tc.moveTo(x, y); else tc.lineTo(x, y);
      }
    } else {
      const cycles = (p.freq / 110) * 1.8;
      for (let x = 0; x <= tw; x += 2) {
        const u = x / tw;
        const raw = evalMathWave(p.wave, u * cycles + tSec * 0.5);
        const y = th / 2 - raw * th * 0.36;
        if (x === 0) tc.moveTo(x, y); else tc.lineTo(x, y);
      }
    }
    tc.stroke();

    // Frequency domain FFT scope
    const { ctx: fc, w: fw, h: fh } = fitCanvas(fCanvas, 380, 175);
    fc.fillStyle = '#111316'; fc.fillRect(0, 0, fw, fh);

    if (playing && analyser && freqBuf) {
      analyser.getByteFrequencyData(freqBuf);
      const bins = 96;
      const bw = fw / bins;
      for (let i = 0; i < bins; i++) {
        const val = freqBuf[i] / 255;
        const bh = val * (fh - 18);
        fc.fillStyle = val > 0.65 ? '#e07a5f' : '#4fb096';
        fc.fillRect(i * bw, fh - bh, Math.max(1.5, bw - 1), bh);
      }
    } else {
      // Exact analytical harmonic preview attenuated by simulated lowpass cutoff
      const maxHarm = 18;
      for (let k = 1; k <= maxHarm; k++) {
        const f = p.freq * k;
        if (f > 5500) break;
        let amp = 0;
        if (p.wave === 'sine' && k === 1) amp = 1;
        else if (p.wave === 'sawtooth') amp = 1 / k;
        else if (p.wave === 'square' && k % 2 === 1) amp = 1 / k;
        else if (p.wave === 'triangle' && k % 2 === 1) amp = 1 / (k * k);
        // Simple 2-pole lowpass magnitude preview
        const r = f / p.cutoff;
        const lp = 1 / Math.sqrt((1 - r * r) ** 2 + (r / p.q) ** 2);
        const hBar = Math.min(1, amp * Math.min(lp, 2.0)) * (fh - 24);
        const x = (f / 5500) * (fw - 20) + 10;
        fc.fillStyle = hBar > fh * 0.6 ? '#e07a5f' : '#4fb096';
        fc.fillRect(x - 3, fh - hBar - 10, 6, hBar);
      }
    }
    // Cutoff indicator line
    const cutX = Math.min(fw - 6, (p.cutoff / 5500) * fw);
    fc.strokeStyle = 'rgba(224, 185, 115, 0.7)';
    fc.setLineDash([3, 3]);
    fc.beginPath(); fc.moveTo(cutX, 8); fc.lineTo(cutX, fh - 8); fc.stroke();
    fc.setLineDash([]);

    rafId = requestAnimationFrame(drawScopes);
  }
  rafId = requestAnimationFrame(drawScopes);

  // --- Lab 14B: Nyquist Aliasing Visualizer ---
  const nyqCanvas = container.querySelector('#nyq-canvas');
  function drawNyquist() {
    const fSig = Number(container.querySelector('#nyq-sig').value);
    const fs = Number(container.querySelector('#nyq-fs').value);
    const nyq = fs * 0.5;
    container.querySelector('#nyq-sig-lbl').textContent = `${fSig.toFixed(2)} Hz`;
    container.querySelector('#nyq-fs-lbl').textContent = `${fs.toFixed(1)} Hz`;
    container.querySelector('#nyq-lim-val').textContent = `${nyq.toFixed(1)} Hz`;

    // Compute folded alias frequency in [0, fs/2]
    const k = Math.round(fSig / fs);
    const fAlias = Math.abs(fSig - k * fs);
    const aliased = fSig > nyq + 0.001;
    const obsEl = container.querySelector('#nyq-obs-val');
    obsEl.textContent = aliased ? `${fAlias.toFixed(2)} Hz (ALIASED!)` : `${fSig.toFixed(2)} Hz (Exact)`;
    obsEl.className = 'metric-value ' + (aliased ? 'warn' : 'teal');

    const { ctx, w, h } = fitCanvas(nyqCanvas, 680, 210);
    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, w, h);
    const padX = 24;
    const spanW = w - padX * 2;
    const cy = h * 0.5;
    const amp = 68;

    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(padX, cy); ctx.lineTo(w - padX, cy); ctx.stroke();

    // True continuous signal (muted blue)
    ctx.strokeStyle = 'rgba(109, 168, 201, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 400; i++) {
      const t = i / 400;
      const y = cy - Math.sin(2 * Math.PI * fSig * t) * amp;
      if (i === 0) ctx.moveTo(padX + t * spanW, y);
      else ctx.lineTo(padX + t * spanW, y);
    }
    ctx.stroke();

    // Reconstructed alias wave (vermilion dashed if aliased, teal if exact)
    const sign = Math.sin(2 * Math.PI * fSig / fs) * Math.sin(2 * Math.PI * fAlias / fs) < 0 ? -1 : 1;
    ctx.strokeStyle = aliased ? '#e0724c' : '#4fb096';
    ctx.lineWidth = 2.2;
    if (aliased) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 400; i++) {
      const t = i / 400;
      const y = cy - sign * Math.sin(2 * Math.PI * fAlias * t) * amp;
      if (i === 0) ctx.moveTo(padX + t * spanW, y);
      else ctx.lineTo(padX + t * spanW, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Discrete sample dots
    for (let n = 0; n <= fs; n++) {
      const t = n / fs;
      const x = padX + t * spanW;
      const y = cy - Math.sin(2 * Math.PI * fSig * t) * amp;
      ctx.strokeStyle = 'rgba(247,245,240,0.22)';
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#f2efe9';
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b84a27';
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = '#9b9589';
    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.fillText('Blue: true analog wave   |   Samples: discrete PCM   |   Dashed: ghost alias wave', padX, h - 14);
  }

  container.querySelector('#nyq-sig').addEventListener('input', drawNyquist);
  container.querySelector('#nyq-fs').addEventListener('input', drawNyquist);
  drawNyquist();

  cleanup.add(() => {
    alive = false;
    cancelAnimationFrame(rafId);
    stopAudio();
  });
}
