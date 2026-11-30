// render.js — all drawing for Tumbleworks: sky, ground, textured parts,
// impact dust, explosion fire, shadows and the height ruler.

import { MATERIALS } from './bodies.js';
import { bodyCorners } from './physics.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.shake = 0;
    this.clouds = [];
    for (let i = 0; i < 7; i++) {
      this.clouds.push({ x: (i * 197) % 1400, y: 30 + (i * 53) % 130, s: 0.7 + (i % 3) * 0.25 });
    }
  }

  burst(x, y, n, color, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3,
        life: life * (0.5 + Math.random() * 0.8), age: 0, color, size: size * (0.5 + Math.random()),
      });
    }
  }

  explosion(x, y) {
    this.burst(x, y, 42, '#ffb347', 320, 0.7, 5);
    this.burst(x, y, 26, '#ff6b35', 220, 0.9, 6);
    this.burst(x, y, 18, '#5a5a5a', 120, 1.4, 7);
    this.shake = Math.min(14, this.shake + 10);
  }

  dust(x, y, strength) {
    const n = Math.min(10, 2 + Math.floor(strength / 60));
    this.burst(x, y, n, 'rgba(200,180,150,0.7)', 60 + strength * 0.2, 0.5, 3);
  }

  draw(world, view, state) {
    const { ctx, canvas } = this;
    const w = canvas.width, h = canvas.height;
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    }
    this.drawSky(w, h, view.groundY);
    this.drawGround(w, h, view.groundY);
    if (state.heightLineY) this.drawHeightLine(w, state.heightLineY);
    if (state.bin) this.drawBin(state.bin, view.groundY);
    for (const b of world.bodies) this.drawShadow(b, view.groundY);
    for (const b of world.bodies) if (b.material !== 'ground') this.drawBody(b);
    this.drawParticles();
    if (state.ghost) this.drawGhost(state.ghost);
    if (state.dragLine) this.drawDragLine(state.dragLine);
    this.drawRuler(view.groundY);
    ctx.restore();
  }

  drawSky(w, h, groundY) {
    const { ctx } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, '#7ec8f7');
    grad.addColorStop(0.6, '#bfe6fb');
    grad.addColorStop(1, '#e8f7e3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, groundY);
    // sun
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(w - 110, 78, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.3)';
    ctx.beginPath(); ctx.arc(w - 110, 78, 52, 0, Math.PI * 2); ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const c of this.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 30 * c.s, c.y + 4, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 32 * c.s, c.y + 5, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // distant hills
    ctx.fillStyle = '#9fd08a';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= w; x += 40) {
      ctx.lineTo(x, groundY - 26 - 22 * Math.abs(Math.sin(x * 0.008)));
    }
    ctx.lineTo(w, groundY);
    ctx.closePath(); ctx.fill();
  }

  drawGround(w, h, groundY) {
    const { ctx } = this;
    ctx.fillStyle = '#6db35a';
    ctx.fillRect(0, groundY, w, 12);
    ctx.fillStyle = '#8a6642';
    ctx.fillRect(0, groundY + 12, w, h - groundY - 12);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 10; x < w; x += 46) {
      ctx.fillRect(x, groundY + 22 + ((x * 7) % 18), 14, 4);
    }
  }

  drawHeightLine(w, y) {
    const { ctx } = this;
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e63946';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('GOAL HEIGHT', 12, y - 8);
  }

  drawBin(bin, groundY) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(46,160,67,0.25)';
    ctx.fillRect(bin.x, groundY - 70, bin.w, 70);
    ctx.strokeStyle = '#2ea043';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bin.x, groundY - 70); ctx.lineTo(bin.x, groundY);
    ctx.moveTo(bin.x + bin.w, groundY - 70); ctx.lineTo(bin.x + bin.w, groundY);
    ctx.stroke();
    ctx.fillStyle = '#1d6f31';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('BIN', bin.x + bin.w / 2 - 14, groundY - 78);
  }

  drawShadow(b, groundY) {
    if (b.static) return;
    const { ctx } = this;
    const height = Math.max(0, groundY - b.y);
    const scale = Math.max(0.25, 1 - height / 700);
    const rx = (b.kind === 'circle' ? b.r : Math.max(b.w, b.h) / 2) * scale;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(b.x, groundY + 5, rx, 5 * scale + 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBody(b) {
    const { ctx } = this;
    const m = MATERIALS[b.material] ?? MATERIALS.wood;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (b.kind === 'circle') {
      ctx.fillStyle = m.fill;
      ctx.strokeStyle = m.edge;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (b.material === 'metal') {
        ctx.strokeStyle = m.grain;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.62, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = m.edge;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(Math.cos(a) * b.r * 0.8, Math.sin(a) * b.r * 0.8, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (b.bomb) {
        ctx.strokeStyle = '#c9a227';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, -b.r); ctx.quadraticCurveTo(6, -b.r - 8, 11, -b.r - 6); ctx.stroke();
        const spark = 2 + Math.random() * 3;
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath(); ctx.arc(12, -b.r - 6, spark, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.floor(b.r)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('!', 0, b.r * 0.4);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(-b.r * 0.35, -b.r * 0.35, b.r * 0.28, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      const hw = b.w / 2, hh = b.h / 2;
      ctx.fillStyle = m.fill;
      ctx.strokeStyle = m.edge;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-hw, -hh, b.w, b.h);
      ctx.strokeRect(-hw, -hh, b.w, b.h);
      if (b.material === 'wood' || b.material === 'gold') {
        ctx.strokeStyle = m.grain;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh); ctx.lineTo(hw, hh);
        ctx.moveTo(hw, -hh); ctx.lineTo(-hw, hh);
        ctx.stroke();
        ctx.strokeRect(-hw + 4, -hh + 4, b.w - 8, b.h - 8);
      } else if (b.material === 'stone') {
        ctx.fillStyle = m.grain;
        ctx.fillRect(-hw + 5, -2, b.w - 10, 3);
        ctx.fillRect(-hw + 9, -hh + 5, 8, 4);
        ctx.fillRect(hw - 18, hh - 9, 9, 4);
      }
      if (b.target) {
        ctx.fillStyle = '#7a5200';
        ctx.font = `bold ${Math.floor(Math.min(b.w, b.h) * 0.55)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, Math.min(b.w, b.h) * 0.2);
        ctx.textAlign = 'left';
      }
      if (b.breakable && b.hp < 1.6) {
        ctx.strokeStyle = 'rgba(40,20,5,0.75)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-hw + 3, 0); ctx.lineTo(-2, -3); ctx.lineTo(4, 3); ctx.lineTo(hw - 3, -1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawParticles() {
    const { ctx } = this;
    const dt = 1 / 60;
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawGhost(ghost) {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle ?? 0);
    ctx.strokeStyle = '#1d6f31';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    if (ghost.kind === 'circle') {
      ctx.beginPath(); ctx.arc(0, 0, ghost.r, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
    }
    ctx.restore();
  }

  drawDragLine(line) {
    const { ctx } = this;
    ctx.strokeStyle = 'rgba(29,111,49,0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(line.x1, line.y1);
    ctx.lineTo(line.x2, line.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawRuler(groundY) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(0, 0, 34, groundY);
    ctx.fillStyle = '#33506b';
    ctx.font = '11px system-ui, sans-serif';
    for (let metres = 1; metres * 50 < groundY; metres++) {
      const y = groundY - metres * 50;
      ctx.fillRect(24, y, 10, 1.5);
      ctx.fillText(`${metres}m`, 3, y + 4);
    }
  }

  topHeight(world, groundY) {
    let top = groundY;
    for (const b of world.bodies) {
      if (b.static) continue;
      if (b.kind === 'circle') top = Math.min(top, b.y - b.r);
      else for (const p of bodyCorners(b)) top = Math.min(top, p.y);
    }
    return (groundY - top) / 50;
  }
}
