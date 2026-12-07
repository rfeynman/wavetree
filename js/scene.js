// js/scene.js — Minimalist atmospheric sky, distant misty hills, quiet far lake, and curved ground plane

import { getSpecies } from './species.js';

export function computeGroundSurfaceY(x, layout) {
  const { width, height, groundTopY } = layout;
  const nx = x / Math.max(1, width) - 0.5;
  // Gentle lakeside mound under the tree tapering softly toward left/right shoreline
  const mound = -Math.exp(-nx * nx * 13.5) * (height * 0.014);
  const wave =
    Math.sin(nx * Math.PI * 1.12 - 0.25) * (height * 0.0085) +
    Math.cos(nx * Math.PI * 2.1 + 0.45) * (height * 0.0032);
  return groundTopY + mound + wave;
}

function parseColor(str) {
  if (!str || typeof str !== 'string') return { r: 220, g: 220, b: 220, a: 1 };
  const s = str.trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: 1,
    };
  }
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const parts = m[1].split(',').map((p) => parseFloat(p.trim()));
    return {
      r: parts[0] ?? 200,
      g: parts[1] ?? 200,
      b: parts[2] ?? 200,
      a: parts[3] ?? 1,
    };
  }
  return { r: 220, g: 220, b: 220, a: 1 };
}

function lerpColor(c1, c2, t) {
  return {
    r: c1.r + (c2.r - c1.r) * t,
    g: c1.g + (c2.g - c1.g) * t,
    b: c1.b + (c2.b - c1.b) * t,
    a: c1.a + (c2.a - c1.a) * t,
  };
}

function toRgba(c, alphaMult = 1) {
  const a = Math.max(0, Math.min(1, c.a * alphaMult));
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${a.toFixed(3)})`;
}

function parseAtmosphere(atmo) {
  const out = {};
  for (const [k, v] of Object.entries(atmo)) {
    out[k] = parseColor(v);
  }
  return out;
}

export class LandscapeScene {
  constructor() {
    this.width = 390;
    this.height = 844;
    this.dpr = 2;
    this.time = 0;

    this.speciesId = 'cherry';
    const initial = parseAtmosphere(getSpecies(this.speciesId).atmosphere);
    this.currentAtmo = initial;
    this.targetAtmo = parseAtmosphere(getSpecies(this.speciesId).atmosphere);

    this.layout = this._computeLayout(this.width, this.height);
    this.shimmers = this._createShimmerLines();
  }

  _computeLayout(width, height) {
    return {
      width,
      height,
      horizonY: height * 0.55,
      lakeTopY: height * 0.555,
      lakeBottomY: height * 0.676,
      groundTopY: height * 0.664,
      treeBaseX: width * 0.5,
      treeBaseY: height * 0.706,
    };
  }

  _createShimmerLines() {
    // 9 calm horizontal water shimmer strokes at varying depths across the quiet lake
    return [
      { nx: 0.24, ny: 0.16, nw: 0.14, speed: 0.35, phase: 0.2, alpha: 0.22, thickness: 0.8 },
      { nx: 0.68, ny: 0.22, nw: 0.18, speed: 0.28, phase: 1.4, alpha: 0.25, thickness: 0.9 },
      { nx: 0.48, ny: 0.31, nw: 0.22, speed: 0.22, phase: 2.3, alpha: 0.28, thickness: 1.0 },
      { nx: 0.16, ny: 0.42, nw: 0.12, speed: 0.31, phase: 3.1, alpha: 0.20, thickness: 0.9 },
      { nx: 0.78, ny: 0.48, nw: 0.15, speed: 0.26, phase: 0.9, alpha: 0.24, thickness: 1.0 },
      { nx: 0.52, ny: 0.58, nw: 0.24, speed: 0.19, phase: 4.0, alpha: 0.30, thickness: 1.1 },
      { nx: 0.31, ny: 0.69, nw: 0.17, speed: 0.25, phase: 5.1, alpha: 0.24, thickness: 1.1 },
      { nx: 0.64, ny: 0.77, nw: 0.19, speed: 0.21, phase: 2.9, alpha: 0.26, thickness: 1.2 },
      { nx: 0.42, ny: 0.87, nw: 0.21, speed: 0.18, phase: 1.7, alpha: 0.22, thickness: 1.2 },
    ];
  }

  resize(width, height, dpr = 1) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = dpr;
    this.layout = this._computeLayout(this.width, this.height);
  }

  setSpecies(speciesId) {
    const sp = getSpecies(speciesId);
    this.speciesId = sp.id;
    this.targetAtmo = parseAtmosphere(sp.atmosphere);
  }

  update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    this.time += safeDt;

    // Smooth atmospheric color transition
    const blend = 1 - Math.exp(-3.6 * safeDt);
    if (blend > 0) {
      for (const key of Object.keys(this.targetAtmo)) {
        this.currentAtmo[key] = lerpColor(this.currentAtmo[key], this.targetAtmo[key], blend);
      }
    }
  }

  getLayout() {
    return { ...this.layout };
  }

  getGroundSurfaceY(x) {
    return computeGroundSurfaceY(x, this.layout);
  }

  _buildHillPath(ctx, baseY, amp, phaseOffset, freqScale) {
    const { width, height } = this.layout;
    const steps = 28;
    ctx.beginPath();
    ctx.moveTo(0, baseY + height * 0.03);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * width;
      const ridge =
        Math.sin(u * Math.PI * 1.6 * freqScale + phaseOffset) * amp * 0.58 +
        Math.sin(u * Math.PI * 3.4 * freqScale + phaseOffset * 1.9) * amp * 0.28 +
        Math.cos(u * Math.PI * 0.8 + 0.5) * amp * 0.22;
      const y = baseY - Math.abs(ridge) * 0.65 - ridge * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, baseY + height * 0.03);
    ctx.closePath();
  }

  drawBackground(ctx) {
    const { width, height, horizonY, lakeTopY, lakeBottomY, treeBaseX } = this.layout;
    const a = this.currentAtmo;

    ctx.save();

    // 1. Serene vertical sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, lakeTopY + 12);
    skyGrad.addColorStop(0, toRgba(a.skyTop));
    skyGrad.addColorStop(0.55, toRgba(a.skyMid));
    skyGrad.addColorStop(1, toRgba(a.skyHorizon));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, lakeTopY + 14);

    // Soft atmospheric morning glow (upper-left bias matching tree lighting)
    const glowX = width * 0.28;
    const glowY = height * 0.22;
    const glowR = Math.max(width, height) * 0.55;
    const sunGrad = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, glowR);
    sunGrad.addColorStop(0, toRgba(a.sunGlow));
    sunGrad.addColorStop(0.6, toRgba(a.sunGlow, 0.35));
    sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, width, lakeTopY + 10);

    // 2. Distant misty mountain / hill silhouettes veiled in horizon fog
    this._buildHillPath(ctx, horizonY + height * 0.006, height * 0.048, 0.7, 1.0);
    const farHillGrad = ctx.createLinearGradient(0, horizonY - height * 0.045, 0, lakeTopY + 4);
    farHillGrad.addColorStop(0, toRgba(a.hillFar));
    farHillGrad.addColorStop(0.75, toRgba(a.hillFar, 0.45));
    farHillGrad.addColorStop(1, toRgba(a.skyHorizon, 0.12));
    ctx.fillStyle = farHillGrad;
    ctx.fill();

    this._buildHillPath(ctx, lakeTopY + 2, height * 0.032, 2.35, 1.28);
    const nearHillGrad = ctx.createLinearGradient(0, lakeTopY - height * 0.035, 0, lakeTopY + 4);
    nearHillGrad.addColorStop(0, toRgba(a.hillNear));
    nearHillGrad.addColorStop(0.82, toRgba(a.hillNear, 0.5));
    nearHillGrad.addColorStop(1, toRgba(a.skyHorizon, 0.25));
    ctx.fillStyle = nearHillGrad;
    ctx.fill();

    // 3. Quiet distant lake
    const lakeH = lakeBottomY - lakeTopY;
    const lakeGrad = ctx.createLinearGradient(0, lakeTopY, 0, lakeBottomY + 16);
    lakeGrad.addColorStop(0, toRgba(a.lakeTop));
    lakeGrad.addColorStop(0.32, toRgba(lerpColor(a.lakeTop, a.lakeBottom, 0.45)));
    lakeGrad.addColorStop(1, toRgba(a.lakeBottom));
    ctx.fillStyle = lakeGrad;
    ctx.fillRect(0, lakeTopY, width, lakeH + 22);

    // Faint inverted mirror reflection of distant hills on water surface
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, lakeTopY, width, lakeH + 8);
    ctx.clip();

    ctx.save();
    ctx.translate(0, lakeTopY * 2 + 2);
    ctx.scale(1, -0.58);
    this._buildHillPath(ctx, lakeTopY + 2, height * 0.032, 2.35, 1.28);
    ctx.fillStyle = toRgba(a.hillNear, 0.16);
    ctx.fill();
    ctx.restore();

    // Subtle faint reflection tint of the tree crown hue on the far lake
    const reflY = lakeTopY + lakeH * 0.46;
    const reflRx = Math.min(width * 0.28, height * 0.15);
    const reflRy = lakeH * 0.42;
    const reflGrad = ctx.createRadialGradient(treeBaseX, reflY, 2, treeBaseX, reflY, reflRx);
    reflGrad.addColorStop(0, toRgba(a.reflectionTint, 0.85));
    reflGrad.addColorStop(0.55, toRgba(a.reflectionTint, 0.42));
    reflGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.save();
    ctx.translate(treeBaseX, reflY);
    ctx.scale(1, reflRy / Math.max(1, reflRx));
    ctx.translate(-treeBaseX, -reflY);
    ctx.fillStyle = reflGrad;
    ctx.fillRect(treeBaseX - reflRx, reflY - reflRx, reflRx * 2, reflRx * 2);
    ctx.restore();

    // Fine horizon mist soften strip along far lakeshore
    const mistGrad = ctx.createLinearGradient(0, lakeTopY - 4, 0, lakeTopY + 11);
    mistGrad.addColorStop(0, toRgba(a.skyHorizon, 0.55));
    mistGrad.addColorStop(1, toRgba(a.skyHorizon, 0));
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, lakeTopY - 4, width, 15);

    // Subtle hairline horizontal water shimmer strokes
    ctx.lineCap = 'round';
    for (let i = 0; i < this.shimmers.length; i++) {
      const s = this.shimmers[i];
      const drift = Math.sin(this.time * s.speed + s.phase) * (width * 0.018);
      const pulse = 0.65 + 0.35 * Math.sin(this.time * (s.speed * 1.4) + s.phase * 1.7);
      const cx = s.nx * width + drift;
      const y = lakeTopY + s.ny * lakeH;
      const halfW = s.nw * width * 0.5 * (0.88 + 0.12 * pulse);

      const lineGrad = ctx.createLinearGradient(cx - halfW, y, cx + halfW, y);
      lineGrad.addColorStop(0, 'rgba(255, 253, 248, 0)');
      lineGrad.addColorStop(0.35, `rgba(255, 253, 248, ${(s.alpha * pulse).toFixed(3)})`);
      lineGrad.addColorStop(0.65, `rgba(255, 253, 248, ${(s.alpha * pulse).toFixed(3)})`);
      lineGrad.addColorStop(1, 'rgba(255, 253, 248, 0)');

      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = s.thickness;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, y);
      ctx.lineTo(cx + halfW, y);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  drawGroundBase(ctx) {
    const { width, height, groundTopY, treeBaseX, treeBaseY } = this.layout;
    const a = this.currentAtmo;

    ctx.save();

    // Gently curved hillside/shoreline path
    const step = 12;
    ctx.beginPath();
    ctx.moveTo(0, this.getGroundSurfaceY(0));
    for (let x = step; x <= width; x += step) {
      ctx.lineTo(x, this.getGroundSurfaceY(x));
    }
    ctx.lineTo(width, this.getGroundSurfaceY(width));
    ctx.lineTo(width, height + 2);
    ctx.lineTo(0, height + 2);
    ctx.closePath();

    // Warm mineral minimalist earth gradient (contrasts cleanly with all 5 leaf colors)
    const groundGrad = ctx.createLinearGradient(0, groundTopY - 12, 0, height);
    groundGrad.addColorStop(0, toRgba(a.groundTop));
    groundGrad.addColorStop(0.36, toRgba(a.groundMid));
    groundGrad.addColorStop(1, toRgba(a.groundBottom));
    ctx.fillStyle = groundGrad;
    ctx.fill();

    // Clip to ground plane for subtle atmospheric depth washes
    ctx.clip();

    // Subtle sunlit rise around the midground tree knoll
    const knollGrad = ctx.createRadialGradient(
      treeBaseX - width * 0.06,
      treeBaseY + height * 0.01,
      4,
      treeBaseX,
      treeBaseY + height * 0.03,
      width * 0.56
    );
    knollGrad.addColorStop(0, 'rgba(255, 250, 240, 0.10)');
    knollGrad.addColorStop(0.65, 'rgba(255, 250, 240, 0.03)');
    knollGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = knollGrad;
    ctx.fillRect(0, groundTopY - 16, width, height - groundTopY + 16);

    // Subtle foreground depth darkening near bottom edge so large front leaves pop vividly
    const fgGrad = ctx.createLinearGradient(0, height * 0.78, 0, height);
    fgGrad.addColorStop(0, 'rgba(42, 38, 33, 0)');
    fgGrad.addColorStop(1, 'rgba(42, 38, 33, 0.16)');
    ctx.fillStyle = fgGrad;
    ctx.fillRect(0, height * 0.78, width, height * 0.22);

    // Delicate lakeside edge mist highlight along the curved shoreline
    ctx.beginPath();
    ctx.moveTo(0, this.getGroundSurfaceY(0) + 0.8);
    for (let x = step; x <= width; x += step) {
      ctx.lineTo(x, this.getGroundSurfaceY(x) + 0.8);
    }
    ctx.lineTo(width, this.getGroundSurfaceY(width) + 0.8);
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.30)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
  }
}
