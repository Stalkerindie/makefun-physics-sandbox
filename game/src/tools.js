// tools.js — pointer tools for Tumbleworks: spawn parts with a ghost preview,
// grab and throw bodies with a spring, erase, and pin parts in place.

import { PARTS } from './bodies.js';

export class ToolController {
  constructor(world, sound) {
    this.world = world;
    this.sound = sound;
    this.tool = 'drag';
    this.size = 0.6;
    this.angle = 0;
    this.pointer = { x: 0, y: 0, down: false };
    this.dragBody = null;
    this.dragPoint = { x: 0, y: 0 };
    this.onChange = () => {};
  }

  setTool(tool) {
    this.tool = tool;
    this.dragBody = null;
    this.onChange();
  }

  partDef() {
    return PARTS.find((p) => p.key === this.tool) ?? null;
  }

  ghost() {
    const def = this.partDef();
    if (!def) return null;
    const probe = def.make(this.pointer.x, this.pointer.y, this.size, this.angle);
    return { x: this.pointer.x, y: this.pointer.y, angle: this.angle, kind: probe.kind, r: probe.r, w: probe.w, h: probe.h };
  }

  dragLine() {
    if (!this.dragBody) return null;
    return { x1: this.dragBody.x, y1: this.dragBody.y, x2: this.pointer.x, y2: this.pointer.y };
  }

  pointerMove(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  pointerDown(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.down = true;
    this.sound.unlock();
    if (this.tool === 'drag') {
      const body = this.world.bodyAt(x, y);
      if (body) {
        this.dragBody = body;
        body.sleeping = false;
        body.sleepTimer = 0;
      }
    } else if (this.tool === 'erase') {
      const body = this.world.bodyAt(x, y);
      if (body) this.world.remove(body);
    } else if (this.tool === 'pin') {
      const body = this.world.bodyAt(x, y);
      if (body) {
        body.static = !body.static;
        body.invMass = body.static ? 0 : 1 / body.mass;
        body.invInertia = body.static ? 0 : 1 / body.inertia;
        if (body.static) { body.vx = 0; body.vy = 0; body.av = 0; }
      }
    } else {
      const def = this.partDef();
      if (def) {
        const body = def.make(x, y, this.size, this.angle);
        this.world.add(body);
        this.sound.pop();
      }
    }
  }

  pointerUp() {
    this.pointer.down = false;
    this.dragBody = null;
  }

  rotate(step) {
    this.angle += step;
  }

  applyDrag(dt) {
    const b = this.dragBody;
    if (!b) return;
    if (!this.world.bodies.includes(b)) { this.dragBody = null; return; }
    b.sleeping = false;
    const stiffness = 42 * b.mass;
    const damping = 7 * b.mass;
    const fx = (this.pointer.x - b.x) * stiffness - b.vx * damping;
    const fy = (this.pointer.y - b.y) * stiffness - b.vy * damping;
    b.vx += fx * b.invMass * dt;
    b.vy += fy * b.invMass * dt;
    b.av *= 1 - 2.2 * dt;
  }
}
