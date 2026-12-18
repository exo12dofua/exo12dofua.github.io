// Gait-synced sound for the Exo4DOF web viewer, synthesized with the Web Audio API (no audio files).
//  - Footsteps: timed from the animation itself. measureGait() finds when each shoe's sole actually reaches and
//    leaves the floor (in this clip the feet land nearly flat ~0.1 of a cycle after the hip-flexion peak).
//    Steps are scheduled ahead on the audio clock, so they land on the frame instead of on the next rAF tick.
//  - Actuators: RMD-X12-P20-320 (20:1 planetary). Pitch follows the motor shaft: joint speed x 20 x ~20 pole pairs,
//    so ~110 Hz at 100 deg/s and ~330 Hz in the fastest knee swing, plus gear-mesh tone and bearing whir.
//  - Stereo and level come from where each foot and joint is on screen, seen from the camera.
//  - Ambience and reverb per environment (gait lab with treadmill belt, dance hall, brick plaza, photo studio).
// The browser only allows audio after a click, so the viewer starts this from its Sound button.
import * as THREE from 'three';

// 6-DOF active actuators in motions_meta.json 10-column telemetry:
// [0:yawR, 1:hipR, 2:kneeR, 3:ankR, 4:sprR, 5:yawL, 6:hipL, 7:kneeL, 8:ankL, 9:sprL]
const JOINTS_6DOF = [
  { col: 5, side: -1, kind: 'yaw',  pitchScale: 1.08 }, { col: 6, side: -1, kind: 'hip',  pitchScale: 0.95 }, { col: 7, side: -1, kind: 'knee', pitchScale: 1.00 },
  { col: 0, side: +1, kind: 'yaw',  pitchScale: 1.08 }, { col: 1, side: +1, kind: 'hip',  pitchScale: 0.95 }, { col: 2, side: +1, kind: 'knee', pitchScale: 1.00 },
];
const HZ_PER_DEG_S = 0.90;            // original clean 1.1 Hz/(deg/s), tuned a tad lower in pitch
const GEAR_RATIO_MULT = 2.45;         // higher-speed planetary gear-mesh rate (up from 1.62)
const JOINT_HALF_WIDTH = 0.27;        // m, motor centre from the mid-plane (637.5 mm overall width)

// floor: thud lowpass (Hz), sole slap band (Hz), Q, slap level, outdoor grit, hollow floor body (Hz), RT60 (s), wet
const FLOORS = {
  lab:      { thud: 220, slap: 950,  q: 0.8, slapLvl: 0.20, grit: 0,    body: 95,  bodyDecay: 0.06, rev: 0.7, wet: 0.10, squeak: 0.02 },  // treadmill belt over its deck, treated room
  showroom: { thud: 200, slap: 1150, q: 1.0, slapLvl: 0.28, grit: 0,    body: 135, bodyDecay: 0.09, rev: 1.9, wet: 0.22, squeak: 0.10 },
  plaza:    { thud: 300, slap: 1600, q: 0.8, slapLvl: 0.32, grit: 0.05, body: 0,   bodyDecay: 0,    rev: 0.2, wet: 0.03, squeak: 0 },
  studio:   { thud: 230, slap: 1450, q: 1.0, slapLvl: 0.26, grit: 0,    body: 160, bodyDecay: 0.05, rev: 0.6, wet: 0.10, squeak: 0.08 },
};
const AMB = {
  lab:      { room: 0.014, roomF: 360, hum: 0.002,  wind: 0,     traffic: 0,     birds: false, clank: false, belt: 0.014 },
  showroom: { room: 0.012, roomF: 300, hum: 0.0015, wind: 0,     traffic: 0,     birds: false, clank: false, belt: 0 },
  plaza:    { room: 0,     roomF: 300, hum: 0,      wind: 0.030, traffic: 0.028, birds: true,  clank: false, belt: 0 },
  studio:   { room: 0.007, roomF: 420, hum: 0,      wind: 0,     traffic: 0,     birds: false, clank: false, belt: 0 },
};

const rnd = (a, b) => a + (b - a) * Math.random();

// ---------------------------------------------------------------------------------------------------------------
// Foot contact timing from the animation: lowest sole point and fore-aft motion of each RIG_Shoe_* over one cycle.
// Contact = sole within 6 mm of its flat-stance height; the stance run is the one where the foot moves backward
// (treadmill). Returns events [{ phase, kind: 'land' | 'off', foot, local }] or null if the rig isn't found.
// ---------------------------------------------------------------------------------------------------------------
export function measureGait(model, mixer, action, samples = 120) {
  const feet = [];
  model.traverse((o) => { if (/^RIG_Shoe_/.test(o.name)) feet.push({ obj: o, pts: [] }); });
  if (feet.length !== 2 || !mixer || !action) return null;
  for (const f of feet) {
    const meshes = [];
    f.obj.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh) meshes.push(m); });
    const total = meshes.reduce((s, m) => s + m.geometry.attributes.position.count, 0);
    const step = Math.max(1, Math.floor(total / 2500));
    for (const m of meshes) for (let i = 0; i < m.geometry.attributes.position.count; i += step) f.pts.push([m, i]);
  }
  if (feet.some((f) => f.pts.length < 10)) return null;

  const dur = action.getClip().duration, saved = action.time, v = new THREE.Vector3();
  const rows = feet.map(() => []);
  for (let k = 0; k < samples; k++) {
    action.time = dur * k / samples;
    mixer.update(0);
    model.updateMatrixWorld(true);
    feet.forEach((f, j) => {
      let minY = Infinity, cx = 0, cz = 0;
      for (const [m, i] of f.pts) {
        v.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld);
        if (v.y < minY) minY = v.y;
        cx += v.x; cz += v.z;
      }
      rows[j].push({ y: minY, x: cx / f.pts.length, z: cz / f.pts.length });
    });
  }
  action.time = saved;
  mixer.update(0);
  model.updateMatrixWorld(true);

  const N = samples, dt = dur / N, events = [], info = [];
  feet.forEach((f, j) => {
    const r = rows[j];
    const rx = Math.max(...r.map((p) => p.x)) - Math.min(...r.map((p) => p.x));
    const rz = Math.max(...r.map((p) => p.z)) - Math.min(...r.map((p) => p.z));
    const ax = rx >= rz ? 'x' : 'z';
    const vel = r.map((_, k) => (r[(k + 1) % N][ax] - r[(k - 1 + N) % N][ax]) / (2 * dt));
    let kMax = 0; vel.forEach((s, k) => { if (Math.abs(s) > Math.abs(vel[kMax])) kMax = k; });
    const fwd = Math.sign(vel[kMax]) || 1;                 // swing is the fastest part of the cycle
    const back = vel.map((s) => s * fwd < 0);
    const stanceY = r.filter((_, k) => back[k]).map((p) => p.y).sort((a, b) => a - b);
    const flat = stanceY[Math.floor(stanceY.length / 2)];
    const thr = flat + 0.006;
    const low = r.map((p) => p.y < thr);
    // circular runs of low samples; keep the one that overlaps the backward motion most
    let best = null;
    for (let s = 0; s < N; s++) {
      if (!low[s] || low[(s - 1 + N) % N]) continue;
      let e = s, n = 0, ov = 0;
      while (low[e % N] && n < N) { if (back[e % N]) ov++; e++; n++; }
      if (!best || ov > best.ov) best = { s, e: (e - 1) % N, ov, n };
    }
    if (!best) return;
    const y = (k) => r[((k % N) + N) % N].y;
    const a0 = y(best.s - 1), a1 = y(best.s);
    const landK = best.s - 1 + Math.min(1, Math.max(0, (a0 - thr) / Math.max(1e-6, a0 - a1)));
    const b0 = y(best.e), b1 = y(best.e + 1);
    const offK = best.e + Math.min(1, Math.max(0, (thr - b0) / Math.max(1e-6, b1 - b0)));
    // sole centre in the shoe's own frame, for stereo position at play time
    const c = new THREE.Vector3();
    for (const [m, i] of f.pts) c.add(v.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld));
    c.multiplyScalar(1 / f.pts.length);
    const local = f.obj.worldToLocal(c.clone());
    const side = Math.sign(c.z) || 1;
    let sp = 0, ns = 0;
    for (let k = best.s + 2; k <= best.s + best.n - 3; k++) { sp += Math.abs(vel[k % N]); ns++; }
    const land = ((landK / N) % 1 + 1) % 1, off = ((offK / N) % 1 + 1) % 1;
    events.push({ phase: land, kind: 'land', foot: f.obj, local, side }, { phase: off, kind: 'off', foot: f.obj, local, side });
    info.push({ foot: f.obj.name, side: side < 0 ? 'left' : 'right', land: +land.toFixed(3), off: +off.toFixed(3),
      stanceSpeed: +(ns ? sp / ns : 0).toFixed(3), flatY: +flat.toFixed(4) });
  });
  if (events.length < 4) return null;
  // joints for stereo: the knee is the shoe's RIG parent, the hip the knee's
  const rigUp = (o) => { let p = o.parent; while (p && !/^RIG_/.test(p.name)) p = p.parent; return p; };
  const joints = {};
  for (const ev of events) {
    const knee = rigUp(ev.foot), hip = knee && rigUp(knee), yaw = hip && rigUp(hip);
    const s = ev.side < 0 ? 'L' : 'R';
    if (knee) joints['knee' + s] = { obj: knee, side: ev.side };
    if (hip) joints['hip' + s] = { obj: hip, side: ev.side };
    if (yaw) joints['yaw' + s] = { obj: yaw, side: ev.side };
  }
  return { events: events.sort((a, b) => a.phase - b.phase), info, joints };
}

function noiseBuffer(ctx, seconds, color = 'white') {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  let b = 0, p0 = 0, p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (color === 'brown') { b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; }
    else if (color === 'pink') { p0 = 0.99765 * p0 + w * 0.099; p1 = 0.963 * p1 + w * 0.2965; p2 = 0.57 * p2 + w * 1.0527; d[i] = (p0 + p1 + p2 + w * 0.1848) * 0.2; }
    else d[i] = w;
  }
  return buf;
}

// Room impulse: 8 ms pre-delay, exponential RT60 decay, high frequencies dying faster
function impulse(ctx, rt60) {
  const sr = ctx.sampleRate, pre = Math.floor(0.008 * sr), n = Math.max(pre + 64, Math.floor(sr * Math.max(0.15, rt60 * 1.1)));
  const buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, env = Math.exp(-6.9 * t / rt60);
      const a = Math.min(0.9, 0.25 + 2.2 * t / rt60);          // darker as it decays
      lp += (1 - a) * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * env;
    }
  }
  return buf;
}

export function createSound(opts = {}) {
  const ctx = opts.context || new (window.AudioContext || window.webkitAudioContext)();
  const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
  const master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004;
  master.connect(comp).connect(ctx.destination);
  const dry = ctx.createGain(); dry.connect(master);
  const verb = ctx.createConvolver(), wet = ctx.createGain(); wet.gain.value = 0;
  verb.connect(wet).connect(master);
  const stepBus = ctx.createGain(); stepBus.connect(dry); stepBus.connect(verb);
  const motorBus = ctx.createGain(); motorBus.connect(dry);
  const motorVerb = ctx.createGain(); motorVerb.gain.value = 0.35; motorBus.connect(motorVerb).connect(verb);

  const white = noiseBuffer(ctx, 3), pink = noiseBuffer(ctx, 5, 'pink'), brown = noiseBuffer(ctx, 5, 'brown');
  const loop = (buf, dest) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dest); s.start(0, Math.random() * buf.duration); return s; };

  // ---- 6-DOF actuators: original clean BLDC tone + faster-meshing planetary gear train + crisp bearing whir ----
  const H = [0, 1, 0.35, 0.18, 0.08, 0.04, 0.25, 0.05, 0.03, 0, 0, 0, 0.09];
  const motorWave = ctx.createPeriodicWave(new Float32Array(H.length), Float32Array.from(H));
  const motors = JOINTS_6DOF.map((j) => {
    const out = ctx.createGain(); out.gain.value = 0;
    const pan = ctx.createStereoPanner(); pan.pan.value = 0.42 * j.side;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;

    const tone = ctx.createOscillator(); tone.setPeriodicWave(motorWave); tone.frequency.value = 40;
    const toneG = ctx.createGain(); toneG.gain.value = 0.58;

    const gear = ctx.createOscillator(); gear.type = 'sawtooth'; gear.frequency.value = 98;
    const gearF = ctx.createBiquadFilter(); gearF.type = 'bandpass'; gearF.frequency.value = 1100; gearF.Q.value = 2.2;
    const gearG = ctx.createGain(); gearG.gain.value = 0.36;

    const whirF = ctx.createBiquadFilter(); whirF.type = 'bandpass'; whirF.frequency.value = 1350; whirF.Q.value = 1.5;
    const whirG = ctx.createGain(); whirG.gain.value = 0.48;
    loop(white, whirF);

    tone.connect(toneG).connect(lp);
    gear.connect(gearF).connect(gearG).connect(lp);
    whirF.connect(whirG).connect(lp);
    lp.connect(out).connect(pan).connect(motorBus);

    tone.start(); gear.start();
    return { ...j, out, pan, tone, gear, gearF, whirF };
  });

  // ---- backpack electronics: faint fan ----
  const fanG = ctx.createGain(); fanG.gain.value = 0;
  const fanF = ctx.createBiquadFilter(); fanF.type = 'bandpass'; fanF.frequency.value = 520; fanF.Q.value = 0.8;
  loop(pink, fanF); fanF.connect(fanG).connect(dry);

  // ---- ambience ----
  const layer = (buf, type, f, q) => { const g = ctx.createGain(); g.gain.value = 0; const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q; loop(buf, flt); flt.connect(g).connect(dry); return { g, flt }; };
  const room = layer(brown, 'lowpass', 380, 0.5);
  const wind = layer(pink, 'bandpass', 420, 0.6);
  const traffic = layer(brown, 'lowpass', 140, 0.7);
  const belt = layer(brown, 'bandpass', 170, 0.9);        // treadmill belt and rollers (lab), follows the walking speed
  const hum = (() => { const g = ctx.createGain(); g.gain.value = 0; const o = ctx.createOscillator(); o.frequency.value = 120; const o3 = ctx.createOscillator(); o3.frequency.value = 240; const g3 = ctx.createGain(); g3.gain.value = 0.3; o.connect(g); o3.connect(g3).connect(g); g.connect(dry); o.start(); o3.start(); return { g }; })();
  const windLfo = ctx.createOscillator(); windLfo.frequency.value = 0.07; const windDepth = ctx.createGain(); windDepth.gain.value = 0;
  windLfo.connect(windDepth).connect(wind.g.gain); windLfo.start();

  let env = 'lab', floor = FLOORS.lab, started = false, enabled = false, gait = null, telemetrySpeeds = null, maxSpeed = 1;
  let birdTimer = 3, clankTimer = 8;
  const stats = { land: 0, off: 0, birds: 0, clanks: 0, scheduled: [] };

  function setEnvironment(theme) {
    env = FLOORS[theme] ? theme : 'lab';
    floor = FLOORS[env];
    const A = AMB[env], t = ctx.currentTime;
    room.g.gain.setTargetAtTime(A.room, t, 0.4); room.flt.frequency.setTargetAtTime(A.roomF, t, 0.4);
    hum.g.gain.setTargetAtTime(A.hum, t, 0.4);
    wind.g.gain.setTargetAtTime(A.wind, t, 0.4); windDepth.gain.setTargetAtTime(A.wind * 0.6, t, 0.4);
    traffic.g.gain.setTargetAtTime(A.traffic, t, 0.4);
    verb.buffer = impulse(ctx, floor.rev);
    wet.gain.setTargetAtTime(floor.wet, t, 0.2);
  }

  function burst(type, f, q, level, attack, decay, when, dest, buf = white) {
    const s = ctx.createBufferSource(); s.buffer = buf;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level, when + attack); g.gain.setTargetAtTime(0, when + attack, decay / 3);
    s.connect(flt).connect(g).connect(dest);
    s.start(when, Math.random() * (buf.duration - 0.6)); s.stop(when + attack + decay * 1.6 + 0.05);
  }
  function ring(freqs, amps, decays, level, when, dest) {
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f;
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level * amps[i], when + 0.0015); g.gain.setTargetAtTime(0, when + 0.0015, decays[i] / 3);
      o.connect(g).connect(dest); o.start(when); o.stop(when + decays[i] * 1.6 + 0.05);
    });
  }

  // Foot lands nearly flat: body thud + sole slap (+ hollow floor / outdoor grit) + a light clink from the exo footplate
  function land(when, pan, level) {
    const out = ctx.createStereoPanner(); out.pan.value = pan; out.connect(stepBus);
    const L = level * rnd(0.88, 1.12), F = floor;
    burst('lowpass', F.thud * rnd(0.9, 1.1), 0.7, 0.95 * L, 0.002, 0.05, when, out);
    if (F.body) ring([F.body * rnd(0.97, 1.03)], [1], [F.bodyDecay], 0.22 * L, when, out);
    burst('bandpass', F.slap * rnd(0.9, 1.12), F.q, F.slapLvl * L, 0.001, 0.02, when + 0.004, out);
    burst('bandpass', F.slap * 0.75 * rnd(0.9, 1.1), F.q, F.slapLvl * 0.5 * L, 0.002, 0.03, when + rnd(0.018, 0.03), out);
    if (F.grit) burst('highpass', 3600, 0.7, F.grit * L, 0.004, 0.06, when + 0.006, out);
    const k = rnd(0.98, 1.02);
    ring([1870 * k, 3130 * k, 4420 * k, 6010 * k], [1, 0.6, 0.45, 0.25], [0.11, 0.08, 0.06, 0.05], 0.016 * L, when + 0.003, out);
    if (Math.random() < F.squeak) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = when + 0.03, f0 = rnd(1500, 2100);
      o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f0 * 1.18, t0 + 0.05);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.012 * L, t0 + 0.01); g.gain.setTargetAtTime(0, t0 + 0.035, 0.012);
      o.connect(g).connect(out); o.start(t0); o.stop(t0 + 0.12);
    }
  }
  function toeOff(when, pan, level) {
    const out = ctx.createStereoPanner(); out.pan.value = pan; out.connect(stepBus);
    burst('bandpass', 2300 * rnd(0.9, 1.1), 0.6, 0.06 * level, 0.025, 0.06, when, out);
  }
  function bird() {
    const t = ctx.currentTime, pan = ctx.createStereoPanner(); pan.pan.value = rnd(-0.8, 0.8); pan.connect(dry);
    const notes = 2 + Math.floor(Math.random() * 4), f0 = rnd(2600, 4400), lvl = rnd(0.008, 0.02);
    for (let k = 0; k < notes; k++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = t + k * rnd(0.09, 0.14);
      o.frequency.setValueAtTime(f0 * rnd(1, 1.15), t0);
      o.frequency.exponentialRampToValueAtTime(f0 * rnd(1.35, 1.65), t0 + 0.05);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.85, t0 + 0.08);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(lvl, t0 + 0.01); g.gain.setTargetAtTime(0, t0 + 0.06, 0.01);
      o.connect(g).connect(pan); o.start(t0); o.stop(t0 + 0.12);
    }
  }
  function clank() {     // distant tool or part set down in the machine shop
    const out = ctx.createStereoPanner(); out.pan.value = rnd(-0.9, 0.9);
    const far = ctx.createGain(); far.gain.value = 0.25; out.connect(far); far.connect(dry); out.connect(verb);
    const k = rnd(0.8, 1.25);
    ring([620 * k, 1510 * k, 2380 * k, 3970 * k], [1, 0.7, 0.5, 0.3], [0.5, 0.35, 0.25, 0.15], rnd(0.006, 0.012), ctx.currentTime, out);
  }

  // joint speed (deg/s) per telemetry row, central differences around the loop (supports 10-col 6-DOF or 8-col legacy)
  function prepare(telemetry, cycleS) {
    if (!telemetry || telemetry.length < 3) return;
    const n = telemetry.length - 1, dt = cycleS / n;
    const is6 = telemetry[0].length >= 10;
    const legacyCols = [-1, 0, 1, -1, 4, 5];
    telemetrySpeeds = JOINTS_6DOF.map((j, idx) => {
      const col = is6 ? j.col : legacyCols[idx];
      const s = new Float32Array(n);
      if (col < 0) return s;
      for (let i = 0; i < n; i++) s[i] = (telemetry[(i + 1) % n][col] - telemetry[(i - 1 + n) % n][col]) / (2 * dt);
      return s;
    });
    const peak = Math.max(...telemetrySpeeds.map((s) => Math.max(...s.map(Math.abs))));
    maxSpeed = Math.max(48, peak);
    lastPhase = null;
    scheduledTo = null;
  }

  // stereo pan and distance level of a world point, seen from the camera
  const pv = new THREE.Vector3();
  function placeFrom(camera, point) {
    if (!camera) return { pan: 0, level: 1 };
    pv.copy(point).applyMatrix4(camera.matrixWorldInverse);
    const pan = Math.max(-0.85, Math.min(0.85, 0.8 * pv.x / Math.max(0.6, -pv.z)));
    return { pan, level: Math.max(0.3, Math.min(1.25, 2.8 / Math.max(0.3, pv.length()))) };
  }

  let lastPhase = null, unwrapped = 0, scheduledTo = null;
  function update(s) {
    if (!started) return;
    const t = ctx.currentTime, live = s.playing && s.speed > 0;
    if (lastPhase !== null && live) unwrapped += ((s.phase - lastPhase) % 1 + 1) % 1;
    else if (lastPhase === null) unwrapped = s.phase;
    lastPhase = s.phase;

    const playSteps = s.steps !== false;
    if (live && enabled && gait && playSteps) {
      const rate = s.speed / s.cycle;                                   // cycles per second
      const lat = Math.max(0, (ctx.outputLatency || ctx.baseLatency || 0.02) - 0.016);   // speaker delay minus ~1 display frame
      const horizon = unwrapped + rate * (Math.max(0.06, 2 * s.dt) + lat);
      if (scheduledTo === null || scheduledTo < unwrapped) scheduledTo = unwrapped;
      const loud = 0.6 + 0.4 * Math.pow(s.speed, 0.7);
      for (const e of gait.events) {
        let occ = Math.floor(scheduledTo) + e.phase;
        if (occ <= scheduledTo) occ += 1;
        for (; occ <= horizon; occ += 1) {
          const when = t + Math.max(0, (occ - unwrapped) / rate - lat);
          const where = placeFrom(s.camera, e.foot.localToWorld(pv.copy(e.local)));
          if (e.kind === 'land') { land(when, where.pan, where.level * loud); stats.land++; }
          else { toeOff(when, where.pan, where.level * loud); stats.off++; }
          if (stats.scheduled.length < 16) stats.scheduled.push({ kind: e.kind, side: e.side, occ: +occ.toFixed(3), when: +when.toFixed(3) });
        }
      }
      scheduledTo = Math.max(scheduledTo, horizon);
    }

    if (telemetrySpeeds) {
      const n = telemetrySpeeds[0].length, x = s.phase * n, i0 = Math.floor(x) % n, i1 = (i0 + 1) % n, f = x - Math.floor(x);
      motors.forEach((m, k) => {
        const w = live ? Math.abs(telemetrySpeeds[k][i0] * (1 - f) + telemetrySpeeds[k][i1] * f) * s.speed : 0;   // deg/s
        const ps = m.pitchScale || 1.0;
        const fe = Math.max(20, Math.min(480, w * HZ_PER_DEG_S * ps));
        const fg = Math.max(45, Math.min(1350, fe * GEAR_RATIO_MULT));
        const r = Math.min(1.5, w / maxSpeed);
        let level = 1;
        if (gait && s.camera) {
          const jt = gait.joints[m.kind + (m.side < 0 ? 'L' : 'R')];
          if (jt) {
            jt.obj.getWorldPosition(pv); pv.z += JOINT_HALF_WIDTH * m.side;
            const where = placeFrom(s.camera, pv);
            m.pan.pan.setTargetAtTime(where.pan, t, 0.05);
            level = where.level;
          }
        }
        m.tone.frequency.setTargetAtTime(fe, t, 0.02);
        m.gear.frequency.setTargetAtTime(fg, t, 0.02);
        m.gearF.frequency.setTargetAtTime(Math.min(3400, 750 + fg * 1.9), t, 0.03);
        m.whirF.frequency.setTargetAtTime(Math.min(3600, 950 + fg * 2.2), t, 0.04);
        m.out.gain.setTargetAtTime(w > 1.2 ? 0.105 * Math.pow(Math.max(0.08, r), 0.9) * level : 0, t, 0.025);
      });
    }
    fanG.gain.setTargetAtTime(live ? 0.008 : 0.003, t, 0.5);
    const beltOn = live && (s.belt !== false);
    belt.g.gain.setTargetAtTime(beltOn ? AMB[env].belt * Math.sqrt(s.speed) : 0, t, 0.25);
    belt.flt.frequency.setTargetAtTime(120 + 60 * s.speed, t, 0.3);
    if (AMB[env].birds) { birdTimer -= s.dt; if (birdTimer <= 0) { bird(); stats.birds++; birdTimer = rnd(4, 12); } }
    if (AMB[env].clank) { clankTimer -= s.dt; if (clankTimer <= 0) { clank(); stats.clanks++; clankTimer = rnd(7, 18); } }
  }

  return {
    ctx, stats,
    prepare,
    setGait(g) { gait = g; },
    get gait() { return gait; },
    setEnvironment,
    update,
    async setEnabled(on) {
      enabled = on;
      if (on && !offline && ctx.state !== 'running') await ctx.resume().catch(() => {});
      if (!started) { started = true; setEnvironment(env); }
      master.gain.setTargetAtTime(on ? 0.92 : 0, ctx.currentTime, 0.08);
    },
    get enabled() { return enabled; },
  };
}
