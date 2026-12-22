import test from 'node:test';
import assert from 'node:assert/strict';
import { actions, createDirector, FLOOR } from './actions.js';
import { blocked, findPath } from './path.js';

const makeDog = () => ({ root: { position: { x: 0, y: FLOOR, z: 0.6 }, rotation: { y: 0 } } });
const run = (director, seconds, each = () => {}) => { let s; for (let t = 0; t < seconds; t += 1 / 60) { s = director.tick(1 / 60); each(s); } return s; };

test('she reaches every activity from every other, never walking through furniture', () => {
  for (const first of actions) for (const second of actions) {
    if (first === second) continue;
    const dog = makeDog(), director = createDirector(dog, () => {});
    director.setAuto(false);
    for (const goal of [first, second]) {
      director.choose(goal.id);
      const state = run(director, 14, s => {
        if (s.stage === 'walk') assert.ok(!blocked(dog.root.position.x, dog.root.position.z, 0.12), `${first.id}→${second.id} clipped furniture at ${dog.root.position.x}, ${dog.root.position.z}`);
      });
      assert.equal(state.stage, 'act');
      assert.equal(state.active.id, goal.id);
      const [x, y, z] = goal.seat ?? [goal.target[0], FLOOR, goal.target[1]];
      assert.ok(Math.hypot(dog.root.position.x - x, dog.root.position.y - y, dog.root.position.z - z) < 0.03, goal.id);
    }
  }
});
test('walking targets are on open floor and paths end at the goal', () => {
  for (const a of actions) { assert.ok(!blocked(...a.target, 0.2), a.id); assert.deepEqual(findPath([0, 0], a.target).at(-1), a.target); }
});
test('a manual choice sticks; automatic mode picks something else', () => {
  const director = createDirector(makeDog(), () => {}, { random: () => 0 });
  director.setAuto(false); director.choose('clean');
  assert.equal(run(director, 60).active.id, 'clean');
  director.setAuto(true);
  let next; run(director, 12, s => { if (s.stage === 'act' && s.active.id !== 'clean') next ??= s.active.id; });
  assert.equal(next, 'cook');
});
test('changing your mind mid-walk or mid-jump always ends at the last choice', () => {
  for (let wait = 0; wait < 6; wait += 0.23) {
    const director = createDirector(makeDog(), () => {});
    director.setAuto(false); director.choose('nap'); run(director, wait); director.choose('cook'); run(director, 0.3); director.choose('read');
    assert.equal(run(director, 18).active?.id, 'read', `after ${wait}s`);
  }
});
