// Boot: stage, show, HUD, toolbar and keys.
//
// URL params: ?auto (attract mode: Ella brews the menu on a loop), ?mono (force 2D), ?depth=0..2,
// ?quality=high|medium|low, ?skip=sec (fast-forward), ?cam=auto|ella|showcase|machine|gallery|wide,
// ?order=espresso|americano|cappuccino|latte|flatwhite, ?tour, ?mute (no voice), ?nobeans,
// ?noassets (procedural stand-ins only, no Tripo models), ?assets=ella,drone (only these)

import { Stage } from './stage.js';
import { Show, STAGE_NAMES } from './show.js';
import { Audio, Voice } from './audio.js';
import { CameraRig, CAM_MODES, CAM_NAMES } from './camera.js';
import { DRINKS, DRINK_IDS } from './drinks.js';

const P = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// ── HUD ──
const hud = {
  subT: 0,
  subtitle(text) { $('sub-text').textContent = text; $('subtitle').classList.remove('off'); this.subT = 1.4 + text.length * 0.065; },
  toast(text) {
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = text;
    $('toasts').prepend(el);
    setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3200);
  },
  stages(job) {
    const box = $('stages');
    if (!job) { box.innerHTML = ''; $('now').textContent = show?.queue.length ? '' : 'Pick a drink, press G for the menu tour, or W to say hi'; return; }
    const order = [];
    for (const a of job.actions) if (!order.includes(a.stage)) order.push(a.stage);
    const cur = job.actions[job.i]?.stage;
    const ci = order.indexOf(cur);
    box.innerHTML = order.filter((s) => s !== 'clear').map((s) => `<span class="${order.indexOf(s) < ci ? 'done' : s === cur ? 'now' : ''}">${STAGE_NAMES[s] || s}</span>`).join('<i>›</i>');
    $('now').textContent = job.kind === 'make' ? `Making: ${DRINKS[job.drink].name}` : job.kind === 'tour' ? 'Menu tour' : '';
    document.querySelectorAll('.drink').forEach((b) => b.classList.toggle('making', job.kind === 'make' && b.dataset.id === job.drink));
  },
  queue(q) { $('queue').textContent = q.length ? 'Next: ' + q.map((id) => (id === 'tour' ? 'Menu tour' : DRINKS[id].short)).join(', ') : ''; },
  card(d) {
    const c = $('card');
    if (!d) { c.classList.add('off'); return; }
    const total = d.layers.reduce((s, l) => s + l.frac, 0);
    c.innerHTML = `<h2>${esc(d.name)}</h2><p class="blurb">${esc(d.blurb)}</p>
      <div class="layers">${[...d.layers].reverse().map((l) => `<div style="flex:${l.frac / total};background:${l.color}" title="${esc(l.name)}"><span class="${parseInt(l.color.slice(1, 3), 16) > 150 ? 'dark' : ''}">${esc(l.name)}</span></div>`).join('')}</div>
      <dl>${Object.entries({ Size: d.facts.size, Ratio: d.facts.ratio, Caffeine: d.facts.caffeine, Milk: d.facts.milk, Brew: d.facts.brew, Glass: d.facts.glass }).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <p class="tip">💡 ${esc(d.tip)}</p>`;
    c.classList.remove('off');
  },
};

const stage = new Stage($('scene'));
const audio = new Audio();
const voice = new Voice();
const quality = P.get('quality') || localStorage.getItem('ella.quality') || 'high';
stage.post = quality === 'low' ? null : { enabled: true, samples: quality === 'high' ? 4 : 0, strength: 0.32, radius: 0.5, threshold: 1.05, grade: quality === 'high' };
stage.maxEyeW = quality === 'low' ? 1600 : quality === 'medium' ? 2048 : 2560;
stage.sizeToCanvas();
const show = new Show(stage, audio, voice, { quality, hud, auto: P.has('auto'), beans: !P.has('nobeans'), assets: !P.has('noassets'), assetList: P.get('assets')?.split(',') });
const camera = new CameraRig(show, stage.canvas);
window.ella = { show, stage, camera, audio, voice };

// menu buttons
$('menu').innerHTML = DRINK_IDS.map((id, i) => {
  const d = DRINKS[id];
  const total = d.layers.reduce((s, l) => s + l.frac, 0);
  const cup = [...d.layers].reverse().map((l) => `<i style="flex:${l.frac / total};background:${l.color}"></i>`).join('');
  return `<button class="drink" data-id="${id}"><span class="mini">${cup}</span><b>${d.name}</b><kbd>${i + 1}</kbd><small>${esc(d.blurb)}</small></button>`;
}).join('');
document.querySelectorAll('.drink').forEach((b) => (b.onclick = () => { start(); show.order(b.dataset.id); }));

// ── toolbar ──
const SPEEDS = [1, 2, 4];
const actions = {
  tour() { start(); show.tour(); },
  wave() { start(); show.wave(); },
  voice() {
    voice.enabled = !voice.enabled; if (!voice.enabled) voice.stop();
    $('b-voice').classList.toggle('on', voice.enabled); $('b-voice').textContent = voice.enabled ? '🔊 Voice' : '🔇 Voice';
    hud.toast(voice.enabled ? 'Ella speaks out loud' : 'Subtitles only');
  },
  cam() { $('b-cam').textContent = '🎥 ' + camera.cycle(); },
  speed() { show.timeScale = SPEEDS[(SPEEDS.indexOf(show.timeScale) + 1) % SPEEDS.length]; $('b-speed').textContent = '⏩ ' + show.timeScale + '×'; },
  auto() { show.auto = !show.auto; $('b-auto').classList.toggle('on', show.auto); hud.toast(show.auto ? 'Attract mode: Ella brews the whole menu' : 'Attract mode off'); },
  hud() { document.body.classList.toggle('nohud'); },
  async stereo() { const ok = await stage.setStereo(!stage.stereo); if (!ok) hud.toast('3D needs the DisplayXR browser and a 3D display'); },
  pause() { show.paused = !show.paused; hud.toast(show.paused ? '⏸ Paused' : '▶ Running'); },
};
$('b-tour').onclick = actions.tour;
$('b-wave').onclick = actions.wave;
$('b-voice').onclick = actions.voice;
$('b-cam').onclick = actions.cam;
$('b-speed').onclick = actions.speed;
$('b-auto').onclick = actions.auto;
$('b-hud').onclick = actions.hud;
$('b-3d').onclick = actions.stereo;
$('rng-depth').oninput = (e) => stage.setDepth(parseFloat(e.target.value));
$('sel-quality').value = quality;
$('sel-quality').onchange = (e) => { localStorage.setItem('ella.quality', e.target.value); location.reload(); };

let started = false;
function start() {
  audio.start();
  $('intro').classList.add('hidden');
  if (started) return;
  started = true;
  voice.enabled = !P.has('mute');
  $('b-voice').classList.toggle('on', voice.enabled); $('b-voice').textContent = voice.enabled ? '🔊 Voice' : '🔇 Voice';
  if (!show.job && !P.has('auto')) show.wave();
}
$('b-start').onclick = start;
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (k === 'enter' || k === 'escape') { start(); return; }
  audio.start();
  if (k === 'g') actions.tour();
  else if (k === 'w') actions.wave();
  else if (k === 'v') actions.voice();
  else if (k === 'c') actions.cam();
  else if (k === 'f') actions.speed();
  else if (k === 'a') actions.auto();
  else if (k === 'h') actions.hud();
  else if (k === ' ') { e.preventDefault(); actions.pause(); }
  else if (/^[1-5]$/.test(k)) { start(); show.order(DRINK_IDS[+k - 1]); }
});

// ── URL params ──
if (P.has('auto')) { $('intro').classList.add('hidden'); $('b-auto').classList.add('on'); }
if (P.has('cam') && CAM_MODES.includes(P.get('cam'))) { camera.setMode(P.get('cam')); $('b-cam').textContent = '🎥 ' + CAM_NAMES[camera.mode]; }
if (P.has('depth')) stage.setDepth(parseFloat(P.get('depth')));
if (P.has('order')) { $('intro').classList.add('hidden'); show.order(P.get('order')); }
if (P.has('tour')) { $('intro').classList.add('hidden'); show.tour(); }
if (P.has('skip')) show.simulate(parseFloat(P.get('skip')));
hud.stages(show.job);

stage.onTick = (dt) => {
  show.update(dt);
  camera.update(dt);
  if (hud.subT > 0) { hud.subT -= dt; if (hud.subT <= 0) $('subtitle').classList.add('off'); }
};

(async () => {
  if (P.has('mono')) stage.monoLoop();
  else {
    const r = await stage.start();
    $('mode').textContent = r.woven ? '3D' : '2D';
    stage.onModeChange = (on) => { $('mode').textContent = on ? '3D' : '2D'; };
    r.firstWoven?.then?.((w) => console.info('[ella] firstWoven', JSON.stringify(w)));
  }
  $('loading').classList.add('hidden');
})().catch((e) => {
  console.error(e);
  $('loading').textContent = 'Failed to start: ' + e.message;
});
