// js/leaves.js — HiDPI botanical sprite atlas, decaying drop physics, and perspective foreground ground carpet

import { getSpecies, computeResonanceResponse } from './species.js';
import { computeGroundSurfaceY } from './scene.js';

const SPRITE_SIZE = 144;
const PETAL_SPRITE_SIZE = 104;
const CLUSTER_SPRITE_SIZE = 192;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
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

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// -----------------------------------------------------------------------------
// Procedural High-Resolution Botanical Sprite Renderers
// -----------------------------------------------------------------------------
function drawSakuraBlossom(ctx, size, color, accent) {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.41;

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5 - Math.PI * 0.5);

    const grad = ctx.createRadialGradient(0, -r * 0.08, r * 0.04, 0, -r * 0.42, r * 0.92);
    grad.addColorStop(0, accent.innerShade);
    grad.addColorStop(0.28, color);
    grad.addColorStop(1, color);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.36, -r * 0.24, -r * 0.46, -r * 0.72, -r * 0.20, -r * 0.96);
    ctx.quadraticCurveTo(-r * 0.08, -r * 0.92, 0, -r * 0.74); // iconic V-notch cleft
    ctx.quadraticCurveTo(r * 0.08, -r * 0.92, r * 0.20, -r * 0.96);
    ctx.bezierCurveTo(r * 0.46, -r * 0.72, r * 0.36, -r * 0.24, 0, 0);
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = accent.outline;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Subtle delicate inner petal fold lines
    ctx.strokeStyle = accent.innerShade;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-r * 0.03, -r * 0.14);
    ctx.quadraticCurveTo(-r * 0.11, -r * 0.42, -r * 0.08, -r * 0.68);
    ctx.moveTo(r * 0.03, -r * 0.14);
    ctx.quadraticCurveTo(r * 0.11, -r * 0.42, r * 0.08, -r * 0.68);
    ctx.stroke();

    ctx.restore();
  }

  // Central crimson cup & golden pollen stamens
  ctx.fillStyle = accent.center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  const stamenCount = 10;
  ctx.strokeStyle = accent.center;
  ctx.lineWidth = 1.1;
  for (let s = 0; s < stamenCount; s++) {
    const a = (s * Math.PI * 2) / stamenCount + 0.18;
    const len = r * (0.18 + (s % 2) * 0.06);
    const sx = Math.cos(a) * len;
    const sy = Math.sin(a) * len;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.06, Math.sin(a) * r * 0.06);
    ctx.lineTo(sx, sy);
    ctx.stroke();

    ctx.fillStyle = accent.stamen;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSakuraPetal(ctx, size, color, accent) {
  const cx = size * 0.5;
  const cy = size * 0.56;
  const r = size * 0.39;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);

  const grad = ctx.createLinearGradient(0, r * 0.25, 0, -r * 0.95);
  grad.addColorStop(0, accent.innerShade);
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, color);

  ctx.beginPath();
  ctx.moveTo(0, r * 0.22);
  ctx.bezierCurveTo(-r * 0.44, -r * 0.12, -r * 0.48, -r * 0.68, -r * 0.20, -r * 0.92);
  ctx.quadraticCurveTo(-r * 0.07, -r * 0.87, 0, -r * 0.70);
  ctx.quadraticCurveTo(r * 0.07, -r * 0.87, r * 0.20, -r * 0.92);
  ctx.bezierCurveTo(r * 0.48, -r * 0.68, r * 0.42, -r * 0.12, 0, r * 0.22);
  ctx.closePath();

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = accent.outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function drawPeachBlossom(ctx, size, color, accent) {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.41;

  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5 - Math.PI * 0.5);

    const grad = ctx.createRadialGradient(0, -r * 0.08, r * 0.05, 0, -r * 0.45, r * 0.90);
    grad.addColorStop(0, accent.innerShade);
    grad.addColorStop(0.32, color);
    grad.addColorStop(0.88, color);
    grad.addColorStop(1, '#ede3d6');

    // Plump rounded peach petal (no V-notch)
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.42, -r * 0.22, -r * 0.48, -r * 0.82, 0, -r * 0.94);
    ctx.bezierCurveTo(r * 0.48, -r * 0.82, r * 0.42, -r * 0.22, 0, 0);
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();

    // Crisp delicate warm edge so white blossoms pop against sky and ground alike
    ctx.strokeStyle = accent.outline;
    ctx.lineWidth = 1.85;
    ctx.stroke();

    // Faint warm petal vein crease
    ctx.strokeStyle = 'rgba(202, 182, 168, 0.42)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.14);
    ctx.quadraticCurveTo(-r * 0.05, -r * 0.48, -r * 0.02, -r * 0.72);
    ctx.stroke();

    ctx.restore();
  }

  // Delicate rose-blush throat & golden-rose stamens
  ctx.fillStyle = accent.center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
  ctx.fill();

  const stamenCount = 11;
  ctx.strokeStyle = accent.center;
  ctx.lineWidth = 1.1;
  for (let s = 0; s < stamenCount; s++) {
    const a = (s * Math.PI * 2) / stamenCount;
    const len = r * (0.20 + (s % 2) * 0.06);
    const sx = Math.cos(a) * len;
    const sy = Math.sin(a) * len;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.06, Math.sin(a) * r * 0.06);
    ctx.lineTo(sx, sy);
    ctx.stroke();

    ctx.fillStyle = accent.stamen;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPeachPetal(ctx, size, color, accent) {
  const cx = size * 0.5;
  const cy = size * 0.56;
  const r = size * 0.39;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.15);

  const grad = ctx.createLinearGradient(0, r * 0.25, 0, -r * 0.92);
  grad.addColorStop(0, accent.innerShade);
  grad.addColorStop(0.38, color);
  grad.addColorStop(1, '#f4ebe0');

  ctx.beginPath();
  ctx.moveTo(0, r * 0.24);
  ctx.bezierCurveTo(-r * 0.44, -r * 0.10, -r * 0.48, -r * 0.78, 0, -r * 0.92);
  ctx.bezierCurveTo(r * 0.48, -r * 0.78, r * 0.44, -r * 0.10, 0, r * 0.24);
  ctx.closePath();

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = accent.outline;
  ctx.lineWidth = 1.7;
  ctx.stroke();

  ctx.restore();
}

function drawMapleLeaf(ctx, size, color, accent) {
  const cx = size * 0.5;
  const cy = size * 0.66;
  const scale = size * 0.39;

  ctx.save();
  ctx.translate(cx, cy);

  // Slender maple petiole stem
  ctx.strokeStyle = accent.center;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(scale * 0.04, scale * 0.26, -scale * 0.04, scale * 0.46);
  ctx.stroke();

  // 7-lobed palmate Acer palmatum blade
  const lobes = [
    { angle: -Math.PI * 0.5 - 2.06, len: 0.48, width: 0.13 },
    { angle: -Math.PI * 0.5 - 1.32, len: 0.84, width: 0.18 },
    { angle: -Math.PI * 0.5 - 0.64, len: 1.06, width: 0.21 },
    { angle: -Math.PI * 0.5, len: 1.18, width: 0.22 },
    { angle: -Math.PI * 0.5 + 0.64, len: 1.06, width: 0.21 },
    { angle: -Math.PI * 0.5 + 1.32, len: 0.84, width: 0.18 },
    { angle: -Math.PI * 0.5 + 2.06, len: 0.48, width: 0.13 },
  ];

  ctx.beginPath();
  ctx.moveTo(0, 0);

  for (let i = 0; i < lobes.length; i++) {
    const l = lobes[i];
    const cos = Math.cos(l.angle);
    const sin = Math.sin(l.angle);
    const nx = -sin;
    const ny = cos;

    const L = l.len * scale;
    const W = l.width * scale;

    // Left shoulder & sharp serration notch
    ctx.lineTo(cos * L * 0.36 + nx * W * 0.66, sin * L * 0.36 + ny * W * 0.66);
    ctx.lineTo(cos * L * 0.55 + nx * W * 0.85, sin * L * 0.55 + ny * W * 0.85);
    ctx.lineTo(cos * L * 0.63 + nx * W * 0.42, sin * L * 0.63 + ny * W * 0.42);
    // Sharp acuminate lobe tip
    ctx.lineTo(cos * L, sin * L);
    // Right shoulder & serration notch
    ctx.lineTo(cos * L * 0.63 - nx * W * 0.42, sin * L * 0.63 - ny * W * 0.42);
    ctx.lineTo(cos * L * 0.55 - nx * W * 0.85, sin * L * 0.55 - ny * W * 0.85);
    ctx.lineTo(cos * L * 0.36 - nx * W * 0.66, sin * L * 0.36 - ny * W * 0.66);

    // Deep sinus valley between lobes
    if (i < lobes.length - 1) {
      const nextA = lobes[i + 1].angle;
      const midA = (l.angle + nextA) * 0.5;
      const sinusR = (i === 0 || i === lobes.length - 2 ? 0.17 : 0.25) * scale;
      ctx.lineTo(Math.cos(midA) * sinusR, Math.sin(midA) * sinusR);
    }
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(0, -scale * 0.36, scale * 0.05, 0, -scale * 0.42, scale * 1.15);
  grad.addColorStop(0, color);
  grad.addColorStop(0.7, color);
  grad.addColorStop(1, accent.center);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = accent.outline;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Radiating crimson palmate veins
  ctx.strokeStyle = accent.vein;
  ctx.lineWidth = 1.05;
  for (let i = 0; i < lobes.length; i++) {
    const l = lobes[i];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(l.angle) * l.len * scale * 0.84, Math.sin(l.angle) * l.len * scale * 0.84);
    ctx.stroke();
  }

  ctx.restore();
}

function drawWillowLeaf(ctx, size, color, accent) {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const halfLen = size * 0.43;
  const halfW = size * 0.105;

  ctx.save();
  ctx.translate(cx, cy);
  // Orient horizontally/diagonally cleanly inside sprite box so rotation maps accurately
  ctx.rotate(-Math.PI * 0.25);

  // Subtle curved lance outline (slight natural S-grace)
  ctx.beginPath();
  ctx.moveTo(-halfLen, 0);
  ctx.bezierCurveTo(
    -halfLen * 0.45,
    -halfW * 1.35,
    halfLen * 0.38,
    -halfW * 0.95,
    halfLen,
    halfW * 0.16
  );
  ctx.bezierCurveTo(
    halfLen * 0.38,
    halfW * 1.05,
    -halfLen * 0.45,
    halfW * 1.15,
    -halfLen,
    0
  );
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, -halfW, 0, halfW);
  grad.addColorStop(0, color);
  grad.addColorStop(0.5, color);
  grad.addColorStop(0.52, accent.innerShade);
  grad.addColorStop(1, color);

  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = accent.outline;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Delicate curved midrib & short petiole stem
  ctx.strokeStyle = accent.vein;
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-halfLen * 1.12, -halfW * 0.12);
  ctx.quadraticCurveTo(0, -halfW * 0.15, halfLen * 0.92, halfW * 0.14);
  ctx.stroke();

  ctx.restore();
}

function drawGinkgoLeaf(ctx, size, color, accent) {
  const cx = size * 0.5;
  const cy = size * 0.72;
  const r = size * 0.54;

  ctx.save();
  ctx.translate(cx, cy);

  // Slender ginkgo petiole stem
  ctx.strokeStyle = accent.center;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(r * 0.05, r * 0.22, -r * 0.03, r * 0.38);
  ctx.stroke();

  // Iconic biloba fan blade with central cleft notch
  const halfFan = 1.02; // ~117 deg total fan
  const aLeft = -Math.PI * 0.5 - halfFan;
  const aRight = -Math.PI * 0.5 + halfFan;

  const lx = Math.cos(aLeft) * r;
  const ly = Math.sin(aLeft) * r;
  const rx = Math.cos(aRight) * r;
  const ry = Math.sin(aRight) * r;

  const leftPeakA = -Math.PI * 0.5 - halfFan * 0.42;
  const rightPeakA = -Math.PI * 0.5 + halfFan * 0.42;
  const cleftR = r * 0.70;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  // Left straight/concave margin
  ctx.quadraticCurveTo(lx * 0.45, ly * 0.35, lx, ly);
  // Left undulating scalloped outer fan arc to central cleft
  ctx.bezierCurveTo(
    Math.cos(aLeft + 0.24) * r * 1.07,
    Math.sin(aLeft + 0.24) * r * 1.07,
    Math.cos(leftPeakA) * r * 1.08,
    Math.sin(leftPeakA) * r * 1.08,
    Math.cos(-Math.PI * 0.5 - 0.12) * r * 0.98,
    Math.sin(-Math.PI * 0.5 - 0.12) * r * 0.98
  );
  // Signature central cleft V-notch
  ctx.lineTo(0, -cleftR);
  ctx.lineTo(
    Math.cos(-Math.PI * 0.5 + 0.12) * r * 0.98,
    Math.sin(-Math.PI * 0.5 + 0.12) * r * 0.98
  );
  // Right scalloped outer fan arc
  ctx.bezierCurveTo(
    Math.cos(rightPeakA) * r * 1.08,
    Math.sin(rightPeakA) * r * 1.08,
    Math.cos(aRight - 0.24) * r * 1.07,
    Math.sin(aRight - 0.24) * r * 1.07,
    rx,
    ry
  );
  // Right margin back to stem
  ctx.quadraticCurveTo(rx * 0.45, ry * 0.35, 0, 0);
  ctx.closePath();

  const grad = ctx.createRadialGradient(0, -r * 0.08, r * 0.05, 0, -r * 0.45, r * 1.05);
  grad.addColorStop(0, accent.stamen);
  grad.addColorStop(0.25, color);
  grad.addColorStop(0.88, color);
  grad.addColorStop(1, accent.innerShade);

  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = accent.outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Fine radiating dichotomous ginkgo striations
  ctx.strokeStyle = accent.vein;
  ctx.lineWidth = 0.95;
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    const u = (i + 0.5) / rays;
    const a = aLeft + 0.1 + u * (halfFan * 2 - 0.2);
    if (Math.abs(a + Math.PI * 0.5) < 0.09) continue;
    const rayLen = r * (0.86 + 0.07 * Math.sin(u * Math.PI * 2));
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12);
    ctx.lineTo(Math.cos(a) * rayLen, Math.sin(a) * rayLen);
    ctx.stroke();
  }

  ctx.restore();
}

function drawElementForSpecies(ctx, shape, size, color, accent, isSinglePetal = false) {
  if (isSinglePetal) {
    if (shape === 'sakura') {
      drawSakuraPetal(ctx, size, color, accent);
      return;
    }
    if (shape === 'peach') {
      drawPeachPetal(ctx, size, color, accent);
      return;
    }
  }
  switch (shape) {
    case 'sakura':
      drawSakuraBlossom(ctx, size, color, accent);
      break;
    case 'peach':
      drawPeachBlossom(ctx, size, color, accent);
      break;
    case 'maple':
      drawMapleLeaf(ctx, size, color, accent);
      break;
    case 'willow':
      drawWillowLeaf(ctx, size, color, accent);
      break;
    case 'ginkgo':
      drawGinkgoLeaf(ctx, size, color, accent);
      break;
    default:
      drawSakuraBlossom(ctx, size, color, accent);
      break;
  }
}

function buildSpeciesAtlas(species) {
  const sprites = species.colors.map((color) => {
    const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const ctx = c.getContext('2d');
    drawElementForSpecies(ctx, species.leafShape, SPRITE_SIZE, color, species.accent, false);
    return c;
  });

  const singlePetals = [];
  if (species.hasSinglePetals) {
    for (let i = 0; i < 3; i++) {
      const c = makeCanvas(PETAL_SPRITE_SIZE, PETAL_SPRITE_SIZE);
      const ctx = c.getContext('2d');
      const color = species.colors[i % species.colors.length];
      drawElementForSpecies(ctx, species.leafShape, PETAL_SPRITE_SIZE, color, species.accent, true);
      singlePetals.push(c);
    }
  }

  // Deep shadow-tinted canopy cluster sprites for lush 3D crown volume behind branches
  const shadowSprites = species.shadowColors.map((col) => {
    const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const ctx = c.getContext('2d');
    drawElementForSpecies(ctx, species.leafShape, SPRITE_SIZE, col, species.accent, false);
    return c;
  });

  const clusters = [];
  const rng = createRng(9123 + species.id.length * 131);
  for (let v = 0; v < 3; v++) {
    const c = makeCanvas(CLUSTER_SPRITE_SIZE, CLUSTER_SPRITE_SIZE);
    const ctx = c.getContext('2d');
    const center = CLUSTER_SPRITE_SIZE * 0.5;

    // Soft ambient backdrop core behind bouquet
    const bgGrad = ctx.createRadialGradient(center, center, 4, center, center, CLUSTER_SPRITE_SIZE * 0.44);
    bgGrad.addColorStop(0, species.shadowColors[1]);
    bgGrad.addColorStop(0.58, species.shadowColors[0]);
    bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(center, center, CLUSTER_SPRITE_SIZE * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // 7 overlapping botanical shadow elements forming organic cluster silhouette
    ctx.globalAlpha = 0.88;
    const count = 7;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.5;
      const dist = (i === 0 ? 0.05 : 0.16 + rng() * 0.16) * CLUSTER_SPRITE_SIZE;
      const px = center + Math.cos(a) * dist;
      const py = center + Math.sin(a) * dist;
      const drawSz = CLUSTER_SPRITE_SIZE * (0.44 + rng() * 0.16);
      const sp = shadowSprites[i % shadowSprites.length];

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rng() * Math.PI * 2);
      ctx.drawImage(sp, -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
      ctx.restore();
    }
    clusters.push(c);
  }

  return { sprites, singlePetals, clusters };
}

// -----------------------------------------------------------------------------
// FoliageSystem — Canopy attachment, decaying drop curve, & 4-layer ground carpet
// -----------------------------------------------------------------------------
export class FoliageSystem {
  constructor() {
    this.atlasCache = new Map();
    this.speciesId = 'cherry';
    this.species = getSpecies('cherry');
    this.atlas = null;

    this.width = 0;
    this.height = 0;
    this.dpr = 2;
    this.bandTopY = 0;
    this.bandHeight = 1;

    // 4 depth-bucket offscreen Retina canvases:
    // 0: back (behind treeBaseY), 1: midBack, 2: midFront, 3: front (largest crisp leaves)
    this.groundLayers = [];

    this.backdropClusters = [];
    this.canopyLeaves = [];
    this.fallingLeaves = [];

    this.initialCount = 0;
    this.attachedCount = 0;
    this.landedCount = 0;
    this.dropAccumulator = 0;
    this.pendingKickDrops = 0;
    this.kickDropRate = 0;
    this.idleTimer = 0;
    this.time = 0;

    this.regrowScale = 1;
    this.isFadingGround = false;
    this.groundFadeAlpha = 1;

    // Ground projection of leftmost & rightmost tree branch edges
    this.branchMinX = 0;
    this.branchMaxX = 0;
  }

  _getAtlas(speciesId) {
    const sp = getSpecies(speciesId);
    if (!this.atlasCache.has(sp.id)) {
      this.atlasCache.set(sp.id, buildSpeciesAtlas(sp));
    }
    return this.atlasCache.get(sp.id);
  }

  _ensureGroundLayers(width, height, dpr) {
    const clampedDpr = Math.min(Math.max(dpr || 1, 1), 3);
    const bandTop = Math.floor(height * 0.61);
    const bandH = Math.max(1, height - bandTop);
    const targetW = Math.max(1, Math.round(width * clampedDpr));
    const targetH = Math.max(1, Math.round(bandH * clampedDpr));

    if (
      this.groundLayers.length === 4 &&
      this.width === width &&
      this.height === height &&
      this.dpr === clampedDpr
    ) {
      return;
    }

    this.width = width;
    this.height = height;
    this.dpr = clampedDpr;
    this.bandTopY = bandTop;
    this.bandHeight = bandH;

    this.groundLayers = [];
    for (let i = 0; i < 4; i++) {
      const c = makeCanvas(targetW, targetH);
      const ctx = c.getContext('2d');
      this.groundLayers.push({ canvas: c, ctx });
    }
  }

  _clearGroundLayers() {
    for (let i = 0; i < this.groundLayers.length; i++) {
      const layer = this.groundLayers[i];
      layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
      layer.ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
    }
    this.landedCount = 0;
    this.isFadingGround = false;
    this.groundFadeAlpha = 1;
  }

  resize(width, height, dpr = 1) {
    if (!width || !height) return;
    const sizeChanged =
      width !== this.width || height !== this.height || Math.min(Math.max(dpr || 1, 1), 3) !== this.dpr;
    this._ensureGroundLayers(width, height, dpr);
    if (sizeChanged && this.landedCount > 0) {
      // Clear cleanly on viewport geometry changes so ground carpet matches new shoreline layout
      this._clearGroundLayers();
    }
  }

  initForTree(speciesId, tree, layout) {
    this.species = getSpecies(speciesId);
    this.speciesId = this.species.id;
    this.atlas = this._getAtlas(this.speciesId);

    if (layout && (!this.width || this.width !== layout.width || this.height !== layout.height)) {
      const fallbackDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 2;
      this._ensureGroundLayers(layout.width, layout.height, this.dpr || fallbackDpr);
    }

    this._clearGroundLayers();
    this.fallingLeaves = [];
    this.dropAccumulator = 0;
    this.pendingKickDrops = 0;
    this.kickDropRate = 0;
    this.idleTimer = 0;
    this.regrowScale = 1;

    this._populateCanopy(tree);
  }

  resetCanopy(tree, layout) {
    if (layout && (!this.width || this.width !== layout.width || this.height !== layout.height)) {
      const fallbackDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 2;
      this._ensureGroundLayers(layout.width, layout.height, this.dpr || fallbackDpr);
    }

    // Gently fade existing ground carpet while budding a fresh full canopy
    if (this.landedCount > 0) {
      this.isFadingGround = true;
      this.groundFadeAlpha = 1;
    } else {
      this._clearGroundLayers();
    }

    this.fallingLeaves = [];
    this.dropAccumulator = 0;
    this.pendingKickDrops = 0;
    this.kickDropRate = 0;
    this.idleTimer = 0;
    this.regrowScale = 0.16;

    this._populateCanopy(tree);
  }

  _populateCanopy(tree) {
    this.backdropClusters = [];
    this.canopyLeaves = [];

    const anchors = tree ? tree.getCanopyAnchors() : [];
    if (!anchors.length) {
      this.initialCount = 0;
      this.attachedCount = 0;
      return;
    }

    // Measure exact horizontal projection of the tree's branch edges onto the ground
    let bMinX = Infinity;
    let bMaxX = -Infinity;
    if (tree?.branches?.length) {
      for (let i = 0; i < tree.branches.length; i++) {
        const pts = tree.branches[i].restPts || tree.branches[i].pts || [];
        for (let j = 0; j < pts.length; j++) {
          const bx = pts[j].x;
          if (bx < bMinX) bMinX = bx;
          if (bx > bMaxX) bMaxX = bx;
        }
      }
    }
    if (!Number.isFinite(bMinX) || !Number.isFinite(bMaxX)) {
      for (let i = 0; i < anchors.length; i++) {
        if (anchors[i].x < bMinX) bMinX = anchors[i].x;
        if (anchors[i].x > bMaxX) bMaxX = anchors[i].x;
      }
    }
    this.branchMinX = Number.isFinite(bMinX) ? bMinX : this.width * 0.28;
    this.branchMaxX = Number.isFinite(bMaxX) ? bMaxX : this.width * 0.72;

    const sp = this.species;
    const rng = createRng(3319 + sp.id.length * 409);
    const isWillow = sp.id === 'willow';

    // 1. Deep backdrop volume clusters (situated behind branches for 3D depth)
    const clusterPool = isWillow
      ? anchors.filter((a) => a.depth <= 2)
      : anchors;
    const pool = clusterPool.length ? clusterPool : anchors;
    const clusterCount = sp.physics.clusterCount;

    for (let i = 0; i < clusterCount; i++) {
      const a = pool[Math.floor((i / clusterCount) * pool.length)];
      const offsetX = (rng() - 0.5) * a.spreadRadius * 0.9;
      const offsetY = (rng() - 0.5) * a.spreadRadius * 0.85;
      const angle = rng() * Math.PI * 2;
      this.backdropClusters.push({
        anchorIdx: a.id,
        offsetX,
        offsetY,
        angle,
        _worldX: a.x + offsetX,
        _worldY: a.y + offsetY,
        _worldAngle: angle,
        scale: (0.68 + rng() * 0.36) * (isWillow ? 0.88 : 1.0),
        variantIdx: Math.floor(rng() * 3),
        releaseThreshold: 0.08 + rng() * 0.85,
      });
    }

    // 2. Attachable individual leaves & blossoms (~740-840)
    const totalLeaves = sp.physics.canopyCount;
    const baseScale = sp.physics.baseScale;

    for (let i = 0; i < totalLeaves; i++) {
      // Distribute organically across anchors with subtle jitter
      const anchor = anchors[Math.floor(rng() * anchors.length)];
      const spreadAngle = rng() * Math.PI * 2;
      const spreadDist = Math.pow(rng(), 0.65) * anchor.spreadRadius;
      const localDx = Math.cos(spreadAngle) * spreadDist;
      const localDy = Math.sin(spreadAngle) * spreadDist * 0.85;

      const isSinglePetal = sp.hasSinglePetals && rng() < sp.singlePetalRatio * 0.62;
      const variantIdx = isSinglePetal
        ? Math.floor(rng() * this.atlas.singlePetals.length)
        : Math.floor(rng() * this.atlas.sprites.length);

      let restAngle;
      if (isWillow) {
        // Willow lance leaves hang gracefully along vertical weeping shoots
        restAngle = Math.PI * 0.5 + (rng() - 0.5) * 0.62;
      } else if (sp.id === 'ginkgo' || sp.id === 'maple') {
        restAngle = anchor.restAngle + (rng() - 0.5) * 1.65;
      } else {
        restAngle = rng() * Math.PI * 2;
      }

      // Back vs Front layer split (willow puts slight majority front so weeping curtains drape richly over trunk)
      const backRatio = isWillow ? 0.20 : 0.27;
      const layer = rng() < backRatio ? 0 : 1;

      this.canopyLeaves.push({
        id: i,
        anchorIdx: anchor.id,
        localDx,
        localDy,
        restAngle,
        worldX: anchor.x + localDx,
        worldY: anchor.y + localDy,
        worldAngle: restAngle,
        scale: baseScale * (0.88 + rng() * 0.24),
        variantIdx,
        isSinglePetal,
        layer,
        attached: true,
        microPhase: rng() * Math.PI * 2,
        microAmp: 0.06 + rng() * 0.14,
        depthOrder: rng(),
      });
    }

    // Sort once by layer + stable depthOrder for zero flicker
    this.canopyLeaves.sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      return a.depthOrder - b.depthOrder;
    });

    this.initialCount = this.canopyLeaves.length;
    this.attachedCount = this.initialCount;
  }

  update(dt, tree, layout, waveInput) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    if (safeDt === 0) return;

    this.time += safeDt;

    if (this.regrowScale < 1) {
      this.regrowScale = Math.min(1, this.regrowScale + safeDt * 2.4);
    }

    // Gentle fade-out clearing of ground carpet after resetCanopy
    if (this.isFadingGround) {
      this.groundFadeAlpha -= safeDt * 2.8;
      if (this.groundFadeAlpha <= 0) {
        this._clearGroundLayers();
      }
    }

    const anchors = tree ? tree.getCanopyAnchors() : [];
    const active = Boolean(waveInput?.active);
    const limbForce = Number.isFinite(waveInput?.limbForce) ? clamp(waveInput.limbForce, 0.2, 2.0) : 1.0;
    const ampTier = Number.isFinite(waveInput?.amplitudeTier) ? clamp(waveInput.amplitudeTier, 0.05, 1.0) : 0.2;
    const directionX = Number.isFinite(waveInput?.directionX) ? clamp(waveInput.directionX, -1, 1) : 0;
    const reversalsPerSec = Number.isFinite(waveInput?.reversalsPerSec) ? waveInput.reversalsPerSec : 0;
    const frequencyHz =
      Number.isFinite(waveInput?.frequencyHz) && waveInput.frequencyHz > 0
        ? waveInput.frequencyHz
        : reversalsPerSec * 0.5;

    // 1. Sync backdrop clusters & attached canopy leaves with vibrating branch anchors
    for (let i = 0; i < this.backdropClusters.length; i++) {
      const cl = this.backdropClusters[i];
      const a = anchors[cl.anchorIdx];
      if (!a) continue;
      const deltaA = a.angle - a.restAngle;
      const cos = Math.cos(deltaA);
      const sin = Math.sin(deltaA);
      cl._worldX = a.x + cl.offsetX * cos - cl.offsetY * sin;
      cl._worldY = a.y + cl.offsetX * sin + cl.offsetY * cos;
      cl._worldAngle = cl.angle + deltaA;
    }

    for (let i = 0; i < this.canopyLeaves.length; i++) {
      const leaf = this.canopyLeaves[i];
      if (!leaf.attached) continue;
      const a = anchors[leaf.anchorIdx];
      if (!a) continue;

      const deltaA = a.angle - a.restAngle;
      const cos = Math.cos(deltaA);
      const sin = Math.sin(deltaA);

      leaf.worldX = a.x + leaf.localDx * cos - leaf.localDy * sin;
      leaf.worldY = a.y + leaf.localDx * sin + leaf.localDy * cos;

      const flutter =
        Math.sin(this.time * (5.5 + a.shakeEnergy * 7.0) + leaf.microPhase) *
        leaf.microAmp *
        (0.25 + a.shakeEnergy);
      leaf.worldAngle = leaf.restAngle + deltaA + flutter;
    }

    // 2. Trunk-Kick Shockwave Leaf Cascade (drops 20%-40% of rest of leaves over ~0.24s)
    if (this.pendingKickDrops > 0 && this.attachedCount > 0 && anchors.length > 0 && layout) {
      const want = Math.min(
        this.pendingKickDrops,
        Math.max(1, Math.round(this.kickDropRate * safeDt))
      );
      for (let k = 0; k < want; k++) {
        if (this.attachedCount <= 0) break;
        const gustDir = (Math.random() - 0.42) * 0.9;
        this._detachBestCandidate(anchors, layout, 0.58, 1.0, gustDir);
        this.pendingKickDrops--;
      }
      if (this.attachedCount <= 0) {
        this.pendingKickDrops = 0;
      }
    }

    // 3. Decaying Detachment Rate: burst at beginning, slows down as R decreases, and drops 100% to bare branches
    const minKeep = 0;
    const remainingRatio = this.attachedCount / Math.max(1, this.initialCount);

    if (active && this.attachedCount > minKeep && anchors.length > 0 && layout) {
      // Leaf drop is a function of swipe amplitude (`ampTier`) AND swipe frequency (`frequencyHz` vs species `resonanceFreqHz`):
      // - Maximum fast drop when swipe frequency matches the tree's intrinsic resonance frequency (~80-100s to shed 100%).
      // - Reduced drop when swipe frequency is too high or too low.
      const res = computeResonanceResponse(frequencyHz, this.species.physics.resonanceFreqHz);
      const decayCurve = 0.019 + 0.981 * Math.pow(remainingRatio, 1.80);
      const amplitudeTerm = Math.pow(limbForce * ampTier, 1.25);
      const dropRate = this.species.physics.dropRateBase * amplitudeTerm * res.dropGain * decayCurve;
      const effectiveDropAmp = clamp(ampTier * res.waveGain, 0.06, 0.90);

      this.dropAccumulator += dropRate * safeDt;
      const toSpawn = Math.min(14, Math.floor(this.dropAccumulator));
      if (toSpawn > 0) {
        this.dropAccumulator -= toSpawn;
        for (let s = 0; s < toSpawn; s++) {
          if (this.attachedCount <= minKeep) break;
          this._detachBestCandidate(anchors, layout, effectiveDropAmp, limbForce, directionX);
        }
      }
    } else if (!active && this.attachedCount > Math.round(this.initialCount * 0.08) && anchors.length > 0 && layout) {
      // Gentle occasional idle breeze petal/leaf when tree still has foliage
      this.idleTimer += safeDt;
      if (this.idleTimer >= 4.2) {
        this.idleTimer = 0;
        this._detachBestCandidate(anchors, layout, 0.12, 0.55, (Math.random() - 0.5) * 0.4);
      }
    }

    // 3. Simulate falling aerodynamic flutter, 3D tumble, perspective scaling & ground landing
    this._updateFallingLeaves(safeDt, layout);
  }

  triggerKickDrop(fraction, tree, layout) {
    const clampedFrac = clamp(fraction, 0.20, 0.40);
    const availableRest = Math.max(0, this.attachedCount - this.pendingKickDrops);
    if (availableRest <= 0) return 0;

    const dropTotal = Math.min(
      availableRest,
      Math.max(1, Math.round(availableRest * clampedFrac))
    );

    const anchors = tree ? tree.getCanopyAnchors() : [];
    const instantBurst = Math.min(dropTotal, Math.max(1, Math.round(dropTotal * 0.35)));
    if (anchors.length > 0 && layout) {
      for (let i = 0; i < instantBurst; i++) {
        if (this.attachedCount <= 0) break;
        this._detachBestCandidate(anchors, layout, 0.62, 1.0, (Math.random() - 0.42) * 0.9);
      }
    }

    const remainder = dropTotal - instantBurst;
    this.pendingKickDrops += remainder;
    this.kickDropRate = Math.max(40, this.pendingKickDrops / 0.24);
    return dropTotal;
  }

  _detachBestCandidate(anchors, layout, dropAmp, limbForce, directionX) {
    // Pick among 4 random attached samples prioritizing branches shaking hardest
    let bestLeaf = null;
    let bestScore = -1;
    const total = this.canopyLeaves.length;

    for (let attempt = 0; attempt < 10; attempt++) {
      const idx = Math.floor(Math.random() * total);
      const cand = this.canopyLeaves[idx];
      if (!cand || !cand.attached) continue;
      const a = anchors[cand.anchorIdx];
      const energy = a ? a.shakeEnergy : 0;
      const score = energy + Math.random() * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestLeaf = cand;
      }
      if (attempt >= 3 && bestLeaf) break;
    }

    // Deterministic fallback sweep if canopy is nearly down to residual floor
    if (!bestLeaf) {
      const start = Math.floor(Math.random() * total);
      for (let k = 0; k < total; k++) {
        const cand = this.canopyLeaves[(start + k) % total];
        if (cand.attached) {
          bestLeaf = cand;
          break;
        }
      }
    }
    if (!bestLeaf) return;

    bestLeaf.attached = false;
    this.attachedCount = Math.max(0, this.attachedCount - 1);

    const a = anchors[bestLeaf.anchorIdx];
    const sp = this.species;

    // Untruncated 2D Gaussian bell-curve landing around the trunk (zero border cutoff, zero edge clamping):
    // ~80% clusters naturally around the trunk inside the tree's branch-edge ground projection,
    // ~19% tails off smoothly across the outer ground, and ~1% naturally reaches right to the screen edge!
    const baseX = layout.treeBaseX;
    const halfScreen = Math.max(40, baseX);

    const rawLeftSpan = this.branchMinX > 0 ? Math.max(28, baseX - this.branchMinX) : layout.width * 0.24;
    const rawRightSpan = this.branchMaxX > 0 ? Math.max(28, this.branchMaxX - baseX) : layout.width * 0.24;
    const leftDrip = Math.min(rawLeftSpan * 0.88, halfScreen * 0.54);
    const rightDrip = Math.min(rawRightSpan * 0.88, halfScreen * 0.54);
    const maxDrip = Math.max(leftDrip, rightDrip);

    const leafRatio = clamp((bestLeaf.worldX - baseX) / maxDrip, -1, 1);

    // Pure Box-Muller Gaussian N(0, 1) — no 18px inset, no rejection truncation, no edge clamp!
    const u1 = Math.max(1e-7, Math.random());
    const u2 = Math.random();
    const zNorm = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    const ampSpread = 0.84 + 0.16 * clamp(dropAmp / 0.8, 0, 1);
    const side = zNorm >= 0 ? 1 : -1;
    const drip = side > 0 ? rightDrip : leftDrip;
    const sideHalfScreen = side > 0 ? layout.width - baseX : baseX;

    // sigma = min(drip / 1.2816, sideHalfScreen / 2.52):
    // -> ~80%-82% within [-drip, +drip] AND P(|Z| >= 2.52) ≈ 1.1% naturally reaching the screen edge!
    const sigma = Math.min(drip / 1.28155, sideHalfScreen / 2.52) * ampSpread;
    const meanShift =
      0.08 * leafRatio * drip +
      0.06 * directionX * dropAmp * limbForce * drip;
    const targetX = baseX + meanShift + zNorm * sigma;
    const distRatio = clamp(Math.abs(targetX - baseX) / Math.max(1, drip), 0, 2.5);

    // 2D perspective elliptical bell-curve depth around the trunk (treeBaseY):
    // ~40%-45% covers the hillside BEHIND the trunk (stopping only at the lakeside shoreline),
    // and ~55%-60% wraps across the front of the trunk with a natural ~1% Gaussian tail reaching the bottom screen edge!
    const clampedShoreX = clamp(targetX, 0, layout.width);
    const shoreY = computeGroundSurfaceY(clampedShoreX, layout) + 5.5;
    const maxGroundY = layout.height;
    const backAvailY = Math.max(5, layout.treeBaseY - shoreY);
    const frontAvailY = Math.max(40, maxGroundY - layout.treeBaseY);

    const ellipseScale = Math.sqrt(Math.max(0.30, 1 - 0.44 * Math.min(1.3, distRatio * distRatio)));
    const frontDripY =
      Math.min(frontAvailY * 0.50, Math.max(54, backAvailY * 2.15)) *
      (0.66 + 0.34 * ellipseScale);

    let landingY = layout.treeBaseY;
    for (let yAttempt = 0; yAttempt < 10; yAttempt++) {
      const v1 = Math.max(1e-7, Math.random());
      const v2 = Math.random();
      const zY = Math.sqrt(-2.0 * Math.log(v1)) * Math.cos(2.0 * Math.PI * v2) + 0.12;

      if (zY < 0) {
        // Behind the trunk: feather smoothly only at the lakeside shoreline so leaves don't land in the lake water
        const backSigma = backAvailY * 0.64 * ellipseScale;
        const dy = Math.abs(zY) * backSigma;
        if (dy <= backAvailY) {
          const rBack = dy / backAvailY;
          if (yAttempt === 9 || Math.random() <= 1 - Math.pow(rBack, 3.2)) {
            landingY = layout.treeBaseY - dy;
            break;
          }
        }
      } else {
        // In front of the trunk: pure untruncated Gaussian tail (~1% reaches bottom screen edge naturally)
        const frontSigma = Math.min(frontDripY / 1.05, frontAvailY / 2.48);
        landingY = layout.treeBaseY + zY * frontSigma;
        break;
      }
    }

    // Continuous perspective depth z in [0, 1] from back hillside crest (0) across trunk (~0.18) to close foreground (1)
    const z = clamp((landingY - shoreY) / Math.max(24, maxGroundY - shoreY), 0, 1);

    // Target scale on ground: continuous across trunk, scaling up to ~1.55x-1.70x larger & crisper in close foreground
    const targetGroundScale = sp.physics.baseScale * (0.94 + 0.76 * z);

    // Higher amplitude increases downward terminal drop velocity
    const vyTarget =
      (sp.physics.terminalVyBase + sp.physics.terminalVyAmp * dropAmp) *
      (0.84 + Math.random() * 0.32) *
      (0.85 + 0.25 * limbForce);

    // Some cherry/peach blossoms release as single drifting petals
    const spawnSinglePetal =
      sp.hasSinglePetals && (bestLeaf.isSinglePetal || Math.random() < sp.singlePetalRatio);
    const variantIdx = spawnSinglePetal
      ? Math.floor(Math.random() * this.atlas.singlePetals.length)
      : bestLeaf.variantIdx % this.atlas.sprites.length;

    const initialVx =
      (a ? a.vx * 0.22 : 0) +
      directionX * (45 + 185 * dropAmp * limbForce) +
      (Math.random() - 0.5) * 44;
    const initialVy = Math.max(18, (a ? a.vy * 0.12 : 0) + 20 + dropAmp * 40);

    this.fallingLeaves.push({
      x: bestLeaf.worldX,
      y: bestLeaf.worldY,
      startY: bestLeaf.worldY,
      vx: initialVx,
      vy: initialVy,
      vyTarget,
      targetX,
      landingY,
      z,
      dropAmp,
      startScale: bestLeaf.scale,
      targetGroundScale,
      scale: bestLeaf.scale,
      angle: bestLeaf.worldAngle,
      spinRate: (Math.random() - 0.5) * (3.2 + 2.8 * dropAmp),
      tumblePhase: Math.random() * Math.PI * 2,
      tumbleSpeed: 2.6 + Math.random() * 2.8,
      flutterPhase: Math.random() * Math.PI * 2,
      flutterFreq: sp.physics.flutterFreq * (0.85 + Math.random() * 0.35),
      flutterAmp: sp.physics.flutterAmp * (0.7 + 0.65 * dropAmp),
      variantIdx,
      isSinglePetal: spawnSinglePetal,
      landAngle: Math.random() * Math.PI * 2,
    });
  }

  _updateFallingLeaves(dt, layout) {
    if (!this.fallingLeaves.length || !layout) return;

    for (let i = this.fallingLeaves.length - 1; i >= 0; i--) {
      const p = this.fallingLeaves[i];

      if (p.isKicked) {
        // Ballistic kick-up arc with lively leaf flutter & gravity return to ground
        p.vy += 490 * dt;
        p.flutterPhase += p.flutterFreq * 1.45 * dt;
        const flutterPush = Math.sin(p.flutterPhase) * p.flutterAmp * 0.85;
        p.vx *= Math.exp(-2.2 * dt);
        // Soft inward air cushion near screen edges on dog-kicked leaves (no hard border wall)
        const edgeCushion = Math.max(32, layout.width * 0.085);
        if (p.x < edgeCushion) {
          p.vx += (edgeCushion - p.x) * 8.5 * dt;
        } else if (p.x > layout.width - edgeCushion) {
          p.vx -= (p.x - (layout.width - edgeCushion)) * 8.5 * dt;
        }
        p.x += (p.vx + flutterPush) * dt;
        p.y += p.vy * dt;

        if (p.y < p.minApexY) {
          p.minApexY = p.y;
          p.apexDrop = Math.max(18, p.landingY - p.minApexY);
        }

        p.angle += p.spinRate * dt;
        p.tumblePhase += p.tumbleSpeed * dt;

        if (p.vy > 0 && p.y >= p.landingY) {
          // Stamp directly at natural landing position (no border clamping wall!)
          this._stampGroundLeaf(p.x, p.landingY, p, layout);
          this.fallingLeaves.splice(i, 1);
        }
        continue;
      }

      // Accelerate vertically toward amplitude-scaled terminal velocity
      p.vy += (p.vyTarget - p.vy) * (1 - Math.exp(-3.4 * dt));

      const totalFall = Math.max(24, p.landingY - p.startY);
      const tFlight = clamp((p.y - p.startY) / totalFall, 0, 1);

      // Guide smoothly toward untruncated Gaussian targetX while tapering flutter to 0 before landing
      const remT = Math.max(0.07, (p.landingY - p.y) / Math.max(35, p.vy));
      const desiredVx = (p.targetX - p.x) / remT;
      p.flutterPhase += p.flutterFreq * dt;
      const flutterDecay = Math.pow(1 - tFlight, 1.35);
      const flutterVx = Math.sin(p.flutterPhase) * p.flutterAmp * flutterDecay;
      const targetVx = desiredVx + flutterVx;

      p.vx += (targetVx - p.vx) * (1 - Math.exp(-6.2 * dt));

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Interpolate scale smoothly from canopy size to perspective foreground ground size
      p.scale = p.startScale + (p.targetGroundScale - p.startScale) * Math.pow(tFlight, 0.82);

      // Aerodynamic spin & 3D tumble
      p.angle += p.spinRate * dt;
      p.tumblePhase += p.tumbleSpeed * dt;

      if (p.y >= p.landingY) {
        // Stamp directly at natural Gaussian landing coordinate (no 18px border cutoff or edge clamp!)
        const finalX = p.x * 0.12 + p.targetX * 0.88;
        this._stampGroundLeaf(finalX, p.landingY, p, layout);
        this.fallingLeaves.splice(i, 1);
      }
    }
  }

  kickLeavesAt(x, y, runnerVx, count = 5, layout = null) {
    if (!this.atlas || !layout || this.landedCount <= 0) return;

    const sp = this.species;
    const edgeZone = Math.max(44, layout.width * 0.115);
    const minKickX = Math.max(24, layout.width * 0.05);
    const shoreY = computeGroundSurfaceY(clamp(x, 0, layout.width), layout) + 5;
    const maxGroundY = layout.height - 24;
    const frontSpan = Math.max(16, maxGroundY - layout.treeBaseY);

    // Softly part/scuff the settled leaf carpet along the puppy's paw strike so his trace shows!
    if (this.groundLayers.length >= 4) {
      for (let b = 1; b <= 3; b++) {
        const gctx = this.groundLayers[b].ctx;
        gctx.save();
        gctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        gctx.globalCompositeOperation = 'destination-out';
        const rx = 26 + Math.random() * 10;
        const ry = 10 + Math.random() * 5;
        gctx.translate(x, y - this.bandTopY);
        gctx.scale(1, ry / rx);
        const scuff = gctx.createRadialGradient(0, 0, 1, 0, 0, rx);
        scuff.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
        scuff.addColorStop(0.65, 'rgba(0, 0, 0, 0.18)');
        scuff.addColorStop(1, 'rgba(0, 0, 0, 0)');
        gctx.fillStyle = scuff;
        gctx.beginPath();
        gctx.arc(0, 0, rx, 0, Math.PI * 2);
        gctx.fill();
        gctx.restore();
      }
    }

    for (let i = 0; i < count; i++) {
      const spawnX = clamp(x + (Math.random() - 0.5) * 24, minKickX, layout.width - minKickX);
      const spawnY = clamp(y + (Math.random() - 0.5) * 10, shoreY + 2, maxGroundY - 6);
      const rawLandY = spawnY + (Math.random() - 0.46) * 30;
      const landY =
        rawLandY > maxGroundY
          ? maxGroundY - Math.random() * 18
          : Math.max(shoreY + 2, rawLandY);
      const z = clamp(0.14 + ((landY - layout.treeBaseY) / frontSpan) * 0.84, 0.08, 0.96);
      const groundScale = sp.physics.baseScale * (1.06 + 0.64 * z);

      const spawnSinglePetal = sp.hasSinglePetals && Math.random() < sp.singlePetalRatio * 1.1;
      const variantIdx = spawnSinglePetal
        ? Math.floor(Math.random() * this.atlas.singlePetals.length)
        : Math.floor(Math.random() * this.atlas.sprites.length);

      // Spray upward and sideways/backward, with soft inward air-cushion bias when near either screen edge
      let inwardBiasVx = 0;
      if (spawnX < edgeZone * 1.35) {
        inwardBiasVx = ((edgeZone * 1.35 - spawnX) / (edgeZone * 1.35)) * 135;
      } else if (spawnX > layout.width - edgeZone * 1.35) {
        inwardBiasVx = -((spawnX - (layout.width - edgeZone * 1.35)) / (edgeZone * 1.35)) * 135;
      }

      const kickVx =
        -runnerVx * (0.20 + Math.random() * 0.36) +
        (Math.random() - 0.5) * 195 +
        inwardBiasVx;
      const kickVy = -(155 + Math.random() * 185);

      this.fallingLeaves.push({
        isKicked: true,
        x: spawnX,
        y: spawnY,
        startY: spawnY,
        minApexY: spawnY,
        apexDrop: 46,
        vx: kickVx,
        vy: kickVy,
        vyTarget: 180,
        targetX: spawnX,
        landingY: landY,
        z,
        dropAmp: 0.5,
        startScale: groundScale,
        targetGroundScale: groundScale,
        scale: groundScale,
        angle: Math.random() * Math.PI * 2,
        spinRate: (Math.random() - 0.5) * 10.5,
        tumblePhase: Math.random() * Math.PI * 2,
        tumbleSpeed: 4.5 + Math.random() * 4.0,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterFreq: sp.physics.flutterFreq * 1.25,
        flutterAmp: sp.physics.flutterAmp * 0.9,
        variantIdx,
        isSinglePetal: spawnSinglePetal,
        landAngle: Math.random() * Math.PI * 2,
      });
    }
  }

  _stampGroundLeaf(x, y, p, layout) {
    if (this.groundLayers.length < 4) return;

    // If ground carpet was fading during reset, finish clearing before stamping new leaf
    if (this.isFadingGround) {
      this._clearGroundLayers();
    }

    let bucket = 1;
    if (y <= layout.treeBaseY + 1.2) {
      bucket = 0; // behind trunk base (drawn before trunk so trunk stands inside the 360-degree leaf carpet)
    } else if (p.z < 0.42) {
      bucket = 1; // mid-back (wraps directly over front root toe)
    } else if (p.z < 0.70) {
      bucket = 2; // mid-front
    } else {
      bucket = 3; // foreground largest sharpest leaves
    }

    const layer = this.groundLayers[bucket];
    const gctx = layer.ctx;
    const sp = this.species;

    const sprite = p.isSinglePetal
      ? this.atlas.singlePetals[p.variantIdx % this.atlas.singlePetals.length]
      : this.atlas.sprites[p.variantIdx % this.atlas.sprites.length];

    const baseSize = p.isSinglePetal ? sp.physics.spriteDrawSize * 0.72 : sp.physics.spriteDrawSize;
    const drawPx = baseSize * p.targetGroundScale;

    // Gentle perspective ground tilt foreshortening (more open in close foreground)
    const perspY = 0.72 + 0.20 * p.z;
    const rot = p.landAngle;

    gctx.save();
    gctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    gctx.translate(x, y - this.bandTopY);
    gctx.scale(1, perspY);
    gctx.rotate(rot);

    // Subtle soft earth contact shadow so foreground & white blossoms look grounded & crisp
    const shadowAlpha = 0.16 + 0.09 * p.z;
    gctx.fillStyle = `rgba(34, 28, 22, ${shadowAlpha.toFixed(3)})`;
    gctx.beginPath();
    if (sp.leafShape === 'willow') {
      gctx.ellipse(drawPx * 0.04, drawPx * 0.07, drawPx * 0.42, drawPx * 0.14, -Math.PI * 0.25, 0, Math.PI * 2);
    } else if (p.isSinglePetal) {
      gctx.ellipse(drawPx * 0.04, drawPx * 0.08, drawPx * 0.32, drawPx * 0.26, 0, 0, Math.PI * 2);
    } else {
      gctx.ellipse(drawPx * 0.05, drawPx * 0.09, drawPx * 0.38, drawPx * 0.34, 0, 0, Math.PI * 2);
    }
    gctx.fill();

    gctx.globalAlpha = 0.94 + 0.06 * p.z;
    gctx.drawImage(sprite, -drawPx * 0.5, -drawPx * 0.5, drawPx, drawPx);
    gctx.restore();

    if (!p.isKicked) {
      this.landedCount++;
    }
  }

  // ---------------------------------------------------------------------------
  // Layered Draw Calls (matched to scene/tree depth ordering)
  // ---------------------------------------------------------------------------
  drawGroundLeavesBack(ctx) {
    if (!this.groundLayers.length || this.landedCount === 0) return;
    ctx.save();
    ctx.globalAlpha = this.isFadingGround ? clamp(this.groundFadeAlpha, 0, 1) : 1;
    ctx.drawImage(this.groundLayers[0].canvas, 0, this.bandTopY, this.width, this.bandHeight);
    ctx.restore();
  }

  drawCanopyBack(ctx) {
    if (!this.atlas || !this.canopyLeaves.length) return;

    const sp = this.species;
    const baseSize = sp.physics.spriteDrawSize;
    const petalSize = baseSize * 0.72;
    const remainingRatio = this.attachedCount / Math.max(1, this.initialCount);
    const grow = this.regrowScale;

    ctx.save();
    const baseT = ctx.getTransform();

    // 1. Deep shadowed canopy clusters (fade completely to 0 as all leaves drop!)
    const clusterAlpha = 0.92 * Math.pow(remainingRatio, 1.15) * grow;
    if (remainingRatio > 0.01 && clusterAlpha > 0.015 && this.backdropClusters.length > 0) {
      ctx.globalAlpha = clusterAlpha;
      const clusterSize = baseSize * 2.55 * grow;
      for (let i = 0; i < this.backdropClusters.length; i++) {
        const cl = this.backdropClusters[i];
        if (remainingRatio < cl.releaseThreshold * 0.75) continue;

        const cx = cl._worldX;
        const cy = cl._worldY;
        const ang = cl._worldAngle;

        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        ctx.setTransform(
          baseT.a * cos + baseT.c * sin,
          baseT.b * cos + baseT.d * sin,
          baseT.a * -sin + baseT.c * cos,
          baseT.b * -sin + baseT.d * cos,
          baseT.a * cx + baseT.c * cy + baseT.e,
          baseT.b * cx + baseT.d * cy + baseT.f
        );
        const sz = clusterSize * cl.scale;
        ctx.drawImage(this.atlas.clusters[cl.variantIdx], -sz * 0.5, -sz * 0.5, sz, sz);
      }
    }

    // 2. Back-layer individual canopy leaves behind main limbs
    ctx.globalAlpha = 0.92;
    for (let i = 0; i < this.canopyLeaves.length; i++) {
      const leaf = this.canopyLeaves[i];
      if (leaf.layer !== 0) break; // sorted by layer
      if (!leaf.attached) continue;

      const cos = Math.cos(leaf.worldAngle);
      const sin = Math.sin(leaf.worldAngle);
      ctx.setTransform(
        baseT.a * cos + baseT.c * sin,
        baseT.b * cos + baseT.d * sin,
        baseT.a * -sin + baseT.c * cos,
        baseT.b * -sin + baseT.d * cos,
        baseT.a * leaf.worldX + baseT.c * leaf.worldY + baseT.e,
        baseT.b * leaf.worldX + baseT.d * leaf.worldY + baseT.f
      );

      const sprite = leaf.isSinglePetal
        ? this.atlas.singlePetals[leaf.variantIdx]
        : this.atlas.sprites[leaf.variantIdx];
      const sz = (leaf.isSinglePetal ? petalSize : baseSize) * leaf.scale * grow;
      ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    }

    ctx.restore();
  }

  drawCanopyFront(ctx) {
    if (!this.atlas || !this.canopyLeaves.length) return;
    const sp = this.species;
    const baseSize = sp.physics.spriteDrawSize;
    const petalSize = baseSize * 0.72;
    const grow = this.regrowScale;

    ctx.save();
    const baseT = ctx.getTransform();
    ctx.globalAlpha = 0.98;

    for (let i = 0; i < this.canopyLeaves.length; i++) {
      const leaf = this.canopyLeaves[i];
      if (leaf.layer === 0 || !leaf.attached) continue;

      const cos = Math.cos(leaf.worldAngle);
      const sin = Math.sin(leaf.worldAngle);
      ctx.setTransform(
        baseT.a * cos + baseT.c * sin,
        baseT.b * cos + baseT.d * sin,
        baseT.a * -sin + baseT.c * cos,
        baseT.b * -sin + baseT.d * cos,
        baseT.a * leaf.worldX + baseT.c * leaf.worldY + baseT.e,
        baseT.b * leaf.worldX + baseT.d * leaf.worldY + baseT.f
      );

      const sprite = leaf.isSinglePetal
        ? this.atlas.singlePetals[leaf.variantIdx]
        : this.atlas.sprites[leaf.variantIdx];
      const sz = (leaf.isSinglePetal ? petalSize : baseSize) * leaf.scale * grow;
      ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    }

    ctx.restore();
  }

  drawGroundLeavesFront(ctx) {
    if (!this.groundLayers.length || this.landedCount === 0) return;
    ctx.save();
    ctx.globalAlpha = this.isFadingGround ? clamp(this.groundFadeAlpha, 0, 1) : 1;
    // Layer order: midBack -> midFront -> front so larger foreground leaves sit cleanly on top
    ctx.drawImage(this.groundLayers[1].canvas, 0, this.bandTopY, this.width, this.bandHeight);
    ctx.drawImage(this.groundLayers[2].canvas, 0, this.bandTopY, this.width, this.bandHeight);
    ctx.drawImage(this.groundLayers[3].canvas, 0, this.bandTopY, this.width, this.bandHeight);
    ctx.restore();
  }

  drawFallingLeaves(ctx) {
    if (!this.atlas || !this.fallingLeaves.length) return;
    if (this.fallingLeaves.length > 1) {
      this.fallingLeaves.sort((a, b) => a.z - b.z);
    }
    const sp = this.species;
    const baseSize = sp.physics.spriteDrawSize;
    const petalSize = baseSize * 0.72;

    ctx.save();
    const baseT = ctx.getTransform();

    for (let i = 0; i < this.fallingLeaves.length; i++) {
      const p = this.fallingLeaves[i];
      let tFlight;
      if (p.isKicked) {
        tFlight = p.vy > 0 ? clamp(1 - (p.landingY - p.y) / Math.max(20, p.apexDrop || 46), 0, 1) : 0;
      } else {
        const totalFall = Math.max(24, p.landingY - p.startY);
        tFlight = clamp((p.y - p.startY) / totalFall, 0, 1);
      }

      // 3D tumble cosine flip in mid-air, opening smoothly flat before ground contact
      const rawTilt = 0.36 + 0.64 * Math.abs(Math.cos(p.tumblePhase));
      const tiltX = rawTilt + (1 - rawTilt) * Math.pow(tFlight, 2.2);
      const tiltY = 1 - (1 - (0.72 + 0.20 * p.z)) * Math.pow(tFlight, 2.5);

      const cos = Math.cos(p.angle);
      const sin = Math.sin(p.angle);
      const mA = cos * tiltX;
      const mB = sin * tiltX;
      const mC = -sin * tiltY;
      const mD = cos * tiltY;

      ctx.setTransform(
        baseT.a * mA + baseT.c * mB,
        baseT.b * mA + baseT.d * mB,
        baseT.a * mC + baseT.c * mD,
        baseT.b * mC + baseT.d * mD,
        baseT.a * p.x + baseT.c * p.y + baseT.e,
        baseT.b * p.x + baseT.d * p.y + baseT.f
      );

      const sprite = p.isSinglePetal
        ? this.atlas.singlePetals[p.variantIdx]
        : this.atlas.sprites[p.variantIdx];
      const sz = (p.isSinglePetal ? petalSize : baseSize) * p.scale;

      ctx.globalAlpha = 0.96;
      ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    }

    ctx.restore();
  }

  getStats() {
    const remainingRatio = this.initialCount > 0 ? this.attachedCount / this.initialCount : 1;
    return {
      remainingRatio,
      attachedCount: this.attachedCount,
      fallingCount: this.fallingLeaves.length,
      landedCount: this.landedCount,
    };
  }
}
