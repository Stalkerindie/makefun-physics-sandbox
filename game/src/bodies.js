// bodies.js — part factories and materials for Tumbleworks.
// Every spawnable part is built here so the toolbar, the scenes and the challenges
// all share one definition of what a crate, a plank or a bomb is.

import { makeBody } from './physics.js';

let nextId = 1;

export const MATERIALS = {
  wood: { density: 0.55, friction: 0.65, restitution: 0.08, fill: '#b07a3f', edge: '#7c4f22', grain: '#8f5f2c' },
  stone: { density: 1.5, friction: 0.55, restitution: 0.04, fill: '#8d97a5', edge: '#5d6673', grain: '#707a88' },
  metal: { density: 2.1, friction: 0.3, restitution: 0.18, fill: '#5f7f9e', edge: '#39536e', grain: '#7d9cba' },
  rubber: { density: 0.45, friction: 0.85, restitution: 0.72, fill: '#d84f4f', edge: '#9c2f2f', grain: '#ef7a6a' },
  gold: { density: 1.1, friction: 0.5, restitution: 0.1, fill: '#f2c14e', edge: '#b8860b', grain: '#ffd97a' },
  bomb: { density: 0.9, friction: 0.4, restitution: 0.2, fill: '#2e3440', edge: '#14181f', grain: '#4a5568' },
  ground: { density: 1, friction: 0.8, restitution: 0.05, fill: '#8a6642', edge: '#6db35a', grain: '#75552f' },
};

export function spawnBall(x, y, size) {
  const m = MATERIALS.rubber;
  return makeBody({ id: nextId++, kind: 'circle', x, y, r: 12 + size * 10, material: 'rubber', ...m });
}

export function spawnBarrel(x, y, size) {
  const m = MATERIALS.metal;
  return makeBody({ id: nextId++, kind: 'circle', x, y, r: 16 + size * 8, material: 'metal', ...m });
}

export function spawnCrate(x, y, size, angle = 0) {
  const m = MATERIALS.wood;
  const s = 30 + size * 18;
  return makeBody({
    id: nextId++, kind: 'box', x, y, w: s, h: s, angle,
    material: 'wood', breakable: true, hp: 3, ...m,
  });
}

export function spawnPlank(x, y, size, angle = 0) {
  const m = MATERIALS.wood;
  return makeBody({
    id: nextId++, kind: 'box', x, y, w: 90 + size * 70, h: 15, angle,
    material: 'wood', breakable: true, hp: 4, ...m,
  });
}

export function spawnBlock(x, y, size, angle = 0) {
  const m = MATERIALS.stone;
  const s = 30 + size * 20;
  return makeBody({ id: nextId++, kind: 'box', x, y, w: s, h: s * 0.62, angle, material: 'stone', ...m });
}

export function spawnGoldCrate(x, y) {
  const m = MATERIALS.gold;
  return makeBody({
    id: nextId++, kind: 'box', x, y, w: 36, h: 36,
    material: 'gold', target: true, breakable: true, hp: 5, ...m,
  });
}

export function spawnBomb(x, y) {
  const m = MATERIALS.bomb;
  return makeBody({
    id: nextId++, kind: 'circle', x, y, r: 17,
    material: 'bomb', bomb: true, fuse: 1.6, ...m,
  });
}

export function staticBox(x, y, w, h, angle = 0, material = 'stone') {
  const m = MATERIALS[material];
  return makeBody({ id: nextId++, kind: 'box', x, y, w, h, angle, material, static: true, ...m });
}

export const PARTS = [
  { key: 'ball', label: 'Ball', make: spawnBall, hint: 'Bouncy rubber ball' },
  { key: 'crate', label: 'Crate', make: spawnCrate, hint: 'Breakable wood crate' },
  { key: 'plank', label: 'Plank', make: spawnPlank, hint: 'Long wood beam (R rotates)' },
  { key: 'block', label: 'Stone', make: spawnBlock, hint: 'Heavy stone block' },
  { key: 'barrel', label: 'Barrel', make: spawnBarrel, hint: 'Heavy metal barrel' },
  { key: 'bomb', label: 'Bomb', make: spawnBomb, hint: 'Explodes after a short fuse' },
];
