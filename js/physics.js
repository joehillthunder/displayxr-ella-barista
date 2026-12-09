// Light rigid-body physics for the props Ella handles, so nothing floats, sinks or passes through.
//
// Every prop is an upright cylinder: radius r, height h, its base `bottom` below the prop's origin.
// The bar's solid bodies are oriented boxes (statics). The flat surfaces a prop may stand on are
// supports: counter top, drip tray, glass rack, turntable, riser blocks, tamping mat. When Ella lets
// go, the prop falls from where her hand really is onto the highest support under it (gravity and a
// small bounce) instead of snapping to its spot; a prop whose centre is over no support is reported
// as unstable. `overlap()` measures how deep a prop is inside anything, for the director's
// placement checks and the tests (show.physLog).

import * as THREE from 'three';

const GRAV = 9.81;
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
const RING = [...Array(8)].map((_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)]);

export class Physics {
  constructor() {
    this.statics = [];
    this.supports = [];
    this.bodies = new Map(); // prop → { r, h, bottom, vy, falling, name }
    this.onLand = null; // (prop, speed) → sound
  }

  // ── building the world ─────────────────────────────────────────────────────────────────────
  /** A solid box given in `obj`'s local frame (obj null = world). */
  box(name, obj, centre, half) { this.statics.push({ name, obj, centre: centre.clone(), half: half.clone(), inv: new THREE.Matrix4() }); }

  /** A flat surface a prop can stand on; `top` is a height or a function of time (the turntable). */
  surface(name, top, contains) { this.supports.push({ name, top, contains }); }
  disc(name, top, cx, cz, r) { this.surface(name, top, (x, z) => Math.hypot(x - cx, z - cz) <= r); }
  rect(name, top, cx, cz, hx, hz) { this.surface(name, top, (x, z) => Math.abs(x - cx) <= hx && Math.abs(z - cz) <= hz); }

  body(prop, name, { r, h, bottom = 0 }) { this.bodies.set(prop, { name, r, h, bottom, vy: 0, falling: false }); }
  remove(prop) { this.bodies.delete(prop); }

  // ── queries ──────────────────────────────────────────────────────────────────────────────────
  /**
   * The support a prop at (x, z) would stand on: the highest surface under its footprint (centre
   * plus a ring at 0.8 r). `stable` is false when that surface does not hold the prop's centre.
   */
  supportAt(prop, x, z) {
    const b = this.bodies.get(prop), r = b ? b.r * 0.8 : 0;
    let best = null;
    for (const s of this.supports) {
      const top = typeof s.top === 'function' ? s.top() : s.top;
      if (best && top <= best.top) continue;
      const under = s.contains(x, z) || RING.some(([c, d]) => s.contains(x + c * r, z + d * r));
      if (under) best = { name: s.name, top, stable: s.contains(x, z) };
    }
    return best || { name: 'nothing', top: -Infinity, stable: false };
  }

  /** How deep (m) the prop is inside a static box or another body (held props excluded via `skip`). */
  overlap(prop, skip = () => false) {
    const b = this.bodies.get(prop);
    if (!b) return { depth: 0, what: null };
    const o = prop.group.position;
    let depth = 0, what = null;
    for (const s of this.statics) {
      if (s.obj) { s.obj.updateWorldMatrix(true, false); s.inv.copy(s.obj.matrixWorld).invert(); } else s.inv.identity();
      for (let k = 1; k <= 4; k++) {
        const y = o.y - b.bottom + (b.h * k) / 4.4;
        for (const [c, d] of [[0, 0], ...RING]) {
          const q = _q.set(o.x + c * b.r, y, o.z + d * b.r).applyMatrix4(s.inv).sub(s.centre);
          const dd = Math.min(s.half.x - Math.abs(q.x), s.half.y - Math.abs(q.y), s.half.z - Math.abs(q.z));
          if (dd > depth) { depth = dd; what = s.name; }
        }
      }
    }
    for (const [other, ob] of this.bodies) {
      if (other === prop || skip(other)) continue;
      const p = other.group.position;
      const horiz = b.r + ob.r - Math.hypot(o.x - p.x, o.z - p.z);
      const vert = Math.min(o.y - b.bottom + b.h, p.y - ob.bottom + ob.h) - Math.max(o.y - b.bottom, p.y - ob.bottom);
      const dd = Math.min(horiz, vert);
      if (dd > depth) { depth = dd; what = ob.name; }
    }
    return { depth, what };
  }

  // ── dynamics ─────────────────────────────────────────────────────────────────────────────────
  /** Let go of a prop: it falls from where it is onto the support below. */
  drop(prop) {
    const b = this.bodies.get(prop);
    if (!b) return;
    b.falling = true; b.vy = 0;
  }

  /** Hold a prop where it is with no gravity (the portafilter locked into the group head). */
  fix(prop) { const b = this.bodies.get(prop); if (b) { b.falling = false; b.vy = 0; } }

  step(dt) {
    for (const [prop, b] of this.bodies) {
      if (!b.falling) continue;
      const p = prop.group.position;
      const s = this.supportAt(prop, p.x, p.z);
      b.vy -= GRAV * dt;
      p.y += b.vy * dt;
      const rest = s.top + b.bottom;
      if (p.y <= rest) {
        p.y = rest;
        const speed = -b.vy;
        if (speed > 0.35) b.vy = speed * 0.22; // a little bounce off a hard drop
        else { b.vy = 0; b.falling = false; }
        this.onLand?.(prop, speed);
      }
    }
  }
}
