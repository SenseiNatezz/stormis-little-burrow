import * as THREE from 'three';
import { mat, mesh, ball, group } from './model.js';
import { sculpt, ellipsoid, melt, furPart } from './fur.js';
import { NECK, HEAD } from './poses.js';

// Stormi, sculpted from her photo: glossy black head with a narrow white blaze, short white
// muzzle, long feathered ears tied with pink bands, white coat, black harness with checked
// trim, and a pink collar with a flower on her left.
const BLACK = new THREE.Color('#1b191d'), WHITE = new THREE.Color('#e4ddd3'), CREAM = new THREE.Color('#d6c4ae'), GREY = new THREE.Color('#8d8788');
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const EYE = [0.172, 0.03, 0.338], NOSE = [0, -0.055, 0.555], SHOULDER = [0.15, 0.42, 0.05], HIP = [0.13, 0.05, 0];
const ARM = [0.21, 0.21], LEG = [0.2, 0.2];

function headGeometry(detail) {
  const sdf = melt(0.14,
    ellipsoid(0, 0.05, 0, 0.445, 0.41, 0.385),
    ellipsoid(0, 0.26, 0.03, 0.29, 0.17, 0.26),
    ellipsoid(-0.12, -0.15, 0.29, 0.17, 0.145, 0.19), ellipsoid(0.12, -0.15, 0.29, 0.17, 0.145, 0.19),
    ellipsoid(0, -0.08, 0.36, 0.13, 0.11, 0.17));
  return sculpt({ sdf, detail, reach: 0.75, paint(x, y, z) {
    const ax = Math.abs(x);
    const muzzle = Math.hypot(x / 0.31, (y + 0.17) / 0.185, (z - 0.36) / 0.3);
    const wobble = Math.sin(y * 31) * 0.008 + Math.sin(y * 67) * 0.005;
    const blaze = z > -0.12 && y > -0.1 ? ax - (0.018 + 0.05 * smooth(0.1, -0.07, y) + 0.016 * smooth(0.2, 0.42, y)) - wobble : 1;
    let white = Math.max(1 - smooth(0.92, 1.06, muzzle), 1 - smooth(0, 0.022, blaze));
    if (y < -0.2 && z < 0.3) white = Math.max(white, smooth(-0.24, -0.31, y)); // throat
    const color = BLACK.clone().lerp(WHITE, white);
    color.lerp(CREAM, white * 0.55 * smooth(-0.12, -0.26, y));
    if (blaze < 0.03 && y > 0.15) color.lerp(GREY, 0.3);
    const eye = Math.hypot(ax - EYE[0], y - EYE[1], z - EYE[2]), nose = Math.hypot(x / 1.3, y - NOSE[1], z - NOSE[2] + 0.02);
    const lips = Math.hypot(x * 0.7, y + 0.225, z - 0.45);
    let fur = 0.55 + 0.45 * smooth(0.1, 0.4, y) + 0.3 * smooth(0.16, 0.28, ax) * smooth(-0.05, -0.2, y) * smooth(0.1, 0.3, z);
    fur *= smooth(0.075, 0.15, eye) * (0.12 + 0.88 * smooth(0.06, 0.15, nose)) * (0.15 + 0.85 * smooth(0.05, 0.14, lips));
    return { color, fur };
  } });
}
function bodyGeometry(detail) {
  return sculpt({ detail, center: [0, 0.26, 0], sdf: melt(0.16, ellipsoid(0, 0.1, -0.01, 0.235, 0.215, 0.225), ellipsoid(0, 0.4, 0.015, 0.2, 0.22, 0.19)),
    paint: (x, y) => ({ color: WHITE.clone().lerp(CREAM, 0.25 + 0.2 * Math.sin(x * 9 + y * 7)), fur: y > 0.24 ? 0.35 : 1 }) });
}
const plain = (sdf, detail, center, color, fur = () => 1) => sculpt({ sdf, detail, center, paint: (x, y, z) => ({ color: typeof color === 'function' ? color(x, y, z) : color, fur: fur(x, y, z) }) });

function eyeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, color] of [[0, '#050304'], [0.4, '#070405'], [0.45, '#2c150a'], [0.62, '#5a3018'], [0.78, '#381b0d'], [0.86, '#160b08'], [1, '#0a0606']]) r.addColorStop(at, color);
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const glow = g.createRadialGradient(128, 200, 4, 128, 196, 62);
  glow.addColorStop(0, 'rgba(176,104,52,.6)'); glow.addColorStop(1, 'rgba(214,132,66,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeEye(head, side, texture) {
  const eye = group(head, side * EYE[0], EYE[1], EYE[2] + 0.012); eye.rotation.y = side * 0.3; eye.scale.z = 0.72;
  const geo = new THREE.SphereGeometry(0.08, 32, 24), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.16 + 0.5, p.getY(i) / 0.16 + 0.5);
  const iris = mesh(eye, geo, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.12, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 0.35 }));
  iris.castShadow = false;
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const glint = group(eye); glint.rotation.y = -side * 0.3;
  ball(glint, shine, -0.024, 0.034, 0.069, 0.018, 0.02, 0.009).castShadow = false; ball(glint, shine, 0.026, -0.024, 0.073, 0.008, 0.009, 0.005).castShadow = false;
  const skin = new THREE.MeshBasicMaterial({ color: '#322b28', side: THREE.DoubleSide }), rim = mat('#7a6259');
  const lid = up => {
    const g = group(eye);
    mesh(g, new THREE.SphereGeometry(0.086, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), skin).rotation.x = up ? 0 : Math.PI;
    const edge = mesh(g, new THREE.TorusGeometry(0.086, 0.0045, 6, 32, Math.PI), rim); edge.rotation.x = Math.PI / 2;
    return g;
  };
  return { eye, glint, upper: lid(true), lower: lid(false) };
}

function harnessMesh(torso, geo) {
  // The vest reuses the body sculpt, pushed out a touch; its cut and trim are drawn in the shader.
  const vest = geo.clone(), p = vest.attributes.position, n = vest.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.028, p.getY(i) + n.getY(i) * 0.028, p.getZ(i) + n.getZ(i) * 0.028);
  vest.deleteAttribute('color');
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide });
  material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vP; void main() { vP = position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vP; void main() {').replace('#include <color_fragment>', `
      float hem = vP.y - (.19 + .05 * smoothstep(.0, -.2, vP.z)), neckline = .545 - .5 * max(vP.z, 0.) * .35 - vP.y;
      float arm = length(vec2(vP.y - .39, vP.z - .07)) - .105;
      float cut = min(min(hem, neckline), abs(vP.x) > .09 ? arm : 1.);
      if (cut < 0.) discard;
      vec3 mesh_ = vec3(.017, .016, .02) * (1. + .5 * step(.5, fract(vP.x * 60.)) * step(.5, fract(vP.y * 60.)));
      float ang = atan(vP.z, vP.x);
      vec2 chk = floor(vec2((abs(vP.x) > .09 && arm < min(hem, neckline)) ? atan(vP.y - .39, vP.z - .07) * 5. : ang * 11., cut * 78.));
      vec3 trim = mix(mix(vec3(.02), vec3(.82), mod(chk.x + chk.y, 2.)), vec3(.4), smoothstep(.45, 1.1, fwidth(cut) * 78.)); // far away, checks blur to grey instead of shimmering
      float band = step(abs(vP.x), .036) * step(0., vP.z) + step(abs(vP.y - .3), .016) * step(vP.z, -.02);
      diffuseColor.rgb = cut < .027 ? trim : mix(mesh_, vec3(.34, .35, .37), min(band, 1.));`);
  };
  return mesh(torso, vest, material);
}

function makeFlower(parent) {
  const flower = group(parent, 0.115, 0.485, 0.205); flower.rotation.set(-0.25, 0.5, 0); flower.scale.setScalar(1.15);
  const petals = [mat('#f6a9bd', { side: THREE.DoubleSide }), mat('#ee8fa9', { side: THREE.DoubleSide })];
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 6; i++) {
    const a = (i + ring * 0.5) * Math.PI / 3, r = 0.045 - ring * 0.018;
    const petal = ball(flower, petals[ring], Math.cos(a) * r, Math.sin(a) * r, 0.012 + ring * 0.018, 0.036 - ring * 0.008, 0.026 - ring * 0.004, 0.012);
    petal.rotation.set(0.3 * Math.sin(a), -0.3 * Math.cos(a), a, 'ZYX');
  }
  ball(flower, mat('#f7d38a'), 0, 0, 0.042, 0.013);
}

export function makeStormi(parent, { shells = 20, fine = true } = {}) {
  const d = n => (fine ? n : Math.round(n * 0.7));
  const root = group(parent), torso = group(root), neck = group(torso, ...NECK), head = group(neck, ...HEAD);
  const blackFur = { root: 0.55, rim: '#4a4650', shells }, whiteFur = { root: 0.84, rim: '#1c1814', shells };

  const bodyGeo = bodyGeometry(d(14));
  furPart(torso, bodyGeo, { ...whiteFur, length: 0.06, density: 17 });
  harnessMesh(torso, bodyGeo);
  const collar = mesh(torso, new THREE.TorusGeometry(0.158, 0.026, 10, 40), mat('#f3a3b7'), 0, 0.53, 0.035); collar.rotation.x = Math.PI / 2 + 0.22; collar.scale.z = 1.5;
  makeFlower(torso);

  furPart(head, headGeometry(d(26)), { ...blackFur, root: 0.66, length: 0.085, density: 36, droop: 0.5 });
  const texture = eyeTexture(), eyes = [-1, 1].map(s => makeEye(head, s, texture));
  const wet = mat('#141114', { roughness: 0.28 }), nose = group(head, ...NOSE);
  const tip = mesh(nose, plain(melt(0.05, ellipsoid(-0.028, 0.012, 0, 0.05, 0.036, 0.045), ellipsoid(0.028, 0.012, 0, 0.05, 0.036, 0.045), ellipsoid(0, -0.018, 0, 0.032, 0.032, 0.04)), 8, [0, 0, 0], BLACK), wet);
  tip.scale.setScalar(1.12);
  ball(nose, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }), -0.02, 0.036, 0.034, 0.016, 0.007, 0.006).castShadow = false;
  const lipLine = mat('#2a1f21');
  mesh(head, new THREE.CapsuleGeometry(0.005, 0.05, 4, 8), lipLine, 0, -0.135, 0.553).rotation.x = 0.25;
  for (const s of [-1, 1]) { const smile = mesh(head, new THREE.TorusGeometry(0.046, 0.0055, 6, 20, Math.PI * 0.85), lipLine, s * 0.05, -0.16, 0.533); smile.rotation.set(0.35, s * 0.3, Math.PI + 0.24); }

  const jaw = group(head, 0, -0.215, 0.3);
  mesh(jaw, new THREE.SphereGeometry(1, 20, 12), mat('#5d2530'), 0, 0.012, 0.1).scale.set(0.07, 0.022, 0.1);
  furPart(jaw, plain(ellipsoid(0, -0.03, 0.09, 0.105, 0.05, 0.125), d(8), [0, -0.03, 0.09], WHITE.clone().lerp(CREAM, 0.6)), { ...whiteFur, length: 0.03, density: 9 });
  const tongue = group(jaw, 0, 0.025, 0.12);
  mesh(tongue, new THREE.SphereGeometry(1, 20, 12), mat('#ef8593', { roughness: 0.45 }), 0, 0, 0.055).scale.set(0.044, 0.014, 0.085);

  const earGeo = plain(melt(0.12, ellipsoid(0, -0.05, 0, 0.1, 0.1, 0.085), ellipsoid(0.02, -0.25, 0.01, 0.135, 0.22, 0.105), ellipsoid(0.03, -0.42, 0.02, 0.13, 0.12, 0.1)), d(13), [0, -0.24, 0], BLACK, (x, y) => 0.25 + 0.75 * smooth(-0.04, -0.3, y));
  const mirrored = earGeo.clone().scale(-1, 1, 1), index = mirrored.index.array;
  for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  const ears = [-1, 1].map(s => {
    const ear = group(head, s * 0.385, 0.215, -0.02);
    furPart(ear, s > 0 ? earGeo : mirrored, { ...blackFur, length: 0.15, density: 20, stretch: 3.4, droop: 1.5, thick: 0.85 });
    const band = mat('#ee7f92'), tie = group(ear, s * 0.005, 0.03, 0.03);
    const ring = mesh(tie, new THREE.TorusGeometry(0.085, 0.02, 8, 24), band); ring.rotation.set(Math.PI / 2, s * -0.5, 0);
    for (const w of [-1, 1]) { const loop = ball(tie, band, w * 0.055, 0.045, 0.085, 0.052, 0.036, 0.02); loop.rotation.z = w * 0.45; }
    ball(tie, band, 0, 0.035, 0.095, 0.02);
    return ear;
  });

  const segment = (length, r1, r2) => plain(melt(0.08, ellipsoid(0, -length * 0.15, 0, r1, length * 0.55, r1), ellipsoid(0, -length * 0.8, 0, r2, length * 0.45, r2)), d(7), [0, -length / 2, 0], WHITE.clone().lerp(CREAM, 0.3));
  const paw = plain(melt(0.05, ellipsoid(0, -0.015, 0.02, 0.078, 0.062, 0.085), ...[-1, 0, 1].map(i => ellipsoid(i * 0.042, -0.032, 0.085 - Math.abs(i) * 0.012, 0.034, 0.036, 0.042))), d(8), [0, -0.015, 0.03], WHITE.clone().lerp(CREAM, 0.2), (x, y) => (y < -0.055 ? 0 : 0.6));
  const limb = ([a, b], r) => {
    const g = group(root), coat = { ...whiteFur, length: 0.045, density: 9 };
    const upper = group(g), lower = group(g), foot = group(g);
    furPart(upper, segment(a, r, r * 0.86), coat); furPart(lower, segment(b, r * 0.88, r * 0.8), coat); furPart(foot, paw, { ...coat, length: 0.03 });
    return { upper, lower, foot, a, b };
  };
  const arms = [limb(ARM, 0.082), limb(ARM, 0.082)], legs = [limb(LEG, 0.105), limb(LEG, 0.105)];

  const tail = [];
  for (let i = 0, at = group(torso, 0, 0.1, -0.2); i < 6; i++) {
    const r = 0.05 + Math.sin((i + 1) / 6.5 * Math.PI) * 0.034;
    furPart(at, plain(ellipsoid(0, 0, -0.045, r, r, 0.085), d(6), [0, 0, -0.045], WHITE.clone().lerp(CREAM, 0.15)), { ...whiteFur, length: 0.09 + i * 0.012, density: 9, droop: 0.7, thick: 0.8 });
    tail.push(at); at = group(at, 0, 0, -0.085);
  }
  return { root, torso, neck, head, eyes, jaw, tongue, ears, arms, legs, tail };
}

// ------------------------------------------------------------------ posing
const down = new THREE.Vector3(0, -1, 0), joint = new THREE.Vector3(), aim = new THREE.Vector3(), bend = new THREE.Vector3(), elbow = new THREE.Vector3(), euler = new THREE.Euler(), quat = new THREE.Quaternion();

/** Two-bone IK: places a limb so its wrist lands exactly on `target`. */
function reach(limb, from, target, pole, pawPitch) {
  aim.fromArray(target).sub(from);
  const span = Math.max(aim.length(), 1e-4), stretch = Math.max(1, span / ((limb.a + limb.b) * 0.995)), a = limb.a * stretch, b = limb.b * stretch;
  aim.divideScalar(span);
  const along = THREE.MathUtils.clamp((a * a - b * b + span * span) / (2 * span), -a, a);
  bend.copy(pole).addScaledVector(aim, -pole.dot(aim)).normalize();
  elbow.copy(from).addScaledVector(aim, along).addScaledVector(bend, Math.sqrt(Math.max(a * a - along * along, 0)));
  limb.upper.position.copy(from); limb.upper.quaternion.setFromUnitVectors(down, aim.copy(elbow).sub(from).normalize()); limb.upper.scale.y = stretch;
  limb.lower.position.copy(elbow); limb.lower.quaternion.setFromUnitVectors(down, aim.fromArray(target).sub(elbow).normalize()); limb.lower.scale.y = stretch;
  limb.foot.position.fromArray(target); limb.foot.rotation.x = pawPitch;
}
const elbowPole = new THREE.Vector3(0, -0.35, -1), kneePole = new THREE.Vector3(0, 0.2, 1), sidePole = new THREE.Vector3();

export function applyPose(dog, p, time = 0) {
  const { torso, neck, head } = dog;
  torso.position.fromArray(p.hip); torso.rotation.set(p.pitch, p.twist, p.roll);
  torso.scale.set(1 + p.puff * 0.012, 1, 1 + p.puff * 0.016);
  // Head angles are relative to the room, not the spine, so she keeps looking ahead on all fours.
  neck.quaternion.copy(torso.quaternion).invert().multiply(quat.setFromEuler(euler.set(...p.head)));
  torso.updateMatrix();
  [...dog.arms, ...dog.legs].forEach((limb, i) => {
    const side = i % 2 ? 1 : -1, front = i < 2, [x, y, z] = front ? SHOULDER : HIP;
    joint.set(side * x, y, z).applyMatrix4(torso.matrix);
    sidePole.copy(front ? elbowPole : kneePole).setX(side * (front ? 0.45 : 0.3));
    reach(limb, joint, p.paws[i], sidePole, p.pawPitch[i]);
  });
  dog.eyes.forEach(({ upper, lower, glint }) => { glint.visible = p.lid < 0.55; upper.rotation.x = -1.2 + p.lid * 1.5; lower.rotation.x = 1.0 - Math.max(p.smile, p.lid * 0.55) * 0.95; });
  dog.jaw.rotation.x = p.jaw * 0.5; dog.jaw.position.y = -0.215 - p.jaw * 0.012;
  dog.tongue.scale.set(1, 1, 0.25 + p.tongue * 0.95); dog.tongue.rotation.x = p.tongue * 0.55; dog.tongue.visible = p.tongue + p.jaw > 0.05;
  dog.tail.forEach((s, i) => { s.rotation.x = p.curl * (i ? 1 : 0.6); s.rotation.y = Math.sin(time - i * 0.55) * p.wag * (i ? 0.5 : 0.8); });
  head.scale.setScalar(1);
}
