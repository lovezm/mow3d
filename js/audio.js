// 全部音效都是 WebAudio 现场合成的，没有任何音频文件。
export function createAudio() {
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  try {
    muted = localStorage.getItem('mow3d.muted') === '1';
  } catch { /* 隐私模式下读不到就用默认值 */ }

  const last = {};
  const limit = (name, gapMs) => {
    const t = performance.now();
    if (last[name] !== undefined && t - last[name] < gapMs) return false;
    last[name] = t;
    return true;
  };

  function ensure() {
    if (muted) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.3;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function tone(type, f0, f1, dur, gain, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, gain, f0, f1, q = 1, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  return {
    unlock: ensure,
    get muted() { return muted; },
    setMuted(m) {
      muted = m;
      try { localStorage.setItem('mow3d.muted', m ? '1' : '0'); } catch { /* 忽略 */ }
    },
    slash() { if (limit('slash', 60)) noise(0.16, 0.5, 2600, 500, 0.9); },
    hit() { if (limit('hit', 45)) tone('square', 190, 90, 0.07, 0.16); },
    kill() { if (limit('kill', 50)) tone('triangle', 420, 140, 0.11, 0.2); },
    gem() { if (limit('gem', 40)) tone('sine', 880, 1320, 0.08, 0.14); },
    spin() {
      noise(0.34, 0.6, 700, 3200, 0.8);
      tone('sawtooth', 160, 320, 0.25, 0.12);
    },
    hurt() { if (limit('hurt', 120)) tone('sawtooth', 150, 60, 0.2, 0.28); },
    levelUp() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.08)); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.3, 0.18, i * 0.16)); },
  };
}
