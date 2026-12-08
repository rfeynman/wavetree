// js/scene.js — Minimalist atmospheric sky, distant misty hills, quiet far lake, and 5 seasonal realistic grounds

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

function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
    if (k === 'groundStyle') continue;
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

    // Cached Retina seasonal ground overlays (grass blades / fall patches / wet soil sheen)
    this.groundDetailCache = new Map();
    this.prevGroundStyle = 'early_spring';
    this.activeGroundStyle = getSpecies(this.speciesId).atmosphere.groundStyle || 'early_spring';
    this.groundStyleBlend = 1;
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
    this.groundDetailCache.clear();
  }

  setSpecies(speciesId) {
    const sp = getSpecies(speciesId);
    this.speciesId = sp.id;
    this.targetAtmo = parseAtmosphere(sp.atmosphere);

    const nextStyle = sp.atmosphere.groundStyle || 'early_spring';
    if (nextStyle !== this.activeGroundStyle) {
      this.prevGroundStyle = this.activeGroundStyle;
      this.activeGroundStyle = nextStyle;
      this.groundStyleBlend = 0;
    }
  }

  update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    this.time += safeDt;

    const blend = 1 - Math.exp(-3.6 * safeDt);
    if (blend > 0) {
      for (const key of Object.keys(this.targetAtmo)) {
        if (!this.currentAtmo[key]) {
          this.currentAtmo[key] = { ...this.targetAtmo[key] };
        } else {
          this.currentAtmo[key] = lerpColor(this.currentAtmo[key], this.targetAtmo[key], blend);
        }
      }
    }

    if (this.groundStyleBlend < 1) {
      this.groundStyleBlend = Math.min(1, this.groundStyleBlend + safeDt * 2.8);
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

  // ---------------------------------------------------------------------------
  // Baked Retina Seasonal Ground Overlay (Grass / Autumn Turf / Wet Brown Soil)
  // ---------------------------------------------------------------------------
  _getGroundDetailLayer(style) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (this.groundDetailCache.has(style)) {
      return this.groundDetailCache.get(style);
    }

    const { width, height, groundTopY, treeBaseX, treeBaseY } = this.layout;
    const bandTop = Math.max(0, Math.floor(groundTopY - height * 0.03));
    const bandH = Math.max(1, Math.ceil(height - bandTop + 4));

    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    canvas.width = Math.max(1, Math.round(width * this.dpr));
    canvas.height = Math.max(1, Math.round(bandH * this.dpr));

    const gctx = canvas.getContext('2d');
    if (!gctx) return null;

    gctx.save();
    gctx.setTransform(this.dpr, 0, 0, this.dpr, 0, -bandTop * this.dpr);

    // Clip strictly to curved hillside ground polygon
    const step = 10;
    gctx.beginPath();
    gctx.moveTo(0, this.getGroundSurfaceY(0));
    for (let x = step; x <= width; x += step) {
      gctx.lineTo(x, this.getGroundSurfaceY(x));
    }
    gctx.lineTo(width, this.getGroundSurfaceY(width));
    gctx.lineTo(width, height + 4);
    gctx.lineTo(0, height + 4);
    gctx.closePath();
    gctx.clip();

    const seeds = {
      early_spring: 1409,
      mid_spring: 2713,
      autumn_mix: 3917,
      wet_earth_sprouts: 5209,
      brown_pale_grass: 6827,
    };
    const rng = createRng(seeds[style] || 1409);

    const drawMottledPatches = (patchColors, count, rxScale = 0.22, ryScale = 0.05) => {
      for (let i = 0; i < count; i++) {
        const px = rng() * width;
        const surfY = this.getGroundSurfaceY(px);
        const z = Math.pow(rng(), 0.92);
        const py = surfY + z * (height - surfY);
        const rx = width * rxScale * (0.45 + 0.85 * z) * (0.7 + rng() * 0.6);
        const ry = height * ryScale * (0.45 + 0.85 * z) * (0.7 + rng() * 0.6);
        const col = patchColors[i % patchColors.length];

        gctx.save();
        gctx.translate(px, py);
        gctx.scale(1, ry / Math.max(1, rx));
        const grad = gctx.createRadialGradient(0, 0, 1, 0, 0, rx);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        gctx.fillStyle = grad;
        gctx.beginPath();
        gctx.arc(0, 0, rx, 0, Math.PI * 2);
        gctx.fill();
        gctx.restore();
      }
    };

    const drawGrassTufts = ({
      tuftCount,
      bladesPerTuft,
      bladeColors,
      minHeight,
      maxHeight,
      droop = 0.35,
      alphaBase = 0.72,
    }) => {
      gctx.lineCap = 'round';
      for (let t = 0; t < tuftCount; t++) {
        const tx = rng() * width;
        const surfY = this.getGroundSurfaceY(tx);
        // Perspective depth z: 0 near shoreline/horizon, 1 in front foreground
        const z = Math.pow(rng(), 0.88);
        const ty = surfY + 2 + z * (height - surfY - 4);
        const depthScale = 0.36 + 0.96 * z;
        const blades = bladesPerTuft[0] + Math.floor(rng() * (bladesPerTuft[1] - bladesPerTuft[0] + 1));

        for (let b = 0; b < blades; b++) {
          const bx = tx + (rng() - 0.5) * 9 * depthScale;
          const by = ty + (rng() - 0.5) * 2.5 * depthScale;
          const bh = (minHeight + rng() * (maxHeight - minHeight)) * depthScale;
          const lean = (rng() - 0.5) * bh * (0.85 + droop);
          const ctrlX = bx + lean * 0.42;
          const ctrlY = by - bh * 0.62;
          const tipX = bx + lean;
          const tipY = by - bh * (1 - Math.abs(lean / Math.max(1, bh)) * 0.16);

          gctx.strokeStyle = bladeColors[Math.floor(rng() * bladeColors.length)];
          gctx.globalAlpha = alphaBase * (0.55 + 0.45 * z);
          gctx.lineWidth = (0.65 + rng() * 0.55) * (0.6 + 0.65 * z);
          gctx.beginPath();
          gctx.moveTo(bx, by);
          gctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
          gctx.stroke();
        }
      }
      gctx.globalAlpha = 1;
    };

    if (style === 'early_spring') {
      // Cherry: light, fresh new green of early spring sprouts
      drawMottledPatches(
        [
          'rgba(226, 241, 184, 0.34)',
          'rgba(196, 221, 146, 0.26)',
          'rgba(154, 185, 108, 0.20)',
        ],
        20
      );
      drawGrassTufts({
        tuftCount: 230,
        bladesPerTuft: [2, 4],
        bladeColors: ['#dfefb9', '#eef7d2', '#a2bf73', '#c3dc94', '#b1cd80'],
        minHeight: 4.5,
        maxHeight: 9.5,
        droop: 0.25,
        alphaBase: 0.74,
      });
    } else if (style === 'mid_spring') {
      // Peach: light & fresh early-to-mid spring meadow green
      drawMottledPatches(
        [
          'rgba(208, 232, 162, 0.32)',
          'rgba(142, 179, 98, 0.24)',
          'rgba(224, 240, 182, 0.24)',
        ],
        22
      );
      drawGrassTufts({
        tuftCount: 270,
        bladesPerTuft: [2, 5],
        bladeColors: ['#d1e7a6', '#bed98f', '#89ac5d', '#e2f1c0', '#9bbd6d'],
        minHeight: 5.5,
        maxHeight: 11.5,
        droop: 0.32,
        alphaBase: 0.76,
      });
    } else if (style === 'autumn_mix') {
      // Japanese Maple: mixed green and golden-yellow fall grass
      drawMottledPatches(
        [
          'rgba(228, 198, 88, 0.44)',
          'rgba(116, 150, 74, 0.40)',
          'rgba(214, 178, 72, 0.36)',
          'rgba(136, 166, 86, 0.34)',
        ],
        30,
        0.24,
        0.055
      );
      drawGrassTufts({
        tuftCount: 300,
        bladesPerTuft: [2, 5],
        bladeColors: [
          '#7f9f52',
          '#94b264',
          '#6d8e46',
          '#e5ca67',
          '#f0da80',
          '#d5b54f',
          '#c5bc68',
        ],
        minHeight: 6.0,
        maxHeight: 12.5,
        droop: 0.42,
        alphaBase: 0.80,
      });
    } else if (style === 'wet_earth_sprouts' || style === 'wet_earth') {
      // Willow: damp, moist brown earth with fresh light-green patches & tender sprouts starting to grow
      drawMottledPatches(
        [
          'rgba(54, 40, 29, 0.32)',
          'rgba(98, 79, 61, 0.24)',
          'rgba(46, 34, 25, 0.26)',
        ],
        20,
        0.24,
        0.046
      );

      // Soft glowing patches of tender light new green emerging across the damp brown soil
      drawMottledPatches(
        [
          'rgba(182, 216, 118, 0.42)',
          'rgba(198, 228, 136, 0.36)',
          'rgba(154, 194, 96, 0.34)',
          'rgba(210, 236, 152, 0.28)',
        ],
        26,
        0.19,
        0.042
      );

      // Damp waterlogged shoreline mud band & subtle sky-reflecting wet moisture glints
      const shoreWet = gctx.createLinearGradient(0, groundTopY - 8, 0, groundTopY + height * 0.06);
      shoreWet.addColorStop(0, 'rgba(46, 36, 28, 0.34)');
      shoreWet.addColorStop(0.35, 'rgba(196, 212, 216, 0.15)');
      shoreWet.addColorStop(1, 'rgba(46, 36, 28, 0)');
      gctx.fillStyle = shoreWet;
      gctx.fillRect(0, groundTopY - 12, width, height * 0.085);

      // Subtle horizontal wet-soil sheen puddles reflecting skylight
      for (let w = 0; w < 16; w++) {
        const wx = rng() * width;
        const surfY = this.getGroundSurfaceY(wx);
        const z = Math.pow(rng(), 1.15);
        const wy = surfY + 4 + z * (height - surfY - 10);
        const rx = (16 + rng() * 42) * (0.55 + 0.8 * z);
        const ry = (2.0 + rng() * 4.0) * (0.55 + 0.7 * z);

        gctx.save();
        gctx.translate(wx, wy);
        gctx.scale(1, ry / Math.max(1, rx));
        const sheen = gctx.createRadialGradient(0, 0, 0.5, 0, 0, rx);
        sheen.addColorStop(0, 'rgba(216, 226, 232, 0.16)');
        sheen.addColorStop(0.55, 'rgba(186, 196, 202, 0.07)');
        sheen.addColorStop(1, 'rgba(216, 226, 232, 0)');
        gctx.fillStyle = sheen;
        gctx.beginPath();
        gctx.arc(0, 0, rx, 0, Math.PI * 2);
        gctx.fill();
        gctx.restore();
      }

      // Fine bare-soil mineral speckles
      for (let p = 0; p < 110; p++) {
        const px = rng() * width;
        const surfY = this.getGroundSurfaceY(px);
        const z = rng();
        const py = surfY + 3 + z * (height - surfY - 4);
        const r = (0.6 + rng() * 1.2) * (0.5 + 0.7 * z);
        gctx.fillStyle =
          rng() > 0.42 ? 'rgba(42, 31, 23, 0.25)' : 'rgba(156, 138, 120, 0.20)';
        gctx.beginPath();
        gctx.ellipse(px, py, r * 1.4, r * 0.75, 0, 0, Math.PI * 2);
        gctx.fill();
      }

      // Tender young light-green grass sprouts emerging in natural clusters across the wet brown ground
      drawGrassTufts({
        tuftCount: 165,
        bladesPerTuft: [2, 4],
        bladeColors: ['#d4eb9e', '#e5f5bc', '#bce07e', '#a6cc68', '#c8e48e'],
        minHeight: 3.5,
        maxHeight: 8.0,
        droop: 0.22,
        alphaBase: 0.82,
      });
    } else if (style === 'brown_pale_grass') {
      // Ginkgo: brown earth ground with pale whitish-yellow dry autumn/winter grass
      drawMottledPatches(
        [
          'rgba(86, 66, 48, 0.30)',
          'rgba(238, 229, 192, 0.18)',
          'rgba(112, 88, 64, 0.26)',
          'rgba(246, 239, 210, 0.15)',
        ],
        26,
        0.22,
        0.048
      );
      drawGrassTufts({
        tuftCount: 255,
        bladesPerTuft: [2, 5],
        bladeColors: ['#f6f0d6', '#fffbee', '#ece1b4', '#e3d39a', '#f2e8c4'],
        minHeight: 6.0,
        maxHeight: 13.0,
        droop: 0.52,
        alphaBase: 0.82,
      });
    }

    // Subtle natural soil bareness right around the trunk root collar
    const rootClear = gctx.createRadialGradient(
      treeBaseX,
      treeBaseY + 1,
      2,
      treeBaseX,
      treeBaseY + 2,
      Math.max(22, width * 0.08)
    );
    rootClear.addColorStop(0, 'rgba(72, 56, 42, 0.28)');
    rootClear.addColorStop(1, 'rgba(72, 56, 42, 0)');
    gctx.fillStyle = rootClear;
    gctx.beginPath();
    gctx.ellipse(
      treeBaseX,
      treeBaseY + 2,
      Math.max(22, width * 0.08),
      Math.max(6, height * 0.012),
      0,
      0,
      Math.PI * 2
    );
    gctx.fill();

    gctx.restore();

    const layer = { canvas, bandTop, bandH };
    this.groundDetailCache.set(style, layer);
    return layer;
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

    // Seasonal base ground gradient
    const groundGrad = ctx.createLinearGradient(0, groundTopY - 12, 0, height);
    groundGrad.addColorStop(0, toRgba(a.groundTop));
    groundGrad.addColorStop(0.38, toRgba(a.groundMid));
    groundGrad.addColorStop(1, toRgba(a.groundBottom));
    ctx.fillStyle = groundGrad;
    ctx.fill();

    // Clip to ground plane for sunlit wash & seasonal grass / wet soil detail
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
    knollGrad.addColorStop(0, 'rgba(255, 252, 242, 0.12)');
    knollGrad.addColorStop(0.65, 'rgba(255, 252, 242, 0.04)');
    knollGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = knollGrad;
    ctx.fillRect(0, groundTopY - 16, width, height - groundTopY + 16);

    // Draw baked Retina seasonal ground texture (with smooth cross-fade when switching trees)
    if (this.groundStyleBlend < 1 && this.prevGroundStyle) {
      const prevLayer = this._getGroundDetailLayer(this.prevGroundStyle);
      if (prevLayer) {
        ctx.save();
        ctx.globalAlpha = 1 - this.groundStyleBlend;
        ctx.drawImage(prevLayer.canvas, 0, prevLayer.bandTop, width, prevLayer.bandH);
        ctx.restore();
      }
    }
    const activeLayer = this._getGroundDetailLayer(this.activeGroundStyle);
    if (activeLayer) {
      ctx.save();
      ctx.globalAlpha = this.groundStyleBlend;
      ctx.drawImage(activeLayer.canvas, 0, activeLayer.bandTop, width, activeLayer.bandH);
      ctx.restore();
    }

    // Subtle foreground depth vignette near bottom edge so large front fallen leaves pop vividly
    const fgGrad = ctx.createLinearGradient(0, height * 0.80, 0, height);
    fgGrad.addColorStop(0, 'rgba(36, 33, 27, 0)');
    fgGrad.addColorStop(1, 'rgba(36, 33, 27, 0.14)');
    ctx.fillStyle = fgGrad;
    ctx.fillRect(0, height * 0.80, width, height * 0.20);

    // Delicate lakeside edge highlight along the curved shoreline
    ctx.beginPath();
    ctx.moveTo(0, this.getGroundSurfaceY(0) + 0.8);
    for (let x = step; x <= width; x += step) {
      ctx.lineTo(x, this.getGroundSurfaceY(x) + 0.8);
    }
    ctx.lineTo(width, this.getGroundSurfaceY(width) + 0.8);
    ctx.strokeStyle =
      this.activeGroundStyle === 'wet_earth_sprouts'
        ? 'rgba(216, 226, 232, 0.34)'
        : 'rgba(246, 244, 235, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }
}
