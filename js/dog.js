// js/dog.js — Tree-matched puppy finale. After every leaf/flower has dropped, a breed matched to the
// active tree runs in from off-screen, kicks leaves along its trace, then sits and smiles at the viewer.
//   Cherry -> White Poodle | Peach -> Golden Retriever | Japanese Maple -> Doge (Shiba Inu)
//   Willow -> Corgi        | Ginkgo -> Black & White Border Collie

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function cubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  return {
    x: uu * u * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + tt * t * p3.x,
    y: uu * u * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + tt * t * p3.y,
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
}

// ---------------------------------------------------------------------------
// Breed definitions (palette + silhouette features)
// ---------------------------------------------------------------------------
export const DOG_BREEDS = {
  golden: {
    name: 'Golden Retriever',
    body: '#e3aa50', bodyLight: '#f5ce80', bodyDark: '#c58730',
    chest: '#f5d99d', chestLight: '#fff4da', muzzle: '#fae6bc', cheek: '#f3c978',
    ear: '#c68631', earDark: '#945b16', earInner: null,
    paw: '#fae4b6', legFar: '#bd812e', tailBase: '#dfa54c', tailTip: '#f7dca0',
    brow: '#fdf0d2', blaze: null, eyeLine: '#2b1c16', nose: '#261914',
    ears: 'floppy', tail: 'feather', legScale: 1.0, curly: false,
  },
  poodle: {
    name: 'White Poodle',
    body: '#f4f0ea', bodyLight: '#ffffff', bodyDark: '#d9d1c6',
    chest: '#fbf8f3', chestLight: '#ffffff', muzzle: '#fdfbf7', cheek: '#f1ece4',
    ear: '#ece5db', earDark: '#cfc5b8', earInner: null,
    paw: '#fffdf9', legFar: '#d6cdc1', tailBase: '#ece5db', tailTip: '#ffffff',
    brow: null, blaze: null, eyeLine: '#2a201c', nose: '#2a2220',
    curlStroke: 'rgba(170, 156, 140, 0.45)',
    ears: 'curly', tail: 'pompom', legScale: 1.08, curly: true,
  },
  doge: {
    name: 'Doge (Shiba Inu)',
    body: '#d98a3d', bodyLight: '#eea75b', bodyDark: '#b06a28',
    chest: '#fbf1dd', chestLight: '#fffaf0', muzzle: '#fbf1dd', cheek: '#fbefd8',
    ear: '#d98a3d', earDark: '#a85f22', earInner: '#fbe6cc',
    paw: '#fbf1dd', legFar: '#b06a28', tailBase: '#d98a3d', tailTip: '#fbf1dd',
    brow: '#fbf1dd', blaze: null, eyeLine: '#2a1a12', nose: '#1f1714',
    ears: 'pointed', tail: 'curl', legScale: 1.0, curly: false,
  },
  corgi: {
    name: 'Corgi',
    body: '#de8b3c', bodyLight: '#f0a75a', bodyDark: '#b96c26',
    chest: '#ffffff', chestLight: '#ffffff', muzzle: '#ffffff', cheek: '#e99a4c',
    ear: '#de8b3c', earDark: '#a95f1f', earInner: '#f8d9c4',
    paw: '#ffffff', legFar: '#b96c26', tailBase: '#de8b3c', tailTip: '#ffffff',
    brow: null, blaze: '#ffffff', eyeLine: '#2a1a12', nose: '#1f1714',
    ears: 'bigPointed', tail: 'stub', legScale: 0.58, curly: false,
  },
  collie: {
    name: 'Border Collie',
    body: '#26221f', bodyLight: '#3d3834', bodyDark: '#131110',
    chest: '#f8f6f2', chestLight: '#ffffff', muzzle: '#ffffff', cheek: '#2e2a27',
    ear: '#26221f', earDark: '#121010', earInner: '#5a4b45',
    paw: '#ffffff', legFar: '#1b1816', tailBase: '#26221f', tailTip: '#ffffff',
    brow: null, blaze: '#ffffff', eyeLine: '#f2ece2', eyeRing: '#c9a27a', nose: '#141110',
    ears: 'semi', tail: 'feather', legScale: 1.04, curly: false,
  },
};

export class TreePuppy {
  constructor(breed = 'golden') {
    this.setBreed(breed);
    this.reset();
  }

  setBreed(breed) {
    this.breed = DOG_BREEDS[breed] ? breed : 'golden';
    this.pal = DOG_BREEDS[this.breed];
  }

  reset() {
    this.state = 'waiting'; // 'waiting' | 'delay' | 'running' | 'hop' | 'happy_sit'
    this.timer = 0;
    this.runDuration = 2.85;
    this.kickCooldown = 0;

    this.x = -145;
    this.y = 600;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.scale = 2.0;

    this.stridePhase = 0;
    this.sitTime = 0;
    this.sitBounce = 0;
    this.excitement = 0;
  }

  _sampleRunPath(u, layout) {
    const { width, height, treeBaseX, treeBaseY } = layout;
    const frontSpan = Math.max(80, height - treeBaseY - 70);
    const split = 0.58;
    const pStart = { x: -145, y: treeBaseY + frontSpan * 0.18 };
    const pMidTurn = {
      x: Math.min(width - 76, treeBaseX + Math.min(width * 0.28, 140)),
      y: treeBaseY + frontSpan * 0.28,
    };
    const pSit = { x: treeBaseX, y: treeBaseY + frontSpan * 0.5 };

    if (u <= split) {
      const t = u / split;
      const c1 = { x: width * 0.18, y: treeBaseY + frontSpan * 0.08 };
      const c2 = { x: treeBaseX + width * 0.1, y: treeBaseY + frontSpan * 0.14 };
      return cubicBezier(pStart, c1, c2, pMidTurn, t);
    }
    const t = (u - split) / (1 - split);
    const eased = 1 - Math.pow(1 - t, 1.45);
    const c1 = { x: Math.min(width - 24, pMidTurn.x + 28), y: treeBaseY + frontSpan * 0.44 };
    const c2 = { x: treeBaseX + width * 0.12, y: treeBaseY + frontSpan * 0.52 };
    return cubicBezier(pMidTurn, c1, c2, pSit, eased);
  }

  update(dt, layout, foliage, gestureState) {
    if (!layout || !foliage) return;
    const safeDt = clamp(dt || 0, 0, 0.05);

    if (this.state === 'waiting') {
      const stats = foliage.getStats();
      if (stats.attachedCount === 0 && stats.fallingCount === 0 && stats.landedCount >= 80) {
        this.state = 'delay';
        this.timer = 0;
      }
      return;
    }

    if (this.state === 'delay') {
      this.timer += safeDt;
      if (this.timer >= 0.28) {
        this.state = 'running';
        this.timer = 0;
        this.kickCooldown = 0.02;
        const p0 = this._sampleRunPath(0, layout);
        this.x = p0.x;
        this.y = p0.y;
      }
      return;
    }

    const frontSpan = Math.max(80, layout.height - layout.treeBaseY);

    if (this.state === 'running') {
      this.timer += safeDt;
      const u = clamp(this.timer / this.runDuration, 0, 1);
      const pos = this._sampleRunPath(u, layout);
      if (safeDt > 0) {
        this.vx = (pos.x - this.x) / safeDt;
        this.vy = (pos.y - this.y) / safeDt;
      }
      this.x = pos.x;
      this.y = pos.y;
      if (Math.abs(this.vx) > 12) this.facing = this.vx >= 0 ? 1 : -1;

      const depthZ = clamp((this.y - layout.treeBaseY) / frontSpan, 0, 1);
      this.scale = (0.8 + 0.36 * depthZ) * 2.0;

      const speed = Math.hypot(this.vx, this.vy);
      // Short-legged corgi scampers with a faster stride
      const strideBoost = this.pal.legScale < 0.8 ? 1.35 : 1.0;
      this.stridePhase += safeDt * (10.5 + Math.min(8, speed * 0.028)) * strideBoost;

      this.kickCooldown -= safeDt;
      const pawX = this.x - this.facing * 11 * this.scale;
      const kickMargin = Math.max(36, layout.width * 0.09);
      if (this.kickCooldown <= 0 && pawX > kickMargin && pawX < layout.width - kickMargin) {
        this.kickCooldown = 0.068;
        const pawY = this.y + 4 * this.scale;
        foliage.kickLeavesAt(pawX, pawY, this.vx, 8, layout);
      }

      if (u >= 1) {
        this.state = 'hop';
        this.timer = 0;
        foliage.kickLeavesAt(this.x - 28, this.y + 6, -160, 10, layout);
        foliage.kickLeavesAt(this.x + 28, this.y + 6, 160, 10, layout);
      }
      return;
    }

    if (this.state === 'hop') {
      this.timer += safeDt;
      const t = clamp(this.timer / 0.36, 0, 1);
      this.sitBounce = Math.sin(t * Math.PI) * 26;
      if (t >= 1) {
        this.state = 'happy_sit';
        this.sitTime = 0;
        this.sitBounce = 0;
        this.excitement = 1.0;
        foliage.kickLeavesAt(this.x, this.y + 6, 0, 9, layout);
      }
      return;
    }

    if (this.state === 'happy_sit') {
      this.sitTime += safeDt;
      this.excitement = Math.max(0, this.excitement - safeDt * 0.65);
      const pSit = this._sampleRunPath(1, layout);
      this.x = pSit.x;
      this.y = pSit.y;
      const depthZ = clamp((this.y - layout.treeBaseY) / frontSpan, 0, 1);
      this.scale = (0.8 + 0.36 * depthZ) * 2.0;

      if (gestureState?.active) {
        const dist = Math.hypot(
          (gestureState.pointerX || 0) - this.x,
          (gestureState.pointerY || 0) - (this.y - 54)
        );
        if (dist < 210 && this.excitement < 0.25) {
          this.excitement = 1.0;
          foliage.kickLeavesAt(this.x + (Math.random() - 0.5) * 44, this.y + 6, 0, 8, layout);
        }
      }
      this.sitBounce = Math.abs(Math.sin(this.sitTime * 9.5)) * 10 * this.excitement;
    }
  }

  draw(ctx, foliage = null) {
    if (this.state === 'waiting' || this.state === 'delay') return;
    ctx.save();
    if (this.state === 'running') this._drawRunning(ctx);
    else this._drawSitting(ctx, foliage);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Shared helpers
  // ---------------------------------------------------------------------------
  // Deterministic poodle curl texture (no per-frame randomness -> no flicker)
  _curls(ctx, cx, cy, rx, ry, count, r) {
    const p = this.pal;
    ctx.save();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = p.curlStroke || 'rgba(0,0,0,0.15)';
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const d = Math.sqrt((i + 0.5) / count);
      const x = cx + Math.cos(a) * rx * d;
      const y = cy + Math.sin(a) * ry * d;
      ctx.fillStyle = i % 3 === 0 ? p.bodyLight : p.body;
      ctx.beginPath();
      ctx.arc(x, y, r * (0.85 + 0.3 * ((i * 7) % 5) / 5), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 1. Side view — running and kicking leaves
  // ---------------------------------------------------------------------------
  _drawRunning(ctx) {
    const p = this.pal;
    const L = p.legScale;
    const s = this.scale;
    const phase = this.stridePhase;
    const boundY = -Math.abs(Math.sin(phase)) * 11 * s * (0.6 + 0.4 * L);
    const pitch = Math.cos(phase) * 0.14;

    ctx.save();
    ctx.translate(this.x, this.y);

    const shadowScale = 1 - Math.min(0.28, Math.abs(boundY) / (45 * s));
    ctx.fillStyle = 'rgba(34, 27, 20, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 5 * s, 31 * s * shadowScale, 8.5 * s * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(this.facing * s, s);
    ctx.translate(0, boundY / s - (22 - 21 * (1 - L)));
    ctx.rotate(pitch);

    const drawLeg = (hipX, hipY, legPhase, color, pawColor) => {
      const swing = Math.sin(legPhase) * 0.68;
      const knee = Math.max(0, -Math.cos(legPhase)) * 0.45;
      ctx.save();
      ctx.translate(hipX, hipY);
      ctx.rotate(swing);
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineWidth = 7.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 11 * L);
      ctx.stroke();
      ctx.translate(0, 11 * L);
      ctx.rotate(knee);
      ctx.lineWidth = 5.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1, 10 * L);
      ctx.stroke();
      ctx.fillStyle = pawColor;
      ctx.beginPath();
      ctx.ellipse(2.5, 10 * L + 0.5, 4.6, 3.1, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Far legs
    drawLeg(-15, 7, phase + Math.PI * 0.85, p.legFar, p.paw);
    drawLeg(14, 6, phase + 0.35, p.legFar, p.paw);

    this._drawRunTail(ctx, phase);

    // Torso
    const bodyGrad = ctx.createLinearGradient(0, -14, 0, 14);
    bodyGrad.addColorStop(0, p.bodyLight);
    bodyGrad.addColorStop(0.55, p.body);
    bodyGrad.addColorStop(1, p.bodyDark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-1, 1, p.legScale < 0.8 ? 26 : 24, 13.5, -0.05, 0, Math.PI * 2);
    ctx.fill();
    if (p.curly) this._curls(ctx, -1, 1, 21, 11, 26, 3.6);

    // Chest ruff / white collar
    ctx.fillStyle = p.chest;
    ctx.beginPath();
    ctx.ellipse(17, 2, 10.5, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();
    if (this.breed === 'collie') {
      // White collar ring over the shoulders
      ctx.beginPath();
      ctx.ellipse(13, -4, 6, 12, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Near legs
    const nearLeg = this.breed === 'collie' ? p.body : p.body;
    drawLeg(-13, 8, phase + Math.PI * 1.1, nearLeg, p.paw);
    drawLeg(16, 7, phase, nearLeg, p.paw);

    // Head
    ctx.save();
    ctx.translate(22, -10);
    ctx.rotate(-pitch * 0.45);

    this._drawRunEar(ctx, phase, true);

    const headGrad = ctx.createRadialGradient(-2, -5, 2, 0, 0, 16);
    headGrad.addColorStop(0, p.bodyLight);
    headGrad.addColorStop(0.7, p.body);
    headGrad.addColorStop(1, p.bodyDark);
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 13.2, 0, Math.PI * 2);
    ctx.fill();
    if (p.curly) {
      this._curls(ctx, -2, -8, 9, 5, 10, 3.4); // poodle topknot
    }

    // White blaze on forehead (corgi / collie)
    if (p.blaze) {
      ctx.fillStyle = p.blaze;
      ctx.beginPath();
      ctx.moveTo(3, -12.5);
      ctx.quadraticCurveTo(8, -6, 9, 0);
      ctx.lineTo(4, 0);
      ctx.quadraticCurveTo(2, -6, 3, -12.5);
      ctx.fill();
    }

    // Muzzle
    ctx.fillStyle = p.muzzle;
    ctx.beginPath();
    ctx.ellipse(10.5, 2.5, 8.2, 6.0, 0.08, 0, Math.PI * 2);
    ctx.fill();
    if (this.breed === 'doge') {
      // Shiba cream cheek (urajiro)
      ctx.beginPath();
      ctx.ellipse(4, 5, 6.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tongue + smile
    ctx.fillStyle = '#f28590';
    ctx.beginPath();
    ctx.ellipse(13.5, 7.2, 4.5, 2.6, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b2820';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7.5, 4.8);
    ctx.quadraticCurveTo(12, 6.8, 16.2, 4.2);
    ctx.stroke();

    // Nose
    ctx.fillStyle = p.nose;
    ctx.beginPath();
    ctx.ellipse(17.5, 0.6, 3.0, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    if (p.eyeRing) {
      ctx.fillStyle = p.eyeRing;
      ctx.beginPath();
      ctx.arc(5.5, -2.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#261914';
    ctx.beginPath();
    ctx.arc(5.5, -2.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6.2, -3.2, 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Shiba eyebrow dot
    if (p.brow && this.breed === 'doge') {
      ctx.fillStyle = p.brow;
      ctx.beginPath();
      ctx.ellipse(4.5, -6.5, 2.0, 1.2, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    this._drawRunEar(ctx, phase, false);

    ctx.restore();
    ctx.restore();
  }

  _drawRunTail(ctx, phase) {
    const p = this.pal;
    const wag = Math.sin(phase * 1.8) * 0.28;
    ctx.save();
    ctx.translate(this.pal.legScale < 0.8 ? -25 : -22, -3);

    if (p.tail === 'feather') {
      ctx.rotate(-0.42 + wag);
      const g = ctx.createLinearGradient(0, 0, -24, -8);
      g.addColorStop(0, p.tailBase);
      g.addColorStop(this.breed === 'collie' ? 0.62 : 1, this.breed === 'collie' ? p.tailBase : p.tailTip);
      if (this.breed === 'collie') g.addColorStop(1, p.tailTip);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(-12, -10, -25, -5);
      ctx.quadraticCurveTo(-15, 7, 1, 4);
      ctx.closePath();
      ctx.fill();
    } else if (p.tail === 'pompom') {
      ctx.rotate(-0.95 + wag);
      ctx.strokeStyle = p.bodyDark;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-11, 0);
      ctx.stroke();
      this._curls(ctx, -15, 0, 4.5, 4.5, 8, 2.8);
    } else if (p.tail === 'curl') {
      // Shiba tail curled up over the back
      ctx.rotate(wag * 0.35);
      ctx.strokeStyle = p.tailBase;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.bezierCurveTo(-10, -4, -12, -18, -2, -18);
      ctx.bezierCurveTo(6, -18, 6, -10, 1, -10);
      ctx.stroke();
      ctx.strokeStyle = p.tailTip;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.bezierCurveTo(-3, -18, 4, -16, 1, -11);
      ctx.stroke();
    } else if (p.tail === 'stub') {
      // Corgi fluffy bottom
      ctx.fillStyle = p.bodyLight;
      ctx.beginPath();
      ctx.ellipse(-1, -1, 5.5, 4.5, wag, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // back=true draws the ear behind the head (floppy/curly hang behind), back=false draws upright ears in front
  _drawRunEar(ctx, phase, back) {
    const p = this.pal;
    const flap = Math.sin(phase * 1.15) * 0.24;
    const upright = p.ears === 'pointed' || p.ears === 'bigPointed' || p.ears === 'semi';

    if (back && upright) {
      // far ear peeking behind
      ctx.save();
      ctx.translate(-6, -8);
      ctx.rotate(-0.25 + flap * 0.2);
      ctx.fillStyle = p.earDark;
      const h = p.ears === 'bigPointed' ? 17 : 12;
      ctx.beginPath();
      ctx.moveTo(-5, 2);
      ctx.lineTo(-1, -h);
      ctx.lineTo(5, 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }
    if (back) return;

    ctx.save();
    if (p.ears === 'floppy') {
      ctx.translate(-4, -5);
      ctx.rotate(-0.48 + flap);
      const g = ctx.createLinearGradient(0, 0, -14, 12);
      g.addColorStop(0, p.ear);
      g.addColorStop(1, p.earDark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(-6, 6, 8.5, 5.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.ears === 'curly') {
      ctx.translate(-4, -2);
      ctx.rotate(-0.3 + flap);
      this._curls(ctx, -5, 8, 5, 9, 12, 3.2);
    } else {
      const h = p.ears === 'bigPointed' ? 21 : p.ears === 'semi' ? 14 : 14;
      const w = p.ears === 'bigPointed' ? 8 : 6;
      ctx.translate(-1, -9);
      ctx.rotate(-0.12 + flap * 0.15);
      ctx.fillStyle = p.ear;
      ctx.beginPath();
      ctx.moveTo(-w, 2);
      ctx.lineTo(-1, -h);
      ctx.lineTo(w, 1);
      ctx.closePath();
      ctx.fill();
      if (p.earInner) {
        ctx.fillStyle = p.earInner;
        ctx.beginPath();
        ctx.moveTo(-w * 0.5, 0.5);
        ctx.lineTo(-1, -h * 0.7);
        ctx.lineTo(w * 0.5, 0);
        ctx.closePath();
        ctx.fill();
      }
      if (p.ears === 'semi') {
        // Collie tipped ear: top third folds forward
        ctx.fillStyle = p.earDark;
        ctx.beginPath();
        ctx.moveTo(-3.2, -h * 0.55);
        ctx.lineTo(-1, -h);
        ctx.lineTo(5, -h * 0.45);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 2. Front view — sitting and smiling at the viewer
  // ---------------------------------------------------------------------------
  _drawSitting(ctx, foliage) {
    const p = this.pal;
    const L = p.legScale;
    const s = this.scale * 1.08;
    const t = this.sitTime;
    const pant = Math.sin(t * 10.5);
    const wag = Math.sin(t * (12.5 + this.excitement * 7));
    const headTilt = Math.sin(t * 2.3) * 0.085 + (this.excitement > 0.2 ? 0.06 : 0);
    const drop = (1 - Math.min(1, L)) * 18; // short legs -> body sits lower

    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.fillStyle = 'rgba(32, 25, 18, 0.27)';
    ctx.beginPath();
    ctx.ellipse(0, 6 * s, 29 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(s, s);
    ctx.translate(0, -this.sitBounce / s);

    // Tail behind body
    this._drawSitTail(ctx, wag, drop);

    ctx.save();
    ctx.translate(0, drop);

    // Haunches
    ctx.fillStyle = p.bodyDark;
    ctx.beginPath();
    ctx.ellipse(-16.5, -9, 9.5, 12.5, -0.22, 0, Math.PI * 2);
    ctx.ellipse(16.5, -9, 9.5, 12.5, 0.22, 0, Math.PI * 2);
    ctx.fill();
    if (p.curly) {
      this._curls(ctx, -16.5, -9, 8, 10, 10, 3.2);
      this._curls(ctx, 16.5, -9, 8, 10, 10, 3.2);
    }

    // Torso
    const torsoGrad = ctx.createRadialGradient(-3, -24, 4, 0, -16, 26);
    torsoGrad.addColorStop(0, p.bodyLight);
    torsoGrad.addColorStop(0.65, p.body);
    torsoGrad.addColorStop(1, p.bodyDark);
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.ellipse(0, -16, 18.5, 20.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p.curly) this._curls(ctx, 0, -16, 16, 18, 30, 3.8);

    // Chest bib
    const ruffGrad = ctx.createRadialGradient(0, -24, 2, 0, -21, 15);
    ruffGrad.addColorStop(0, p.chestLight);
    ruffGrad.addColorStop(1, p.chest);
    ctx.fillStyle = ruffGrad;
    ctx.beginPath();
    const bibW = this.breed === 'collie' || this.breed === 'corgi' ? 1.25 : 1.0;
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(-15 * bibW, -12, -16 * bibW, -32, -4, -34);
    ctx.lineTo(4, -34);
    ctx.bezierCurveTo(16 * bibW, -32, 15 * bibW, -12, 0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Front legs (shorter for corgi)
    const legH = 18 * L;
    const legTop = 3 - legH;
    const legColor = this.breed === 'collie' || this.breed === 'corgi' ? p.chest : p.body;
    ctx.fillStyle = legColor;
    ctx.beginPath();
    roundRectPath(ctx, -12.5, legTop, 8.2, legH, 4);
    roundRectPath(ctx, 4.3, legTop, 8.2, legH, 4);
    ctx.fill();
    if (p.curly) {
      // poodle leg pom-poms
      this._curls(ctx, -8.4, 0, 5, 3.5, 6, 2.8);
      this._curls(ctx, 8.4, 0, 5, 3.5, 6, 2.8);
    }

    ctx.fillStyle = p.paw;
    ctx.beginPath();
    ctx.ellipse(-8.5, 4, 6.2, 4.0, 0, 0, Math.PI * 2);
    ctx.ellipse(8.5, 4, 6.2, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 95, 70, 0.35)';
    ctx.lineWidth = 1.0;
    for (const px of [-8.5, 8.5]) {
      ctx.beginPath();
      ctx.moveTo(px - 2, 2.5);
      ctx.lineTo(px - 2, 6.2);
      ctx.moveTo(px + 2, 2.5);
      ctx.lineTo(px + 2, 6.2);
      ctx.stroke();
    }

    // Head
    ctx.save();
    ctx.translate(0, -42 + drop + pant * 0.9);
    ctx.rotate(headTilt);

    this._drawSitEars(ctx, pant, true);

    const faceGrad = ctx.createRadialGradient(-3, -6, 3, 0, 0, 20);
    faceGrad.addColorStop(0, p.bodyLight);
    faceGrad.addColorStop(0.62, p.body);
    faceGrad.addColorStop(1, p.bodyDark);
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(0, -1, 17.5, 16.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheek puffs
    ctx.fillStyle = p.cheek;
    ctx.beginPath();
    ctx.ellipse(-12.5, 3.5, 6.5, 5.5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(12.5, 3.5, 6.5, 5.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    if (p.curly) {
      // Poodle fluffy topknot crown
      this._curls(ctx, 0, -15, 12, 6, 16, 4.0);
    }

    // White blaze stripe (corgi / collie)
    if (p.blaze) {
      ctx.fillStyle = p.blaze;
      ctx.beginPath();
      ctx.moveTo(-1.8, -16);
      ctx.quadraticCurveTo(0, -17, 1.8, -16);
      ctx.lineTo(3.2, -4);
      ctx.quadraticCurveTo(6, 0, 7, 4);
      ctx.lineTo(-7, 4);
      ctx.quadraticCurveTo(-6, 0, -3.2, -4);
      ctx.closePath();
      ctx.fill();
    }

    // Brow markings (golden soft brows, Shiba eyebrow dots)
    if (p.brow) {
      ctx.fillStyle = p.brow;
      ctx.beginPath();
      if (this.breed === 'doge') {
        ctx.ellipse(-6.2, -8.2, 2.2, 1.6, -0.25, 0, Math.PI * 2);
        ctx.ellipse(6.2, -8.2, 2.2, 1.6, 0.25, 0, Math.PI * 2);
      } else {
        ctx.ellipse(-6.5, -6.8, 3.2, 1.9, -0.2, 0, Math.PI * 2);
        ctx.ellipse(6.5, -6.8, 3.2, 1.9, 0.2, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Muzzle
    ctx.fillStyle = p.muzzle;
    ctx.beginPath();
    ctx.ellipse(0, 5.2, this.breed === 'doge' ? 11 : 9.2, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rosy blush
    ctx.fillStyle = 'rgba(240, 126, 132, 0.30)';
    ctx.beginPath();
    ctx.ellipse(-10.8, 2.2, 3.8, 2.3, 0, 0, Math.PI * 2);
    ctx.ellipse(10.8, 2.2, 3.8, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes: sparkle first, then happy ^ ^ squint
    const squint = t > 0.32 && t % 4.2 < 3.55;
    for (const side of [-1, 1]) {
      const ex = side * 6.8;
      if (squint) {
        ctx.strokeStyle = p.eyeLine;
        ctx.lineWidth = 2.35;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 3.6, -1.2);
        ctx.quadraticCurveTo(ex, -5.8, ex + 3.6, -1.2);
        ctx.stroke();
      } else {
        if (p.eyeRing) {
          ctx.fillStyle = p.eyeRing;
          ctx.beginPath();
          ctx.arc(ex, -2.6, 3.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#281a14';
        ctx.beginPath();
        ctx.arc(ex, -2.6, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 0.8, -3.5, 1.05, 0, Math.PI * 2);
        ctx.arc(ex + 0.9, -1.8, 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Open panting mouth + tongue
    const mouthOpen = 1 + pant * 0.16;
    ctx.fillStyle = '#632629';
    ctx.beginPath();
    ctx.moveTo(-5.6, 6.8);
    ctx.quadraticCurveTo(0, 13.5 * mouthOpen, 5.6, 6.8);
    ctx.closePath();
    ctx.fill();

    const tongueGrad = ctx.createLinearGradient(0, 6.5, 0, 15.5);
    tongueGrad.addColorStop(0, '#e56f7c');
    tongueGrad.addColorStop(0.5, '#f7949f');
    tongueGrad.addColorStop(1, '#fbaab3');
    ctx.fillStyle = tongueGrad;
    ctx.beginPath();
    ctx.moveTo(-3.9, 7.6);
    ctx.lineTo(-3.9, 11.5 + pant * 0.9);
    ctx.quadraticCurveTo(0, 16 + pant * 1.1, 3.9, 11.5 + pant * 0.9);
    ctx.lineTo(3.9, 7.6);
    ctx.closePath();
    ctx.fill();

    // ω smile
    ctx.strokeStyle = '#2d1e18';
    ctx.lineWidth = 1.85;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.2, 5.4);
    ctx.quadraticCurveTo(-3.6, 8.8, 0, 5.8);
    ctx.quadraticCurveTo(3.6, 8.8, 7.2, 5.4);
    ctx.stroke();

    // Nose
    ctx.fillStyle = p.nose;
    ctx.beginPath();
    ctx.ellipse(0, 3.0, 3.8, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-1.1, 2.1, 1.3, 0.65, -0.2, 0, Math.PI * 2);
    ctx.fill();

    this._drawSitEars(ctx, pant, false);

    // Little matching leaf/flower on the head
    if (foliage?.atlas?.sprites?.length) {
      ctx.save();
      ctx.translate(4.5, p.curly ? -20 : -16.2);
      ctx.rotate(0.32);
      ctx.drawImage(foliage.atlas.sprites[0], -7.5, -7.5, 15, 15);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  _drawSitTail(ctx, wag, drop) {
    const p = this.pal;
    const dir = wag >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(10 * wag, -12 + drop);

    if (p.tail === 'feather') {
      ctx.rotate(0.55 * wag + dir * 0.45);
      const g = ctx.createLinearGradient(0, 0, 26 * dir, -16);
      g.addColorStop(0, p.tailBase);
      if (this.breed === 'collie') g.addColorStop(0.65, p.tailBase);
      g.addColorStop(1, p.tailTip);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(15 * dir, -6, 15, 6.2, dir * -0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.tail === 'pompom') {
      ctx.rotate(0.45 * wag);
      ctx.strokeStyle = p.bodyDark;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(20 * dir, -14);
      ctx.stroke();
      this._curls(ctx, 22 * dir, -16, 6, 6, 10, 3.2);
    } else if (p.tail === 'curl') {
      // Curled Shiba tail visible behind the shoulder, gently bobbing
      ctx.translate(-10 * wag + 18, -10);
      ctx.rotate(wag * 0.15);
      ctx.strokeStyle = p.tailBase;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 7, Math.PI * 0.9, Math.PI * 2.6);
      ctx.stroke();
      ctx.strokeStyle = p.tailTip;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 7, Math.PI * 1.4, Math.PI * 2.2);
      ctx.stroke();
    } else if (p.tail === 'stub') {
      // Corgi: whole rear wiggles — tiny fluffy stub peeking out
      ctx.fillStyle = p.bodyLight;
      ctx.beginPath();
      ctx.ellipse(16 * dir, -4, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSitEars(ctx, pant, behindFace) {
    const p = this.pal;
    const bounce = pant * 0.045;
    const upright = p.ears === 'pointed' || p.ears === 'bigPointed' || p.ears === 'semi';

    // Floppy & curly ears hang beside the face (drawn behind); upright ears drawn behind too, tips over the skull
    if (!behindFace) return;

    for (const side of [-1, 1]) {
      ctx.save();
      if (p.ears === 'floppy') {
        ctx.translate(side * 15.5, -7);
        ctx.rotate(side * (0.24 + bounce));
        const g = ctx.createLinearGradient(0, -6, side * 8, 18);
        g.addColorStop(0, p.ear);
        g.addColorStop(1, p.earDark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.bezierCurveTo(side * 10, -4, side * 13, 12, side * 6, 19);
        ctx.quadraticCurveTo(0, 21, -side * 2, 11);
        ctx.closePath();
        ctx.fill();
      } else if (p.ears === 'curly') {
        ctx.translate(side * 16.5, 4);
        ctx.rotate(side * bounce);
        this._curls(ctx, 0, 0, 6, 11, 14, 3.4);
      } else if (upright) {
        const big = p.ears === 'bigPointed';
        const h = big ? 30 : 23;
        const w = big ? 9.5 : 7.5;
        const bx = side * (big ? 10.5 : 9.5);
        ctx.translate(bx, -10);
        ctx.rotate(side * (big ? 0.42 : 0.30) + side * bounce * 0.4);
        ctx.fillStyle = p.ear;
        ctx.beginPath();
        ctx.moveTo(-w, 3);
        ctx.quadraticCurveTo(-w * 0.4, -h * 0.6, 0, -h);
        ctx.quadraticCurveTo(w * 0.4, -h * 0.6, w, 3);
        ctx.closePath();
        ctx.fill();
        if (p.earInner) {
          ctx.fillStyle = p.earInner;
          ctx.beginPath();
          ctx.moveTo(-w * 0.5, 1);
          ctx.quadraticCurveTo(-w * 0.2, -h * 0.5, 0, -h * 0.78);
          ctx.quadraticCurveTo(w * 0.2, -h * 0.5, w * 0.5, 1);
          ctx.closePath();
          ctx.fill();
        }
        if (p.ears === 'semi') {
          // Collie tipped ears: upper third folds forward/outward
          ctx.fillStyle = p.earDark;
          ctx.beginPath();
          ctx.moveTo(-w * 0.55, -h * 0.58);
          ctx.lineTo(0, -h);
          ctx.lineTo(w * 0.55, -h * 0.58);
          ctx.quadraticCurveTo(side * w * 0.9, -h * 0.38, side * w * 0.2, -h * 0.42);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}
