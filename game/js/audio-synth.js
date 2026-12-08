// Tiny WebAudio synth: whistle, kick thump, post clang and a crowd swell.
// No audio files, nothing loads from the network; sound starts on first input.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type, gainValue, slideTo) {
    if (muted || !ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  function noiseBurst(seconds, gainValue, filterFreq) {
    if (muted || !ensure()) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    whistle(long = false) { tone(2350, long ? 0.9 : 0.28, 'square', 0.035, 2100); },
    kick(power = 0.5) { tone(120, 0.12, 'sine', 0.10 + power * 0.12, 45); noiseBurst(0.06, 0.05, 900); },
    tackle() { noiseBurst(0.16, 0.10, 500); },
    post() { tone(740, 0.5, 'triangle', 0.08, 690); },
    goalCrowd() { noiseBurst(2.4, 0.20, 1100); tone(523, 0.5, 'triangle', 0.05); setTimeout(() => tone(784, 0.7, 'triangle', 0.05), 160); },
    crowdGasp() { noiseBurst(0.7, 0.10, 1600); },
  };
}
