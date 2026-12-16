// A quiet breeze, small waves and occasional birds or crickets, synthesized locally.
export function lakesideAudio() {
  const ctx = new AudioContext();
  const volume = ctx.createGain();
  volume.gain.value = 0;
  volume.connect(ctx.destination);

  const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  for (const [freq, strength, rate] of [
    [380, 0.16, 0.085],
    [1320, 0.047, 0.19],
    [3800, 0.009, 0.36],
  ]) {
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.64;
    const level = ctx.createGain();
    level.gain.value = strength;
    const wave = ctx.createOscillator();
    wave.frequency.value = rate;
    const envelope = ctx.createGain();
    envelope.gain.value = strength * 0.52;
    wave.connect(envelope).connect(level.gain);
    noise.connect(filter).connect(level).connect(volume);
    noise.start();
    wave.start();
  }

  // Offset the two noise sources so the canopy hiss and low patter on
  // water are not phase locked. Fade between ambiences without restarting.
  const rain = ctx.createGain();
  rain.gain.value = 0;
  rain.connect(volume);
  for (const [frequency, level, offset] of [
    [860, 0.18, 1.47],
    [5100, 0.083, 3.2],
  ]) {
    const noise = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    noise.buffer = buffer;
    noise.loop = true;
    band.type = "bandpass";
    band.frequency.value = frequency;
    band.Q.value = 0.85;
    gain.gain.value = level;
    noise.connect(band).connect(gain).connect(rain);
    noise.start(0, offset);
  }

  let timer = 0;
  let nocturnal = false;
  let raining = false;
  function chirps() {
    if (raining) return;
    if (!nocturnal) return birds();
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(volume);
    const pulse = ctx.createOscillator();
    const envelope = ctx.createGain();
    const start = ctx.currentTime + 0.1;
    pulse.frequency.value = 3700 + Math.random() * 520;
    pulse.connect(envelope).connect(pan);
    envelope.gain.value = 0;
    for (let i = 0; i < 12; i++) {
      const t = start + Math.floor(i / 4) * 0.38 + (i % 4) * 0.046;
      envelope.gain.setValueAtTime(0, t);
      envelope.gain.linearRampToValueAtTime(0.0012 + Math.random() * 0.0018, t + 0.009);
      envelope.gain.exponentialRampToValueAtTime(0.00001, t + 0.035);
    }
    pulse.start(start);
    pulse.stop(start + 1);
    timer = window.setTimeout(chirps, 2000 + Math.random() * 4300);
  }
  function birds() {
    const freq = 1950 + Math.random() * 1200;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 2 - 1;
    pan.connect(volume);
    for (let i = 0; i < 3; i++) {
      const start = ctx.currentTime + 0.2 * i + 0.65;
      const note = ctx.createOscillator();
      note.frequency.setValueAtTime(freq * 0.78, start);
      note.frequency.exponentialRampToValueAtTime(freq + 300 * i, start + 0.085);
      note.frequency.exponentialRampToValueAtTime(freq * 0.87, start + 0.15);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.012, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.00001, start + 0.16);
      note.connect(gain).connect(pan);
      note.start(start);
      note.stop(start + 0.17);
    }
    timer = window.setTimeout(chirps, 4200 + Math.random() * 7100);
  }
  let playing = false;
  return {
    setWeather(night: boolean, wet: boolean) {
      if (nocturnal === night && raining === wet) return;
      nocturnal = night;
      raining = wet;
      rain.gain.setTargetAtTime(wet ? 1 : 0, ctx.currentTime, 0.24);
      if (playing) {
        clearTimeout(timer);
        chirps();
      }
    },
    play(on: boolean) {
      playing = on;
      clearTimeout(timer);
      if (on) {
        void ctx.resume();
        chirps();
      }
      volume.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.14);
      if (!on) timer = window.setTimeout(() => void ctx.suspend(), 800);
    },
    dispose() {
      clearTimeout(timer);
      void ctx.close();
    },
  };
}
