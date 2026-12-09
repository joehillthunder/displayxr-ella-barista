// The coffee bar: a warm booth with copper pipes and neon, a dark counter wrapped in coffee-bean art,
// an espresso machine (group head, pressure gauge, steam wand), a grinder, a milk pitcher, a gooseneck
// kettle, the glass rack, a showcase turntable that rises out of a pickup hatch, and a lit gallery
// riser with one of every drink. Everything is procedural: no model or texture files.
//
// World: metres, +z toward the viewer, counter top at y = C. Ella glides on a rail behind the counter.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const C = 0.95; // counter top height
export const ELLA_Z = -0.27;

// Station points (world). Ella's root x for each is in STATION_X.
// The machine and the grinder are built facing +z around an "old" centre and then turned on a pivot
// so their working fronts face +x, toward Ella's side of the counter: she stands to their right and
// reaches the group head, wand, buttons and chute from the front like a barista, never through the
// body. The viewer sees them in profile (copper side panel, group head, shot pouring into the glass).
export const MACH = { x: -0.72, z: 0.2, yaw: Math.PI / 2, ox: -0.5, oz: -0.07 };
export const GRIND = { x: -1.25, z: 0.0, yaw: Math.PI / 2, ox: -1.02, oz: -0.01 };
/** Map a point given in a unit's build frame (facing +z, centred on ox/oz) to the world. */
export function unitPoint(U, x, y, z) {
  const lx = x - U.ox, lz = z - U.oz, c = Math.cos(U.yaw), s = Math.sin(U.yaw);
  return new THREE.Vector3(U.x + lx * c + lz * s, y, U.z - lx * s + lz * c);
}
/** Portafilter yaw: handle (its -z) pointing out of the machine / grinder front, toward Ella (+x). */
export const PF_YAW = -Math.PI / 2;
export const P = {
  groupHead: unitPoint(MACH, -0.5, C + 0.255, 0.105), // locked portafilter basket centre
  drip: unitPoint(MACH, -0.5, C + 0.036, 0.13), // a glass's base under the group head (its back rim clears the machine front)
  button: unitPoint(MACH, -0.38, C + 0.4, 0.075),
  wandTip: unitPoint(MACH, -0.33, C + 0.13, 0.16),
  steamPitcher: unitPoint(MACH, -0.33, C + 0.042, 0.16), // pitcher base under the wand
  pitcherHome: new THREE.Vector3(-0.13, C, -0.02),
  kettleHome: new THREE.Vector3(0.15, C, -0.03),
  rack: new THREE.Vector3(0.42, C + 0.022, 0.02),
  chute: unitPoint(GRIND, -1.02, C + 0.17, 0.1), // portafilter basket under the grinder
  tamp: unitPoint(GRIND, -1.02, C + 0.12, 0.16), // portafilter held out of the fork while tamping
  tamperHome: new THREE.Vector3(-1.09, C + 0.018, -0.085),
  pourGlass: new THREE.Vector3(-0.05, C + 0.1, 0.1),
  pourTool: new THREE.Vector3(0.075, C + 0.17, 0.1),
  turntable: new THREE.Vector3(0, C + 0.018, 0.25),
};
export const STATION_X = { center: 0, machine: -0.3, grinder: -1.0, rack: 0.3, gallery: 0.36, wand: -0.26 };
export const GALLERY_X = [0.62, 0.77, 0.92, 1.07, 1.22];
export const GALLERY_Z = 0.17;

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function bean(g, x, y, s, a, alpha = 1) {
  g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = alpha;
  const gr = g.createRadialGradient(-s * 0.3, -s * 0.3, s * 0.1, 0, 0, s);
  gr.addColorStop(0, '#b0683a'); gr.addColorStop(0.6, '#6b3517'); gr.addColorStop(1, '#2b1206');
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, s, s * 0.68, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1a0a03'; g.lineWidth = s * 0.12;
  g.beginPath(); g.moveTo(-s * 0.85, 0); g.bezierCurveTo(-s * 0.3, -s * 0.25, s * 0.3, s * 0.25, s * 0.85, 0); g.stroke();
  g.restore();
}

function swirl(g, w, h, seed, color) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 5; k++) {
    g.strokeStyle = color; g.globalAlpha = 0.12 + k * 0.04; g.lineWidth = 2 + k * 1.5;
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const x = (i / 60) * w, y = h * 0.55 + Math.sin(i * 0.17 + seed + k * 0.6) * h * 0.18 + Math.sin(i * 0.05 + k) * h * 0.12;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  g.restore();
}

function neonText(text, { w = 1024, h = 256, font = '700 150px "Segoe Script", "Brush Script MT", cursive', color = '#ff4f7a', glow = '#ff2050', sub = null } = {}) {
  return canvasTex(w, h, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font;
    for (const [blur, col, lw] of [[40, glow, 10], [18, glow, 6], [0, '#fff3f6', 3]]) {
      g.shadowBlur = blur; g.shadowColor = glow; g.strokeStyle = col; g.lineWidth = lw;
      g.strokeText(text, w / 2, sub ? h * 0.42 : h / 2);
    }
    g.fillStyle = color; g.shadowBlur = 0; g.globalAlpha = 0.35; g.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
    if (sub) { g.globalAlpha = 1; g.font = '700 54px Segoe UI'; g.shadowBlur = 20; g.fillStyle = '#ffe0b0'; g.fillText(sub, w / 2, h * 0.82); }
  });
}

export function buildBar(stage, quality) {
  const scene = stage.scene;
  const hi = quality !== 'low';
  const out = { anim: [] };

  // environment reflections for glass and steel
  const pm = new THREE.PMREMGenerator(stage.renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  out.envIntensity = 0.45;
  scene.background = new THREE.Color(0x120c09);
  scene.fog = new THREE.Fog(0x120c09, 7, 16);

  const M = {
    copper: new THREE.MeshStandardMaterial({ color: 0xc8804f, metalness: 1, roughness: 0.28 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.22 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x2b2c30, metalness: 0.8, roughness: 0.35 }),
    black: new THREE.MeshStandardMaterial({ color: 0x0e0d0d, metalness: 0.3, roughness: 0.4 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x1b1816, metalness: 0.1, roughness: 0.32 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x7a4c2c, roughness: 0.6 }),
    glow: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff8a3d, emissiveIntensity: 2.4 }),
    acrylic: new THREE.MeshStandardMaterial({ color: 0x18120e, metalness: 0.2, roughness: 0.15, envMapIntensity: 1.5 }),
  };
  out.M = M;

  // ── room ──
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d9d2c6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const y = i * 64;
      g.fillStyle = `hsl(32, 14%, ${76 + Math.random() * 8}%)`; g.fillRect(0, y, w, 62);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(120,100,80,${Math.random() * 0.15})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const yy = y + Math.random() * 62; g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + 6, w * 0.6, yy - 6, w, yy + Math.random() * 4); g.stroke(); }
      g.fillStyle = 'rgba(60,40,25,.25)'; g.fillRect(0, y + 62, w, 2);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6bfa2, roughness: 0.85 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), wallMat);
  back.position.set(0, 1.7, -1.25); back.receiveShadow = true; scene.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.4), wallMat);
    side.position.set(s * 3.2, 1.7, 1.2); side.rotation.y = -s * Math.PI / 2; scene.add(side);
  }
  // wainscot + copper rail
  const wains = new THREE.Mesh(new THREE.BoxGeometry(9, 1.15, 0.04), new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.5 }));
  wains.position.set(0, 0.575, -1.23); scene.add(wains);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.9 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, 3.3, 0.8); scene.add(ceiling);
  // soffit band like a booth canopy
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 0.6), new THREE.MeshStandardMaterial({ color: 0xf1e6da, roughness: 0.7 }));
  soffit.position.set(0, 3.12, -0.95); scene.add(soffit);
  const ceilDisc = new THREE.CircleGeometry(0.05, 20).rotateX(Math.PI / 2);
  const ceilMat = new THREE.MeshBasicMaterial({ color: 0xfff3dd });
  for (let i = -3; i <= 3; i++) for (const z of [-0.95, 0.9, 2.0]) {
    const d = new THREE.Mesh(ceilDisc, ceilMat); d.position.set(i * 0.95, z === -0.95 ? 2.965 : 3.29, z); scene.add(d);
  }

  // copper pipes along the back wall: a main run with drops and brackets, and a big elbow
  const pipeR = 0.045;
  const run = new THREE.Mesh(new THREE.CylinderGeometry(pipeR, pipeR, 6.4, 20).rotateZ(Math.PI / 2), M.copper);
  run.position.set(0, 2.18, -1.14); scene.add(run);
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.5;
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8).rotateX(Math.PI / 2), M.copper);
    br.position.set(x, 2.18, -1.19); scene.add(br);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(pipeR + 0.008, 0.008, 6, 20).rotateY(Math.PI / 2), M.copper);
    ring.position.set(x, 2.18, -1.14); scene.add(ring);
    if (i % 2 === 0 && Math.abs(i) > 1) {
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 12), M.copper);
      drop.position.set(x, 1.72, -1.14); scene.add(drop);
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 14), M.copper);
      valve.position.set(x, 1.32, -1.14); scene.add(valve);
    }
  }
  const bend = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.2, 2.18, -1.14), new THREE.Vector3(-0.6, 2.2, -1.12), new THREE.Vector3(-0.2, 2.55, -1.08), new THREE.Vector3(0.1, 3.0, -1.05)]);
  const big = new THREE.Mesh(new THREE.TubeGeometry(bend, 40, 0.11, 20), M.copper);
  scene.add(big);

  // neon signs
  const neon1 = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.42), new THREE.MeshBasicMaterial({ map: neonText('Hot Coffee', { w: 1024, h: 420, font: '700 170px "Segoe Script", cursive', glow: '#ff3a2a', color: '#ffd0a0', sub: 'FRESH · ROASTED · DAILY' }), transparent: true, toneMapped: false }));
  neon1.position.set(-1.05, 2.6, -1.2); scene.add(neon1);
  const neon2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.36), new THREE.MeshBasicMaterial({ map: neonText('Ella', { w: 1024, h: 400, font: '700 230px "Segoe Script", cursive', glow: '#ff3d8b' }), transparent: true, toneMapped: false }));
  neon2.position.set(1.15, 2.6, -1.2); scene.add(neon2);
  out.neon = [neon1, neon2];

  // menu board on the back wall (left)
  const menuTex = canvasTex(1024, 768, (g, w, h) => {
    g.fillStyle = '#17110d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c8804f'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#f5e6d3'; g.textAlign = 'center';
    g.font = '800 72px Segoe UI'; g.fillText('MENU', w / 2, 110);
    const items = [['Double Espresso', '#2a1307'], ['Americano', '#3a1a0a'], ['Cappuccino', '#c9a27a'], ['Latte', '#eee2cf'], ['Flat White', '#c39568']];
    items.forEach(([n, col], i) => {
      const y = 200 + i * 110;
      g.fillStyle = col; g.beginPath(); g.ellipse(140, y - 18, 42, 30, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f5e6d3'; g.lineWidth = 4; g.stroke();
      g.textAlign = 'left'; g.fillStyle = '#f5e6d3'; g.font = '600 56px Segoe UI'; g.fillText(n, 220, y);
      g.fillStyle = '#ff8a3d'; g.font = '700 36px Consolas'; g.fillText(String(i + 1), 60, y - 4);
    });
    swirl(g, w, h * 0.3, 2, '#ff8a3d');
  });
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshStandardMaterial({ map: menuTex, emissive: 0xffffff, emissiveMap: menuTex, emissiveIntensity: 0.5, roughness: 0.6 }));
  menu.position.set(-1.6, 1.72, -1.21); scene.add(menu);

  // order kiosk screen (right): a nod to the self-order screen, original artwork
  const kioskTex = canvasTex(512, 900, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff4f8'); gr.addColorStop(1, '#f1d7e6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b7327a'; g.textAlign = 'center'; g.font = 'italic 700 110px "Segoe Script", cursive'; g.fillText('Ella', w / 2, 170);
    g.font = '600 40px Segoe UI'; g.fillStyle = '#7b4b63'; g.fillText('Hello there!', w / 2, 240);
    g.fillStyle = '#e04f9a'; g.beginPath(); g.arc(w / 2, 420, 110, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = '700 38px Segoe UI'; g.fillText('Tap to', w / 2, 410); g.fillText('order', w / 2, 455);
    g.fillStyle = '#fff'; g.fillRect(w / 2 - 70, 600, 140, 190); g.fillStyle = '#e9c7d8'; g.fillRect(w / 2 - 70, 600, 140, 40);
    g.fillStyle = '#b7327a'; g.font = 'italic 700 40px "Segoe Script", cursive'; g.fillText('Ella', w / 2, 720);
  });
  const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.32), M.black);
  kioskBody.position.set(1.95, 0.775, 0.1); kioskBody.castShadow = true; scene.add(kioskBody);
  const kioskScr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.52), new THREE.MeshBasicMaterial({ map: kioskTex, toneMapped: false }));
  kioskScr.position.set(1.95, 1.22, 0.262); kioskScr.rotation.y = -0.25; scene.add(kioskScr);
  kioskScr.material.color.setScalar(0.9);

  // ── counter ──
  const frontTex = canvasTex(2048, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1c1511'); gr.addColorStop(1, '#0b0806'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    swirl(g, w, h, 0.5, '#ff9a4a'); swirl(g, w, h * 0.8, 3.1, '#ffb070');
    for (let i = 0; i < 26; i++) bean(g, 60 + Math.random() * (w - 120), 80 + Math.random() * (h - 160), 22 + Math.random() * 46, Math.random() * 6, 0.9);
    g.fillStyle = '#f2e3d2'; g.font = '800 64px Segoe UI'; g.textAlign = 'center'; g.letterSpacing = '12px';
    g.fillText('ELLA · ROBOT BARISTA', w / 2, h - 60);
  });
  const counterMat = [M.black, M.black, M.stone, M.black, new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.4, metalness: 0.2, emissive: 0xffffff, emissiveMap: frontTex, emissiveIntensity: 0.35 }), M.black];
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.9, C - 0.04, 0.6), counterMat);
  counter.position.set(0, (C - 0.04) / 2, 0.2); counter.receiveShadow = counter.castShadow = true; scene.add(counter);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.04, 0.66), M.stone);
  top.position.set(0, C - 0.02, 0.2); top.receiveShadow = true; top.castShadow = true; scene.add(top);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.008, 0.008), M.glow);
  lip.position.set(0, C - 0.045, 0.534); scene.add(lip);
  // pickup hatch + turntable
  const hatch = new THREE.Mesh(new THREE.RingGeometry(0.105, 0.125, 48).rotateX(-Math.PI / 2), M.glow);
  hatch.position.set(P.turntable.x, C + 0.0015, P.turntable.z); scene.add(hatch);
  const tt = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.016, 48), M.acrylic); disc.position.y = -0.008; disc.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.003, 6, 64).rotateX(Math.PI / 2), M.glow);
  tt.add(disc, ring);
  tt.position.copy(P.turntable);
  scene.add(tt);
  out.turntable = tt;
  out.hatch = hatch;

  // ── espresso machine ──
  const mach = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.3), M.steel); body.position.set(-0.5, C + 0.23, -0.07); body.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.03, 0.32), M.black); cap.position.set(-0.5, C + 0.435, -0.07);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.36, 0.28), M.copper); sideL.position.set(-0.785, C + 0.23, -0.07);
  const sideR = sideL.clone(); sideR.position.x = -0.215;
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.08), M.steel); ledge.position.set(-0.5, C + 0.31, 0.11);
  const group = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.03, 24), M.darkSteel); group.position.set(-0.5, C + 0.277, 0.105);
  const drip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.034, 0.2), M.darkSteel); drip.position.set(-0.5, C + 0.017, 0.07);
  const grilleTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#222'; g.fillRect(0, 0, w, h); g.fillStyle = '#555'; for (let x = 6; x < w; x += 12) g.fillRect(x, 6, 5, h - 12); });
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.18).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grilleTex, metalness: 0.7, roughness: 0.4 }));
  grille.position.set(-0.5, C + 0.0345, 0.07);
  mach.add(body, cap, sideL, sideR, ledge, group, drip, grille);
  // cups warming on top
  for (let i = 0; i < 4; i++) {
    const cupG = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0xf5f1ea, roughness: 0.3 }));
    cupG.position.set(-0.7 + i * 0.13, C + 0.475, -0.08); cupG.castShadow = true; mach.add(cupG);
  }
  // pressure gauge (redrawn as the shot runs)
  const gaugeC = document.createElement('canvas'); gaugeC.width = gaugeC.height = 256;
  const gaugeTex = new THREE.CanvasTexture(gaugeC); gaugeTex.colorSpace = THREE.SRGBColorSpace;
  const gaugeCtx = gaugeC.getContext('2d', { willReadFrequently: true });
  const drawGauge = (bar) => {
    const g = gaugeCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#f4efe6'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
    g.translate(128, 128);
    g.strokeStyle = '#2a2a2a'; g.fillStyle = '#2a2a2a'; g.font = '700 22px Segoe UI'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i <= 15; i++) {
      const a = -Math.PI * 1.25 + (i / 15) * Math.PI * 1.5;
      g.lineWidth = i % 3 ? 2 : 4; g.beginPath(); g.moveTo(Math.cos(a) * 100, Math.sin(a) * 100); g.lineTo(Math.cos(a) * (i % 3 ? 90 : 84), Math.sin(a) * (i % 3 ? 90 : 84)); g.stroke();
      if (i % 3 === 0) g.fillText(String(i), Math.cos(a) * 66, Math.sin(a) * 66);
    }
    g.strokeStyle = '#3dbb6a'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 106, -Math.PI * 1.25 + (8 / 15) * Math.PI * 1.5, -Math.PI * 1.25 + (10 / 15) * Math.PI * 1.5); g.stroke();
    g.font = '700 20px Segoe UI'; g.fillText('BAR', 0, 52);
    const a = -Math.PI * 1.25 + (Math.min(15, bar) / 15) * Math.PI * 1.5;
    g.strokeStyle = '#d0302a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 92, Math.sin(a) * 92); g.stroke();
    g.fillStyle = '#333'; g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill();
    gaugeTex.needsUpdate = true;
  };
  drawGauge(0);
  out.setGauge = (bar) => { if (Math.abs((out.gaugeBar ?? -1) - bar) > 0.25) { out.gaugeBar = bar; drawGauge(bar); } };
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.045, 32), new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.2 }));
  gauge.position.set(-0.66, C + 0.34, 0.081); mach.add(gauge);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.006, 8, 32), M.copper); bezel.position.copy(gauge.position); mach.add(bezel);
  // buttons
  out.buttons = [];
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 20).rotateX(Math.PI / 2), M.black);
    b.position.set(-0.38 + i * 0.06, C + 0.4, 0.08);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0025, 6, 24), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff8a3d, emissiveIntensity: 1.5 }));
    r.position.copy(b.position); r.position.z += 0.004;
    mach.add(b, r); out.buttons.push(r);
  }
  // badge
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.04), new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#16110e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8a46a'; g.font = '700 74px Segoe UI'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('E L L A', w / 2, h / 2 + 4); }) }));
  badge.position.set(-0.5, C + 0.39, 0.081); mach.add(badge);
  // steam wand
  const wandCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.345, C + 0.34, 0.06), new THREE.Vector3(-0.335, C + 0.32, 0.12), new THREE.Vector3(-0.33, C + 0.24, 0.155), new THREE.Vector3(-0.33, C + 0.13, 0.16)]);
  const wand = new THREE.Mesh(new THREE.TubeGeometry(wandCurve, 24, 0.006, 8), M.steel);
  mach.add(wand);
  out.wand = wand;
  mach.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const machPivot = new THREE.Group();
  machPivot.position.set(MACH.x, 0, MACH.z); machPivot.rotation.y = MACH.yaw;
  mach.position.set(-MACH.ox, 0, -MACH.oz);
  machPivot.add(mach);
  scene.add(machPivot);
  out.machine = mach; // children are in the build frame (facing +z, centred on MACH.ox/oz)
  out.machShell = [body, cap, sideL, sideR, ledge, badge, gauge, bezel, ...out.buttons, ...mach.children.filter((o) => o.geometry?.type === 'CylinderGeometry' && o.position.y > C + 0.45)];

  // ── grinder ──
  const grinder = new THREE.Group();
  const gBase = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.2), M.black); gBase.position.set(-1.02, C + 0.025, 0.02);
  const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.26, 24), M.black); gBody.position.set(-1.02, C + 0.18, -0.03);
  const gHead = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.1), M.darkSteel); gHead.position.set(-1.02, C + 0.24, 0.05);
  const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.03, 12), M.steel); chute.position.set(-1.02, C + 0.21, 0.1);
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.05), M.darkSteel); fork.position.set(-1.02, C + 0.15, 0.09);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.05, 0.15, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }));
  hopper.position.set(-1.02, C + 0.385, -0.03); hopper.renderOrder = 5;
  const beansIn = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.045, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0x4a2410, roughness: 0.8 }));
  beansIn.position.set(-1.02, C + 0.36, -0.03);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.015, 24), M.black); lid.position.set(-1.02, C + 0.468, -0.03);
  grinder.add(gBase, gBody, gHead, chute, fork, hopper, beansIn, lid);
  grinder.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const grindPivot = new THREE.Group();
  grindPivot.position.set(GRIND.x, 0, GRIND.z); grindPivot.rotation.y = GRIND.yaw;
  grinder.position.set(-GRIND.ox, 0, -GRIND.oz);
  grindPivot.add(grinder);
  scene.add(grindPivot);
  out.grinder = grinder;
  out.grinderHead = gHead;
  // bodies Ella's arms must not pass through, as boxes in each unit's build frame: [unit group, centre, half size]
  out.obstacles = [
    [mach, new THREE.Vector3(-0.5, C + 0.235, -0.07), new THREE.Vector3(0.24, 0.235, 0.15)],
    [grinder, new THREE.Vector3(-1.02, C + 0.24, -0.035), new THREE.Vector3(0.09, 0.24, 0.1)],
  ];
  // tamping mat
  const mat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.12), new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.9 }));
  mat.position.set(P.tamperHome.x, C + 0.006, P.tamperHome.z); scene.add(mat);
  const tamper = new THREE.Group();
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.012, 24), M.steel);
  const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.06, 16), M.wood); tHandle.position.y = 0.036;
  const tKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), M.wood); tKnob.position.y = 0.07;
  tamper.add(tBase, tHandle, tKnob);
  tamper.position.copy(P.tamperHome);
  tamper.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(tamper);
  out.tamper = tamper;

  // glass rack
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.2), M.wood);
  rack.position.set(P.rack.x, C + 0.011, P.rack.z); rack.castShadow = rack.receiveShadow = true; scene.add(rack);

  // ── gallery riser (right): one of every drink ──
  const riser = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const hgt = 0.03 + (i % 2) * 0.03;
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.13, hgt, 0.16), M.acrylic);
    blk.position.set(GALLERY_X[i], C + hgt / 2, GALLERY_Z); blk.receiveShadow = blk.castShadow = true;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.004, 0.004), M.glow);
    strip.position.set(GALLERY_X[i], C + hgt - 0.002, GALLERY_Z + 0.08);
    riser.add(blk, strip);
  }
  scene.add(riser);
  out.galleryH = (i) => C + 0.03 + (i % 2) * 0.03;

  // ── lights ──
  scene.add(new THREE.HemisphereLight(0xffe4cc, 0x2a1a10, 0.35));
  const key = new THREE.SpotLight(0xfff0dd, 16, 9, 0.55, 0.6, 1.6);
  key.position.set(1.3, 3.1, 2.4); key.target.position.set(-0.1, 1.2, -0.2);
  key.castShadow = hi; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const fill = new THREE.SpotLight(0xffd0b0, 6, 8, 0.7, 0.8, 1.6);
  fill.position.set(-2, 2.6, 2.2); fill.target.position.set(0, 1.1, 0);
  scene.add(fill, fill.target);
  const rim = new THREE.PointLight(0xff7a3a, 0.9, 2.5, 2); rim.position.set(0.3, 1.9, -0.75); scene.add(rim);
  const pink = new THREE.PointLight(0xff3d8b, 0.6, 2, 2); pink.position.set(1.15, 2.4, -0.9); scene.add(pink);
  const red = new THREE.PointLight(0xff4a2a, 0.6, 2, 2); red.position.set(-1.05, 2.4, -0.9); scene.add(red);
  const show = new THREE.SpotLight(0xfff4e6, 5, 4, 0.22, 0.6, 1.5);
  show.position.set(0.0, 2.9, 1.1); show.target.position.copy(P.turntable);
  scene.add(show, show.target);
  out.showLight = show;
  const gal = new THREE.SpotLight(0xfff4e6, 0, 4, 0.16, 0.5, 1.5);
  gal.position.set(0.9, 2.9, 1.0); gal.target.position.set(0.9, C, GALLERY_Z);
  scene.add(gal, gal.target);
  out.galleryLight = gal;
  return out;
}
