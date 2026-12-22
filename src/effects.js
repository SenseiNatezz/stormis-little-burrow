import * as THREE from 'three';

function glyph(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d'); g.translate(48, 48); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const puff = color => g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 44); r.addColorStop(0, color); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-48, -48, 96, 96); };
const kinds = {
  heart: { size: 0.17, life: 1.5, rise: 0.55, spread: 0.3, draw: g => { g.fillStyle = '#ea7f95'; g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(-60, -8, -26, -44, 0, -14); g.bezierCurveTo(26, -44, 60, -8, 0, 34); g.fill(); } },
  zzz: { size: 0.2, life: 2.6, rise: 0.36, spread: 0.08, drift: 0.16, draw: g => { g.fillStyle = '#7d8a6a'; g.font = '700 74px Quicksand, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('z', 0, 0); } },
  crumbs: { size: 0.04, life: 0.6, rise: 0.25, gravity: 2.2, spread: 0.12, draw: g => { g.fillStyle = '#e5b440'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); } },
  dust: { size: 0.2, life: 0.9, rise: 0.16, spread: 0.2, grow: 1.4, alpha: 0.55, draw: puff('rgba(226,202,164,1)') },
  steam: { size: 0.24, life: 2.4, rise: 0.4, spread: 0.12, grow: 1.6, alpha: 0.42, draw: puff('rgba(255,250,238,1)') },
};

export const softDot = () => glyph(puff('rgba(255,255,255,1)'));

export function makeEffects(scene) {
  const live = [], timers = {};
  for (const k of Object.values(kinds)) k.map = glyph(k.draw);
  function emit(kind, at, scale = 1) {
    const k = kinds[kind];
    if (live.length > 90) return;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.map, transparent: true, depthWrite: false }));
    const r = () => (Math.random() - 0.5) * 2 * k.spread;
    s.position.set(at.x + r(), at.y + r() * 0.3, at.z + r());
    s.userData = { k, age: 0, scale, vx: r() * 0.6 + (k.drift || 0), vz: r() * 0.6, vy: k.rise * (0.8 + Math.random() * 0.4) };
    s.scale.setScalar(0.001); scene.add(s); live.push(s);
  }
  return {
    emit,
    /** Emit at a steady rate while called every frame. */
    every(kind, seconds, dt, at) { timers[kind] = (timers[kind] ?? seconds) + dt; if (timers[kind] >= seconds) { timers[kind] = 0; emit(kind, at); } },
    tick(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const s = live[i], u = s.userData, { k } = u; u.age += dt; const t = u.age / k.life;
        if (t >= 1) { scene.remove(s); s.material.dispose(); live.splice(i, 1); continue; }
        u.vy -= (k.gravity || 0) * dt; s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
        s.scale.setScalar(k.size * u.scale * Math.min(1, t * 6) * (1 + (k.grow || 0) * t));
        s.material.opacity = (k.alpha || 1) * Math.min(1, (1 - t) * 2.2);
      }
    },
  };
}
