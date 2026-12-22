// Every pose is plain numbers in Stormi's own space (she faces +Z, floor is y = 0),
// so any two poses can be blended and each one can be unit-tested without a renderer.
// paws: [front -x, front +x, hind -x, hind +x], measured at the wrist.
export const WRIST = 0.08; // wrist height when a paw is flat on the ground
const { sin, cos, PI, abs, max, min, floor } = Math;
const smooth = (a, b, x) => { const t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mixAll = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

export function basePose() {
  return {
    hip: [0, 0.4, 0], pitch: 0.06, roll: 0, twist: 0, puff: 0,
    head: [0, 0, 0],
    paws: [[-0.24, 0.5, 0.16], [0.24, 0.5, 0.16], [-0.14, WRIST, 0.03], [0.14, WRIST, 0.03]],
    pawPitch: [0.9, 0.9, 0, 0],
    lid: 0, smile: 0, jaw: 0, tongue: 0, ears: 0,
    curl: 0.3, wag: 0.35, wagSpeed: 7,
  };
}

export function blendPose(a, b, t) {
  const out = {};
  for (const key in b) {
    const p = a[key], q = b[key];
    out[key] = !Array.isArray(q) ? mix(p, q, t) : Array.isArray(q[0]) ? q.map((v, i) => mixAll(p[i], v, t)) : mixAll(p, q, t);
  }
  return out;
}

// Turn a point given in head space into Stormi's space. Matches the rig in stormi.js.
export const NECK = [0, 0.55, 0.03], HEAD = [0, 0.26, 0.07];
export function headPoint(p, [x, y, z]) {
  const [rx, ry, rz] = p.head;
  // Euler XYZ, applied Z then Y then X.
  [x, y] = [x * cos(rz) - y * sin(rz), x * sin(rz) + y * cos(rz)];
  x += HEAD[0]; y += HEAD[1]; z += HEAD[2];
  if (rz) { // the head offset rolls with the head too
    const ox = -HEAD[1] * sin(rz), oy = HEAD[1] * cos(rz) - HEAD[1];
    x += ox; y += oy;
  }
  [x, z] = [x * cos(ry) + z * sin(ry), -x * sin(ry) + z * cos(ry)];
  [y, z] = [y * cos(rx) - z * sin(rx), y * sin(rx) + z * cos(rx)];
  const c = cos(p.pitch), s = sin(p.pitch);
  return [x + p.hip[0], y + p.hip[1] + NECK[1] * c - NECK[2] * s, z + p.hip[2] + NECK[1] * s + NECK[2] * c];
}
const MOUTH = [0, -0.2, 0.54];

/** Four-paw trot. `distance` drives the legs, so planted paws never slide. */
export function trotPose(distance, speed) {
  const p = basePose(), stride = 0.46, k = min(speed / 0.8, 1), cycle = distance / (stride * 1.8);
  const beat = cycle * PI * 2;
  p.hip = [sin(beat) * 0.012, 0.385 + abs(sin(beat)) * 0.035 * k, -0.24];
  p.pitch = 1.24 + sin(beat * 2) * 0.03 * k;
  p.roll = sin(beat) * 0.05 * k;
  p.head = [0.05 + sin(beat * 2 + 0.6) * 0.05 * k, sin(beat) * 0.05, sin(beat) * 0.05 * k];
  p.paws = [[-0.13, 0.24, 0], [0.13, 0.24, 0.5], [-0.14, -0.2, 0.5], [0.14, -0.2, 0]].map(([x, z, offset]) => {
    const u = (((cycle + offset) % 1) + 1) % 1, planted = 0.5;
    if (u < planted) return [x, WRIST, z + stride * k * 0.9 * (0.5 - u / planted)];
    const s = (u - planted) / (1 - planted);
    return [x, WRIST + sin(s * PI) * 0.13 * k, z + stride * k * 0.9 * (s * s * (3 - 2 * s) - 0.5)];
  });
  p.pawPitch = p.paws.map(([, y]) => (y - WRIST) * 5);
  p.curl = 0.42; p.wag = 0.32; p.wagSpeed = 9; p.jaw = 0.25; p.tongue = 0.35; p.smile = 0.15;
  return p;
}

/** Sitting tall with her head tilted, just like in her photo, plus a wave hello. */
export function sitPose(t, wave = 0) {
  const p = basePose(), breathe = sin(t * 2.2);
  p.hip = [0, 0.185, -0.16]; p.pitch = 0.6; p.puff = breathe;
  p.head = [-0.06 + breathe * 0.015, 0.08 + sin(t * 0.7) * 0.14, 0.13 * sin(t * 0.9 + 0.6)];
  p.paws = [[-0.13, WRIST, 0.17], [0.13, WRIST, 0.17], [-0.23, WRIST, 0.12], [0.23, WRIST, 0.12]];
  p.pawPitch = [0, 0, 0, 0];
  if (wave) {
    p.paws[0] = mixAll(p.paws[0], [-0.33 + sin(t * 9) * 0.08, 0.6 + cos(t * 9) * 0.02, 0.5], wave);
    p.pawPitch[0] = -1.2 * wave; p.roll = -0.05 * wave;
  }
  p.wag = 0.6; p.wagSpeed = 12; p.curl = 0.2; p.jaw = 0.4; p.tongue = 0.6; p.smile = 0.35;
  return p;
}

export function hopPose(t) {
  const p = basePose(), air = sin(PI * t);
  p.hip = [0, 0.34 + air * 0.08, -0.16]; p.pitch = mix(1.15, 0.55, smooth(0.2, 1, t));
  p.head = [-0.18 * air, 0, 0];
  p.paws = [[-0.15, 0.1 + air * 0.24, 0.3 + air * 0.14], [0.15, 0.1 + air * 0.24, 0.3 + air * 0.14], [-0.15, WRIST - air * 0.06, -0.18 - air * 0.2], [0.15, WRIST - air * 0.06, -0.18 - air * 0.2]];
  p.pawPitch = [0.4 * air, 0.4 * air, 1.1 * air, 1.1 * air];
  p.ears = air; p.curl = 0.1; p.jaw = 0.3 * air;
  return p;
}

function seatedPose(t) {
  const p = basePose(), swing = sin(t * 2.4);
  p.hip = [0, 0.2, 0]; p.pitch = 0.08; p.puff = sin(t * 2);
  p.paws[2] = [-0.14, 0.05 + swing * 0.03, 0.34 + swing * 0.03]; p.paws[3] = [0.14, 0.05 - swing * 0.03, 0.34 - swing * 0.03];
  p.pawPitch = [0.9, 0.9, -0.35 + swing * 0.2, -0.35 - swing * 0.2];
  return p;
}

const activityPoses = {
  cook(t) {
    const p = basePose(), cycle = t % 7.5;
    const taste = smooth(4.4, 5, cycle) * (1 - smooth(6.7, 7.3, cycle)), stir = t * 3.4;
    p.pitch = mix(0.15, 0.1, taste); p.hip = [sin(stir) * 0.014, 0.4 + sin(t * 2) * 0.004, -0.07];
    // She glances back over her shoulder at you when the soup is good.
    p.head = [mix(0.1 + sin(stir) * 0.03, -0.04, taste), mix(-0.2 + sin(t * 0.8) * 0.12, -0.8, taste), mix(0, 0.12, taste)];
    const pot = [cos(stir) * 0.12, 0.92, 0.9 + sin(stir) * 0.1];
    const lips = headPoint(p, [MOUTH[0], MOUTH[1], MOUTH[2] + 0.03]);
    const tip = mixAll(pot, lips, taste);
    p.paws[1] = mixAll([pot[0] * 0.55 + 0.1, 1.12, 0.4 + sin(stir) * 0.05], [lips[0] + 0.24, lips[1] - 0.16, lips[2] - 0.12], taste);
    p.paws[0] = [-0.25, 0.75, 0.4]; p.pawPitch = [0.1, 0.8, 0, 0];
    const sip = taste * smooth(5, 5.3, cycle);
    p.jaw = sip * (0.35 + 0.35 * sin(t * 11)); p.tongue = sip * 0.8; p.smile = sip * 0.9;
    p.wag = mix(0.3, 0.8, taste); p.wagSpeed = 6; p.curl = 0.25;
    return { pose: p, props: { spoon: { from: p.paws[1], to: tip } }, beat: taste > 0.9 ? 'yum' : 'stir' };
  },
  eat(t) {
    const p = seatedPose(t), cycle = t % 4.6;
    const bite = smooth(0.4, 0.9, cycle) * (1 - smooth(2.1, 2.7, cycle)), chew = smooth(1, 1.2, cycle) * (1 - smooth(3.9, 4.4, cycle));
    p.head = [mix(0.12, -0.02, bite), sin(t * 0.9) * 0.1 * (1 - bite), sin(t * 5) * 0.05 * chew * (1 - bite)];
    const lips = headPoint(p, [MOUTH[0], MOUTH[1] - 0.02, MOUTH[2] + 0.1]);
    const cheese = mixAll([0, 0.6, 0.46], lips, bite);
    p.paws[0] = [cheese[0] - 0.12, cheese[1] - 0.04, cheese[2] - 0.09];
    p.paws[1] = [cheese[0] + 0.12, cheese[1] - 0.04, cheese[2] - 0.09];
    p.pawPitch[0] = p.pawPitch[1] = 0.3;
    p.jaw = chew * (0.3 + 0.3 * sin(t * 13)); p.smile = chew * (1 - bite) * 0.95; p.wag = 0.5; p.wagSpeed = 10; p.curl = 0.15;
    const bites = floor((t + 3.4) / 4.6) % 4;
    return { pose: p, props: { cheese: { at: cheese, size: 1 - bites * 0.2 } }, beat: cycle > 1 && cycle < 1.9 ? 'crumbs' : '' };
  },
  read(t) {
    const p = seatedPose(t), line = (t * 0.55) % 1, turn = smooth(4.6, 5.4, t % 6), yawn = smooth(9, 9.8, t % 15) * (1 - smooth(11, 11.6, t % 15));
    p.pitch = -0.02 - yawn * 0.1;
    p.head = [mix(0.3, -0.22, yawn), mix(0.12, -0.12, line) * (1 - yawn), sin(t * 0.6) * 0.07];
    const book = [0, 0.56 - yawn * 0.08, 0.47];
    p.paws[0] = [-0.2, book[1] - 0.1, book[2] - 0.05]; p.paws[1] = [0.2, book[1] - 0.1, book[2] - 0.05];
    if (turn > 0 && turn < 1) p.paws[1] = [0.2 - sin(turn * PI) * 0.3, book[1] - 0.1 + sin(turn * PI) * 0.12, book[2] - 0.05 - sin(turn * PI) * 0.05];
    p.pawPitch[0] = p.pawPitch[1] = 0.5;
    p.lid = max(0.12, yawn * 0.95); p.jaw = yawn; p.tongue = yawn * 0.4; p.wag = 0.22; p.wagSpeed = 4; p.curl = 0.15;
    return { pose: p, props: { book: { at: book, page: turn } }, beat: '' };
  },
  nap(t) {
    const p = basePose(), breath = sin(t * 1.5), dream = smooth(6, 6.4, t % 11) * (1 - smooth(8, 8.4, t % 11)), kick = sin(t * 17) * dream;
    p.hip = [0, 0.18 + breath * 0.006, -0.32]; p.pitch = 1.42; p.puff = breath * 2.2;
    p.head = [0.1 + breath * 0.018, 0.12, 0.17];
    p.paws = [[-0.25, WRIST, 0.36 + kick * 0.02], [0.27, WRIST, 0.4 - kick * 0.02], [-0.27, WRIST, -0.28 + kick * 0.03], [0.27, WRIST, -0.24 - kick * 0.03]];
    p.pawPitch = [kick * 0.2, -kick * 0.2, 0, 0];
    p.lid = 1; p.smile = 0; p.wag = 0.04 + dream * 0.35; p.wagSpeed = 2; p.curl = 0.28; p.ears = dream * 0.12 * (1 + kick);
    return { pose: p, props: {}, beat: 'zzz' };
  },
  clean(t) {
    const p = basePose(), stroke = sin(t * 2.7), push = cos(t * 2.7);
    p.hip = [stroke * 0.035, 0.39 + abs(push) * 0.012, 0]; p.pitch = 0.17; p.twist = stroke * 0.2; p.roll = -stroke * 0.05;
    p.head = [0.2, stroke * 0.24, -stroke * 0.05];
    const foot = [stroke * 0.36, 0.05, 0.72 + abs(push) * 0.03], aim = [-0.04 + stroke * 0.06, 0.92, 0.38];
    const d = foot.map((v, i) => aim[i] - v), length = Math.hypot(...d), along = s => foot.map((v, i) => v + d[i] / length * s);
    p.paws[0] = along(0.86); p.paws[1] = along(0.62); p.pawPitch = [0.7, 0.7, 0, 0];
    p.paws[2] = [-0.17, WRIST, 0.05]; p.paws[3] = [0.17, WRIST, -0.02];
    p.wag = 0.5; p.wagSpeed = 5.4; p.smile = 0.2; p.jaw = 0.12; p.curl = 0.22;
    return { pose: p, props: { broom: { from: along(1), to: foot } }, beat: abs(push) > 0.8 ? 'dust' : '' };
  },
};

/** What Stormi should look like right now, given the director's state. */
export function poseFor(state) {
  const { stage, active, elapsed: t, distance, speed, hop } = state;
  if (stage === 'act') return activityPoses[active.id](t);
  if (stage === 'walk' || stage === 'turn') return { pose: trotPose(distance, speed), props: {}, beat: '' };
  if (hop || stage.startsWith('hop')) return { pose: hopPose(hop), props: {}, beat: '' };
  return { pose: sitPose(t, smooth(0.7, 1.1, t) * (1 - smooth(2.7, 3.1, t))), props: {}, beat: '' };
}
