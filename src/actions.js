import { findPath } from './path.js';

export const FLOOR = 0.135;

// target: where she walks to. seat: where she hops up to do the activity (optional).
export const actions = [
  { id: 'cook', icon: '♨', jp: 'お料理', label: 'Cook', name: 'Cook a little soup', status: 'A pinch of this, a taste of that…', target: [-2.15, -1.2], seat: [-2.489, 0.355, -2.162], face: 1.833, duration: 16 },
  { id: 'eat', icon: '◒', jp: 'おやつ', label: 'Snack', name: 'Nibble some cheese', status: 'A very important cheese break.', target: [0.6, 0.35], seat: [1.4, 0.5, 0.5], face: 0.06, duration: 14 },
  { id: 'read', icon: '▤', jp: '読書', label: 'Read', name: 'Read a story', status: 'Just one more tiny chapter.', target: [-1.9, 1.85], seat: [-2.75, 0.88, 1.55], face: 0.65, duration: 17 },
  { id: 'nap', icon: '☾', jp: 'おひるね', label: 'Nap', name: 'Take a cozy nap', status: 'Dreaming of a bigger piece of cheese.', target: [1.25, -1.05], seat: [2.4, 0.835, -1.95], face: 0.12, duration: 18 },
  { id: 'clean', icon: '✧', jp: 'おそうじ', label: 'Tidy', name: 'Tidy the burrow', status: 'Making a little room for happiness.', target: [-0.15, 0.7], face: 0.45, duration: 13 },
];

const SPEED = 1.15, HOP = 0.62;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ease = t => t * t * (3 - 2 * t);

/**
 * Decides what Stormi does and moves her around the room.
 * Stages: hello → walk → (hopOn) → act → (hopOff) → walk …
 */
export function createDirector(dog, onChange, { hello = 0, random = Math.random } = {}) {
  const { position, rotation } = dog.root;
  let stage = hello ? 'hello' : 'idle', auto = true, elapsed = 0, distance = 0, speed = 0;
  let active = null, goal = null, route = [], hop = null;

  function enter(next) { stage = next; elapsed = 0; }
  function setOff() { route = findPath([position.x, position.z], goal.target); enter('walk'); onChange(goal, true); }
  function startHop(next, to, yaw) {
    hop = { from: [position.x, position.y, position.z], to, yaw: rotation.y, turn: wrap(yaw - rotation.y) };
    enter(next);
  }
  function arrive() { active = goal; goal = null; enter('act'); rotation.y = active.face; onChange(active, false); }

  function choose(id) {
    const next = actions.find(a => a.id === id);
    if (!next) return;
    if (stage === 'act' && active === next) { elapsed = 0; return; }
    if (stage === 'hopOn' && goal === next) return;
    if (stage === 'hopOn') { hop.after = next; onChange(next, true); return; } // finish the jump first
    goal = next;
    if (stage === 'act' && active.seat) {
      startHop('hopOff', [active.target[0], FLOOR, active.target[1]], Math.atan2(active.target[0] - position.x, active.target[1] - position.z));
      onChange(goal, true);
    } else if (stage === 'hopOff') onChange(goal, true);
    else setOff();
  }

  function walk(dt) {
    let left = dt;
    const [x, z] = route[0], dx = x - position.x, dz = z - position.z, away = Math.hypot(dx, dz);
    const turn = wrap(Math.atan2(dx, dz) - rotation.y);
    if (away > 0.02) rotation.y += turn * (1 - Math.exp(-9 * dt));
    const remaining = away + (route.length > 1 ? 1 : 0);
    // Slow down for sharp corners and when arriving.
    const wanted = SPEED * Math.max(0.12, Math.cos(Math.min(Math.abs(turn), 1.45))) * Math.min(1, 0.3 + remaining * 1.6);
    speed += (wanted - speed) * (1 - Math.exp(-8 * dt));
    const step = Math.min(away, speed * left);
    if (away > 1e-6) { position.x += dx / away * step; position.z += dz / away * step; }
    distance += step;
    if (away - step < 0.02) {
      route.shift();
      if (!route.length) { active = null; speed = 0; if (goal.seat) startHop('hopOn', goal.seat, goal.face); else enter('turn'); }
    }
  }

  function tick(dt) {
    elapsed += dt;
    if (stage === 'hello' && elapsed > hello) choose(actions[0].id);
    else if (stage === 'idle') choose(actions[0].id);
    else if (stage === 'walk') walk(dt);
    else if (stage === 'turn') {
      const turn = wrap(goal.face - rotation.y);
      rotation.y += turn * (1 - Math.exp(-10 * dt));
      if (Math.abs(turn) < 0.03) arrive();
    } else if (stage === 'hopOn' || stage === 'hopOff') {
      const t = Math.min(elapsed / HOP, 1), k = ease(t), { from, to } = hop;
      position.x = from[0] + (to[0] - from[0]) * k;
      position.z = from[2] + (to[2] - from[2]) * k;
      position.y = from[1] + (to[1] - from[1]) * k + Math.sin(Math.PI * t) * 0.3;
      rotation.y = hop.yaw + hop.turn * k;
      if (t === 1) {
        if (stage === 'hopOff') { active = null; setOff(); }
        else { const after = hop.after; arrive(); if (after) choose(after.id); }
      }
    } else if (stage === 'act' && auto && elapsed > active.duration) {
      const options = actions.filter(a => a !== active);
      choose(options[Math.floor(random() * options.length)].id);
    }
    return { stage, active, elapsed, distance, speed, hop: stage.startsWith('hop') ? Math.min(elapsed / HOP, 1) : 0 };
  }
  return { choose, tick, setAuto(v) { auto = v; }, get auto() { return auto; } };
}
