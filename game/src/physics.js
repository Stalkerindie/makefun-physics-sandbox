// physics.js — Tumbleworks rigid-body engine.
// A small impulse-based 2D engine written for this game: circles and oriented boxes,
// sequential impulses with friction and restitution, positional correction, sleeping,
// mouse springs and radial explosions. Units are pixels and seconds.

export function makeBody(opts) {
  const kind = opts.kind;
  const density = opts.density ?? 1;
  let mass, inertia;
  if (kind === 'circle') {
    mass = Math.PI * opts.r * opts.r * density * 0.01;
    inertia = 0.5 * mass * opts.r * opts.r;
  } else {
    mass = opts.w * opts.h * density * 0.01;
    inertia = (mass * (opts.w * opts.w + opts.h * opts.h)) / 12;
  }
  const isStatic = !!opts.static;
  return {
    id: opts.id,
    kind,
    x: opts.x, y: opts.y,
    vx: opts.vx ?? 0, vy: opts.vy ?? 0,
    angle: opts.angle ?? 0, av: opts.av ?? 0,
    r: opts.r ?? 0, w: opts.w ?? 0, h: opts.h ?? 0,
    mass: isStatic ? Infinity : mass,
    invMass: isStatic ? 0 : 1 / mass,
    inertia: isStatic ? Infinity : inertia,
    invInertia: isStatic ? 0 : 1 / inertia,
    restitution: opts.restitution ?? 0.1,
    friction: opts.friction ?? 0.5,
    material: opts.material ?? 'wood',
    breakable: !!opts.breakable,
    hp: opts.hp ?? Infinity,
    target: !!opts.target,
    bomb: !!opts.bomb,
    fuse: opts.fuse ?? 0,
    static: isStatic,
    sleeping: false,
    sleepTimer: 0,
    born: opts.born ?? 0,
    startY: opts.y,
  };
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x + (-hw * c + hh * s), y: b.y + (-hw * s - hh * c) },
    { x: b.x + (hw * c + hh * s), y: b.y + (hw * s - hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function bodyRadius(b) {
  return b.kind === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
}

function pointInBox(px, py, b) {
  const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
  const dx = px - b.x, dy = py - b.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 + 0.5 && Math.abs(ly) <= b.h / 2 + 0.5;
}

function contactCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const pen = a.r + b.r - dist;
  if (pen <= 0) return null;
  const nx = dist > 0.0001 ? dx / dist : 1, ny = dist > 0.0001 ? dy / dist : 0;
  return [{ x: a.x + nx * (a.r - pen / 2), y: a.y + ny * (a.r - pen / 2), nx, ny, pen }];
}

function contactCircleBox(circle, box, flip) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const qx = Math.max(-hw, Math.min(hw, lx));
  const qy = Math.max(-hh, Math.min(hh, ly));
  let lnx, lny, pen, px, py;
  if (qx === lx && qy === ly) {
    // centre inside the box: push out along the shallowest axis
    const pushX = hw - Math.abs(lx), pushY = hh - Math.abs(ly);
    if (pushX < pushY) { lnx = lx >= 0 ? 1 : -1; lny = 0; pen = pushX + circle.r; px = lnx * hw; py = ly; }
    else { lnx = 0; lny = ly >= 0 ? 1 : -1; pen = pushY + circle.r; px = lx; py = lny * hh; }
  } else {
    const ddx = lx - qx, ddy = ly - qy;
    const dist = Math.hypot(ddx, ddy);
    pen = circle.r - dist;
    if (pen <= 0) return null;
    lnx = ddx / dist; lny = ddy / dist; px = qx; py = qy;
  }
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  let nx = lnx * wc - lny * ws, ny = lnx * ws + lny * wc;
  const wx = box.x + px * wc - py * ws, wy = box.y + px * ws + py * wc;
  if (flip) { nx = -nx; ny = -ny; }
  return [{ x: wx, y: wy, nx, ny, pen }];
}

function projectOnto(corners, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function contactBoxBox(a, b) {
  const ca = bodyCorners(a), cb = bodyCorners(b);
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    axes.push([c, s], [-s, c]);
  }
  let bestPen = Infinity, bestNx = 0, bestNy = 0;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = projectOnto(ca, ax, ay);
    const [minB, maxB] = projectOnto(cb, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < bestPen) {
      bestPen = overlap;
      const dir = (b.x - a.x) * ax + (b.y - a.y) * ay >= 0 ? 1 : -1;
      bestNx = ax * dir; bestNy = ay * dir;
    }
  }
  const points = [];
  for (const p of ca) if (pointInBox(p.x, p.y, b)) points.push(p);
  for (const p of cb) if (pointInBox(p.x, p.y, a)) points.push(p);
  if (points.length === 0) {
    points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  return points.slice(0, 2).map((p) => ({ x: p.x, y: p.y, nx: bestNx, ny: bestNy, pen: bestPen }));
}

function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return contactCircleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') return contactCircleBox(a, b, true);
  if (a.kind === 'box' && b.kind === 'circle') return contactCircleBox(b, a, false);
  return contactBoxBox(a, b);
}

function applyImpulse(b, ix, iy, px, py) {
  if (b.sleeping) return; // a sleeping body acts static until woken
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  b.av += b.invInertia * ((px - b.x) * iy - (py - b.y) * ix);
}

function effInvMass(b) { return b.sleeping ? 0 : b.invMass; }
function effInvInertia(b) { return b.sleeping ? 0 : b.invInertia; }

function wake(b) {
  if (b.sleeping) { b.sleeping = false; b.sleepTimer = 0; }
}

export class World {
  constructor() {
    this.bodies = [];
    this.gravity = 900;
    this.time = 0;
    this.impacts = []; // {x,y,strength} filled each step for effects
  }

  add(body) { this.bodies.push(body); return body; }

  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
  }

  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.static);
  }

  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.static) continue;
      const dx = b.x - x, dy = b.y - y;
      const dist = Math.max(10, Math.hypot(dx, dy));
      if (dist > radius + bodyRadius(b)) continue;
      wake(b);
      const fall = Math.max(0, 1 - dist / (radius + bodyRadius(b)));
      const j = power * fall * b.mass;
      b.vx += (dx / dist) * j * b.invMass;
      b.vy += (dy / dist) * j * b.invMass - 60 * fall;
      b.av += (Math.random() - 0.5) * 6 * fall;
      if (b.breakable) b.hp -= fall * 0.8;
    }
  }

  step(dt) {
    this.time += dt;
    this.impacts.length = 0;
    const bodies = this.bodies;

    for (const b of bodies) {
      if (b.static || b.sleeping) continue;
      b.vy += this.gravity * dt;
      b.vx *= 1 - 0.02 * dt;
      b.vy *= 1 - 0.01 * dt;
      b.av *= 1 - 0.05 * dt;
      if (b.kind === 'circle') {
        // rolling resistance so balls settle instead of rolling forever
        b.vx *= 1 - 0.22 * dt;
        b.av *= 1 - 0.3 * dt;
      }
    }

    // broadphase: uniform grid keyed by each body's AABB, so a wide ground
    // slab is found by every body above it, not only near its centre.
    const cell = 90;
    const grid = new Map();
    const aabbs = new Map();
    for (const b of bodies) {
      let minX, minY, maxX, maxY;
      if (b.kind === 'circle') {
        minX = b.x - b.r; maxX = b.x + b.r; minY = b.y - b.r; maxY = b.y + b.r;
      } else {
        minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;
        for (const p of bodyCorners(b)) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
      aabbs.set(b.id, { minX, minY, maxX, maxY });
      const gx0 = Math.floor(minX / cell), gx1 = Math.floor(maxX / cell);
      const gy0 = Math.floor(minY / cell), gy1 = Math.floor(maxY / cell);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gy = gy0; gy <= gy1; gy++) {
          const key = `${gx},${gy}`;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(b);
        }
      }
    }
    const pairs = [];
    const seen = new Set();
    for (const list of grid.values()) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const b = list[i], other = list[j];
          const key = b.id < other.id ? `${b.id}:${other.id}` : `${other.id}:${b.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          if (b.static && other.static) continue;
          const A = aabbs.get(b.id), B = aabbs.get(other.id);
          if (A.maxX < B.minX || B.maxX < A.minX || A.maxY < B.minY || B.maxY < A.minY) continue;
          pairs.push(b.id < other.id ? [b, other] : [other, b]);
        }
      }
    }

    pairs.sort((p, q) => p[0].id - q[0].id || p[1].id - q[1].id);
    const contacts = [];
    for (const [a, b] of pairs) {
      const cs = collide(a, b);
      if (!cs) continue;
      const relSpeed = Math.hypot(a.vx - b.vx, a.vy - b.vy);
      const deep = cs.some((c) => c.pen > 2.5);
      if (relSpeed > 45 || deep) { wake(a); wake(b); }
      if ((a.sleeping && b.sleeping) || (a.sleeping && b.static) || (b.sleeping && a.static)) continue;
      for (const c of cs) contacts.push({ a, b, ...c, jn: 0, jt: 0 });
    }

    // sequential impulses
    const iterations = 16;
    for (let it = 0; it < iterations; it++) {
      for (const c of contacts) {
        const { a, b } = c;
        const rax = c.x - a.x, ray = c.y - a.y;
        const rbx = c.x - b.x, rby = c.y - b.y;
        const vax = a.vx - a.av * ray, vay = a.vy + a.av * rax;
        const vbx = b.vx - b.av * rby, vby = b.vy + b.av * rbx;
        const rvx = vbx - vax, rvy = vby - vay;
        const vn = rvx * c.nx + rvy * c.ny;
        if (it === 0) c.vn0 = vn; // approach speed before solving, for breakage
        const raCrossN = rax * c.ny - ray * c.nx;
        const rbCrossN = rbx * c.ny - rby * c.nx;
        const kn = effInvMass(a) + effInvMass(b) + effInvInertia(a) * raCrossN * raCrossN + effInvInertia(b) * rbCrossN * rbCrossN;
        if (kn <= 0) continue;
        const restitution = vn < -60 ? Math.max(a.restitution, b.restitution) : 0;
        // Baumgarte bias: ask for a separation speed proportional to penetration,
        // so stacks rest without a positional push shoving them through each other.
        const bias = (0.22 / dt) * Math.max(0, c.pen - 0.05);
        const targetVn = Math.max(bias, -restitution * vn);
        let djn = (targetVn - vn) / kn;
        const newJn = Math.max(0, c.jn + djn);
        djn = newJn - c.jn;
        c.jn = newJn;
        applyImpulse(a, -djn * c.nx, -djn * c.ny, c.x, c.y);
        applyImpulse(b, djn * c.nx, djn * c.ny, c.x, c.y);

        // friction
        const tx = -c.ny, ty = c.nx;
        const vax2 = a.vx - a.av * ray, vay2 = a.vy + a.av * rax;
        const vbx2 = b.vx - b.av * rby, vby2 = b.vy + b.av * rbx;
        const vt = (vbx2 - vax2) * tx + (vby2 - vay2) * ty;
        const raCrossT = rax * ty - ray * tx;
        const rbCrossT = rbx * ty - rby * tx;
        const kt = effInvMass(a) + effInvMass(b) + effInvInertia(a) * raCrossT * raCrossT + effInvInertia(b) * rbCrossT * rbCrossT;
        if (kt <= 0) continue;
        const mu = Math.sqrt(a.friction * b.friction);
        let djt = -vt / kt;
        const maxF = mu * c.jn;
        const newJt = Math.max(-maxF, Math.min(maxF, c.jt + djt));
        djt = newJt - c.jt;
        c.jt = newJt;
        applyImpulse(a, -djt * tx, -djt * ty, c.x, c.y);
        applyImpulse(b, djt * tx, djt * ty, c.x, c.y);
      }
    }

    // positional correction + impact reporting
    for (const c of contacts) {
      const { a, b } = c;
      const totalInv = effInvMass(a) + effInvMass(b);
      if (totalInv > 0 && c.pen > 0.4) {
        const corr = (c.pen - 0.4) * 0.25;
        a.x -= c.nx * corr * (effInvMass(a) / totalInv);
        a.y -= c.ny * corr * (effInvMass(a) / totalInv);
        b.x += c.nx * corr * (effInvMass(b) / totalInv);
        b.y += c.ny * corr * (effInvMass(b) / totalInv);
      }
      if (c.jn > 30) {
        this.impacts.push({ x: c.x, y: c.y, strength: c.jn, a, b });
        // breakage follows impact speed, never resting load
        const dmg = Math.min(1.2, Math.max(0, (-(c.vn0 ?? 0) - 190) / 420));
        if (dmg > 0) {
          if (a.breakable) a.hp -= dmg;
          if (b.breakable) b.hp -= dmg;
        }
      }
    }

    for (const b of bodies) {
      if (b.static || b.sleeping) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.av * dt;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 22 && Math.abs(b.av) < 0.12) {
        // low-speed damping helps stacks settle into sleep instead of creeping
        b.vx *= 1 - 1.6 * dt;
        b.vy *= 1 - 1.6 * dt;
        b.av *= 1 - 2.2 * dt;
        b.sleepTimer += dt;
        if (b.sleepTimer > 0.35) {
          b.sleeping = true;
          b.vx = 0; b.vy = 0; b.av = 0;
        }
      } else {
        b.sleepTimer = 0;
      }
    }
  }

  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.static) continue;
      if (b.kind === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
      } else if (pointInBox(x, y, b)) {
        return b;
      }
    }
    return null;
  }
}
