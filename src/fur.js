import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- sculpting
// Shapes are signed-distance blobs melted together, then shrink-wrapped with a sphere.
export function ellipsoid(cx, cy, cz, rx, ry, rz) {
  return (x, y, z) => {
    const px = x - cx, py = y - cy, pz = z - cz;
    const k0 = Math.hypot(px / rx, py / ry, pz / rz);
    const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
}
export function melt(k, ...parts) {
  return (x, y, z) => parts.reduce((d, part) => {
    const e = part(x, y, z);
    if (d === null) return e;
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    return Math.min(d, e) - h * h * k * 0.25;
  }, null);
}

/** Wrap a sphere around `sdf`. `paint(x,y,z)` returns {color, fur}: colour and fur length 0–1. */
export function sculpt({ sdf, center = [0, 0, 0], reach = 0.9, detail = 10, paint }) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute('uv');
  raw.deleteAttribute('normal');
  const geo = mergeVertices(raw, 1e-5);
  const pos = geo.attributes.position, n = pos.count;
  const dir = new Float32Array(n * 3), col = new Float32Array(n * 3), fur = new Float32Array(n);
  const [cx, cy, cz] = center, at = (d, t) => sdf(cx + d.x * t, cy + d.y * t, cz + d.z * t);
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    let hi = reach;
    while (hi > 0.01 && at(d, hi - 0.02) > 0) hi -= 0.02;
    let lo = Math.max(hi - 0.02, 0);
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (at(d, m) > 0) hi = m; else lo = m; }
    const x = cx + d.x * hi, y = cy + d.y * hi, z = cz + d.z * hi, p = paint(x, y, z);
    pos.setXYZ(i, x, y, z);
    d.toArray(dir, i * 3);
    p.color.toArray(col, i * 3);
    fur[i] = p.fur;
  }
  geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// --------------------------------------------------------------------- fur
// Classic shell fur: the skin is drawn N times, each layer a little further out,
// keeping only the pixels that fall inside a hair. All layers share one draw call.
export const furWind = { value: new THREE.Vector3(0, -1, 0) };

const VERT_HEAD = `
attribute float aShell; attribute float aFur; attribute vec3 aDir;
uniform float uLength, uDroop; uniform vec3 uWind;
varying float vShell, vFur; varying vec3 vDir;
void main() {`;
const VERT_BODY = `#include <begin_vertex>
  vShell = aShell; vFur = aFur; vDir = aDir;
  vec3 pull = transpose(mat3(modelMatrix)) * uWind;
  vec3 grow = normalize(normal + pull * uDroop * aShell);
  transformed += grow * uLength * aFur * aShell;`;
const FRAG_HEAD = `
uniform float uDensity, uStretch, uThick, uRoot; uniform vec3 uRim;
varying float vShell, vFur; varying vec3 vDir;
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main() {`;
const FRAG_BODY = `#include <color_fragment>
  {
    vec3 d = normalize(vDir), a = abs(d); vec2 q; float face;
    if (a.x > a.y && a.x > a.z) { q = d.zy / a.x; face = sign(d.x); }
    else if (a.y > a.z) { q = d.xz / a.y; face = 5. + sign(d.y); }
    else { q = d.xy / a.z; face = 10. + sign(d.z); }
    q = atan(q) * 1.2732 * uDensity; q.y /= uStretch;
    vec2 cell = floor(q);
    float r = hash(vec3(cell, face)), r2 = hash(vec3(cell.yx + 7., face + 3.));
    float tuft = hash(vec3(floor(q * .23), face + 21.));
    float top = mix(.45, 1., r) * mix(.78, 1., tuft);
    float dist = length(fract(q) - .5 - (vec2(r, r2) - .5) * .45);
    float hair = (1. - vShell / top) * uThick - dist;
    diffuseColor.a = vFur < .04 ? 0. : clamp(.5 + hair * 5., 0., 1.);
    diffuseColor.rgb *= mix(uRoot, 1.06, pow(vShell, .75)) * mix(.86, 1.1, r2);
  }`;
const FRAG_RIM = `#include <emissivemap_fragment>
  totalEmissiveRadiance += uRim * pow(1. - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0., 1.), 2.5) * vShell;`;

export function furPart(parent, geo, { length = 0.06, density = 26, droop = 0.35, stretch = 1, thick = 0.72, root = 0.62, rim = '#2b2722', shells = 20 } = {}) {
  const part = new THREE.Group();
  const skin = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, color: new THREE.Color(root, root, root).lerp(new THREE.Color(1, 1, 1), 0.35) }));
  skin.castShadow = skin.receiveShadow = true;
  const coat = new THREE.InstancedBufferGeometry();
  coat.index = geo.index;
  for (const [name, attribute] of Object.entries(geo.attributes)) coat.setAttribute(name, attribute);
  coat.setAttribute('aShell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => (i + 1) / shells), 1));
  coat.instanceCount = shells;
  coat.boundingSphere = geo.boundingSphere.clone();
  coat.boundingSphere.radius += length;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, alphaTest: 0.5, alphaToCoverage: true });
  // Soft hair edges write partial alpha; keep that out of the canvas so the page never shines through.
  Object.assign(material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      uLength: { value: length }, uDroop: { value: droop }, uWind: furWind, uDensity: { value: density },
      uStretch: { value: stretch }, uThick: { value: thick }, uRoot: { value: root }, uRim: { value: new THREE.Color(rim) },
    });
    shader.vertexShader = shader.vertexShader.replace('void main() {', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAG_HEAD)
      .replace('#include <color_fragment>', FRAG_BODY).replace('#include <emissivemap_fragment>', FRAG_RIM);
  };
  const fur = new THREE.Mesh(coat, material);
  fur.receiveShadow = true;
  fur.raycast = () => {}; // the skin underneath already answers clicks
  part.add(skin, fur);
  parent.add(part);
  return part;
}
