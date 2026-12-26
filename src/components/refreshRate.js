// Display refresh-rate detector targeting 120 Hz when supported, with 60 Hz fallback.
// Browsers vsync requestAnimationFrame() to the physical display, so we cannot force
// a 60 Hz panel to 120 Hz—instead we detect the active panel rate and adapt frame
// budgets, thresholds, and physics scaling automatically.

let targetHz = 60;
let detected = false;
let detecting = false;
const listeners = new Set();

export function getTargetHz() {
  return targetHz;
}

export function getFrameBudgetMs() {
  return 1000 / targetHz;
}

export function onRefreshRateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function detectRefreshRate() {
  if (detected || detecting || typeof requestAnimationFrame === 'undefined') return;
  detecting = true;

  const deltas = [];
  let last = 0;

  function sample(now) {
    if (last > 0) {
      const dt = now - last;
      // Ignore hidden-tab spikes and initial warm-up jitter
      if (dt > 2 && dt < 50) deltas.push(dt);
    }
    last = now;

    if (deltas.length < 24) {
      requestAnimationFrame(sample);
      return;
    }

    deltas.sort((a, b) => a - b);
    const medianDt = deltas[Math.floor(deltas.length * 0.5)];
    const measuredHz = 1000 / medianDt;

    // Target 120 Hz whenever display runs at >= 105 Hz; otherwise fall back to 60 Hz
    targetHz = measuredHz >= 105 ? 120 : 60;
    detected = true;
    detecting = false;
    listeners.forEach((fn) => {
      try { fn(targetHz); } catch {}
    });
  }

  requestAnimationFrame(sample);
}
