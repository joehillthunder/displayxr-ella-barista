// Things Ella handles and the effects around them: the portafilter (with its coffee dose), the milk
// pitcher (milk that rises and whitens as it is steamed), the gooseneck kettle, liquid streams, steam
// puffs, the floating coffee beans that drift in front of the screen, and the 3D showcase labels.
//
// A prop has a `group` placed in world space and a `grip` (local point) where a hand holds it. When
// a hand grabs it, Ella keeps the offset between hand and prop until it is put down.

import * as THREE from 'three';
import { C } from './bar.js';
import { rng } from './util.js';

const steel = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.18 });
const black = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.2, roughness: 0.5 });
const wood = new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.55 });

function shadows(g) { g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }

export class Portafilter {
  constructor(scene) {
    const g = (this.group = new THREE.Group());
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.03, 24, 1, true), steel);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 24), steel); floor.position.y = -0.015;
    const lug = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.004, 6, 24).rotateX(Math.PI / 2), steel); lug.position.y = 0.014;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.05, 10).rotateX(Math.PI / 2), steel); neck.position.set(0, -0.004, -0.055);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.09, 4, 10).rotateX(Math.PI / 2), wood); handle.position.set(0, -0.012, -0.13);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.006, 0.02, 10), steel); spout.position.y = -0.026;
    this.dose = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 1, 24), new THREE.MeshStandardMaterial({ color: 0x3a1c0c, roughness: 0.95 }));
    this.dose.position.y = -0.013;
    g.add(basket, floor, lug, neck, handle, spout, this.dose);
    shadows(g);
    this.grip = new THREE.Vector3(0, -0.01, -0.15);
    this.spouts = [new THREE.Vector3(-0.007, -0.036, 0), new THREE.Vector3(0.007, -0.036, 0)];
    this.setDose(0);
    scene.add(g);
  }
  setDose(k) { this.doseK = k; this.dose.visible = k > 0.01; this.dose.scale.y = Math.max(0.001, k * 0.022); this.dose.position.y = -0.013 + (k * 0.022) / 2; }
}

export class Pitcher {
  constructor(scene) {
    const g = (this.group = new THREE.Group());
    const prof = [];
    for (let i = 0; i <= 10; i++) { const h = (i / 10) * 0.12; prof.push(new THREE.Vector2(0.042 - 0.006 * Math.sin((i / 10) * Math.PI * 0.9) + (i > 8 ? (i - 8) * 0.003 : 0), h)); }
    const body = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...prof], 32), steel);
    body.material = steel.clone(); body.material.side = THREE.DoubleSide;
    const lip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.03, 12, 1, true).rotateZ(Math.PI / 2), body.material); lip.position.set(-0.046, 0.115, 0);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 16, Math.PI).rotateZ(-Math.PI / 2), steel); handle.position.set(0.042, 0.065, 0);
    this.milkMat = new THREE.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.6 });
    this.milk = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), this.milkMat);
    g.add(body, lip, handle, this.milk);
    shadows(g);
    this.grip = new THREE.Vector3(0.074, 0.065, 0);
    this.spout = new THREE.Vector3(-0.06, 0.122, 0);
    this.level = 0.45; // fraction of the pitcher's height
    this.foam = 0;
    this.refresh();
    scene.add(g);
  }
  refresh() {
    const h = 0.004 + this.level * 0.11;
    this.milk.visible = this.level > 0.02;
    this.milk.position.y = h;
    const r = 0.042 - 0.006 * Math.sin((h / 0.12) * Math.PI * 0.9) - 0.002;
    this.milk.scale.set(r, 1, r);
    this.milkMat.color.setRGB(0.93 + this.foam * 0.05, 0.9 + this.foam * 0.06, 0.84 + this.foam * 0.1, THREE.SRGBColorSpace);
    this.milkMat.roughness = 0.4 + this.foam * 0.55;
  }
}

export class Kettle {
  constructor(scene) {
    const g = (this.group = new THREE.Group());
    const mat = new THREE.MeshStandardMaterial({ color: 0x1d1d20, metalness: 0.7, roughness: 0.35 });
    const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(0.06, 0), new THREE.Vector2(0.065, 0.02), new THREE.Vector2(0.06, 0.09), new THREE.Vector2(0.035, 0.12), new THREE.Vector2(0.02, 0.125), new THREE.Vector2(0, 0.125)];
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), mat);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), wood); knob.position.y = 0.13;
    const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.05, 0.02, 0), new THREE.Vector3(-0.1, 0.06, 0), new THREE.Vector3(-0.11, 0.13, 0), new THREE.Vector3(-0.14, 0.15, 0)]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(neck, 20, 0.0055, 8), mat);
    const hc = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.1, 0), new THREE.Vector3(0.1, 0.11, 0), new THREE.Vector3(0.105, 0.05, 0), new THREE.Vector3(0.06, 0.03, 0)]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(hc, 16, 0.009, 8), wood);
    g.add(body, knob, spout, handle);
    shadows(g);
    this.grip = new THREE.Vector3(0.1, 0.08, 0);
    this.spout = new THREE.Vector3(-0.142, 0.148, 0);
    scene.add(g);
  }
}

/** A falling stream: a thin open cylinder from a spout point to a landing point. */
export class Stream {
  constructor(scene, color, radius) {
    const geo = new THREE.CylinderGeometry(1, 0.8, 1, 10, 1, true).translate(0, -0.5, 0);
    this.mat = new THREE.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.92, emissive: color, emissiveIntensity: 0.15 });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.visible = false;
    this.r = radius;
    scene.add(this.mesh);
  }
  set(from, to, on = true, k = 1) {
    this.mesh.visible = on && k > 0.02;
    if (!this.mesh.visible) return;
    const d = new THREE.Vector3().subVectors(to, from);
    const len = d.length();
    this.mesh.position.copy(from);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    const r = this.r * k * (0.85 + Math.random() * 0.25);
    this.mesh.scale.set(r, len, r);
  }
  off() { this.mesh.visible = false; }
}

/** Soft steam puffs: a fixed pool of sprites that rise, swell and fade. */
export class Steam {
  constructor(scene, n = 70) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    this.pool = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false; s.renderOrder = 6;
      scene.add(s);
      this.pool.push({ s, life: 0, max: 1, v: new THREE.Vector3(), size: 0.03 });
    }
    this.i = 0;
    this.rand = rng(99);
  }
  emit(pos, { n = 1, spread = 0.01, up = 0.12, size = 0.03, life = 1.6, side = 0 } = {}) {
    for (let k = 0; k < n; k++) {
      const p = this.pool[this.i++ % this.pool.length];
      p.s.position.set(pos.x + (this.rand() - 0.5) * spread, pos.y, pos.z + (this.rand() - 0.5) * spread);
      p.v.set((this.rand() - 0.5) * 0.03 + side, up * (0.7 + this.rand() * 0.6), (this.rand() - 0.5) * 0.03);
      p.life = 0; p.max = life * (0.7 + this.rand() * 0.6); p.size = size;
      p.s.visible = true;
    }
  }
  update(dt) {
    for (const p of this.pool) {
      if (!p.s.visible) continue;
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) { p.s.visible = false; continue; }
      p.s.position.addScaledVector(p.v, dt);
      p.v.x += Math.sin(p.life * 3 + p.size * 100) * dt * 0.02;
      const sz = p.size * (1 + k * 2.5);
      p.s.scale.set(sz, sz, sz);
      p.s.material.opacity = Math.sin(k * Math.PI) * 0.32;
    }
  }
}

/** Coffee beans drifting through the room; the front ones float out of the screen on a 3D display. */
export class Beans {
  constructor(scene, n = 30) {
    const geo = new THREE.SphereGeometry(0.02, 18, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 0) y *= 0.45; // flat face
      const groove = Math.exp(-((x * x) / 0.000018)) * (y > 0 ? 1 : 0);
      y -= groove * 0.006;
      p.setXYZ(i, x * 0.72, y * 0.62, z * 1.0);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x5c2e14, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.35 });
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.castShadow = false;
    const r = rng(5);
    this.items = [];
    while (this.items.length < n) {
      const x = r.range(-1.8, 1.8), y = r.range(1.0, 2.7), z = r.range(-0.9, 1.25);
      if (Math.abs(x) < 0.45 && y > 1.15 && y < 2.0 && z < 0.4) continue; // keep Ella's face clear
      if (Math.abs(x) < 0.3 && z > 0.4 && y < 1.4) continue; // and the showcase
      this.items.push({ p: new THREE.Vector3(x, y, z), ph: r() * 6.28, sp: r.range(0.2, 0.5), rot: new THREE.Euler(r() * 6, r() * 6, r() * 6), rs: r.range(-0.6, 0.6), s: r.range(0.8, 1.6) });
    }
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3();
    scene.add(this.mesh);
    this.t = 0;
    this.update(0);
  }
  update(dt) {
    this.t += dt;
    this.items.forEach((b, i) => {
      const t = this.t * b.sp + b.ph;
      this.v.set(b.p.x + Math.sin(t) * 0.05, b.p.y + Math.sin(t * 0.7) * 0.06, b.p.z + Math.cos(t * 0.8) * 0.04);
      b.rot.x += b.rs * dt; b.rot.y += b.rs * 0.7 * dt;
      this.q.setFromEuler(b.rot);
      this.m.compose(this.v, this.q, this.sv.setScalar(b.s));
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 3D callout labels with leader lines: one per drink layer, beside a showcased glass. */
export class Labels {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.layers.set(1);
    scene.add(this.group);
    this.items = [];
    this.k = 0;
    this.target = 0;
  }
  static tex(title, sub, color) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(14,10,8,0.82)';
    g.beginPath(); g.roundRect(4, 4, 632, 152, 30); g.fill();
    g.strokeStyle = 'rgba(255,170,100,0.7)'; g.lineWidth = 4; g.stroke();
    g.fillStyle = color; g.beginPath(); g.arc(70, 80, 34, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#fff4e6'; g.font = '700 52px Segoe UI'; g.textBaseline = 'middle';
    g.fillText(title, 126, sub ? 58 : 80);
    if (sub) { g.fillStyle = '#ffb070'; g.font = '600 38px Segoe UI'; g.fillText(sub, 126, 112); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  clear() {
    for (const it of this.items) { this.group.remove(it.sprite, it.line); it.sprite.material.map.dispose(); it.sprite.material.dispose(); it.line.geometry.dispose(); }
    this.items = [];
  }
  /** Callouts for `glass` (a Glass), placed to its right (side = +1) or left (-1). */
  show(glass, side = 1) {
    this.clear();
    this.glass = glass;
    const spans = glass.layerSpans().filter((s) => s.h1 - s.h0 > 0.001);
    const n = spans.length;
    spans.forEach((s, i) => {
      const pct = Math.round((s.def.frac / glass.drink.layers.reduce((a, l) => a + l.frac, 0)) * 100);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: Labels.tex(s.def.name, `${pct}% of the glass`, s.def.color), transparent: true, depthWrite: false, depthTest: false }));
      sprite.renderOrder = 20;
      sprite.layers.set(1);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffb070, transparent: true, depthTest: false }));
      line.renderOrder = 19;
      line.layers.set(1);
      this.group.add(sprite, line);
      // labels fan out vertically so short layers do not overlap
      const ly = 0.02 + (i / Math.max(1, n - 1)) * Math.max(0.14, glass.height + 0.06);
      this.items.push({ s, sprite, line, ly, side, i });
    });
    this.target = 1;
  }
  hide() { this.target = 0; }
  update(dt) {
    this.k += (this.target - this.k) * Math.min(1, dt * 4);
    this.group.visible = this.k > 0.02;
    if (!this.group.visible || !this.glass) return;
    const g = this.glass.group;
    g.updateMatrixWorld();
    const base = new THREE.Vector3().setFromMatrixPosition(g.matrixWorld);
    for (const it of this.items) {
      const a = new THREE.Vector3(base.x + it.side * (it.s.r + 0.004), base.y + it.s.mid, base.z + 0.01);
      const b = new THREE.Vector3(base.x + it.side * (0.12 + it.i * 0.01), base.y + it.ly, base.z + 0.05 + it.i * 0.03);
      const w = 0.2 * this.k;
      it.sprite.scale.set(w, w / 4, 1);
      it.sprite.position.set(b.x + it.side * w / 2, b.y, b.z);
      it.sprite.material.opacity = this.k;
      it.line.material.opacity = this.k;
      const pos = it.line.geometry.attributes.position;
      pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, b.x, b.y, b.z); pos.needsUpdate = true;
      it.line.geometry.computeBoundingSphere();
    }
  }
}

export { C };
