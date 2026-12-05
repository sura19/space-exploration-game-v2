// Synthesised WebAudio sounds for PERIHELION — no audio files, no
// network: thruster hum, scan blips, a discovery chime, a skim crackle,
// an asteroid thud, and a short win fanfare. Everything is an oscillator
// or filtered noise, built fresh each call.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 800;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t);
  }

  return {
    toggleMute() {
      muted = !muted;
      if (muted) this.stopHum();
      return muted;
    },
    get muted() {
      return muted;
    },
    startHum() {
      if (muted || hum) return;
      const ac = ensure();
      if (!ac) return;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      g.gain.value = 0.05;
      osc.connect(filter).connect(g).connect(ac.destination);
      osc.start();
      hum = { osc, g };
    },
    stopHum() {
      if (!hum) return;
      try {
        hum.g.gain.setValueAtTime(0.0001, hum.osc.context.currentTime + 0.1);
        hum.osc.stop(hum.osc.context.currentTime + 0.12);
      } catch { /* already stopped */ }
      hum = null;
    },
    blip() { tone(880, 0.08, 'square', 0.05); },
    scanTick() { tone(660 + Math.random() * 220, 0.05, 'sine', 0.05); },
    collect() { tone(520, 0.12, 'sine', 0.1, 780); },
    discovery() { tone(523, 0.18, 'sine', 0.12); setTimeout(() => tone(784, 0.28, 'sine', 0.12), 120); setTimeout(() => tone(1046, 0.4, 'sine', 0.1), 260); },
    thud() { noise(0.25, 0.25, 300); },
    skim() { noise(0.3, 0.08, 2400); },
    alarm() { tone(220, 0.2, 'square', 0.07, 180); },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 140));
    },
  };
}
