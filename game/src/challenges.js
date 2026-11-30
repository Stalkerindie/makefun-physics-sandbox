// challenges.js — scenes and goals for Tumbleworks.
// Free play is the sandbox; these give it stakes: stack to a height line,
// knock the gold crates down, or land balls in the bin.

import { spawnBall, spawnCrate, spawnPlank, spawnBlock, spawnBarrel, spawnGoldCrate, staticBox } from './bodies.js';

export function buildPlayground(world, view) {
  const g = view.groundY;
  world.add(staticBox(view.width * 0.72, g - 60, 220, 14, -0.32));
  world.add(spawnCrate(view.width * 0.2, g - 20, 0.6));
  world.add(spawnCrate(view.width * 0.2, g - 72, 0.6));
  world.add(spawnPlank(view.width * 0.2, g - 105, 0.5));
  world.add(spawnBall(view.width * 0.2, g - 150, 0.7));
  world.add(spawnBarrel(view.width * 0.38, g - 24, 0.5));
  world.add(spawnBlock(view.width * 0.5, g - 16, 0.7));
}

export function buildTower(world, view) {
  const g = view.groundY;
  const cx = view.width * 0.5;
  // crate (42.6 tall) + plank (15) = 57.6 per level; spawn with a hair of clearance
  for (let level = 0; level < 5; level++) {
    const y = g - 22 - level * 58;
    world.add(spawnCrate(cx - 50, y, 0.7));
    world.add(spawnCrate(cx + 50, y, 0.7));
    world.add(spawnPlank(cx, y - 29, 0.8));
  }
  world.add(spawnGoldCrate(cx, g - 309));
}

export function buildCastle(world, view) {
  const g = view.groundY;
  const left = view.width * 0.36, right = view.width * 0.64;
  for (const cx of [left, right]) {
    for (let level = 0; level < 3; level++) {
      const y = g - 21 - level * 42;
      world.add(spawnBlock(cx - 34, y + 6, 0.8));
      world.add(spawnBlock(cx + 34, y + 6, 0.8));
      world.add(spawnCrate(cx, y, 0.6));
    }
    world.add(spawnPlank(cx, g - 133, 0.35));
  }
  world.add(spawnPlank((left + right) / 2, g - 133, 3));
  world.add(spawnGoldCrate(left, g - 159));
  world.add(spawnGoldCrate((left + right) / 2, g - 159));
  world.add(spawnGoldCrate(right, g - 159));
  world.add(spawnBarrel(left - 110, g - 24, 0.5));
  world.add(spawnBarrel(right + 110, g - 24, 0.5));
}

export function buildBridge(world, view) {
  const g = view.groundY;
  const cx = view.width * 0.5;
  world.add(staticBox(cx - 260, g - 70, 60, 140));
  world.add(staticBox(cx + 260, g - 70, 60, 140));
  world.add(spawnPlank(cx - 120, g - 148, 1.1, 0.02));
  world.add(spawnPlank(cx + 120, g - 148, 1.1, -0.02));
  world.add(spawnBall(cx - 260, g - 180, 0.8));
  world.add(spawnCrate(cx + 260, g - 165, 0.6));
}

export const SCENES = [
  { key: 'playground', label: 'Playground', build: buildPlayground },
  { key: 'tower', label: 'Tower', build: buildTower },
  { key: 'castle', label: 'Castle', build: buildCastle },
  { key: 'bridge', label: 'Bridge', build: buildBridge },
];

export const CHALLENGES = {
  sky: {
    label: 'Sky Stack',
    goal: 'Stack parts until your build crosses the red goal line.',
    setup(world, view) {
      buildPlayground(world, view);
      return { heightLineY: view.groundY - 430, bin: null };
    },
    progress(world, view, renderer) {
      const metres = renderer.topHeight(world, view.groundY);
      return { done: metres >= 8.6, text: `Height ${metres.toFixed(1)}m / 8.6m` };
    },
  },
  demolition: {
    label: 'Demolition',
    goal: 'Knock all 3 gold star crates off the castle. Bombs help.',
    setup(world, view) {
      buildCastle(world, view);
      return { heightLineY: null, bin: null };
    },
    progress(world, view) {
      const targets = world.bodies.filter((b) => b.target);
      const down = targets.filter((b) => b.y > b.startY + 70 || Math.abs(b.angle) > 0.5 || b.hp <= 0).length;
      return { done: down >= 3, text: `Gold crates down ${down} / 3` };
    },
  },
  cargo: {
    label: 'Cargo Drop',
    goal: 'Land 3 balls inside the green bin. Build a ramp or drop them in.',
    setup(world, view) {
      const bin = { x: view.width * 0.68, w: 130 };
      world.add(staticBox(view.width * 0.3, view.groundY - 120, 240, 14, 0.22));
      world.add(spawnBall(view.width * 0.18, view.groundY - 170, 0.6));
      world.add(spawnCrate(view.width * 0.45, view.groundY - 20, 0.6));
      return { heightLineY: null, bin };
    },
    progress(world, view, renderer, state) {
      const bin = state.bin;
      const inside = world.bodies.filter(
        (b) => b.kind === 'circle' && !b.bomb && b.x > bin.x && b.x < bin.x + bin.w && b.y > view.groundY - 80,
      ).length;
      return { done: inside >= 3, text: `Balls in bin ${inside} / 3` };
    },
  },
};
