import test from 'node:test';
import assert from 'node:assert/strict';
import { actions } from './actions.js';
import { basePose, blendPose, headPoint, poseFor, trotPose, NECK, WRIST } from './poses.js';

const act = (id, t) => poseFor({ stage: 'act', active: actions.find(a => a.id === id), elapsed: t });
const numbers = v => (Array.isArray(v) ? v.flatMap(numbers) : [v]);
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('every pose is finite, complete, and moves smoothly', () => {
  const keys = Object.keys(basePose()).sort();
  for (const { id } of actions) {
    let before = null;
    for (let t = 0; t < 32; t += 1 / 60) {
      const { pose } = act(id, t);
      assert.deepEqual(Object.keys(pose).sort(), keys);
      assert.ok(Object.values(pose).flatMap(numbers).every(Number.isFinite), id);
      if (before) pose.paws.forEach((p, i) => assert.ok(distance(p, before.paws[i]) < 0.075, `${id} paw ${i} jumps at ${t}`));
      before = pose;
    }
  }
});
test('both paws stay on the broom handle', () => {
  for (let t = 0; t < 8; t += 0.1) {
    const { pose, props: { broom } } = act('clean', t);
    for (const paw of pose.paws.slice(0, 2)) assert.ok(Math.abs(distance(broom.from, paw) + distance(paw, broom.to) - distance(broom.from, broom.to)) < 1e-9);
  }
});
test('planted paws do not slide while trotting', () => {
  const speed = 1.15, step = 0.01;
  for (let d = 0; d < 3; d += step) {
    const a = trotPose(d, speed).paws, b = trotPose(d + step, speed).paws;
    a.forEach((p, i) => { if (p[1] === WRIST && b[i][1] === WRIST) assert.ok(Math.abs(b[i][2] - p[2] + step) < 0.002, `paw ${i} slides ${b[i][2] - p[2] + step}`); });
  }
});
test('the spoon and the cheese really reach her mouth', () => {
  let spoon = 9, cheese = 9;
  for (let t = 0; t < 8; t += 0.05) {
    const c = act('cook', t), e = act('eat', t);
    spoon = Math.min(spoon, distance(c.props.spoon.to, headPoint(c.pose, [0, -0.2, 0.55])));
    cheese = Math.min(cheese, distance(e.props.cheese.at, headPoint(e.pose, [0, -0.2, 0.6])));
  }
  assert.ok(spoon < 0.05 && cheese < 0.08, `${spoon} ${cheese}`);
});
test('blending meets both ends and headPoint sits above the neck', () => {
  const a = basePose(), b = trotPose(0.3, 1);
  assert.deepEqual(blendPose(a, b, 0).paws, a.paws);
  assert.deepEqual(blendPose(a, b, 1).hip, b.hip);
  assert.ok(headPoint(a, [0, 0, 0])[1] > a.hip[1] + NECK[1]);
});
