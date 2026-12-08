/* B · Afterglow — sleep sounds, generated live with Web Audio. No recordings, nothing downloaded.
   Known limit to test on a phone: browsers may pause live audio when the screen locks. */
(function () {
  'use strict';
  const KINDS = { rain: 'Rain', ocean: 'Ocean', wind: 'Wind', brown: 'Brown noise', pad: 'Soft pad' };
  let ctx = null, master = null, nodes = [], timers = [], on = false, kind = 'rain', minutes = 30, offTimer = null;
  const listeners = [];

  /* A looping noise buffer whose start is blended with its end, so the loop has no click. */
  function noise(type, secs = 8) {
    const sr = ctx.sampleRate, len = sr * secs, buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; }
      else if (type === 'pink') {
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
        b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
      } else d[i] = w;
    }
    const fade = Math.floor(sr * .25);
    for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = d[i] * k + d[len - fade + i] * (1 - k); }
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = (len - fade) / sr; s.start();
    nodes.push(s); return s;
  }
  const filter = (type, freq, q = .7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; return b; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  function lfo(freq, depth, param) { const o = ctx.createOscillator(), g = gain(depth); o.frequency.value = freq; o.connect(g).connect(param); o.start(); nodes.push(o); }

  const build = {
    rain(out) {
      noise('white').connect(filter('highpass', 1000)).connect(filter('lowpass', 7000)).connect(gain(.16)).connect(out);
      noise('pink').connect(filter('lowpass', 1200)).connect(gain(.32)).connect(out);
    },
    ocean(out) {
      const lp = filter('lowpass', 500), g = gain(.5);
      noise('brown').connect(lp).connect(g).connect(out);
      lfo(.09, .38, g.gain); lfo(.09, 300, lp.frequency);
    },
    wind(out) {
      const bp = filter('bandpass', 600, .8), g = gain(.6);
      noise('pink').connect(bp).connect(g).connect(out);
      lfo(.06, 350, bp.frequency); lfo(.11, .22, g.gain);
    },
    brown(out) { noise('brown').connect(gain(.6)).connect(out); },
    pad(out) {
      /* Slow chords that drift every 9 s — soft enough to sleep under. */
      const lp = filter('lowpass', 1300), g = gain(.14); lp.connect(g).connect(out);
      const chords = [[146.83, 220, 329.63, 369.99, 554.37], [123.47, 185, 293.66, 369.99, 493.88], [110, 164.81, 277.18, 329.63, 440], [130.81, 196, 293.66, 329.63, 493.88]];
      const vs = chords[0].map(fq => {
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), vg = gain(0);
        o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = o2.frequency.value = fq; o2.detune.value = 7;
        o.connect(vg); o2.connect(vg); vg.connect(lp); o.start(); o2.start(); nodes.push(o, o2);
        return { o, o2, vg };
      });
      let ci = 0;
      const step = () => {
        const t = ctx.currentTime, c = chords[ci++ % chords.length];
        vs.forEach((v, i) => {
          v.o.frequency.setTargetAtTime(c[i], t, 1.2); v.o2.frequency.setTargetAtTime(c[i], t, 1.2);
          v.vg.gain.cancelScheduledValues(t); v.vg.gain.setTargetAtTime(.22 + Math.random() * .22, t, 2); v.vg.gain.setTargetAtTime(.1, t + 5, 2.5);
        });
      };
      step(); timers.push(setInterval(step, 9000));
    }
  };

  async function start() {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
    master = gain(0); master.connect(ctx.destination);
    build[kind](master);
    master.gain.setTargetAtTime(.8, ctx.currentTime, .8);
    on = true; schedule(); emit();
  }
  function stop(fade = 1.2) {
    if (!on) return;
    on = false; clearTimeout(offTimer);
    const m = master, ns = nodes, ts = timers; nodes = []; timers = [];
    m.gain.cancelScheduledValues(ctx.currentTime); m.gain.setTargetAtTime(0, ctx.currentTime, fade / 4);
    setTimeout(() => { ns.forEach(n => { try { n.stop(); } catch (e) { /* already stopped */ } }); ts.forEach(clearInterval); m.disconnect(); }, fade * 1000 + 300);
    emit();
  }
  /* The off-timer ends with a long, gentle fade. */
  function schedule() { clearTimeout(offTimer); if (minutes) offTimer = setTimeout(() => stop(20), minutes * 60000); }
  async function toggle() { if (on) stop(); else await start(); }
  async function setKind(k) { kind = k; if (on) { stop(.6); await new Promise(r => setTimeout(r, 300)); await start(); } else emit(); }
  function setMinutes(m) { minutes = m; if (on) schedule(); emit(); }
  const state = () => ({ on, kind, label: KINDS[kind], minutes });
  const onChange = fn => listeners.push(fn);
  function emit() { listeners.forEach(fn => fn(state())); }

  window.Sound = { KINDS, toggle, setKind, setMinutes, state, onChange, stop };
})();
