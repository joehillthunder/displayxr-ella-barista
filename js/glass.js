// A clear glass vessel whose drink layers are visible through the wall: each layer is a tapered
// cylinder sized to the glass's inner profile, stacked bottom → top from the layers' current volumes,
// with a top disc that carries crema or latte art. The glass wall is a thin transparent lathe drawn
// after the liquid (no `transmission`: it costs a full extra scene pass per eye).
//
// Vessel heights and radii are in metres; `profile` is the inner radius at heights from the inside
// floor up. Volumes are fractions of the vessel's inner volume.

import * as THREE from 'three';

export const VESSELS = {
  demi: { name: 'Demitasse', H: 0.062, base: 0.009, profile: [[0, 0.024], [0.03, 0.028], [0.062, 0.032]], handle: true, saucer: true },
  mug: { name: 'Glass mug', H: 0.1, base: 0.011, profile: [[0, 0.032], [0.1, 0.036]], handle: true },
  cappa: { name: 'Tulip cup', H: 0.072, base: 0.009, profile: [[0, 0.022], [0.025, 0.036], [0.055, 0.041], [0.072, 0.042]], handle: true, saucer: true },
  tall: { name: 'Tall glass', H: 0.145, base: 0.016, profile: [[0, 0.026], [0.145, 0.033]] },
  tumbler: { name: 'Tumbler', H: 0.074, base: 0.012, profile: [[0, 0.03], [0.074, 0.035]] },
};

const WALL = 0.0028;
const SEG = 36;

function radiusAt(v, h) {
  const p = v.profile;
  if (h <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (h <= p[i][0]) { const t = (h - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t; }
  }
  return p[p.length - 1][1];
}

/** Volume table: cumulative inner volume at N heights, so a volume fraction maps to a height. */
function volumeTable(v) {
  const N = 80, tab = [0];
  for (let i = 1; i <= N; i++) {
    const h0 = ((i - 1) / N) * v.H, h1 = (i / N) * v.H;
    const r = (radiusAt(v, h0) + radiusAt(v, h1)) / 2;
    tab.push(tab[i - 1] + Math.PI * r * r * (h1 - h0));
  }
  return tab;
}

function heightForFrac(v, f) {
  const tab = v.tab, total = tab[tab.length - 1], want = Math.max(0, Math.min(1, f)) * total, N = tab.length - 1;
  for (let i = 1; i <= N; i++) {
    if (tab[i] >= want) { const t = (want - tab[i - 1]) / (tab[i] - tab[i - 1] || 1); return ((i - 1 + t) / N) * v.H; }
  }
  return v.H;
}

// ── surface art ──────────────────────────────────────────────────────────────────────────────
const artCache = {};
function artTexture(kind) {
  if (artCache[kind]) return artCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const milk = '#f6efe4';
  g.translate(128, 128);
  if (kind === 'crema' || kind === 'crema-light') {
    const gr = g.createRadialGradient(0, 0, 10, 0, 0, 128);
    const light = kind === 'crema-light';
    gr.addColorStop(0, light ? '#a36a3a' : '#d49656'); gr.addColorStop(0.7, light ? '#7a4520' : '#b2723a'); gr.addColorStop(1, light ? '#4a2410' : '#6e3b17');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 128, 0, Math.PI * 2); g.fill();
    // tiger flecks
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 120;
      g.fillStyle = `rgba(${light ? '60,25,8' : '90,40,12'},${0.12 + Math.random() * 0.2})`;
      g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, 2 + Math.random() * 5, 1 + Math.random() * 1.5, a, 0, Math.PI * 2); g.fill();
    }
  } else {
    // milk art on a transparent ground: the foam layer's own colour shows around it
    g.fillStyle = '#a0683a';
    g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.fill();
    g.fillStyle = milk; g.strokeStyle = milk;
    if (kind === 'heart') {
      g.beginPath();
      g.moveTo(0, 62);
      g.bezierCurveTo(-95, 0, -70, -78, -18, -60);
      g.quadraticCurveTo(0, -52, 0, -30);
      g.quadraticCurveTo(0, -52, 18, -60);
      g.bezierCurveTo(70, -78, 95, 0, 0, 62);
      g.fill();
      g.lineWidth = 5; g.strokeStyle = '#a0683a'; g.beginPath(); g.moveTo(0, -40); g.lineTo(0, 80); g.stroke();
    } else if (kind === 'rosetta') {
      g.beginPath(); g.ellipse(0, -70, 20, 16, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 8; i++) {
        const y = -45 + i * 17, w = 78 - i * 8;
        g.lineWidth = 10; g.beginPath(); g.ellipse(0, y, w, 13, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      }
      g.lineWidth = 5; g.beginPath(); g.moveTo(0, -80); g.lineTo(0, 100); g.stroke();
    } else if (kind === 'tulip') {
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, 40 - i * 40, 60 - i * 12, 28, 0, Math.PI, 0); g.fill(); }
    } else if (kind === 'dot') {
      g.fillStyle = milk; g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.fill();
      const gr = g.createRadialGradient(8, -6, 2, 8, -6, 38);
      gr.addColorStop(0, '#5a2e12'); gr.addColorStop(0.6, '#8a5530'); gr.addColorStop(1, 'rgba(160,110,70,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(8, -6, 38, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (artCache[kind] = t);
}

// ── shared vessel geometry ───────────────────────────────────────────────────────────────────
const geoCache = {};
function vesselGeo(key) {
  if (geoCache[key]) return geoCache[key];
  const v = VESSELS[key];
  v.tab = volumeTable(v);
  const pts = [new THREE.Vector2(0, -v.base), new THREE.Vector2(radiusAt(v, 0) + WALL, -v.base)];
  for (let i = 0; i <= 10; i++) { const h = (i / 10) * v.H; pts.push(new THREE.Vector2(radiusAt(v, h) + WALL, h)); }
  pts.push(new THREE.Vector2(radiusAt(v, v.H) + WALL * 0.4, v.H + 0.0015));
  for (let i = 10; i >= 0; i--) { const h = (i / 10) * v.H; pts.push(new THREE.Vector2(radiusAt(v, h), h)); }
  pts.push(new THREE.Vector2(0, 0));
  const wall = new THREE.LatheGeometry(pts, SEG);
  const rim = new THREE.TorusGeometry(radiusAt(v, v.H) + WALL * 0.5, 0.0016, 6, SEG).rotateX(Math.PI / 2).translate(0, v.H + 0.001, 0);
  const baseDisc = new THREE.CylinderGeometry(radiusAt(v, 0) + WALL, radiusAt(v, 0) + WALL, v.base, SEG).translate(0, -v.base / 2, 0);
  let handle = null;
  if (v.handle) {
    const r = radiusAt(v, v.H * 0.5) + WALL;
    handle = new THREE.TorusGeometry(v.H * 0.27, 0.0045, 8, 20, Math.PI * 1.25).rotateZ(-Math.PI * 0.62).translate(r + v.H * 0.1, v.H * 0.5, 0);
  }
  let saucer = null;
  if (v.saucer) {
    const sp = [new THREE.Vector2(0, -v.base - 0.006), new THREE.Vector2(0.065, -v.base - 0.006), new THREE.Vector2(0.075, -v.base + 0.004), new THREE.Vector2(0.072, -v.base + 0.006), new THREE.Vector2(0.062, -v.base - 0.002), new THREE.Vector2(0, -v.base - 0.002)];
    saucer = new THREE.LatheGeometry(sp, SEG);
  }
  return (geoCache[key] = { v, wall, rim, baseDisc, handle, saucer, disc: new THREE.CircleGeometry(1, SEG).rotateX(-Math.PI / 2) });
}

let glassMat, rimMat, saucerMat;
function mats() {
  if (glassMat) return;
  glassMat = new THREE.MeshStandardMaterial({ color: 0xdfe8ec, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.3 });
  rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, envMapIntensity: 2 });
  saucerMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ef, roughness: 0.25, metalness: 0, envMapIntensity: 1 });
}

export class Glass {
  /** `drink` is a DRINKS entry; the glass starts empty unless `full`. */
  constructor(drink, { full = false } = {}) {
    mats();
    this.drink = drink;
    const G = (this.geo = vesselGeo(drink.vessel));
    this.v = G.v;
    this.group = new THREE.Group();
    this.group.name = 'glass';
    const wall = new THREE.Mesh(G.wall, glassMat); wall.renderOrder = 5;
    const rim = new THREE.Mesh(G.rim, rimMat); rim.renderOrder = 5;
    const base = new THREE.Mesh(G.baseDisc, glassMat); base.renderOrder = 5;
    this.group.add(wall, rim, base);
    if (G.handle) { const h = new THREE.Mesh(G.handle, rimMat); h.renderOrder = 5; this.group.add(h); }
    if (G.saucer) { const s = new THREE.Mesh(G.saucer, saucerMat); s.castShadow = s.receiveShadow = true; this.group.add(s); }
    // layers
    this.layers = drink.layers.map((L) => {
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.color), roughness: L.id === 'foam' ? 0.85 : 0.35, metalness: 0, envMapIntensity: 0.6 });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      mesh.visible = false;
      mesh.castShadow = true;
      this.group.add(mesh);
      return { def: L, frac: 0, mesh, h0: -1, h1: -1 };
    });
    this.topMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    this.top = new THREE.Mesh(G.disc, this.topMat);
    this.top.visible = false;
    this.artMat = new THREE.MeshStandardMaterial({ map: artTexture(drink.top), transparent: true, opacity: 0, roughness: 0.6, depthWrite: false });
    this.art = new THREE.Mesh(G.disc, this.artMat);
    this.art.visible = false;
    this.art.renderOrder = 1;
    this.group.add(this.top, this.art);
    this.artK = 0;
    this.spin = 0;
    if (full) { for (const L of this.layers) L.frac = L.def.frac; this.artK = 1; }
    this.refresh();
  }

  get height() { return this.v.H; }
  get radius() { return radiusAt(this.v, this.v.H) + WALL; }
  layer(id) { return this.layers.find((l) => l.def.id === id); }

  /** Fill layer `id` to `k` (0..1) of its final volume. */
  fill(id, k) {
    const L = this.layer(id);
    if (!L) return;
    const f = L.def.frac * Math.max(0, Math.min(1, k));
    if (Math.abs(f - L.frac) < 1e-5) return;
    L.frac = f;
    this.refresh();
  }

  get totalFrac() { return this.layers.reduce((s, l) => s + l.frac, 0); }
  get surfaceH() { return heightForFrac(this.v, this.totalFrac); }
  /** World position of the liquid surface's centre (where a stream lands). */
  surfaceWorld(out) { return this.group.localToWorld(out.set(0, Math.max(0.004, this.surfaceH), 0)); }

  setArt(k) { this.artK = k; this.refresh(); }

  /** Mid-height (local) of each visible layer, for the showcase labels. */
  layerSpans() {
    let acc = 0;
    return this.layers.map((L) => {
      const a = heightForFrac(this.v, acc); acc += L.frac;
      const b = heightForFrac(this.v, acc);
      return { def: L.def, h0: a, h1: b, mid: (a + b) / 2, r: radiusAt(this.v, (a + b) / 2) };
    });
  }

  refresh() {
    let acc = 0, topL = null;
    for (const L of this.layers) {
      const h0 = heightForFrac(this.v, acc); acc += L.frac;
      const h1 = heightForFrac(this.v, acc);
      const vis = h1 - h0 > 0.0004;
      L.mesh.visible = vis;
      if (vis) {
        topL = L;
        if (Math.abs(h0 - L.h0) > 0.0002 || Math.abs(h1 - L.h1) > 0.0002) {
          L.h0 = h0; L.h1 = h1;
          L.mesh.geometry.dispose();
          L.mesh.geometry = new THREE.CylinderGeometry(radiusAt(this.v, h1) - 0.0004, radiusAt(this.v, h0) - 0.0004, h1 - h0, SEG, 1, false).translate(0, (h0 + h1) / 2, 0);
        }
      }
    }
    const sh = heightForFrac(this.v, acc);
    const r = radiusAt(this.v, sh) - 0.0004;
    this.top.visible = !!topL;
    if (topL) {
      this.topMat.color.copy(topL.mesh.material.color);
      this.top.position.y = sh + 0.0003;
      this.top.scale.set(r, 1, r);
    }
    const art = this.artK > 0.01 && !!topL;
    this.art.visible = art;
    if (art) {
      this.artMat.opacity = this.artK;
      this.art.position.y = sh + 0.0008;
      this.art.scale.set(r, 1, r);
    }
  }

  dispose() {
    this.group.parent?.remove(this.group);
    for (const L of this.layers) { L.mesh.geometry.dispose(); L.mesh.material.dispose(); }
    this.topMat.dispose(); this.artMat.dispose();
  }
}
