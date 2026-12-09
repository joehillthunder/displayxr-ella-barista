// Camera: an orbit camera that eases between framed shots. In Auto it follows the director (Ella,
// the machine while she brews, the pour, the showcase turntable, the gallery); dragging takes over
// for a while, then Auto takes back. Each shot sets stage.focusDist to its distance, so the thing in
// focus sits on the 3D display's glass: Ella during the talk, the glass during the showcase, with the
// floating beans and callouts coming toward the viewer.

import * as THREE from 'three';
import { clamp } from './util.js';
import { C, P } from './bar.js';

export const CAM_MODES = ['auto', 'ella', 'showcase', 'machine', 'gallery', 'wide'];
export const CAM_NAMES = { auto: 'Auto', ella: 'Ella', showcase: 'Showcase', machine: 'Machine', gallery: 'Gallery', wide: 'Wide' };

const SHOTS = {
  ella: { t: [0, 1.3, -0.05], dist: 1.9, yaw: 0, pitch: 0.12 },
  machine: { t: [-0.5, C + 0.22, 0.02], dist: 1.45, yaw: -0.3, pitch: 0.26 },
  'showcase-pour': { t: [0, C + 0.22, 0.08], dist: 1.35, yaw: 0.12, pitch: 0.22 },
  showcase: { t: [0.06, C + 0.3, 0.12], dist: 1.3, yaw: 0.16, pitch: 0.16 },
  gallery: { t: [0.78, C + 0.16, 0.1], dist: 1.3, yaw: 0.12, pitch: 0.24 },
  wide: { t: [0, 1.45, -0.1], dist: 3.9, yaw: 0, pitch: 0.1 },
};

export class CameraRig {
  constructor(show, canvas) {
    this.show = show;
    this.mode = 'auto';
    this.target = new THREE.Vector3(0, 1.3, 0);
    this.yaw = 0; this.pitch = 0.12; this.dist = 1.9;
    this.userT = 99;
    this.pointer = { x: 0, y: 0 };
    this.apply(SHOTS.ella, 1);
    let drag = null;
    const pts = new Map();
    canvas.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    const up = (e) => { pts.delete(e.pointerId); drag = null; };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    addEventListener('pointermove', (e) => { this.pointer.x = (e.clientX / innerWidth) * 2 - 1; this.pointer.y = -(e.clientY / innerHeight) * 2 + 1; });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        const [c, d] = [...pts.values()];
        const d1 = Math.hypot(c[0] - d[0], c[1] - d[1]);
        if (d0 > 0) this.dist = clamp(this.dist * (d0 / d1), 0.7, 5);
        this.userT = 0;
        return;
      }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (!drag) return;
      const dx = e.clientX - drag[0], dy = e.clientY - drag[1];
      drag = [e.clientX, e.clientY];
      this.yaw = clamp(this.yaw - dx * 0.004, -1.2, 1.2);
      this.pitch = clamp(this.pitch + dy * 0.003, -0.15, 1.0);
      this.userT = 0;
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.dist = clamp(this.dist * Math.exp(e.deltaY * 0.001), 0.7, 5);
      this.userT = 0;
    }, { passive: false });
  }

  setMode(m) { this.mode = m; this.userT = 99; }
  cycle() { this.setMode(CAM_MODES[(CAM_MODES.indexOf(this.mode) + 1) % CAM_MODES.length]); return CAM_NAMES[this.mode]; }

  apply(s, k) {
    this.target.x += (s.t[0] - this.target.x) * k;
    this.target.y += (s.t[1] - this.target.y) * k;
    this.target.z += (s.t[2] - this.target.z) * k;
    this.dist += (s.dist - this.dist) * k;
    this.yaw += (s.yaw - this.yaw) * k;
    this.pitch += (s.pitch - this.pitch) * k;
  }

  update(dt) {
    this.userT += dt;
    const name = this.mode === 'auto' ? this.show.shot : this.mode;
    const s = SHOTS[name] || SHOTS.ella;
    // after a drag the user keeps control: 10 s in Auto, 30 s in a fixed shot
    const hold = this.userT < (this.mode === 'auto' ? 10 : 30);
    if (!hold) {
      const k = 1 - Math.exp(-1.6 * dt);
      // the Ella shot drifts with her along the rail
      const ss = name === 'ella' ? { ...s, t: [this.show.ella.x * 0.5, s.t[1], s.t[2]] } : s;
      this.apply(ss, k);
    }
    const cam = this.show.stage.cam, p = this.target;
    const sway = this.mode === 'auto' && !hold ? Math.sin(this.show.clock * 0.13) * 0.05 : 0;
    const yaw = this.yaw + sway;
    cam.position.set(p.x + Math.sin(yaw) * Math.cos(this.pitch) * this.dist, p.y + Math.sin(this.pitch) * this.dist, p.z + Math.cos(yaw) * Math.cos(this.pitch) * this.dist);
    cam.lookAt(p);
    this.show.stage.focusDist = this.dist;

    // where Ella looks when she looks "at you"
    const st = this.show.stage, v = this.show.ella.viewer;
    if (st.woven && st.eyes) {
      const a = st.eyes[0].camera.getWorldPosition(new THREE.Vector3()), b = st.eyes[1].camera.getWorldPosition(new THREE.Vector3());
      v.copy(a).add(b).multiplyScalar(0.5);
    } else {
      cam.updateMatrixWorld();
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), upv = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      v.copy(cam.position).addScaledVector(right, this.pointer.x * 0.7).addScaledVector(upv, this.pointer.y * 0.45);
    }
    void P;
  }
}
