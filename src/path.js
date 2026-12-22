// Little-dog navigation: A* on a coarse grid, then pull the string tight.
export const obstacles = [
  { x: 1.45, z: 1.6, r: 0.8 },               // table
  { x: 1.4, z: 0.5, r: 0.3 },                // toadstool seat
  { x: 2.4, z: -2, w: 1.5, d: 2 },           // matchbox bed
  { x: -1.6, z: -2.4, r: 0.8 },               // stove
  { x: -2.49, z: -2.16, r: 0.32 },            // step stool
  { x: -2.75, z: 1.55, r: 0.46 },            // spool chair
  { x: -2.9, z: 0.45, w: 1.05, d: 0.4 },     // bookshelf
  { x: 3.4, z: 0.25, r: 0.4 },               // broom bucket
];
const PAD = 0.24, STEP = 0.2, SIZE = 40, ROOM = 3.75;

export function blocked(x, z, pad = PAD) {
  if (Math.hypot(x, z) > ROOM) return true;
  return obstacles.some(o => o.r
    ? Math.hypot(x - o.x, z - o.z) < o.r + pad
    : Math.hypot(Math.max(Math.abs(x - o.x) - o.w / 2, 0), Math.max(Math.abs(z - o.z) - o.d / 2, 0)) < pad);
}
function clear(a, b) {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    if (blocked(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
  }
  return true;
}
const cellOf = v => Math.min(SIZE - 1, Math.max(0, Math.round(v / STEP + SIZE / 2)));
const pointOf = id => [((id % SIZE) - SIZE / 2) * STEP, (Math.floor(id / SIZE) - SIZE / 2) * STEP];

function nearestFree(x, z) {
  let best = 0, bestDistance = Infinity;
  for (let id = 0; id < SIZE * SIZE; id++) {
    const p = pointOf(id), d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bestDistance && !blocked(p[0], p[1])) { best = id; bestDistance = d; }
  }
  return best;
}

/** Waypoints from `from` to `to` (both [x, z]), excluding the start. */
export function findPath(from, to) {
  if (clear(from, to)) return [to];
  const start = nearestFree(cellOf(from[0]) * STEP - SIZE / 2 * STEP, cellOf(from[1]) * STEP - SIZE / 2 * STEP);
  const goal = nearestFree(...to), end = pointOf(goal);
  const open = new Set([start]), came = new Map(), cost = new Map([[start, 0]]);
  const estimate = id => { const p = pointOf(id); return cost.get(id) + Math.hypot(p[0] - end[0], p[1] - end[1]); };
  while (open.size) {
    let current = null, score = Infinity;
    for (const id of open) { const s = estimate(id); if (s < score) { score = s; current = id; } }
    if (current === goal) break;
    open.delete(current);
    const cx = current % SIZE, cz = Math.floor(current / SIZE);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const nx = cx + dx, nz = cz + dz;
      if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= SIZE || nz >= SIZE) continue;
      const next = nz * SIZE + nx, p = pointOf(next);
      if (blocked(p[0], p[1])) continue;
      const g = cost.get(current) + Math.hypot(dx, dz);
      if (g < (cost.get(next) ?? Infinity)) { cost.set(next, g); came.set(next, current); open.add(next); }
    }
  }
  const points = [to];
  for (let id = goal; id !== undefined; id = came.get(id)) points.unshift(pointOf(id));
  points.unshift(from);
  const route = [];
  for (let i = 0; i < points.length - 1;) {
    let j = points.length - 1;
    while (j > i + 1 && !clear(points[i], points[j])) j--;
    route.push(points[j]);
    i = j;
  }
  return route;
}
