/* B · Afterglow — sleep sounds, generated live with Web Audio. No recordings, nothing downloaded.
   Known limit to test on a phone: browsers may pause live audio when the screen locks. */
(function () {
  'use strict';
  const KINDS = { rain: 'Rain', ocean: 'Ocean', wind: 'Wind', brown: 'Brown noise' };
  let ctx = null, master = null, nodes = [], tickers = [], loop = null, on = false, kind = 'rain', minutes = 30, offTimer = null;
  const listeners = [];
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* A looping noise buffer whose start is blended with its end, so the loop has no click.
     Each call makes a fresh buffer, so left and right layers never repeat each other. */
  function noise(type, secs = 9) {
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
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = (len - fade) / sr; s.start(0, rnd(0, secs - 1));
    nodes.push(s); return s;
  }
  const filter = (type, freq, q = .7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q; return b; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const pan = v => { if (!ctx.createStereoPanner) return gain(1); const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
  /* A value that wanders between lo and hi at an uneven pace, instead of swinging on a fixed cycle. */
  function drift(param, lo, hi, minS, maxS) {
    let next = ctx.currentTime;
    return until => { while (next < until) { const d = rnd(minS, maxS); param.setTargetAtTime(rnd(lo, hi), next, d / 3); next += d; } };
  }
  /* Short noise for single raindrops; one per audio context. */
  let dropBuf = null;
  function dropBuffer() {
    if (dropBuf && dropBuf.ctx === ctx) return dropBuf.buf;
    const sr = ctx.sampleRate, buf = ctx.createBuffer(1, Math.floor(sr * .5), sr), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    dropBuf = { ctx, buf }; return buf;
  }

  /* Each sound returns tickers: functions that schedule what happens up to a given time.
     The live loop runs them a little ahead; nothing repeats on a fixed cycle. */
  const build = {
    rain(out) {
      const t = [];
      /* The body of the rain: two slightly different layers, left and right, each getting heavier and lighter on its own. */
      [-.55, .55].forEach(p => {
        const g = gain(.3);
        noise('pink').connect(filter('highpass', 380)).connect(filter('lowpass', 6200)).connect(g).connect(pan(p)).connect(out);
        t.push(drift(g.gain, .2, .38, 3, 9));
      });
      noise('brown').connect(filter('lowpass', 420)).connect(gain(.22)).connect(out);
      /* Single drops at random moments: different pitch, loudness and place; now and then a heavier drip. */
      let next = ctx.currentTime;
      const drop = at => {
        const heavy = Math.random() < .06, s = ctx.createBufferSource(), g = ctx.createGain();
        const bp = filter('bandpass', heavy ? rnd(500, 1100) : rnd(1800, 6500), heavy ? rnd(2, 4) : rnd(.8, 2.4));
        const a = heavy ? rnd(.07, .14) : rnd(.018, .085) * Math.random() ** .5;
        s.buffer = dropBuffer(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(a, at + .002);
        g.gain.setTargetAtTime(0, at + .003, heavy ? rnd(.03, .06) : rnd(.006, .025));
        s.connect(bp).connect(g).connect(pan(rnd(-.9, .9))).connect(out); s.start(at, rnd(0, .25)); s.stop(at + .25);
      };
      t.push(until => { while (next < until) { drop(next); next += -Math.log(1 - Math.random()) / 16; } });
      return t;
    },
    ocean(out) {
      noise('brown').connect(filter('lowpass', 320)).connect(gain(.1)).connect(out);
      /* Two lines of waves, left and right, each arriving at its own uneven pace. */
      return [-.35, .35].map((p, i) => {
        const lp = filter('lowpass', 320), body = gain(.05), hp = filter('highpass', 1700), foam = gain(0);
        noise('brown').connect(lp).connect(body).connect(pan(p)).connect(out);
        noise('pink').connect(hp).connect(filter('lowpass', 8500)).connect(foam).connect(pan(p * 1.6)).connect(out);
        let next = ctx.currentTime + .3 + i * rnd(3, 6);
        return until => {
          while (next < until) {
            const t = next, rise = rnd(2.4, 4), peak = rnd(.4, .8), wash = rnd(4, 7.5);
            body.gain.setTargetAtTime(peak, t, rise / 3); lp.frequency.setTargetAtTime(rnd(900, 1600), t, rise / 2.5);   /* swell */
            foam.gain.setTargetAtTime(peak * .3, t + rise - .35, .25);                                                      /* break */
            body.gain.setTargetAtTime(peak * .25, t + rise, wash / 3); lp.frequency.setTargetAtTime(330, t + rise, wash / 2.5);
            foam.gain.setTargetAtTime(.012, t + rise + .5, wash / 2.3);                                                     /* wash back */
            next += rnd(7, 13);
          }
        };
      });
    },
    wind(out) {
      noise('brown').connect(filter('lowpass', 240)).connect(gain(.07)).connect(out);
      const whistle = filter('bandpass', 950, 14), wg = gain(0);
      noise('white').connect(whistle).connect(wg).connect(out);
      /* Gusts: each layer picks a new strength at uneven moments; stronger means louder and higher. */
      return [[-.5, 480, .9, 1.5], [.5, 820, 1.3, 1.05]].map(([p, f, q, v], i) => {
        const bp = filter('bandpass', f, q), g = gain(v * .4);
        noise('pink').connect(bp).connect(g).connect(pan(p)).connect(out);
        let next = ctx.currentTime;
        return until => {
          while (next < until) {
            const strength = Math.random() ** 1.6, d = rnd(1.6, 5.5);
            g.gain.setTargetAtTime(v * (.12 + .95 * strength), next, d / 2.5);
            bp.frequency.setTargetAtTime(f * (.65 + .8 * strength), next, d / 2);
            if (i === 0) { wg.gain.setTargetAtTime(strength > .72 ? .05 * strength : 0, next, d / 2); whistle.frequency.setTargetAtTime(rnd(750, 1300), next, d); }
            next += d;
          }
        };
      });
    },
    brown(out) {
      /* Left and right are separate noises, softened at the top, so it sits around you rather than inside your head. */
      [-.6, .6].forEach(p => noise('brown').connect(filter('lowpass', 900)).connect(gain(.36)).connect(pan(p)).connect(out));
      return [];
    }
  };
  const run = until => tickers.forEach(f => f(until));

  async function start() {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
    master = gain(0); master.connect(ctx.destination);
    tickers = build[kind](master); run(ctx.currentTime + 1.5);
    loop = setInterval(() => run(ctx.currentTime + 1.5), 400);
    master.gain.setTargetAtTime(.8, ctx.currentTime, .8);
    on = true; schedule(); emit();
  }
  function stop(fade = 1.2) {
    if (!on) return;
    on = false; clearTimeout(offTimer); clearInterval(loop); tickers = [];
    const m = master, ns = nodes; nodes = [];
    m.gain.cancelScheduledValues(ctx.currentTime); m.gain.setTargetAtTime(0, ctx.currentTime, fade / 4);
    setTimeout(() => { ns.forEach(n => { try { n.stop(); } catch (e) { /* already stopped */ } }); m.disconnect(); }, fade * 1000 + 300);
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

  /* Preview check only: render a sound offline and report its loudness per second, to catch clipping or silence.
     Nothing is played. */
  async function measure(k, secs = 20) {
    const live = [ctx, nodes], off = new OfflineAudioContext(2, 44100 * secs, 44100);
    ctx = off; nodes = [];
    const m = gain(.8); m.connect(off.destination); build[k](m).forEach(f => f(secs));
    [ctx, nodes] = live;
    const buf = await off.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), per = [];
    let peak = 0, diff = 0, sum = 0;
    for (let s0 = 0; s0 < buf.length; s0 += 44100) {
      let e = 0; for (let i = s0; i < s0 + 44100; i++) { const v = (L[i] + R[i]) / 2; e += v * v; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); diff += (L[i] - R[i]) ** 2; sum += L[i] ** 2 + R[i] ** 2; }
      per.push(+Math.sqrt(e / 44100).toFixed(3));
    }
    return { peak: +peak.toFixed(3), rmsPerSecond: per, stereoWidth: +(diff / sum).toFixed(3) };
  }

  window.Sound = { KINDS, toggle, setKind, setMinutes, state, onChange, stop, measure };
})();
