// main.js — Tumbleworks game loop and wiring.
// Owns the world, the fixed-step simulation, bomb fuses, breakage, challenge
// scoring, toolbar wiring and the deterministic screenshot scenes.

import { World } from './physics.js';
import { staticBox, spawnBall, spawnBomb, spawnCrate, spawnPlank } from './bodies.js';
import { Renderer } from './render.js';
import { ToolController } from './tools.js';
import { SoundBank } from './audio.js';
import { SCENES, CHALLENGES, buildCastle, buildTower } from './challenges.js';

const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const objectiveEl = document.getElementById('objective');
const progressEl = document.getElementById('progress');
const statsEl = document.getElementById('stats');
const bannerEl = document.getElementById('banner');
const statusEl = document.getElementById('status');

const world = new World();
const renderer = new Renderer(canvas);
const sound = new SoundBank();
const tools = new ToolController(world, sound);

const view = { width: 1280, height: 800, groundY: 710 };
const state = {
  paused: false,
  slowmo: false,
  challengeKey: null,
  heightLineY: null,
  bin: null,
  won: false,
  ghost: null,
  dragLine: null,
};

function rebuildStatics() {
  world.bodies = world.bodies.filter((b) => !b.static);
  world.add(staticBox(view.width / 2, view.groundY + 45, view.width + 500, 90, 0, 'ground'));
  world.add(staticBox(-30, view.height / 2, 60, view.height * 2, 0, 'ground'));
  world.add(staticBox(view.width + 30, view.height / 2, 60, view.height * 2, 0, 'ground'));
}

function resize() {
  const rect = stage.getBoundingClientRect();
  view.width = Math.max(640, Math.floor(rect.width));
  view.height = Math.max(420, Math.floor(rect.height));
  view.groundY = view.height - 64;
  canvas.width = view.width;
  canvas.height = view.height;
  rebuildStatics();
}

function loadScene(key) {
  const scene = SCENES.find((s) => s.key === key) ?? SCENES[0];
  state.challengeKey = null;
  state.heightLineY = null;
  state.bin = null;
  state.won = false;
  bannerEl.style.display = 'none';
  world.clearDynamic();
  scene.build(world, view);
  objectiveEl.textContent = `Free play — ${scene.label}`;
  progressEl.textContent = 'Stack it, drop it, blow it up.';
  markActive('[data-scene]', key);
  markActive('[data-challenge]', null);
  statusEl.textContent = `${scene.label} scene loaded`;
}

function loadChallenge(key) {
  const challenge = CHALLENGES[key];
  if (!challenge) return;
  state.challengeKey = key;
  state.won = false;
  bannerEl.style.display = 'none';
  world.clearDynamic();
  const setup = challenge.setup(world, view);
  state.heightLineY = setup.heightLineY;
  state.bin = setup.bin;
  objectiveEl.textContent = challenge.label;
  progressEl.textContent = challenge.goal;
  markActive('[data-challenge]', key);
  markActive('[data-scene]', null);
  statusEl.textContent = `${challenge.label} challenge started`;
}

function markActive(selector, key) {
  for (const btn of document.querySelectorAll(selector)) {
    const value = btn.dataset.scene ?? btn.dataset.challenge;
    btn.classList.toggle('active', value === key);
  }
}

function stepSimulation(dt) {
  tools.applyDrag(dt);
  world.step(dt);
  // bomb fuses
  for (const b of [...world.bodies]) {
    if (b.bomb) {
      b.fuse -= dt;
      if (b.fuse <= 0) {
        world.remove(b);
        world.explode(b.x, b.y, 190, 1500);
        renderer.explosion(b.x, b.y);
        sound.boom();
      }
    } else if (b.breakable && b.hp <= 0) {
      world.remove(b);
      renderer.burst(b.x, b.y, 14, '#a9713a', 160, 0.6, 4);
      sound.thud(300);
    }
  }
  for (const impact of world.impacts) {
    if (impact.strength > 90) {
      renderer.dust(impact.x, impact.y, impact.strength);
      sound.thud(impact.strength);
    }
  }
}

function updateHud() {
  const parts = world.bodies.filter((b) => !b.static).length;
  const height = renderer.topHeight(world, view.groundY);
  statsEl.textContent = `Parts ${parts} · Height ${height.toFixed(1)}m`;
  if (state.challengeKey) {
    const challenge = CHALLENGES[state.challengeKey];
    const result = challenge.progress(world, view, renderer, state);
    progressEl.textContent = `${challenge.goal} — ${result.text}`;
    if (result.done && !state.won) {
      state.won = true;
      bannerEl.style.display = 'block';
      sound.chime();
      statusEl.textContent = `${challenge.label} complete`;
    }
  }
}

let lastTime = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (state.slowmo) dt *= 0.3;
  if (!state.paused) {
    accumulator += dt;
    const step = 1 / 120;
    let guard = 0;
    while (accumulator >= step && guard < 12) {
      stepSimulation(step);
      accumulator -= step;
      guard++;
    }
  }
  state.ghost = tools.ghost();
  state.dragLine = tools.dragLine();
  renderer.draw(world, view, state);
  updateHud();
}

// ---- input wiring ----
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  tools.pointerMove(p.x, p.y);
});
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  canvas.setPointerCapture(e.pointerId);
  tools.pointerDown(p.x, p.y);
});
canvas.addEventListener('pointerup', () => tools.pointerUp());
canvas.addEventListener('pointercancel', () => tools.pointerUp());

for (const btn of document.querySelectorAll('[data-tool]')) {
  btn.addEventListener('click', () => {
    tools.setTool(btn.dataset.tool);
    for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('active', b === btn);
  });
}
for (const btn of document.querySelectorAll('[data-scene]')) {
  btn.addEventListener('click', () => loadScene(btn.dataset.scene));
}
for (const btn of document.querySelectorAll('[data-challenge]')) {
  btn.addEventListener('click', () => loadChallenge(btn.dataset.challenge));
}
document.getElementById('size').addEventListener('input', (e) => { tools.size = Number(e.target.value); });
document.getElementById('gravity').addEventListener('input', (e) => { world.gravity = Number(e.target.value); });
document.getElementById('pause').addEventListener('click', (e) => {
  state.paused = !state.paused;
  e.target.classList.toggle('active', state.paused);
  e.target.textContent = state.paused ? 'Resume' : 'Pause';
});
document.getElementById('slowmo').addEventListener('click', (e) => {
  state.slowmo = !state.slowmo;
  e.target.classList.toggle('active', state.slowmo);
});
document.getElementById('clear').addEventListener('click', () => world.clearDynamic());

window.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    e.preventDefault();
    document.getElementById('pause').click();
  } else if (e.key === 'r' || e.key === 'R') {
    tools.rotate(Math.PI / 12);
  } else if (e.key === 'c' || e.key === 'C') {
    world.clearDynamic();
  } else {
    const keys = ['drag', 'ball', 'crate', 'plank', 'block', 'barrel', 'bomb', 'pin', 'erase'];
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < keys.length) {
      tools.setTool(keys[idx]);
      for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('active', b.dataset.tool === keys[idx]);
    }
  }
});
window.addEventListener('resize', resize);

// ---- deterministic screenshot scenes ----
function runShot(name) {
  resize();
  const step = 1 / 120;
  const run = (seconds) => {
    const n = Math.floor(seconds / step);
    for (let i = 0; i < n; i++) stepSimulation(step);
  };
  if (name === 'cover') {
    loadChallenge('demolition');
    const bomb = spawnBomb(view.width * 0.5, view.groundY - 60);
    bomb.fuse = 0.01;
    world.add(bomb);
    run(0.38);
  } else if (name === 'build') {
    loadChallenge('sky');
    world.clearDynamic();
    const cx = view.width * 0.42;
    for (let level = 0; level < 4; level++) {
      const y = view.groundY - 22 - level * 58;
      world.add(spawnCrate(cx - 50, y, 0.7));
      world.add(spawnCrate(cx + 50, y, 0.7));
      world.add(spawnPlank(cx, y - 29, 0.8));
    }
    world.add(spawnBall(cx, view.groundY - 22 - 4 * 58 - 16, 0.7));
    tools.setTool('plank');
    tools.pointerMove(view.width * 0.66, view.groundY - 300);
    run(0.5);
  } else if (name === 'collapse') {
    loadScene('tower');
    run(0.6);
    const bomb = spawnBomb(view.width * 0.5 - 40, view.groundY - 30);
    bomb.fuse = 0.01;
    world.add(bomb);
    run(0.5);
  } else if (name === 'challenge') {
    loadChallenge('cargo');
    world.add(spawnBall(view.width * 0.72, view.groundY - 40, 0.6));
    world.add(spawnBall(view.width * 0.76, view.groundY - 90, 0.6));
    world.add(spawnBall(view.width * 0.5, view.groundY - 160, 0.6));
    run(0.7);
  } else {
    loadScene('playground');
    run(0.5);
  }
  state.ghost = tools.ghost();
  state.dragLine = tools.dragLine();
  renderer.draw(world, view, state);
  updateHud();
  window.__shotReady = true;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  requestAnimationFrame(() => requestAnimationFrame(() => runShot(shot)));
} else {
  resize();
  loadScene('playground');
  requestAnimationFrame(frame);
}
