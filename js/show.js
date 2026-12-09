// The director: owns the scene and turns an order into a timeline of actions for Ella. Each action
// has a stage label (the chips at the bottom), a duration, and begin / tick(k) / end hooks that set
// Ella's targets, move props, fill glass layers and fire sounds. No timers or promises, so
// simulate(sec) fast-forwards deterministically (tests, ?skip=).
//
// A drink's `process` lists its stages (cup, grind, shot, steam, pour, water, serve); the builders
// below expand each into actions. Serving ends on the showcase: the glass spins on the turntable with
// 3D callouts for every layer while Ella explains the drink. The gallery tour (G) walks the riser of
// finished drinks instead of brewing.

import * as THREE from 'three';
import { buildBar, C, P, PF_YAW, ELLA_Z, STATION_X, GALLERY_X, GALLERY_Z } from './bar.js';
import { Ella } from './ella.js';
import { Glass } from './glass.js';
import { DRINKS, DRINK_IDS } from './drinks.js';
import { Portafilter, Pitcher, Kettle, Stream, Steam, Beans, Labels } from './props.js';
import { clamp, smooth } from './util.js';
import { loadModel, fit, dress } from './assets.js';
import { Physics } from './physics.js';
import { EllaSkin } from './ellaskin.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lineDur = (t) => 0.9 + t.length * 0.062;
const seg = (k, a, b) => clamp((k - a) / (b - a), 0, 1);

export const STAGE_NAMES = { clear: 'Clear', greet: 'Hello', cup: 'Glass', grind: 'Grind & tamp', shot: 'Extract', steam: 'Steam milk', pour: 'Pour', water: 'Hot water', serve: 'Serve', show: 'Showcase', tour: 'Gallery tour' };

export class Show {
  constructor(stage, audio, voice, opts = {}) {
    this.stage = stage;
    this.scene = stage.scene;
    this.audio = audio;
    this.voice = voice;
    this.opts = opts;
    this.hud = opts.hud || null;
    this.clock = 0;
    this.timeScale = 1;
    this.paused = false;
    this.auto = !!opts.auto;
    this.idleT = 0;
    this.shot = 'ella';
    this.queue = [];
    this.job = null;
    this.served = 0;

    this.bar = buildBar(stage, opts.quality);
    this.ella = new Ella(this.scene);
    this.pf = new Portafilter(this.scene);
    this.pf.group.position.copy(P.groupHead);
    this.pf.group.rotation.y = PF_YAW;
    this.ella.obstacles = this.bar.obstacles;
    this.pitcher = new Pitcher(this.scene);
    this.pitcher.group.position.copy(P.pitcherHome);
    this.kettle = new Kettle(this.scene);
    this.kettle.group.position.copy(P.kettleHome);
    this.kettle.group.rotation.y = 0.0;
    this.tamper = { group: this.bar.tamper, grip: V(0, 0.07, 0), home: this.bar.tamper.position.clone() };
    this.ella.restProps = [this.kettle, this.pitcher];
    this.phys = this.buildPhysics();
    this.streams = [new Stream(this.scene, 0x3a1a0a, 0.0022), new Stream(this.scene, 0x3a1a0a, 0.0022)];
    this.pourStream = new Stream(this.scene, 0xf1e8dc, 0.004);
    this.grounds = new Stream(this.scene, 0x4a2410, 0.006);
    this.steam = new Steam(this.scene);
    this.beans = opts.beans === false ? null : new Beans(this.scene, opts.quality === 'low' ? 18 : 30);
    this.labels = new Labels(this.scene);
    // gallery: one finished glass of each drink on the riser
    this.gallery = DRINK_IDS.map((id, i) => {
      const g = new Glass(DRINKS[id], { full: true });
      g.group.position.set(GALLERY_X[i], this.bar.galleryH(i) + this.baseOffset(g), GALLERY_Z);
      g.home = g.group.position.clone();
      g.lift = 0;
      this.phys.body(g, 'gallery' + i, this.glassBody(g));
      this.scene.add(g.group);
      return g;
    });
    this.glass = null; // the glass being made / showcased
    this.models = {};
    this.errLog = {}; // action → worst palm-to-target miss (m), for tests
    this.physLog = {}; // prop overlaps / unsupported props (m), for tests
    this.penLog = {}; // action → worst arm depth inside an obstacle (m), with ella.measure on
    if (opts.assets !== false) this.ready = this.loadAssets(opts.assetList);
    // the room environment is a bright studio: scale its reflections down once for every material in the scene
    const seen = new Set();
    this.scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); m.envMapIntensity = (m.envMapIntensity ?? 1) * this.bar.envIntensity; }
    });
  }

  /**
   * Swap in the Tripo models (see js/assets.js). Each replaces a procedural stand-in at the same
   * spot and size, so the choreography's station points still line up; missing files are skipped.
   */
  async loadAssets(only) {
    const names = ['ella', 'machine', 'grinder', 'kettle', 'drone', 'plant', 'sack', 'croissants'].filter((n) => !only || only.includes(n));
    const got = Object.fromEntries((await Promise.all(names.map(loadModel))).map((m, i) => [names[i], m]));
    const env = this.bar.envIntensity, B = this.bar;
    if (got.ella) {
      dress(got.ella, env);
      const skin = new EllaSkin(this.ella, got.ella);
      if (this.ella.useSkin(skin)) this.models.ella = skin;
      else got.ella.parent?.remove(got.ella);
    }
    if (got.machine) {
      const m = got.machine;
      m.rotation.y = -Math.PI / 2; // the model faces +x; placed in the machine's build frame (facing +z)
      fit(m, { h: 0.46 });
      m.scale.x *= 0.6; // squash its depth so it clears Ella's rail
      m.position.set(-0.5, C, 0.03);
      for (const c of B.machine.children) c.visible = c === B.wand || B.buttons.includes(c);
      // a dark plate behind the group head hides the hole left where the baked portafilter was cut out
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.17), new THREE.MeshStandardMaterial({ color: 0x2a2624, metalness: 0.6, roughness: 0.35 }));
      plate.position.set(-0.5, C + 0.28, 0.045);
      B.machine.add(dress(m, env), plate);
      this.models.machine = m;
    }
    if (got.grinder) {
      const m = got.grinder;
      m.rotation.y = -Math.PI / 2;
      fit(m, { h: 0.47 });
      m.position.set(-1.02, C, -0.01); // grinder build frame (the pivot turns it to face Ella)
      for (const c of B.grinder.children) c.visible = false;
      B.grinder.add(dress(m, env));
      this.models.grinder = m;
    }
    if (got.kettle) {
      const m = got.kettle, k = this.kettle;
      m.rotation.y = -Math.PI / 2; // spout toward -x, handle toward +x (Ella's right hand)
      for (const c of k.group.children) c.visible = false;
      k.group.add(m);
      fit(m, { w: 0.25 });
      k.group.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(m).translate(k.group.position.clone().negate());
      m.position.x -= (b.min.x + b.max.x) / 2 + 0.02;
      const h = b.max.y - b.min.y, w = b.max.x - b.min.x;
      k.spout.set(-w / 2 - 0.02 + 0.006, h * 0.72, 0);
      k.grip.set(w / 2 - 0.02 - 0.02, h * 0.55, 0);
      dress(m, env);
      this.models.kettle = m;
    }
    if (got.drone) {
      const m = got.drone;
      fit(m, { w: 0.8 });
      this.droneHome = V(-0.1, 2.32, -0.72);
      m.position.copy(this.droneHome);
      this.scene.add(dress(m, env));
      this.models.drone = m;
    }
    if (got.plant) {
      const a = got.plant;
      fit(a, { h: 1.25 }); a.position.set(-2.45, 0, -0.85);
      const b = a.clone(); b.scale.multiplyScalar(0.85); b.position.set(2.55, 0, -0.8); b.rotation.y = 2.2;
      this.scene.add(dress(a, env), dress(b, 1));
    }
    if (got.sack) {
      const a = got.sack;
      fit(a, { h: 0.6 }); a.position.set(-1.85, 0, -0.45); a.rotation.y = 0.6;
      const b = a.clone(); b.scale.multiplyScalar(0.8); b.position.set(-2.1, 0, 0.1); b.rotation.y = -0.9;
      this.scene.add(dress(a, env), dress(b, 1));
    }
    if (got.croissants) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.014, 40), new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.25 }));
      plate.position.set(-1.27, C + 0.007, 0.3); plate.castShadow = plate.receiveShadow = true;
      const m = got.croissants;
      fit(m, { w: 0.22 }); m.position.set(-1.27, C + 0.014, 0.3); m.rotation.y = 0.4;
      this.scene.add(plate, dress(m, env));
    }
    console.info('[ella] models', Object.keys(got).filter((k) => got[k]).join(', '));
    return Object.keys(got).filter((k) => got[k]);
  }

  /**
   * Move a held item between stations the way a person does: pull it in to her side (beside the hip,
   * clear of her body and of the machine behind the counter), walk with it there, then reach out to
   * `to`. k runs 0..1.
   */
  carry(hand, k, walkX, to) {
    const E = this.ella, s = E.hands[hand].s;
    const close = E.root.localToWorld(V(s * 0.3, C + 0.28, 0.07)); // beside her hip, in her own frame
    E.faceAt = k > 0.7 ? { p: to.clone().add(E.hands[hand].offset), s } : { p: E.root.localToWorld(V(s * 0.15, 0, 0.6)), s }; // walk facing front
    if (k < 0.25) E.reach(hand, this.carryFrom.clone().lerp(close, smooth(k / 0.25)), { rate: 12 });
    else if (k < 0.7) { E.tx = walkX; E.reach(hand, close, { rate: 12 }); }
    else E.reach(hand, close.lerp(to, smooth(seg(k, 0.7, 1))), { rate: 12 });
  }

  /**
   * The bar as physics sees it (js/physics.js): solid boxes props must not pass through, flat
   * surfaces they can stand on, and a cylinder for every prop.
   */
  buildPhysics() {
    const ph = new Physics(), B = this.bar;
    for (const [obj, c, h] of B.obstacles) ph.box(obj === B.machine ? 'machine' : 'grinder', obj, c, h);
    ph.box('counter', null, V(0, C - 0.02, 0.2), V(1.49, 0.02, 0.33));
    ph.box('rack', null, V(P.rack.x, C + 0.011, P.rack.z), V(0.13, 0.011, 0.1));
    ph.box('turntable', B.turntable, V(0, -0.008, 0), V(0.1, 0.008, 0.1));
    ph.box('pastry plate', null, V(-1.27, C + 0.007, 0.3), V(0.13, 0.007, 0.13));
    GALLERY_X.forEach((x, i) => ph.box('riser', null, V(x, (C + B.galleryH(i)) / 2, GALLERY_Z), V(0.065, (B.galleryH(i) - C) / 2, 0.08)));
    ph.rect('counter', C, 0, 0.2, 1.49, 0.33);
    ph.disc('drip tray', P.drip.y, P.drip.x, P.drip.z, 0.075);
    ph.rect('rack', C + 0.022, P.rack.x, P.rack.z, 0.13, 0.1);
    ph.disc('turntable', () => B.turntable.position.y, P.turntable.x, P.turntable.z, 0.1);
    ph.rect('tamping mat', C + 0.012, P.tamperHome.x, P.tamperHome.z, 0.06, 0.06);
    ph.disc('pastry plate', C + 0.014, -1.27, 0.3, 0.13);
    GALLERY_X.forEach((x, i) => ph.rect('riser', B.galleryH(i), x, GALLERY_Z, 0.065, 0.08));
    ph.body(this.pitcher, 'pitcher', { r: 0.045, h: 0.125 });
    ph.body(this.kettle, 'kettle', { r: 0.065, h: 0.13 });
    ph.body(this.tamper, 'tamper', { r: 0.029, h: 0.09, bottom: 0.006 });
    ph.body(this.pf, 'portafilter', { r: 0.037, h: 0.045, bottom: 0.03 });
    ph.onLand = (prop, v) => { if (v > 0.05) this.audio?.thunk(); };
    return ph;
  }

  glassBody(g) {
    const r = Math.max(...g.v.profile.map((q) => q[1])) + 0.003;
    return { r, h: g.v.H, bottom: this.baseOffset(g) };
  }

  /**
   * Setting something down: the hand target that holds `prop` 4 mm above `goal` (where its origin
   * rests), so that on release it drops onto the surface rather than snapping there.
   */
  setDown(hand, goal) { return goal.clone().add(V(0, 0.004, 0)).sub(this.ella.hands[hand].offset); }
  /** True once a held prop hangs over its resting spot (within 6 mm), ready to let go. */
  over(prop, goal) { const p = prop.group.position; return Math.hypot(p.x - goal.x, p.z - goal.z) < 0.006 && Math.abs(p.y - goal.y - 0.004) < 0.008; }
  /** Let go of `prop` from `hand`: it falls onto whatever is under it. */
  letGo(hand, prop) { this.ella.release(hand); this.phys.drop(prop); }

  dripGoal() { return P.drip.clone().add(V(0, this.baseOffset(this.glass), 0)); }
  ttGoal() { return P.turntable.clone().add(V(0, this.baseOffset(this.glass), 0)); }

  /**
   * Test log (show.physLog): anything a prop is inside, deeper than 4 mm, and any prop at rest that
   * floats, sinks or overhangs its support. Keyed by drink:action:prop:what.
   */
  physCheck() {
    const E = this.ella, ph = this.phys, a = this.job?.actions[this.job.i];
    if (a?.name === 'hatch') return; // the turntable carries the old glass down through its hole
    const held = (p) => E.hands.L.held === p || E.hands.R.held === p;
    const log = (key, v) => { this.physLog[key] = Math.max(this.physLog[key] || 0, +v.toFixed(3)); };
    const at = `${this.job?.drink || this.job?.kind || 'idle'}:${a?.name}`;
    for (const [prop, b] of ph.bodies) {
      if (b.falling || prop.lift > 0.001) continue;
      const o = ph.overlap(prop, (other) => held(other) && held(prop));
      // the portafilter's basket belongs inside the group head throat and the grinder fork
      const pp = prop.group.position;
      const seated = prop === this.pf && ((o.what === 'machine' && Math.hypot(pp.x - P.groupHead.x, pp.z - P.groupHead.z) < 0.02 && pp.y > P.groupHead.y - 0.02)
        || (o.what === 'grinder' && Math.hypot(pp.x - P.chute.x, pp.z - P.chute.z) < 0.012));
      if (o.depth > 0.004 && !seated) log(`${at}:${b.name}:${o.what}`, o.depth);
      if (held(prop) || prop === this.pf) continue;
      const p = prop.group.position, s = ph.supportAt(prop, p.x, p.z);
      const gap = p.y - b.bottom - s.top;
      if (Math.abs(gap) > 0.003) log(`${at}:${b.name}:${gap > 0 ? 'floating' : 'sunk'}`, Math.abs(gap));
      if (!s.stable) log(`${at}:${b.name}:off ${s.name}`, 1);
    }
  }

  /** A glass's origin is its inside floor: lift it by its base thickness (and saucer). */
  baseOffset(g) { return g.v.base + (g.v.saucer ? 0.006 : 0); }

  // ── public ───────────────────────────────────────────────────────────────────────────────────
  order(id) {
    if (!DRINKS[id]) return;
    if (this.job && this.job.kind === 'tour') this.job = null;
    this.queue.push(id);
    this.hud?.queue(this.queue, this.job);
    if (!this.job) this.next();
    else this.hud?.toast(`☕ ${DRINKS[id].name} queued`);
  }

  tour() {
    this.queue.length = 0;
    if (this.job?.kind === 'make') { this.hud?.toast('Ella will start the tour after this drink'); this.queue.push('tour'); return; }
    this.startJob('tour', null, this.buildTour());
  }

  wave() {
    if (this.job) { this.speak('Hi there! One moment, I am busy brewing.', 'wink'); return; }
    this.startJob('wave', null, this.buildWave());
  }

  speak(text, mood) {
    this.ella.say(text, mood);
    this.voice?.speak(text);
    this.hud?.subtitle(text);
  }

  status() {
    const a = this.job?.actions[this.job.i];
    return {
      job: this.job ? `${this.job.kind}${this.job.drink ? ':' + this.job.drink : ''}` : 'idle',
      stage: a?.stage || null,
      action: a?.name || null,
      queue: [...this.queue],
      served: this.served,
      maxErr: this.maxErr || null,
      glass: this.glass ? { drink: this.glass.drink.name, fill: +this.glass.totalFrac.toFixed(3), art: +this.glass.artK.toFixed(2), on: this.glassOn() } : null,
      ella: { x: +this.ella.x.toFixed(3), mood: this.ella.mood, L: this.ella.hands.L.held ? this.propName(this.ella.hands.L.held) : null, R: this.ella.hands.R.held ? this.propName(this.ella.hands.R.held) : null },
    };
  }

  propName(p) { return p === this.pf ? 'portafilter' : p === this.pitcher ? 'pitcher' : p === this.kettle ? 'kettle' : p === this.tamper ? 'tamper' : p === this.glass ? 'glass' : '?'; }
  glassOn() {
    const p = this.glass.group.position;
    if (this.ella.hands.L.held === this.glass || this.ella.hands.R.held === this.glass) return 'hand';
    if (p.distanceTo(P.drip) < 0.06) return 'machine';
    if (Math.hypot(p.x - P.turntable.x, p.z - P.turntable.z) < 0.05) return 'turntable';
    return 'counter';
  }

  simulate(sec) {
    const n = Math.ceil(sec * 30);
    for (let i = 0; i < n; i++) this.tick(1 / 30);
    return this.status();
  }

  // ── per frame ────────────────────────────────────────────────────────────────────────────────
  update(dt) {
    if (this.paused) return;
    const sdt = dt * this.timeScale;
    const n = Math.max(1, Math.ceil(sdt / (1 / 45)));
    for (let i = 0; i < n; i++) this.tick(sdt / n);
    this.audio?.update(this.ella.speed, 1);
  }

  tick(dt) {
    this.clock += dt;
    const job = this.job;
    if (job) {
      let a = job.actions[job.i];
      if (!a.started) { a.started = true; a.t = 0; a.begin?.(); this.hud?.stages(job); }
      a.t += dt;
      a.tick?.(Math.min(1, a.t / a.dur), dt);
      if (a.t >= a.dur && (!a.until || a.until() || a.t >= a.dur + 2)) {
        if (a.until && !a.until()) this.placeMiss = { at: `${job.drink}:${a.name}`, t: +a.t.toFixed(2) };
        a.end?.();
        job.i++;
        if (job.i >= job.actions.length) { this.finishJob(); }
        else this.hud?.stages(job);
      }
    } else {
      this.idleT += dt;
      if (this.idleT > 9 && this.labels.target) this.labels.hide();
      if (this.queue.length) this.next();
      else if (this.auto && this.idleT > 5) this.order(DRINK_IDS[this.served % DRINK_IDS.length]);
      else if (this.idleT > 14 && Math.floor(this.idleT) % 20 === 14 && !this.idleWaved) { this.idleWaved = true; this.startJob('wave', null, this.buildWave(true)); }
    }
    // the showcased glass spins with the turntable; finished hot drinks steam
    const tt = this.bar.turntable;
    tt.rotation.y += dt * 0.6;
    if (this.glass && this.glassOn() === 'turntable') {
      this.glass.group.rotation.y = tt.rotation.y;
      if (this.glass.totalFrac > 0.3 && Math.random() < dt * 6) this.steam.emit(this.glass.surfaceWorld(V(0, 0, 0)), { size: 0.02, up: 0.08, life: 2.2 });
    }
    for (const g of this.gallery) {
      g.lift += ((g.liftTarget || 0) - g.lift) * Math.min(1, dt * 4);
      g.group.position.y = g.home.y + g.lift;
      if (g.liftTarget) g.group.rotation.y += dt * 0.8; else g.group.rotation.y *= 1 - Math.min(1, dt * 2);
    }
    this.ella.update(dt);
    this.phys.step(dt);
    this.physCheck();
    const dr = this.models.drone;
    if (dr) {
      dr.position.set(this.droneHome.x + Math.sin(this.clock * 0.31) * 0.12, this.droneHome.y + Math.sin(this.clock * 1.3) * 0.025, this.droneHome.z + Math.sin(this.clock * 0.23) * 0.05);
      dr.rotation.set(Math.sin(this.clock * 1.1) * 0.02, Math.sin(this.clock * 0.17) * 0.5, Math.sin(this.clock * 0.9) * 0.025);
    }
    for (const k of ['L', 'R']) {
      const h = this.ella.hands[k];
      if (h.target && h.err > (this.maxErr?.v || 0.02)) this.maxErr = { v: +h.err.toFixed(3), hand: k, at: this.job?.actions[this.job.i]?.name };
      if (h.pen > 0.01) {
        const at = `${this.job?.drink || this.job?.kind || 'idle'}:${this.job?.actions[this.job.i]?.name}:${k}:${h.penWhat}`;
        this.penLog[at] = Math.max(this.penLog[at] || 0, +h.pen.toFixed(3));
      }
      if (h.target && h.err > 0.025 && Math.abs(this.ella.x - this.ella.tx) < 0.04 && (h.held || this.job?.kind === 'make')) {
        const at = `${this.job?.drink || this.job?.kind}:${this.job?.actions[this.job.i]?.name}:${k}`;
        this.errLog[at] = Math.max(this.errLog[at] || 0, +h.err.toFixed(3));
      }
    }
    this.steam.update(dt);
    this.beans?.update(dt);
    this.labels.update(dt);
    // standing-by glow on the hatch
    this.bar.hatch.material.emissiveIntensity = 1.6 + Math.sin(this.clock * 2) * 0.8;
  }

  next() {
    const id = this.queue.shift();
    this.hud?.queue(this.queue, null);
    if (id === 'tour') { this.startJob('tour', null, this.buildTour()); return; }
    this.startJob('make', id, this.buildMake(id));
  }

  startJob(kind, drink, actions) {
    this.job = { kind, drink, actions, i: 0 };
    this.idleT = 0;
    this.idleWaved = false;
    this.hud?.stages(this.job);
    this.hud?.queue(this.queue, this.job);
  }

  finishJob() {
    const j = this.job;
    this.job = null;
    this.idleT = 0;
    if (j.kind === 'make') this.served++;
    this.shot = 'ella';
    this.ella.lookTarget = null;
    this.hud?.stages(null);
    this.hud?.queue(this.queue, null);
  }

  // ── action builders ──────────────────────────────────────────────────────────────────────────
  buildWave(idle = false) {
    const E = this.ella;
    const lines = idle ? ['Hi! I am Ella. Pick a drink and I will make it for you, or press G for a tour of my menu.', 'Psst! Try a flat white. Or ask me for the gallery tour!'] : ['Hello! I am Ella, your robot barista.'];
    const line = lines[Math.floor(this.clock) % lines.length];
    return [{
      stage: 'greet', name: 'wave', dur: Math.max(2.6, lineDur(line)),
      begin: () => { E.tx = 0; E.lookTarget = null; this.speak(line, 'happy'); },
      tick: (k) => {
        const w = Math.sin(k * Math.PI * 7) * 0.07 * Math.sin(k * Math.PI);
        E.reach('R', E.toWorld(V(0.3 + w, 0.62, 0.12), V()), { curl: 0.05, palm: V(0, 0, 1), rate: 9 });
        if (k > 0.85) E.reach('R', null, { curl: 0.25 });
      },
      end: () => E.reach('R', null),
    }];
  }

  buildMake(id) {
    const d = DRINKS[id];
    const E = this.ella, acts = [];
    const add = (stage, name, dur, o) => acts.push({ stage, name, dur, ...o });

    // clear the last showcased glass down the hatch
    add('clear', 'hatch', 1.4, {
      begin: () => { this.labels.hide(); this.hud?.card(null); E.tx = 0; E.lookTarget = null; this.shot = 'ella'; },
      tick: (k) => {
        const tt = this.bar.turntable;
        const dy = k < 0.5 ? -smooth(k * 2) * 0.14 : -0.14 * (1 - smooth((k - 0.5) * 2));
        tt.position.y = P.turntable.y + dy;
        if (this.glass && k < 0.5) this.glass.group.position.y = P.turntable.y + dy + this.baseOffset(this.glass);
        if (k >= 0.5 && this.glass) { this.phys.remove(this.glass); this.glass.dispose(); this.glass = null; }
      },
      end: () => { this.bar.turntable.position.y = P.turntable.y; },
    });
    add('greet', 'hello', 2.6, {
      begin: () => { this.speak(this.greeting(d), 'happy'); },
      tick: (k) => E.reach('R', k < 0.7 ? E.toWorld(V(0.24 + Math.sin(k * 30) * 0.03, 0.5, 0.2), V()) : null, { curl: 0.1, palm: V(0, 0, 1) }),
    });

    for (const st of d.process) {
      if (st === 'cup') this.addCup(add, d);
      else if (st === 'grind') this.addGrind(add, d);
      else if (st === 'shot') this.addShot(add, d);
      else if (st === 'steam') this.addSteam(add, d);
      else if (st === 'pour' || st === 'water') this.addPour(add, d, st);
      else if (st === 'serve') this.addServe(add, d);
    }
    return acts;
  }

  greeting(d) {
    const g = [`One ${d.name}, coming right up!`, `A ${d.name}? Great choice!`, `Ooh, a ${d.name}. Let me show you how I make it.`];
    return g[this.served % g.length];
  }

  /**
   * Where a hand holds the glass: on the side that faces that hand's shoulder (where Ella will stand,
   * E.tx on her rail), so the fingers never go round the far side or into the machine.
   */
  glassGrip(hand) {
    const g = this.glass, E = this.ella, s = E.hands[hand].s;
    const sx = E.tx + s * 0.16 * Math.cos(E.yaw), sz = ELLA_Z - s * 0.16 * Math.sin(E.yaw);
    const gp = g.group.position;
    const d = V(sx - gp.x, 0, sz - gp.z).normalize().multiplyScalar(g.radius + 0.03);
    return V(d.x, g.height * 0.45, d.z);
  }

  addCup(add, d) {
    const E = this.ella;
    add('cup', 'fetch glass', 1.5, {
      begin: () => {
        const g = (this.glass = new Glass(d));
        g.group.position.copy(P.rack); g.group.position.y += this.baseOffset(g);
        this.scene.add(g.group);
        this.phys.body(g, 'glass', this.glassBody(g));
        g.grip = this.glassGrip('R');
        E.tx = STATION_X.rack; E.lookTarget = P.rack.clone();
        E.reach('R', this.ella.gripTarget(g, g.group.position), { curl: 0.3 });
        this.shot = 'ella';
      },
      end: () => { E.grab('R', this.glass); this.audio?.click(); },
    });
    add('cup', 'place glass', 1.7, {
      begin: () => {
        E.tx = STATION_X.machine; E.lookTarget = P.drip.clone();
        // the hand keeps its grab offset: aim it where the glass origin minus that offset lands
        E.reach('R', this.setDown('R', this.dripGoal()), { rate: 6 });
        this.shot = 'machine';
      },
      until: () => this.over(this.glass, this.dripGoal()),
      end: () => this.letGo('R', this.glass),
    });
  }

  addGrind(add) {
    const E = this.ella, pf = this.pf;
    add('grind', 'unlock portafilter', 1.2, {
      begin: () => { E.tx = STATION_X.machine; E.lookTarget = P.groupHead.clone(); E.reach('R', E.gripTarget(pf, pf.group.position), { curl: 0.3 }); this.shot = 'machine'; },
      end: () => { E.grab('R', pf); this.audio?.click(); },
    });
    add('grind', 'remove', 1.2, {
      // twist to unlock, drop 1.5 cm out of the group head, then slide straight out toward Ella: level,
      // so it clears the rim of a tall glass already waiting under the spouts
      tick: (k) => {
        pf.group.rotation.y = PF_YAW - 0.4 * smooth(seg(k, 0, 0.3));
        const down = 0.015 * smooth(seg(k, 0.35, 0.5)), out = 0.12 * smooth(seg(k, 0.55, 1));
        // a firm wrist while twisting: the basket turns in place in the group head, only the handle swings
        E.reach('R', P.groupHead.clone().add(V(out, -down, 0)).sub(E.hands.R.offset), { rate: k < 0.35 ? 30 : 10 });
      },
    });
    add('grind', 'to grinder', 2.6, {
      // around the machine's back corner, not through it: pull the portafilter in, carry it along
      // behind the machine, then out under the grinder chute
      begin: () => { E.lookTarget = P.chute.clone(); this.carryFrom = E.hands.R.pos.clone(); },
      tick: (k) => { pf.group.rotation.y = PF_YAW - 0.4 * (1 - smooth(k)); this.carry('R', k, STATION_X.grinder, P.chute.clone().sub(E.hands.R.offset)); },
    });
    add('grind', 'grind', 2.4, {
      begin: () => { this.audio?.grind(2.3); E.mood = 'focus'; this.speak(['Fresh grind, eighteen grams.', 'I grind right before brewing, so the aroma stays in.', 'Fine grind, like table salt.'][this.served % 3], 'focus'); },
      tick: (k) => {
        pf.setDose(smooth(k));
        const from = V(P.chute.x, C + 0.205, P.chute.z), to = V(P.chute.x, pf.group.position.y - 0.012 + pf.doseK * 0.022, pf.group.position.z);
        this.grounds.set(from, to, k < 0.92, 1);
        this.bar.grinderHead.position.x = -1.02 + Math.sin(this.clock * 90) * 0.0008;
      },
      end: () => { this.grounds.off(); this.bar.grinderHead.position.x = -1.02; },
    });
    add('grind', 'tamp', 2.4, {
      begin: () => { E.reach('R', P.tamp.clone().sub(E.hands.R.offset), { rate: 6 }); E.lookTarget = P.tamp.clone(); E.reach('L', E.gripTarget(this.tamper, this.tamper.home), { curl: 0.3 }); },
      tick: (k) => {
        const T = this.tamper;
        if (k > 0.25 && E.hands.L.held !== T) { E.grab('L', T); this.audio?.click(); }
        if (k > 0.25 && k < 0.85) {
          const p = pf.group.position;
          const press = k > 0.45 && k < 0.75 ? Math.abs(Math.sin(seg(k, 0.45, 0.75) * Math.PI * 2)) * 0.03 : 0.03;
          E.reach('L', V(p.x, p.y + 0.01 + press, p.z).add(T.grip), { rate: 10, curl: 0.9 });
          if (press < 0.004 && !this.tampSound) { this.tampSound = true; this.audio?.thunk(); }
          if (press > 0.01) this.tampSound = false;
        }
        if (k >= 0.85) E.reach('L', this.setDown('L', T.home), { rate: 9 });
      },
      until: () => this.over(this.tamper, this.tamper.home),
      end: () => { this.letGo('L', this.tamper); E.reach('L', null); },
    });
    add('grind', 'lock in', 3.2, {
      begin: () => { E.lookTarget = P.groupHead.clone(); this.carryFrom = E.hands.R.pos.clone(); },
      tick: (k) => {
        // the reverse of 'remove': arrive level with the group head 12 cm out, slide in, lift into the lock
        const out = P.groupHead.clone().add(V(0.12, -0.015, 0)), under = P.groupHead.clone().add(V(0, -0.015, 0));
        if (k < 0.6) this.carry('R', k / 0.6, STATION_X.machine, out.clone().sub(E.hands.R.offset));
        else if (k < 0.8) E.reach('R', out.lerp(under, smooth(seg(k, 0.6, 0.8))).sub(E.hands.R.offset), { rate: 12 });
        else E.reach('R', under.lerp(P.groupHead, smooth(seg(k, 0.8, 0.9))).sub(E.hands.R.offset), { rate: 30 });
        pf.group.rotation.y = PF_YAW - (k > 0.8 ? 0.4 * (1 - smooth(seg(k, 0.8, 1))) : 0.4 * smooth(seg(k, 0.6, 0.8)));
      },
      until: () => pf.group.position.distanceTo(P.groupHead) < 0.008,
      // the bayonet lock seats it in the group head: it hangs there, so no gravity
      end: () => { E.release('R'); pf.group.position.copy(P.groupHead); pf.group.rotation.y = PF_YAW; this.phys.fix(pf); this.audio?.thunk(); E.reach('R', null); },
    });
  }

  addShot(add, d) {
    const E = this.ella, pf = this.pf;
    const line = d.vessel === 'demi' ? 'Nine bars of pressure. Here it comes!' : d.short === 'Flat White' ? 'Ristretto shots: a shorter, sweeter pull.' : d.short === 'Latte' ? 'Now the shot goes right through the milk. Watch the layers!' : 'Pulling a double shot.';
    add('shot', 'press brew', 1.0, {
      begin: () => { E.tx = STATION_X.machine; E.lookTarget = P.button.clone(); E.reach('L', P.button.clone().add(V(0.035, 0, 0)), { curl: 0.7, palm: V(0, -1, 0) }); this.shot = 'machine'; },
      end: () => { this.audio?.click(); this.bar.buttons[0].material.emissiveIntensity = 4; E.reach('L', null); },
    });
    const dur = d.vessel === 'demi' ? 5.5 : 4.5;
    add('shot', 'extract', dur, {
      begin: () => { this.audio?.pump(dur); E.lookTarget = P.drip.clone().add(V(0, 0.05, 0)); this.speak(line, 'focus'); },
      tick: (k, dt) => {
        this.bar.setGauge(k < 0.15 ? smooth(k / 0.15) * 9 : k > 0.95 ? 9 * (1 - seg(k, 0.95, 1)) : 9 + Math.sin(this.clock * 7) * 0.15);
        const s = d.shot, n = s.length;
        const fk = smooth(seg(k, 0.12, 0.95));
        s.forEach(([id, upto], i) => this.glass.fill(id, Math.max(this.glass.layer(id).frac / (this.glass.layer(id).def.frac || 1), seg(fk * n, i, i + 1) * upto)));
        const surf = this.glass.surfaceWorld(V());
        const flow = k > 0.12 && k < 0.95 ? (k < 0.2 ? seg(k, 0.12, 0.2) : 1) : 0;
        this.streams.forEach((st, i) => st.set(pf.group.localToWorld(pf.spouts[i].clone()), V(surf.x + (i ? 0.003 : -0.003), surf.y, surf.z), flow > 0, flow * (k > 0.8 ? 0.6 : 1)));
        if (Math.random() < dt * 8) this.steam.emit(surf, { size: 0.012, up: 0.06 });
        if (d.top === 'dot') this.glass.setArt(smooth(seg(k, 0.55, 0.95)));
        if (d.vessel === 'demi' && k > 0.55 && E.mood !== 'wow') E.mood = 'wow';
      },
      end: () => { this.streams.forEach((s) => s.off()); this.bar.setGauge(0); this.bar.buttons[0].material.emissiveIntensity = 1.5; E.mood = 'happy'; },
    });
  }

  addSteam(add, d) {
    const E = this.ella, pt = this.pitcher;
    const foamy = d.foamy ?? 0.5;
    add('steam', 'pitcher', 1.3, {
      begin: () => { E.tx = STATION_X.wand; E.lookTarget = P.pitcherHome.clone(); pt.level = 0.45; pt.foam = 0; pt.refresh(); E.reach('R', E.gripTarget(pt, pt.group.position), { curl: 0.3 }); this.shot = 'machine'; },
      end: () => { E.grab('R', pt); this.audio?.click(); },
    });
    add('steam', 'to wand', 1.3, {
      begin: () => { E.lookTarget = P.wandTip.clone(); },
      tick: (k) => E.reach('R', P.steamPitcher.clone().add(V(0, 0.05 * (1 - smooth(k)), 0)).sub(E.hands.R.offset), { rate: 7 }),
    });
    add('steam', 'steam', 3.8, {
      begin: () => { this.audio?.steam(3.7); this.speak(foamy > 0.6 ? 'Lots of air for a tall, fluffy foam.' : foamy > 0.3 ? 'Steaming to sixty degrees. Silky, not bubbly.' : 'Just a kiss of air: velvety microfoam.', 'focus'); },
      tick: (k, dt) => {
        pt.level = 0.45 + (0.12 + foamy * 0.22) * smooth(k); pt.foam = foamy * smooth(k); pt.refresh();
        const jig = Math.sin(this.clock * 40) * 0.0012;
        E.reach('R', P.steamPitcher.clone().add(V(jig, -0.012 * Math.sin(k * Math.PI), 0)).sub(E.hands.R.offset), { rate: 14 });
        if (Math.random() < dt * 40) this.steam.emit(P.wandTip.clone().add(V(0, 0.07, 0)), { n: 2, spread: 0.03, size: 0.025, up: 0.25, life: 1.3 });
      },
      end: () => {},
    });
  }

  addPour(add, d, kind) {
    const E = this.ella;
    const tool = kind === 'water' ? this.kettle : this.pitcher;
    const art = kind === 'pour' && !['crema', 'crema-light', 'dot'].includes(d.top);
    const backToMachine = d.process.indexOf('shot') > d.process.indexOf(kind);
    const line = kind === 'water' ? 'Hot water, about ninety degrees, over the shot.' : d.top === 'dot' ? 'Milk goes in first, for the layers.' : 'Now the fun part. Latte art!';
    add(kind === 'water' ? 'water' : 'pour', 'take glass', 1.4, {
      begin: () => {
        E.tx = -0.3; E.lookTarget = P.drip.clone();
        this.glass.grip = this.glassGrip('L');
        E.reach('L', E.gripTarget(this.glass, this.glass.group.position), { curl: 0.3 });
        // the pitcher is in reach from the machine; the kettle (further right) gets its own step
        if (E.hands.R.held !== tool && tool !== this.kettle) E.reach('R', E.gripTarget(tool, tool.group.position), { curl: 0.3 });
      },
      end: () => { E.grab('L', this.glass); if (E.hands.R.held !== tool && tool !== this.kettle) E.grab('R', tool); this.audio?.click(); },
    });
    if (tool === this.kettle) {
      add('water', 'fetch kettle', 1.5, {
        begin: () => {
          if (E.hands.R.held === tool) return;
          E.tx = STATION_X.center; E.lookTarget = tool.group.position.clone();
          E.reach('L', P.pourGlass.clone().sub(E.hands.L.offset), { rate: 5 });
          E.reach('R', E.gripTarget(tool, tool.group.position), { curl: 0.3 });
        },
        end: () => { if (E.hands.R.held !== tool) E.grab('R', tool); this.audio?.click(); },
      });
    }
    add(kind === 'water' ? 'water' : 'pour', 'to the pour spot', 1.5, {
      begin: () => {
        E.tx = STATION_X.center; E.lookTarget = P.pourGlass.clone().add(V(0, 0.06, 0));
        E.reach('L', P.pourGlass.clone().sub(E.hands.L.offset), { rate: 5 });
        E.reach('R', P.pourTool.clone().sub(E.hands.R.offset), { rate: 5 });
        this.shot = 'showcase-pour';
      },
    });
    const dur = art ? 4.6 : 3.4;
    add(kind === 'water' ? 'water' : 'pour', kind === 'water' ? 'pour water' : 'pour milk', dur, {
      begin: () => { this.audio?.pour(dur * 0.85); this.speak(line, art ? 'happy' : 'focus'); },
      tick: (k, dt) => {
        const tilt = 1.05 * smooth(seg(k, 0, 0.15)) * (1 - smooth(seg(k, 0.9, 1)));
        tool.group.rotation.z = tilt;
        const lower = art ? smooth(seg(k, 0.55, 0.7)) * 0.04 * (1 - seg(k, 0.88, 0.95)) : 0;
        const wig = art && k > 0.62 && k < 0.86 ? Math.sin(this.clock * 22) * 0.006 : 0;
        E.reach('R', P.pourTool.clone().add(V(-lower * 0.6 + wig, -lower, 0)).sub(E.hands.R.offset), { rate: 10 });
        const flow = tilt > 0.6 ? 1 : 0;
        const fk = smooth(seg(k, 0.15, 0.88));
        const p = d.pour, n = p.length;
        p.forEach(([id, upto], i) => this.glass.fill(id, Math.max(this.glass.layer(id).frac / (this.glass.layer(id).def.frac || 1), seg(fk * n, i, i + 1) * upto)));
        if (art) this.glass.setArt(smooth(seg(k, 0.66, 0.9)));
        if (tool === this.pitcher) { this.pitcher.level = Math.max(0.05, 0.75 - fk * 0.65); this.pitcher.refresh(); }
        const from = tool.group.localToWorld(tool.spout.clone());
        const to = this.glass.surfaceWorld(V());
        this.pourStream.mat.color.set(kind === 'water' ? 0x9a6a46 : 0xf1e8dc);
        this.pourStream.mat.opacity = kind === 'water' ? 0.55 : 0.95;
        this.pourStream.set(from, to, flow > 0 && k < 0.9, 1);
        if (Math.random() < dt * 10) this.steam.emit(to, { size: 0.015, up: 0.08 });
        if (art && k > 0.62 && E.mood !== 'love') E.mood = 'love';
      },
      end: () => { this.pourStream.off(); tool.group.rotation.z = 0; },
    });
    add(kind === 'water' ? 'water' : 'pour', 'put down', 1.5, {
      begin: () => {
        E.tx = backToMachine ? -0.3 : 0;
        E.reach('R', this.setDown('R', tool === this.kettle ? P.kettleHome : P.pitcherHome), { rate: 5 });
        if (backToMachine) { E.reach('L', this.setDown('L', this.dripGoal()), { rate: 5 }); E.lookTarget = P.drip.clone(); }
      },
      until: () => this.over(tool, tool === this.kettle ? P.kettleHome : P.pitcherHome) && (!backToMachine || this.over(this.glass, this.dripGoal())),
      end: () => {
        tool.group.rotation.set(0, 0, 0);
        this.letGo('R', tool);
        E.reach('R', null);
        if (backToMachine) { this.letGo('L', this.glass); E.reach('L', null); }
      },
    });
  }

  addServe(add, d) {
    const E = this.ella;
    let hand = 'R';
    add('serve', 'pick up', 1.3, {
      begin: () => {
        hand = E.hands.L.held === this.glass ? 'L' : E.hands.R.held === this.glass ? 'R' : null;
        if (!hand) {
          hand = 'R';
          this.glass.grip = this.glassGrip('R');
          E.tx = this.glass.group.position.x + 0.05;
          E.lookTarget = this.glass.group.position.clone();
          E.reach('R', E.gripTarget(this.glass, this.glass.group.position), { curl: 0.3 });
        }
      },
      end: () => { if (E.hands[hand].held !== this.glass) E.grab(hand, this.glass); },
    });
    add('serve', 'serve', 1.9, {
      begin: () => {
        E.tx = hand === 'L' ? 0.12 : -0.12; E.tlean = 0.12; E.lookTarget = P.turntable.clone().add(V(0, 0.05, 0));
        E.reach(hand, this.setDown(hand, this.ttGoal()), { rate: 4 });
        this.shot = 'showcase';
      },
      until: () => this.over(this.glass, this.ttGoal()),
      end: () => {
        this.letGo(hand, this.glass);
        E.reach(hand, null); E.tlean = 0; this.audio?.chime();
      },
    });
    const [l1, l2] = d.lines;
    add('show', 'present', lineDur(l1) + 0.4, {
      begin: () => {
        E.tx = 0; E.lookTarget = null;
        this.labels.show(this.glass, 1);
        this.hud?.card(d);
        this.speak(l1, 'happy');
      },
      tick: (k) => {
        E.reach('L', E.toWorld(V(-0.08, 0.16, 0.42), V()), { curl: 0.1, palm: V(0.3, 1, 0.2) });
        if (k > 0.3 && k < 0.6) E.lookTarget = P.turntable.clone().add(V(0, 0.06, 0)); else E.lookTarget = null;
      },
    });
    add('show', 'explain', lineDur(l2) + 0.4, {
      begin: () => { this.speak(l2, d.short === 'Flat White' ? 'wink' : 'love'); E.reach('L', null); },
      tick: (k) => { E.reach('R', k < 0.8 ? E.toWorld(V(0.2, 0.25, 0.3), V()) : null, { curl: 0.15, palm: V(-0.4, 1, 0.3) }); },
    });
    add('show', 'enjoy', 2.6, {
      begin: () => { this.speak(`Enjoy your ${d.short}!`, 'happy'); E.reach('R', null); this.shot = 'ella'; },
      tick: (k) => E.reach('R', k < 0.7 ? E.toWorld(V(0.3 + Math.sin(k * 26) * 0.05, 0.6, 0.12), V()) : null, { curl: 0.05, palm: V(0, 0, 1), rate: 9 }),
    });
  }

  buildTour() {
    const E = this.ella, acts = [];
    const intro = 'Welcome to my menu! Five classics, all built on the same double shot. Let me walk you through them.';
    acts.push({
      stage: 'tour', name: 'intro', dur: lineDur(intro),
      begin: () => { this.labels.hide(); this.hud?.card(null); E.tx = STATION_X.gallery; E.lookTarget = null; this.speak(intro, 'happy'); this.shot = 'gallery'; },
      tick: (k) => E.reach('R', k < 0.6 ? E.toWorld(V(0.45, 0.25, 0.35), V()) : null, { curl: 0.1, palm: V(0, 1, 0.3) }),
    });
    DRINK_IDS.forEach((id, i) => {
      const d = DRINKS[id], g = this.gallery[i];
      const line = `${d.name}. ${d.blurb}`;
      acts.push({
        stage: 'tour', name: d.short, dur: lineDur(line) + 0.6,
        begin: () => {
          for (const o of this.gallery) o.liftTarget = 0;
          g.liftTarget = 0.06;
          this.labels.show(g, 1);
          this.hud?.card(d);
          this.speak(line, i % 2 ? 'happy' : 'love');
          const L = this.bar.galleryLight; L.intensity = 12; L.position.x = g.home.x; L.target.position.set(g.home.x, C, GALLERY_Z);
          E.lookTarget = g.home.clone().add(V(0, 0.08, 0));
        },
        tick: (k) => {
          E.reach('R', k < 0.85 ? g.home.clone().add(V(-0.16, 0.2, 0.0)) : null, { curl: 0.1, palm: V(0, 1, 0.4), rate: 5 });
          if (k > 0.35) E.lookTarget = null;
        },
      });
    });
    const outro = 'Which one will it be? Just pick a drink and I will make it for you.';
    acts.push({
      stage: 'tour', name: 'outro', dur: lineDur(outro),
      begin: () => { for (const o of this.gallery) o.liftTarget = 0; this.labels.hide(); this.bar.galleryLight.intensity = 0; this.speak(outro, 'wink'); E.tx = 0; E.lookTarget = null; this.shot = 'ella'; this.hud?.card(null); },
    });
    return acts;
  }
}
