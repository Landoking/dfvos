// WebAudio: sample playback (assets/sfx) + synthesized ambience, puff, chime.
const FILES = ['door_knock', 'door_break', 'wood_smash', 'zombie_groan', 'zombie_groan2', 'punch', 'punch2', 'body_hit', 'chair_clatter', 'zombie_hurt', 'zombie_hurt2', 'zombie_death', 'footsteps_wood'];

// measured with an envelope scan: recordings are quiet / have several hits, so each cue plays one slice, normalised
const DEF = {
  door_knock: { g: 1, off: [0.25, 1.15, 1.95, 3.55, 1.15], dur: 0.7 },
  door_break: { g: 3.2, off: [0], dur: 2.5 },
  zombie_groan: { g: 5, off: [1.0, 2.3], dur: 1.6 },
  zombie_groan2: { g: 2.6, off: [0.25], dur: 1.3 },
  punch: { g: 1.1, off: [0.2], dur: 0.45 },
  punch2: { g: 0.9, off: [0.05, 0.75, 1.35], dur: 0.5 },
  body_hit: { g: 1.4, off: [0.15], dur: 0.6 },
  zombie_hurt: { g: 1, off: [0], dur: 0.6 },
  zombie_hurt2: { g: 1, off: [0], dur: 0.85 },
  zombie_death: { g: 2.2, off: [0], dur: 0.69 },
  footsteps_wood: { g: 2.4, off: [0.35, 2.55, 3.45, 2.75], dur: 0.4 },
};

export function createAudio(sfxBase) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  const master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp); comp.connect(ctx.destination);
  const buffers = {};
  let live = new Set();
  let ambience = null;

  // shared noise buffer
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  const track = (node, dur) => { live.add(node); setTimeout(() => live.delete(node), dur * 1000 + 300); return node; };

  const api = {
    ctx,
    durations: {},
    async load() {
      await Promise.all(FILES.map(async (n) => {
        try {
          const r = await fetch(`${sfxBase}${n}.mp3`);
          const b = await ctx.decodeAudioData(await r.arrayBuffer());
          buffers[n] = b; api.durations[n] = +b.duration.toFixed(2);
        } catch (e) { console.warn('sfx failed', n, e); }
      }));
    },
    resume() { return ctx.state === 'running' ? Promise.resolve() : ctx.resume(); },
    play(name, { gain = 1, rate = 1, offset, dur, pan = 0, v = 0 } = {}) {
      const b = buffers[name]; if (!b || ctx.state !== 'running') return;
      const d = DEF[name]; // per-file loudness fix + the useful slice of the recording
      if (d) { gain *= d.g; offset ??= d.off[v % d.off.length]; dur ??= d.dur; }
      offset ??= 0;
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.value = gain;
      let out = g;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
      s.connect(g); out.connect(master);
      const len = dur ?? (b.duration - offset);
      if (dur) { g.gain.setValueAtTime(gain, ctx.currentTime + Math.max(0, dur - 0.08)); g.gain.linearRampToValueAtTime(0, ctx.currentTime + dur); }
      s.start(0, offset, len);
      track(s, len / rate);
    },
    // filtered noise burst with a sweeping filter
    noise({ f0 = 2000, f1 = 400, type = 'bandpass', q = 1, dur = 0.4, gain = 0.5, attack = 0.005 } = {}) {
      if (ctx.state !== 'running') return;
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
      const t = ctx.currentTime;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
      track(s, dur);
    },
    tone({ f = 440, dur = 1, gain = 0.1, type = 'sine', delay = 0 } = {}) {
      if (ctx.state !== 'running') return;
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); track(o, dur + delay);
    },
    puff() { api.noise({ f0: 4000, f1: 500, type: 'highpass', dur: 0.5, gain: 0.35 }); api.noise({ f0: 900, f1: 200, type: 'lowpass', dur: 0.45, gain: 0.3 }); },
    step(g = 0.12) { api.noise({ f0: 300, f1: 120, type: 'lowpass', dur: 0.09, gain: g }); },
    chime() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => api.tone({ f, dur: 3 - i * 0.3, gain: 0.05, delay: i * 0.22 })); },
    crackle() { api.noise({ f0: 3500 + Math.random() * 3000, f1: 1500, type: 'bandpass', q: 3, dur: 0.03 + Math.random() * 0.04, gain: 0.05 + Math.random() * 0.06 }); },
    // continuous low room tone + fire-ish hiss
    startAmbience() {
      if (ambience || ctx.state !== 'running') return;
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
      const g = ctx.createGain(); g.gain.value = 0.22;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12;
      const lg = ctx.createGain(); lg.gain.value = 120; lfo.connect(lg); lg.connect(lp.frequency);
      s.connect(lp); lp.connect(g); g.connect(master); s.start(); lfo.start();
      const hum = ctx.createOscillator(); hum.frequency.value = 55; const hg = ctx.createGain(); hg.gain.value = 0.025;
      hum.connect(hg); hg.connect(master); hum.start();
      ambience = { s, lfo, hum, g, hg };
    },
    ambienceLevel(v) { if (ambience) { ambience.g.gain.setTargetAtTime(0.22 * v, ctx.currentTime, 0.2); ambience.hg.gain.setTargetAtTime(0.025 * v, ctx.currentTime, 0.2); } },
    stopAmbience() { if (!ambience) return; const a = ambience; ambience = null; a.s.stop(); a.lfo.stop(); a.hum.stop(); },
    stopAll() { live.forEach((n) => { try { n.stop(); } catch (e) { /* ended */ } }); live = new Set(); api.stopAmbience(); },
    setMuted(m) { master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.03); },
  };
  return api;
}
