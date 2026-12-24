// js/tree.js — Realistic procedural 5-species botanical tree skeleton & harmonic spring-damper physics

import { getSpecies, computeResonanceResponse } from './species.js';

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

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

const SPECIES_SEEDS = {
  cherry: 4107,
  peach: 7219,
  maple: 5381,
  willow: 8823,
  ginkgo: 6497,
};

export class ProceduralTree {
  constructor(speciesId = 'cherry') {
    this.speciesId = speciesId;
    this.species = getSpecies(speciesId);
    this.branches = [];
    this.anchors = [];
    this.drawOrder = [];
    this.layout = null;

    this.time = 0;
    this.smoothForce = 0;
    this.smoothDir = 0;
    this.smoothReversals = 0;
    this.smoothFreqHz = this.species.physics.resonanceFreqHz || 1.85;
    this.smoothResMatch = 0;
    this.smoothWaveGain = 0.75;
    this.smoothFreqRatio = 1.0;
    this.kickShock = 0;
    this.kickIntensity = 0;
    this.shakeSummary = {
      energy: 0,
      tipDisplacement: 0,
      windLean: 0,
      frequencyHz: 0,
      resonanceFreqHz: this.species.physics.resonanceFreqHz || 1.85,
      resonanceMatch: 0,
    };
  }

  build(speciesId, layout) {
    this.speciesId = getSpecies(speciesId).id;
    this.species = getSpecies(this.speciesId);
    this.layout = { ...layout };
    this.branches = [];
    this.anchors = [];
    this.time = 0;
    this.smoothForce = 0;
    this.smoothDir = 0;
    this.smoothReversals = 0;
    this.smoothFreqHz = this.species.physics.resonanceFreqHz || 1.85;
    this.smoothResMatch = 0;
    this.smoothWaveGain = 0.75;
    this.smoothFreqRatio = 1.0;
    this.kickShock = 0;
    this.kickIntensity = 0;

    const rng = createRng(SPECIES_SEEDS[this.speciesId] || 4107);
    const { width, height, treeBaseX, treeBaseY } = layout;

    // Responsive proportioning: commands iPhone portrait AND balances wide desktop
    const spanH = height * 0.54;
    const spanW = Math.min(width * 0.84, height * 0.65);

    switch (this.speciesId) {
      case 'cherry':
        this._buildCherry(rng, treeBaseX, treeBaseY, spanW, spanH);
        break;
      case 'peach':
        this._buildPeach(rng, treeBaseX, treeBaseY, spanW, spanH);
        break;
      case 'maple':
        this._buildMaple(rng, treeBaseX, treeBaseY, spanW, spanH);
        break;
      case 'willow':
        this._buildWillow(rng, treeBaseX, treeBaseY, spanW, spanH);
        break;
      case 'ginkgo':
        this._buildGinkgo(rng, treeBaseX, treeBaseY, spanW, spanH);
        break;
      default:
        this._buildCherry(rng, treeBaseX, treeBaseY, spanW, spanH);
        break;
    }

    // Build deterministic draw order: back-depth limbs -> trunk -> normal/front limbs -> weeping shoots
    this.drawOrder = this.branches
      .map((_, i) => i)
      .sort((a, b) => {
        const ba = this.branches[a];
        const bb = this.branches[b];
        if (ba.layerOrder !== bb.layerOrder) return ba.layerOrder - bb.layerOrder;
        return ba.depth - bb.depth;
      });

    // Ensure initial rest geometry matches live pts
    this._solveKinematics(0);
  }

  _addBranch({
    parentIdx = -1,
    attachT = 1,
    depth = 0,
    restPts,
    startRadius,
    endRadius,
    layerOrder = 1,
    isWeep = false,
    isWeepRoot = false,
    rng,
  }) {
    const idx = this.branches.length;
    const pts = restPts.map((p) => ({ x: p.x, y: p.y }));
    const n = pts.length;

    const radii = [];
    for (let i = 0; i < n; i++) {
      const u = i / Math.max(1, n - 1);
      // Organic taper: trunk flares noticeably at root contact; child collars flare slightly
      let r = startRadius + (endRadius - startRadius) * Math.pow(u, 0.86);
      if (depth === 0 && u < 0.24) {
        const flare = Math.pow(1 - u / 0.24, 2.0);
        r *= 1 + 0.62 * flare;
      } else if (depth >= 1 && !isWeep && u < 0.18) {
        const collar = Math.pow(1 - u / 0.18, 2.0);
        r *= 1 + 0.18 * collar;
      }
      radii.push(Math.max(0.42, r));
    }

    const restSegs = [];
    let totalLen = 0;
    for (let i = 1; i < n; i++) {
      const dx = restPts[i].x - restPts[i - 1].x;
      const dy = restPts[i].y - restPts[i - 1].y;
      const len = Math.hypot(dx, dy);
      totalLen += len;
      restSegs.push({ dx, dy, len, angle: Math.atan2(dy, dx) });
    }

    const stiffScale = this.species.physics.stiffnessScale;
    const swingScale = this.species.physics.swingScale ?? 1.0;
    const resFreqHz = this.species.physics.resonanceFreqHz || 1.85;
    const freqScale = resFreqHz / 1.85;
    const freqScaleSq = freqScale * freqScale;

    let stiffness = 132 * freqScaleSq;
    let damping = 11.0 * freqScale;
    let torqueScale = 1.0;
    let shudderSens = 0.25;
    let maxTheta = 0.28;

    // Eigenfrequencies tuned around species intrinsic resonance omega_0 = 2*pi*resonanceFreqHz
    if (isWeep) {
      stiffness = (98 + rng() * 18) * freqScaleSq;
      damping = 2 * 0.43 * Math.sqrt(stiffness);
      torqueScale = 1.15;
      shudderSens = 0.52;
      maxTheta = 0.56;
    } else if (depth === 0) {
      stiffness = 215 * stiffScale * freqScaleSq;
      damping = 2 * 0.58 * Math.sqrt(stiffness);
      torqueScale = 0.78;
      shudderSens = 0.08;
      maxTheta = 0.075;
    } else if (depth === 1) {
      stiffness = (140 + rng() * 14) * freqScaleSq;
      damping = 2 * 0.50 * Math.sqrt(stiffness);
      torqueScale = 0.94;
      shudderSens = 0.20;
      maxTheta = 0.20;
    } else if (depth === 2) {
      stiffness = (126 + rng() * 14) * freqScaleSq;
      damping = 2 * 0.46 * Math.sqrt(stiffness);
      torqueScale = 1.02;
      shudderSens = 0.34;
      maxTheta = 0.30;
    } else {
      stiffness = (114 + rng() * 14) * freqScaleSq;
      damping = 2 * 0.44 * Math.sqrt(stiffness);
      torqueScale = 1.08;
      shudderSens = 0.48;
      maxTheta = 0.42;
    }

    // Scale branch swinging amplitude by species swingScale (0.50 on Willow = 50% swing amplitude)
    maxTheta *= swingScale;

    // Bark decorative grain paths (deterministic local UV offsets for depth <= 2)
    const grainLines = [];
    if (!isWeep && depth <= 2 && startRadius >= 2.8) {
      const grainCount = depth === 0 ? 5 : depth === 1 ? 3 : 2;
      for (let g = 0; g < grainCount; g++) {
        grainLines.push({
          offsetRatio: (rng() - 0.5) * 1.15,
          uStart: 0.06 + rng() * 0.22,
          uEnd: 0.62 + rng() * 0.34,
          wobble: (rng() - 0.5) * 0.25,
          phase: rng() * Math.PI * 2,
        });
      }
    }

    const lenticels = [];
    if (
      !isWeep &&
      depth <= 1 &&
      (this.species.bark.style === 'cherry' || this.species.bark.style === 'peach')
    ) {
      const count = depth === 0 ? 11 : 6;
      for (let l = 0; l < count; l++) {
        lenticels.push({
          u: 0.08 + rng() * 0.82,
          sideOffset: (rng() - 0.5) * 0.9,
          widthFactor: 0.42 + rng() * 0.35,
        });
      }
    }

    this.branches.push({
      id: idx,
      parentIdx,
      attachT,
      depth,
      restPts,
      restSegs,
      pts,
      radii,
      totalLen,
      layerOrder,
      isWeep,
      isWeepRoot,
      theta: 0,
      omega: 0,
      cumAngle: 0,
      prevTipX: pts[n - 1].x,
      prevTipY: pts[n - 1].y,
      tipVx: 0,
      tipVy: 0,
      stiffness,
      damping,
      torqueScale,
      shudderSens,
      maxTheta,
      phase: rng() * Math.PI * 2,
      grainLines,
      lenticels,
    });

    return idx;
  }

  _sampleSplinePoints(x0, y0, cx1, cy1, cx2, cy2, x1, y1, steps, gnarlAmp, rng) {
    const pts = [];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const gnarlPhase = rng() * Math.PI * 2;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      let px =
        mt * mt * mt * x0 +
        3 * mt * mt * t * cx1 +
        3 * mt * t * t * cx2 +
        t * t * t * x1;
      let py =
        mt * mt * mt * y0 +
        3 * mt * mt * t * cy1 +
        3 * mt * t * t * cy2 +
        t * t * t * y1;

      if (i > 0 && i < steps && gnarlAmp > 0) {
        const env = Math.sin(t * Math.PI);
        const w = Math.sin(t * Math.PI * 2.5 + gnarlPhase) * gnarlAmp * env;
        px += nx * w;
        py += ny * w;
      }
      pts.push({ x: px, y: py });
    }
    return pts;
  }

  _getPointOnBranchRest(branchIdx, t) {
    const b = this.branches[branchIdx];
    const pts = b.restPts;
    const f = clamp(t, 0, 1) * (pts.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(pts.length - 1, i0 + 1);
    const frac = f - i0;
    return {
      x: pts[i0].x + (pts[i1].x - pts[i0].x) * frac,
      y: pts[i0].y + (pts[i1].y - pts[i0].y) * frac,
      radius: b.radii[i0] + (b.radii[i1] - b.radii[i0]) * frac,
    };
  }

  _addAnchor({ branchIdx, spineT, offsetX = 0, offsetY = 0, depth = 2, spreadRadius = 18 }) {
    const p = this._getPointOnBranchRest(branchIdx, spineT);
    const b = this.branches[branchIdx];
    const segIdx = Math.min(b.restSegs.length - 1, Math.floor(spineT * b.restSegs.length));
    const angle = b.restSegs[segIdx]?.angle ?? -Math.PI / 2;

    this.anchors.push({
      id: this.anchors.length,
      branchIdx,
      spineT,
      localOffsetX: offsetX,
      localOffsetY: offsetY,
      restX: p.x + offsetX,
      restY: p.y + offsetY,
      x: p.x + offsetX,
      y: p.y + offsetY,
      vx: 0,
      vy: 0,
      shakeEnergy: 0,
      depth,
      angle,
      restAngle: angle,
      spreadRadius,
    });
  }

  _spawnCrownTwigsAndAnchors({
    rng,
    parentIdx,
    attachT,
    angle,
    length,
    startRadius,
    endRadius,
    curveBend,
    depth,
    layerOrder,
    twigCount = 2,
    twigSpread = 0.52,
    anchorCount = 4,
    spreadRadius = 22,
  }) {
    const origin = this._getPointOnBranchRest(parentIdx, attachT);
    // Start slightly inside parent centerline so bark collar overlaps cleanly
    const x0 = origin.x;
    const y0 = origin.y;
    const x1 = x0 + Math.cos(angle) * length;
    const y1 = y0 + Math.sin(angle) * length;

    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const cx1 = x0 + Math.cos(angle) * length * 0.35 + nx * curveBend * length * 0.45;
    const cy1 = y0 + Math.sin(angle) * length * 0.35 + ny * curveBend * length * 0.45;
    const cx2 = x0 + Math.cos(angle) * length * 0.72 + nx * curveBend * length * 0.25;
    const cy2 = y0 + Math.sin(angle) * length * 0.72 + ny * curveBend * length * 0.25;

    const steps = depth <= 1 ? 7 : depth === 2 ? 5 : 4;
    const restPts = this._sampleSplinePoints(x0, y0, cx1, cy1, cx2, cy2, x1, y1, steps, length * 0.03, rng);

    const bIdx = this._addBranch({
      parentIdx,
      attachT,
      depth,
      restPts,
      startRadius,
      endRadius,
      layerOrder,
      rng,
    });

    if (depth < 3 && twigCount > 0) {
      for (let i = 0; i < twigCount; i++) {
        const subT = 0.46 + (i / Math.max(1, twigCount)) * 0.50 + (rng() - 0.5) * 0.08;
        const side = i % 2 === 0 ? -1 : 1;
        const childAngle = angle + side * (twigSpread * (0.65 + rng() * 0.55)) - 0.08;
        const childLen = length * (0.48 + rng() * 0.22);
        const pInfo = this._getPointOnBranchRest(bIdx, clamp(subT, 0.35, 0.98));
        this._spawnCrownTwigsAndAnchors({
          rng,
          parentIdx: bIdx,
          attachT: clamp(subT, 0.35, 0.98),
          angle: childAngle,
          length: childLen,
          startRadius: Math.max(1.0, pInfo.radius * 0.68),
          endRadius: Math.max(0.55, endRadius * 0.62),
          curveBend: (rng() - 0.5) * 0.24 - side * 0.08,
          depth: depth + 1,
          layerOrder,
          twigCount: depth + 1 < 3 ? 2 : 0,
          twigSpread: twigSpread * 0.92,
          anchorCount: depth + 1 === 3 ? 4 : 2,
          spreadRadius,
        });
      }
    }

    // Add canopy anchors along outer half of secondary/tertiary limbs
    if (depth >= 2) {
      for (let a = 0; a < anchorCount; a++) {
        const t = 0.42 + (a / Math.max(1, anchorCount)) * 0.58;
        this._addAnchor({
          branchIdx: bIdx,
          spineT: clamp(t, 0.25, 1.0),
          offsetX: (rng() - 0.5) * spreadRadius * 0.75,
          offsetY: (rng() - 0.5) * spreadRadius * 0.65,
          depth,
          spreadRadius,
        });
      }
    }

    return bIdx;
  }

  // ---------------------------------------------------------------------------
  // 1. CHERRY — Graceful wide-spreading arched boughs & cloud-like sakura dome
  // ---------------------------------------------------------------------------
  _buildCherry(rng, baseX, baseY, spanW, spanH) {
    const trunkH = spanH * 0.31;
    const leanX = -spanW * 0.04;
    const trunkPts = this._sampleSplinePoints(
      baseX,
      baseY + 2,
      baseX + spanW * 0.02,
      baseY - trunkH * 0.35,
      baseX + leanX * 0.75,
      baseY - trunkH * 0.72,
      baseX + leanX,
      baseY - trunkH,
      8,
      spanW * 0.014,
      rng
    );

    const trunkR0 = clamp(spanW * 0.042, 11, 20);
    const trunkR1 = trunkR0 * 0.58;
    const trunkIdx = this._addBranch({
      parentIdx: -1,
      depth: 0,
      restPts: trunkPts,
      startRadius: trunkR0,
      endRadius: trunkR1,
      layerOrder: 1,
      rng,
    });

    // Primary sweeping arched sakura boughs (proportioned to frame cleanly inside viewport)
    const primarySpecs = [
      { t: 0.74, angle: -Math.PI + 0.42, len: spanW * 0.31, bend: 0.22, rScale: 0.64, layer: 2 },
      { t: 0.86, angle: -Math.PI * 0.5 - 0.38, len: spanH * 0.43, bend: -0.15, rScale: 0.68, layer: 1 },
      { t: 0.94, angle: -Math.PI * 0.5 + 0.12, len: spanH * 0.46, bend: 0.12, rScale: 0.62, layer: 0 }, // back center crown
      { t: 0.80, angle: -0.46, len: spanW * 0.32, bend: -0.23, rScale: 0.66, layer: 2 },
      { t: 0.96, angle: -Math.PI * 0.5 + 0.48, len: spanH * 0.38, bend: 0.14, rScale: 0.52, layer: 2 },
    ];

    for (const spec of primarySpecs) {
      const origin = this._getPointOnBranchRest(trunkIdx, spec.t);
      const x0 = origin.x;
      const y0 = origin.y;
      const x1 = x0 + Math.cos(spec.angle) * spec.len;
      const y1 = y0 + Math.sin(spec.angle) * spec.len;
      const nx = -Math.sin(spec.angle);
      const ny = Math.cos(spec.angle);

      const cx1 = x0 + Math.cos(spec.angle) * spec.len * 0.34 + nx * spec.bend * spec.len * 0.45;
      const cy1 = y0 + Math.sin(spec.angle) * spec.len * 0.34 + ny * spec.bend * spec.len * 0.45;
      const cx2 = x0 + Math.cos(spec.angle) * spec.len * 0.74 - nx * spec.bend * spec.len * 0.22; // gentle upward sakura tip lift
      const cy2 = y0 + Math.sin(spec.angle) * spec.len * 0.74 - ny * spec.bend * spec.len * 0.22;

      const pts = this._sampleSplinePoints(x0, y0, cx1, cy1, cx2, cy2, x1, y1, 7, spec.len * 0.03, rng);
      const pIdx = this._addBranch({
        parentIdx: trunkIdx,
        attachT: spec.t,
        depth: 1,
        restPts: pts,
        startRadius: origin.radius * spec.rScale,
        endRadius: origin.radius * 0.19,
        layerOrder: spec.layer,
        rng,
      });

      const subCount = 4;
      for (let s = 0; s < subCount; s++) {
        const subT = 0.34 + (s / (subCount - 1)) * 0.62;
        const side = s % 2 === 0 ? -1 : 1;
        const subAngle = spec.angle + side * (0.34 + rng() * 0.26) - 0.10;
        const subLen = spec.len * (0.38 + rng() * 0.15);
        const subOrigin = this._getPointOnBranchRest(pIdx, subT);
        this._spawnCrownTwigsAndAnchors({
          rng,
          parentIdx: pIdx,
          attachT: subT,
          angle: subAngle,
          length: subLen,
          startRadius: subOrigin.radius * 0.72,
          endRadius: 0.9,
          curveBend: -side * 0.15,
          depth: 2,
          layerOrder: spec.layer,
          twigCount: 3,
          twigSpread: 0.54,
          anchorCount: 5,
          spreadRadius: spanW * 0.075,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 2. PEACH — Airy open-vase crown with upward ascending warm-brown branches
  // ---------------------------------------------------------------------------
  _buildPeach(rng, baseX, baseY, spanW, spanH) {
    const trunkH = spanH * 0.28;
    const trunkPts = this._sampleSplinePoints(
      baseX,
      baseY + 2,
      baseX - spanW * 0.022,
      baseY - trunkH * 0.35,
      baseX + spanW * 0.018,
      baseY - trunkH * 0.7,
      baseX + spanW * 0.01,
      baseY - trunkH,
      7,
      spanW * 0.014,
      rng
    );

    const trunkR0 = clamp(spanW * 0.039, 10, 18);
    const trunkIdx = this._addBranch({
      parentIdx: -1,
      depth: 0,
      restPts: trunkPts,
      startRadius: trunkR0,
      endRadius: trunkR0 * 0.56,
      layerOrder: 1,
      rng,
    });

    // Open chalice/vase limbs leaving graceful light through center
    const vaseArms = [
      { t: 0.78, angle: -Math.PI + 0.72, len: spanW * 0.36, bend: 0.18, rScale: 0.62, layer: 2 },
      { t: 0.88, angle: -Math.PI * 0.5 - 0.42, len: spanH * 0.46, bend: 0.12, rScale: 0.58, layer: 0 },
      { t: 0.95, angle: -Math.PI * 0.5 + 0.03, len: spanH * 0.47, bend: -0.13, rScale: 0.50, layer: 0 },
      { t: 0.90, angle: -Math.PI * 0.5 + 0.40, len: spanH * 0.47, bend: -0.14, rScale: 0.60, layer: 2 },
      { t: 0.82, angle: -0.74, len: spanW * 0.35, bend: -0.18, rScale: 0.62, layer: 2 },
    ];

    for (const spec of vaseArms) {
      const origin = this._getPointOnBranchRest(trunkIdx, spec.t);
      const x0 = origin.x;
      const y0 = origin.y;
      const x1 = x0 + Math.cos(spec.angle) * spec.len;
      const y1 = y0 + Math.sin(spec.angle) * spec.len;
      const nx = -Math.sin(spec.angle);
      const ny = Math.cos(spec.angle);

      // Vase curvature: flares outward first, then sweeps upward
      const cx1 = x0 + Math.cos(spec.angle) * spec.len * 0.36 + nx * spec.bend * spec.len * 0.48;
      const cy1 = y0 + Math.sin(spec.angle) * spec.len * 0.36 + ny * spec.bend * spec.len * 0.48;
      const cx2 = x0 + Math.cos(spec.angle) * spec.len * 0.72 + nx * spec.bend * spec.len * 0.16;
      const cy2 = y0 + Math.sin(spec.angle) * spec.len * 0.72 + ny * spec.bend * spec.len * 0.16;

      const pts = this._sampleSplinePoints(x0, y0, cx1, cy1, cx2, cy2, x1, y1, 7, spec.len * 0.030, rng);
      const pIdx = this._addBranch({
        parentIdx: trunkIdx,
        attachT: spec.t,
        depth: 1,
        restPts: pts,
        startRadius: origin.radius * spec.rScale,
        endRadius: origin.radius * 0.17,
        layerOrder: spec.layer,
        rng,
      });

      const subCount = 4;
      for (let s = 0; s < subCount; s++) {
        const subT = 0.36 + (s / (subCount - 1)) * 0.62;
        const side = s % 2 === 0 ? -1 : 1;
        const subAngle = spec.angle + side * (0.26 + rng() * 0.24) - 0.08;
        const subLen = spec.len * (0.36 + rng() * 0.15);
        const subOrigin = this._getPointOnBranchRest(pIdx, subT);
        this._spawnCrownTwigsAndAnchors({
          rng,
          parentIdx: pIdx,
          attachT: subT,
          angle: subAngle,
          length: subLen,
          startRadius: subOrigin.radius * 0.66,
          endRadius: 0.78,
          curveBend: (rng() - 0.5) * 0.20,
          depth: 2,
          layerOrder: spec.layer,
          twigCount: 3,
          twigSpread: 0.48,
          anchorCount: 5,
          spreadRadius: spanW * 0.072,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3. JAPANESE MAPLE — Sculptural S-curved trunk & horizontal layered tiers
  // ---------------------------------------------------------------------------
  _buildMaple(rng, baseX, baseY, spanW, spanH) {
    const trunkH = spanH * 0.56;
    const trunkPts = this._sampleSplinePoints(
      baseX - spanW * 0.02,
      baseY + 2,
      baseX + spanW * 0.10,
      baseY - trunkH * 0.32,
      baseX - spanW * 0.10,
      baseY - trunkH * 0.72,
      baseX + spanW * 0.02,
      baseY - trunkH,
      9,
      spanW * 0.015,
      rng
    );

    const trunkR0 = clamp(spanW * 0.038, 10, 18);
    const trunkIdx = this._addBranch({
      parentIdx: -1,
      depth: 0,
      restPts: trunkPts,
      startRadius: trunkR0,
      endRadius: trunkR0 * 0.30,
      layerOrder: 1,
      rng,
    });

    // Horizontal tiered boughs staggered left & right at sculptural heights
    const tierSpecs = [
      { t: 0.34, angle: -Math.PI + 0.12, len: spanW * 0.34, bend: -0.18, rScale: 0.54, layer: 2 },
      { t: 0.50, angle: -0.15, len: spanW * 0.34, bend: 0.16, rScale: 0.56, layer: 2 },
      { t: 0.66, angle: -Math.PI + 0.22, len: spanW * 0.32, bend: -0.14, rScale: 0.52, layer: 0 },
      { t: 0.78, angle: -0.28, len: spanW * 0.30, bend: 0.15, rScale: 0.50, layer: 2 },
      { t: 0.90, angle: -Math.PI * 0.5 - 0.38, len: spanH * 0.32, bend: 0.16, rScale: 0.54, layer: 1 },
      { t: 0.98, angle: -Math.PI * 0.5 + 0.28, len: spanH * 0.30, bend: -0.14, rScale: 0.52, layer: 1 },
    ];

    for (const spec of tierSpecs) {
      const origin = this._getPointOnBranchRest(trunkIdx, spec.t);
      const x0 = origin.x;
      const y0 = origin.y;
      const x1 = x0 + Math.cos(spec.angle) * spec.len;
      const y1 = y0 + Math.sin(spec.angle) * spec.len;
      const nx = -Math.sin(spec.angle);
      const ny = Math.cos(spec.angle);

      const cx1 = x0 + Math.cos(spec.angle) * spec.len * 0.35 + nx * spec.bend * spec.len * 0.48;
      const cy1 = y0 + Math.sin(spec.angle) * spec.len * 0.35 + ny * spec.bend * spec.len * 0.48;
      const cx2 = x0 + Math.cos(spec.angle) * spec.len * 0.72 - nx * spec.bend * spec.len * 0.28;
      const cy2 = y0 + Math.sin(spec.angle) * spec.len * 0.72 - ny * spec.bend * spec.len * 0.28;

      const pts = this._sampleSplinePoints(x0, y0, cx1, cy1, cx2, cy2, x1, y1, 7, spec.len * 0.025, rng);
      const pIdx = this._addBranch({
        parentIdx: trunkIdx,
        attachT: spec.t,
        depth: 1,
        restPts: pts,
        startRadius: origin.radius * spec.rScale,
        endRadius: 1.4,
        layerOrder: spec.layer,
        rng,
      });

      const subCount = 3;
      for (let s = 0; s < subCount; s++) {
        const subT = 0.38 + (s / (subCount - 1)) * 0.58;
        const side = s % 2 === 0 ? -1 : 1;
        // Flatter horizontal layering for maple pads
        const subAngle = spec.angle + side * (0.24 + rng() * 0.22);
        const subLen = spec.len * (0.34 + rng() * 0.14);
        const subOrigin = this._getPointOnBranchRest(pIdx, subT);
        this._spawnCrownTwigsAndAnchors({
          rng,
          parentIdx: pIdx,
          attachT: subT,
          angle: subAngle,
          length: subLen,
          startRadius: subOrigin.radius * 0.70,
          endRadius: 0.75,
          curveBend: side * 0.10,
          depth: 2,
          layerOrder: spec.layer,
          twigCount: 3,
          twigSpread: 0.42,
          anchorCount: 5,
          spreadRadius: spanW * 0.075,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. WILLOW — Sturdy trunk, full rounded dome (rich top & top-right crown) & curved-then-down shoots
  // ---------------------------------------------------------------------------
  _buildWillow(rng, baseX, baseY, spanW, spanH) {
    const trunkH = spanH * 0.46;
    const trunkPts = this._sampleSplinePoints(
      baseX,
      baseY + 2,
      baseX - spanW * 0.030,
      baseY - trunkH * 0.36,
      baseX + spanW * 0.022,
      baseY - trunkH * 0.74,
      baseX + spanW * 0.004,
      baseY - trunkH,
      8,
      spanW * 0.013,
      rng
    );

    const trunkR0 = clamp(spanW * 0.048, 13, 22);
    const trunkIdx = this._addBranch({
      parentIdx: -1,
      depth: 0,
      restPts: trunkPts,
      startRadius: trunkR0,
      endRadius: trunkR0 * 0.38,
      layerOrder: 1,
      rng,
    });

    // 7 fountain-arched primary boughs forming a full, lush rounded dome (filling top-center & top-right cleanly)
    const crownSpecs = [
      // Left lower, mid-upper, and high top-left arches
      { t: 0.75, angle: -Math.PI + 0.46, len: spanW * 0.36, archLift: 0.35, tipDroop: 0.16, rScale: 0.54, layer: 2, defaultSign: -1, isTopDome: false },
      { t: 0.86, angle: -Math.PI * 0.5 - 0.52, len: spanH * 0.44, archLift: 0.32, tipDroop: 0.12, rScale: 0.58, layer: 1, defaultSign: -1, isTopDome: true },
      { t: 0.94, angle: -Math.PI * 0.5 - 0.24, len: spanH * 0.46, archLift: 0.25, tipDroop: 0.08, rScale: 0.55, layer: 0, defaultSign: -1, isTopDome: true },
      // Central apex crown leader (bridges top-left and top-right seamlessly)
      { t: 0.99, angle: -Math.PI * 0.5 + 0.03, len: spanH * 0.47, archLift: 0.23, tipDroop: 0.06, rScale: 0.62, layer: 1, defaultSign: 1, isTopDome: true },
      // High top-right dome leader, upper-right arch, and lower-right sweeping bough
      { t: 0.95, angle: -Math.PI * 0.5 + 0.27, len: spanH * 0.47, archLift: 0.26, tipDroop: 0.08, rScale: 0.58, layer: 2, defaultSign: 1, isTopDome: true },
      { t: 0.88, angle: -Math.PI * 0.5 + 0.53, len: spanH * 0.45, archLift: 0.32, tipDroop: 0.11, rScale: 0.58, layer: 1, defaultSign: 1, isTopDome: true },
      { t: 0.76, angle: -0.45, len: spanW * 0.36, archLift: 0.35, tipDroop: 0.16, rScale: 0.54, layer: 2, defaultSign: 1, isTopDome: false },
    ];

    const weepRoots = [];

    for (let cIdx = 0; cIdx < crownSpecs.length; cIdx++) {
      const spec = crownSpecs[cIdx];
      const origin = this._getPointOnBranchRest(trunkIdx, spec.t);
      const x0 = origin.x;
      const y0 = origin.y;
      const dirX = Math.cos(spec.angle);
      const dirY = Math.sin(spec.angle);

      const x1 = x0 + dirX * spec.len;
      const y1 = y0 + dirY * spec.len + spec.len * spec.tipDroop;

      const cx1 = x0 + dirX * spec.len * 0.34;
      const cy1 = y0 + dirY * spec.len * 0.42 - spec.len * spec.archLift;
      const cx2 = x0 + dirX * spec.len * 0.74;
      const cy2 = y0 + dirY * spec.len * 0.78 - spec.len * spec.archLift * 0.45;

      const pts = this._sampleSplinePoints(x0, y0, cx1, cy1, cx2, cy2, x1, y1, 8, spec.len * 0.017, rng);
      const pIdx = this._addBranch({
        parentIdx: trunkIdx,
        attachT: spec.t,
        depth: 1,
        restPts: pts,
        startRadius: origin.radius * spec.rScale,
        endRadius: Math.max(1.2, origin.radius * 0.17),
        layerOrder: spec.layer,
        rng,
      });

      // Add canopy anchors along upper primary boughs so the high dome crest itself is lush with foliage
      for (let pa = 0; pa < 3; pa++) {
        this._addAnchor({
          branchIdx: pIdx,
          spineT: 0.42 + (pa / 2) * 0.52,
          offsetX: (rng() - 0.5) * spanW * 0.045,
          offsetY: (rng() - 0.5) * spanW * 0.035,
          depth: 1,
          spreadRadius: spanW * 0.06,
        });
      }

      // Top dome & top-right leaders get 4 secondary branches (including high upward-arching crown twigs!)
      const subCount = spec.isTopDome ? 4 : 3;
      for (let s = 0; s < subCount; s++) {
        const subT = 0.32 + (s / (subCount - 1)) * 0.62;
        const subOrigin = this._getPointOnBranchRest(pIdx, subT);

        // On top-dome leaders, fan secondary branches across BOTH high crest and outward arch to eliminate any top/top-right gap
        let radialOutSign = spec.defaultSign;
        if (cIdx === 3) {
          // Center apex leader fans both right and left (biased right to enrich top-right dome)
          radialOutSign = s === 1 ? -1 : 1;
        } else if (Math.abs(subOrigin.x - baseX) > spanW * 0.055) {
          radialOutSign = subOrigin.x >= baseX ? 1 : -1;
        }

        // First secondary branches on top-dome leaders arch higher (-0.75 to -1.15 rad) to build a rounded upper canopy crown!
        const isHighCrestSub = spec.isTopDome && s < 2;
        const elevAngle = isHighCrestSub
          ? 0.62 + rng() * 0.44
          : 0.36 + rng() * 0.40;
        const baseOutAngle = radialOutSign > 0 ? -elevAngle : -Math.PI + elevAngle;

        const subLen = spec.len * (isHighCrestSub ? 0.36 + rng() * 0.14 : 0.40 + rng() * 0.15);
        const sx0 = subOrigin.x;
        const sy0 = subOrigin.y;
        const sDirX = Math.cos(baseOutAngle);
        const sDirY = Math.sin(baseOutAngle);

        const droopFactor = isHighCrestSub ? 0.18 + rng() * 0.10 : 0.32 + rng() * 0.12;
        const sx1 = sx0 + sDirX * subLen;
        const sy1 = sy0 + sDirY * subLen + subLen * droopFactor;
        const scx1 = sx0 + sDirX * subLen * 0.36;
        const scy1 = sy0 + sDirY * subLen * 0.38 - subLen * 0.24;
        const scx2 = sx0 + sDirX * subLen * 0.76;
        const scy2 = sy0 + sDirY * subLen * 0.72 - subLen * 0.06;

        const subPts = this._sampleSplinePoints(sx0, sy0, scx1, scy1, scx2, scy2, sx1, sy1, 7, subLen * 0.015, rng);
        const subIdx = this._addBranch({
          parentIdx: pIdx,
          attachT: subT,
          depth: 2,
          restPts: subPts,
          startRadius: subOrigin.radius * 0.64,
          endRadius: 0.9,
          layerOrder: spec.layer,
          rng,
        });

        for (let a = 0; a < 4; a++) {
          this._addAnchor({
            branchIdx: subIdx,
            spineT: 0.25 + (a / 3) * 0.70,
            offsetX: (rng() - 0.5) * spanW * 0.05,
            offsetY: (rng() - 0.5) * spanW * 0.04,
            depth: 2,
            spreadRadius: spanW * 0.062,
          });
        }

        // Attach curved-then-down weeping shoots along each secondary arch
        const strandsOnSub = isHighCrestSub ? 2 : 3;
        for (let k = 0; k < strandsOnSub; k++) {
          const wt = strandsOnSub === 2 ? 0.48 + k * 0.46 : 0.32 + (k / (strandsOnSub - 1)) * 0.66;
          weepRoots.push({
            branchIdx: subIdx,
            attachT: wt,
            archSign: radialOutSign,
            isUpperCanopy: isHighCrestSub,
            layerOrder: spec.layer,
          });
        }
      }

      // Also attach 2 outer fountain weeping shoots near the curving tip of each primary bough
      const primaryOutSign = x1 >= baseX ? 1 : spec.defaultSign;
      weepRoots.push({ branchIdx: pIdx, attachT: 0.78, archSign: primaryOutSign, isUpperCanopy: spec.isTopDome, layerOrder: spec.layer });
      weepRoots.push({ branchIdx: pIdx, attachT: 0.96, archSign: primaryOutSign, isUpperCanopy: false, layerOrder: spec.layer });
    }

    // Build C2-smooth curved-then-down weeping shoots:
    // Each shoot emerges outward along an arch first, curves smoothly over an apex, and THEN drapes downward!
    const segCount = 5;
    const subStepsPerSeg = 3;
    const totalSteps = segCount * subStepsPerSeg;

    for (let w = 0; w < weepRoots.length; w++) {
      const root = weepRoots[w];
      const startPt = this._getPointOnBranchRest(root.branchIdx, root.attachT);

      const tBefore = clamp(root.attachT - 0.06, 0, 1);
      const tAfter = clamp(root.attachT + 0.06, 0, 1);
      const pBefore = this._getPointOnBranchRest(root.branchIdx, tBefore);
      const pAfter = this._getPointOnBranchRest(root.branchIdx, tAfter);
      const parentTanX = pAfter.x - pBefore.x;
      const parentTanY = pAfter.y - pBefore.y;

      const distFromCenter = Math.abs(startPt.x - baseX);
      const centerMask = distFromCenter < spanW * 0.08 ? 0.68 : 1.0;
      const upperMask = root.isUpperCanopy ? 0.78 : 1.0;

      let archSign = root.archSign;
      if (distFromCenter > spanW * 0.06) {
        archSign = startPt.x >= baseX ? 1 : -1;
      } else if (Math.abs(parentTanX) > 1) {
        archSign = parentTanX >= 0 ? 1 : -1;
      }

      // Keep strand tips gracefully suspended above the ground shoreline (~0.63H)
      const maxVerticalDrop = Math.max(spanH * 0.18, (baseY - spanH * 0.11) - startPt.y);
      const targetArcLen = clamp(
        spanH * (0.29 + rng() * 0.25) * centerMask * upperMask,
        spanH * 0.17,
        maxVerticalDrop * 1.16
      );

      const parentSlope = Math.atan2(parentTanY, Math.max(1, Math.abs(parentTanX)));
      const launchElev = clamp(parentSlope * 0.45 + (-0.18 + rng() * 0.34), -0.28, 0.40);
      const startAngle = archSign > 0 ? launchElev : Math.PI - launchElev;

      const tipSweep = archSign * (0.03 + rng() * 0.08) + (rng() - 0.5) * 0.06;
      const endAngle = Math.PI * 0.5 + tipSweep;
      const bendPower = 0.72 + rng() * 0.26;

      const curvePts = [{ x: startPt.x, y: startPt.y }];
      const stepLen = targetArcLen / totalSteps;
      let cx = startPt.x;
      let cy = startPt.y;

      for (let step = 1; step <= totalSteps; step++) {
        const u = (step - 0.5) / totalSteps;
        const progress = Math.pow(u, bendPower);
        const whisper = Math.sin(u * Math.PI * 1.8 + w * 0.7) * 0.035 * u;
        const theta = startAngle + (endAngle - startAngle) * progress + whisper;
        cx += Math.cos(theta) * stepLen;
        cy += Math.sin(theta) * stepLen;
        curvePts.push({ x: cx, y: cy });
      }

      let parentSegIdx = root.branchIdx;
      let parentAttachT = root.attachT;

      for (let s = 0; s < segCount; s++) {
        const baseStep = s * subStepsPerSeg;
        const segPts = [];
        for (let k = 0; k <= subStepsPerSeg; k++) {
          segPts.push({ ...curvePts[baseStep + k] });
        }

        const u0 = s / segCount;
        const u1 = (s + 1) / segCount;
        const segIdx = this._addBranch({
          parentIdx: parentSegIdx,
          attachT: parentAttachT,
          depth: 3,
          restPts: segPts,
          startRadius: 1.50 * (1 - u0 * 0.64),
          endRadius: Math.max(0.45, 1.50 * (1 - u1 * 0.72)),
          layerOrder: root.layerOrder === 0 ? 0 : 3,
          isWeep: true,
          isWeepRoot: s === 0,
          rng,
        });

        this._addAnchor({
          branchIdx: segIdx,
          spineT: 0.42,
          offsetX: (rng() - 0.5) * 6.5,
          offsetY: (rng() - 0.5) * 5,
          depth: 3,
          spreadRadius: 9,
        });
        this._addAnchor({
          branchIdx: segIdx,
          spineT: 0.90,
          offsetX: (rng() - 0.5) * 6.5,
          offsetY: (rng() - 0.5) * 5,
          depth: 3,
          spreadRadius: 9,
        });

        parentSegIdx = segIdx;
        parentAttachT = 1.0;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. GINKGO — Stately upright central leader with ascending asymmetrical boughs
  // ---------------------------------------------------------------------------
  _buildGinkgo(rng, baseX, baseY, spanW, spanH) {
    const trunkH = spanH * 0.86;
    const trunkPts = this._sampleSplinePoints(
      baseX,
      baseY + 2,
      baseX - spanW * 0.02,
      baseY - trunkH * 0.34,
      baseX + spanW * 0.025,
      baseY - trunkH * 0.70,
      baseX + spanW * 0.008,
      baseY - trunkH,
      9,
      spanW * 0.010,
      rng
    );

    const trunkR0 = clamp(spanW * 0.042, 11, 19);
    const trunkIdx = this._addBranch({
      parentIdx: -1,
      depth: 0,
      restPts: trunkPts,
      startRadius: trunkR0,
      endRadius: 1.6,
      layerOrder: 1,
      rng,
    });

    // Ascending asymmetrical lateral limbs up the tall central leader
    const boughSpecs = [
      { t: 0.34, side: -1, angle: -Math.PI * 0.5 - 0.78, len: spanW * 0.36, rScale: 0.54, layer: 2 },
      { t: 0.41, side: 1, angle: -Math.PI * 0.5 + 0.74, len: spanW * 0.38, rScale: 0.55, layer: 2 },
      { t: 0.52, side: -1, angle: -Math.PI * 0.5 - 0.66, len: spanW * 0.33, rScale: 0.52, layer: 0 },
      { t: 0.59, side: 1, angle: -Math.PI * 0.5 + 0.62, len: spanW * 0.31, rScale: 0.52, layer: 2 },
      { t: 0.69, side: -1, angle: -Math.PI * 0.5 - 0.54, len: spanW * 0.25, rScale: 0.50, layer: 2 },
      { t: 0.77, side: 1, angle: -Math.PI * 0.5 + 0.48, len: spanW * 0.23, rScale: 0.48, layer: 0 },
      { t: 0.86, side: -1, angle: -Math.PI * 0.5 - 0.38, len: spanH * 0.15, rScale: 0.46, layer: 2 },
      { t: 0.93, side: 1, angle: -Math.PI * 0.5 + 0.28, len: spanH * 0.13, rScale: 0.46, layer: 2 },
    ];

    for (const spec of boughSpecs) {
      const origin = this._getPointOnBranchRest(trunkIdx, spec.t);
      const x0 = origin.x;
      const y0 = origin.y;
      const x1 = x0 + Math.cos(spec.angle) * spec.len;
      const y1 = y0 + Math.sin(spec.angle) * spec.len;
      const nx = -Math.sin(spec.angle);
      const ny = Math.cos(spec.angle);

      const bend = spec.side * -0.14;
      const cx1 = x0 + Math.cos(spec.angle) * spec.len * 0.35 + nx * bend * spec.len * 0.42;
      const cy1 = y0 + Math.sin(spec.angle) * spec.len * 0.35 + ny * bend * spec.len * 0.42;
      const cx2 = x0 + Math.cos(spec.angle) * spec.len * 0.72 + nx * bend * spec.len * 0.2;
      const cy2 = y0 + Math.sin(spec.angle) * spec.len * 0.72 + ny * bend * spec.len * 0.2;

      const pts = this._sampleSplinePoints(x0, y0, cx1, cy1, cx2, cy2, x1, y1, 6, spec.len * 0.025, rng);
      const pIdx = this._addBranch({
        parentIdx: trunkIdx,
        attachT: spec.t,
        depth: 1,
        restPts: pts,
        startRadius: origin.radius * spec.rScale,
        endRadius: 1.1,
        layerOrder: spec.layer,
        rng,
      });

      const subCount = spec.len > spanW * 0.26 ? 3 : 2;
      for (let s = 0; s < subCount; s++) {
        const subT = 0.36 + (s / Math.max(1, subCount - 1)) * 0.58;
        const subSide = s % 2 === 0 ? -1 : 1;
        const subAngle = spec.angle + subSide * (0.28 + rng() * 0.22);
        const subLen = spec.len * (0.42 + rng() * 0.16);
        const subOrigin = this._getPointOnBranchRest(pIdx, subT);
        this._spawnCrownTwigsAndAnchors({
          rng,
          parentIdx: pIdx,
          attachT: subT,
          angle: subAngle,
          length: subLen,
          startRadius: subOrigin.radius * 0.68,
          endRadius: 0.75,
          curveBend: (rng() - 0.5) * 0.16,
          depth: 2,
          layerOrder: spec.layer,
          twigCount: 2,
          twigSpread: 0.44,
          anchorCount: 5,
          spreadRadius: spanW * 0.082,
        });
      }
    }

    // Crown apex anchors at top of central leader
    this._addAnchor({ branchIdx: trunkIdx, spineT: 0.90, depth: 2, spreadRadius: spanW * 0.065 });
    this._addAnchor({ branchIdx: trunkIdx, spineT: 0.98, depth: 3, spreadRadius: spanW * 0.06 });
  }

  // ---------------------------------------------------------------------------
  // Harmonic Spring-Damper Physics & Forward Kinematics
  // ---------------------------------------------------------------------------
  update(dt, waveInput) {
    if (!this.branches.length) return;
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    if (safeDt === 0) return;

    const active = Boolean(waveInput?.active);
    const limbForce = Number.isFinite(waveInput?.limbForce) ? waveInput.limbForce : 1.0;
    const amplitudeTier = Number.isFinite(waveInput?.amplitudeTier) ? waveInput.amplitudeTier : 0.2;
    const directionX = Number.isFinite(waveInput?.directionX) ? clamp(waveInput.directionX, -1, 1) : 0;
    const reversalsPerSec = Number.isFinite(waveInput?.reversalsPerSec) ? waveInput.reversalsPerSec : 0;
    const resFreqHz = this.species.physics.resonanceFreqHz || 1.85;
    const inputFreqHz =
      Number.isFinite(waveInput?.frequencyHz) && waveInput.frequencyHz > 0
        ? waveInput.frequencyHz
        : reversalsPerSec * 0.5;

    const res = computeResonanceResponse(inputFreqHz, resFreqHz);
    // Normalized swipe amplitude (0.125 at 10% .. 1.00 at 80%) coupled with resonance waveGain
    const ampNorm = clamp((limbForce * amplitudeTier) / 0.80, 0, 1.25);
    const targetForce = active ? ampNorm * res.waveGain : 0;

    const attackRate = active ? 18 : 5.5;
    const envBlend = 1 - Math.exp(-attackRate * safeDt);
    this.smoothForce += (targetForce - this.smoothForce) * envBlend;
    this.smoothDir += ((active ? directionX : 0) - this.smoothDir) * (1 - Math.exp(-32 * safeDt));
    this.smoothReversals += ((active ? reversalsPerSec : 0) - this.smoothReversals) * (1 - Math.exp(-10 * safeDt));
    if (active && inputFreqHz > 0.05) {
      this.smoothFreqHz += (res.frequencyHz - this.smoothFreqHz) * (1 - Math.exp(-12 * safeDt));
      this.smoothResMatch += (res.match - this.smoothResMatch) * (1 - Math.exp(-12 * safeDt));
      this.smoothWaveGain += (res.waveGain - this.smoothWaveGain) * (1 - Math.exp(-12 * safeDt));
      this.smoothFreqRatio += (res.freqRatio - this.smoothFreqRatio) * (1 - Math.exp(-12 * safeDt));
    } else {
      this.smoothResMatch *= Math.exp(-5 * safeDt);
    }

    const steps = Math.max(1, Math.ceil(safeDt / 0.012));
    const subDt = safeDt / steps;

    for (let step = 0; step < steps; step++) {
      this.time += subDt;
      this._stepPhysics(subDt);
      this._solveKinematics(subDt);
    }

    this._updateAnchorsAndSummary(safeDt);
  }

  triggerKickImpact(intensity = 0.5) {
    const clampedInt = clamp(intensity, 0, 1);
    this.kickShock = 1.0;
    this.kickIntensity = clampedInt;
    const swingScale = this.species.physics.swingScale ?? 1.0;
    const freqScale = (this.species.physics.resonanceFreqHz || 1.85) / 1.85;
    const impulseBase = (2.1 + 1.5 * clampedInt) * swingScale * freqScale;

    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];
      if (b.depth === 0) {
        // Direct foot impact jolts the trunk rightward
        b.omega += impulseBase * 0.72;
      } else if (b.isWeep) {
        b.omega += impulseBase * (0.85 + (i % 3) * 0.22) * (i % 2 === 0 ? 1 : -0.65);
      } else {
        const sign = i % 2 === 0 ? 1 : -0.75;
        b.omega += impulseBase * (0.55 + b.depth * 0.28) * sign;
      }
    }
  }

  _stepPhysics(dt) {
    const force = this.smoothForce; // ampNorm * waveGain (peaks when f === f0, drops slightly off-resonance)
    const dir = this.smoothDir;
    const resMatch = this.smoothResMatch;
    const freqRatio = this.smoothFreqRatio;

    if (this.kickShock > 0.001) {
      this.kickShock *= Math.exp(-3.4 * dt);
      if (this.kickShock < 0.002) this.kickShock = 0;
    }

    const resFreqHz = this.species.physics.resonanceFreqHz || 1.85;
    const omega0 = Math.PI * 2 * resFreqHz;
    const freqScaleSq = (resFreqHz / 1.85) * (resFreqHz / 1.85);
    const swingScale = this.species.physics.swingScale ?? 1.0;
    const kickEnv = this.kickShock * (1.0 + 0.65 * this.kickIntensity);

    // Above resonance (f > f0), rapid finger reversals partially cancel and excite the tree's
    // fundamental eigenmode at slightly reduced amplitude rather than freezing stiff
    const highFreqModalMix = clamp((freqRatio - 1.02) / 0.88, 0, 0.88);
    const harmonicOmega = omega0 * (1.85 + 0.35 * resMatch);

    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];

      // Ambient serene idle breath
      const idleAngle =
        (Math.sin(this.time * 0.85 + b.phase) * 0.0032 +
          Math.sin(this.time * 1.75 + b.phase * 1.6) * 0.0014) *
        (1 + b.depth * 0.55) *
        swingScale;

      // Coherent swipe push + fundamental eigenmode sway + resonant harmonic twig vibe
      const modalSway = Math.sin(this.time * omega0 - b.depth * 0.16 + (b.phase - Math.PI) * 0.08);
      const blendedDriveDir = dir * (1 - highFreqModalMix * 0.65) + modalSway * (highFreqModalMix * 0.96);
      const resonantBoost = 1.0 + 0.20 * resMatch;
      const targetAngle = force * blendedDriveDir * b.maxTheta * 0.92 * b.torqueScale * resonantBoost;

      const shudderAngle =
        Math.sin(this.time * harmonicOmega + b.phase * 1.9) *
        force *
        (0.08 + 0.22 * resMatch) *
        b.shudderSens *
        b.maxTheta;

      // Trunk-kick / Wind tornado mechanical shockwave ringing through trunk and branches
      const kickRinging =
        kickEnv > 0
          ? Math.sin(this.time * 27.5 + b.phase * 1.3 + b.depth * 0.9) *
            kickEnv *
            (b.depth === 0 ? 11.5 : 15.0 + b.depth * 6.0) *
            freqScaleSq *
            swingScale
          : 0;

      // Willow pendulous strands get extra horizontal inertial kick from parent sway
      let parentKick = 0;
      if (b.isWeep && b.parentIdx >= 0) {
        const p = this.branches[b.parentIdx];
        parentKick = -p.omega * 0.55 * (resFreqHz / 1.85);
      }

      const torque = b.stiffness * (targetAngle + shudderAngle + idleAngle) + parentKick + kickRinging;

      // Nonlinear soft-limit spring stiffness so high amplitudes look elastic, never broken
      const ratio = b.theta / Math.max(0.02, b.maxTheta);
      const nonlinearStiff = b.stiffness * (1 + ratio * ratio * 0.55);

      const accel = torque - nonlinearStiff * b.theta - b.damping * b.omega;
      b.omega += accel * dt;
      b.theta += b.omega * dt;
      b.theta = clamp(b.theta, -b.maxTheta * 1.35, b.maxTheta * 1.35);
    }
  }

  _solveKinematics(dt) {
    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];
      let baseAngleOffset = 0;

      if (b.parentIdx < 0) {
        // Trunk stays firmly rooted at restPts[0]
        b.pts[0].x = b.restPts[0].x;
        b.pts[0].y = b.restPts[0].y;
        baseAngleOffset = 0;
      } else {
        const parent = this.branches[b.parentIdx];
        const f = clamp(b.attachT, 0, 1) * (parent.pts.length - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(parent.pts.length - 1, i0 + 1);
        const frac = f - i0;

        b.pts[0].x = parent.pts[i0].x + (parent.pts[i1].x - parent.pts[i0].x) * frac;
        b.pts[0].y = parent.pts[i0].y + (parent.pts[i1].y - parent.pts[i0].y) * frac;

        if (b.isWeepRoot) {
          // Upper curved arch of weeping shoot flexes partially with parent bough while gravity drapes lower whip
          baseAngleOffset = parent.cumAngle * 0.32;
        } else {
          // Non-weeping child branches (and chained weeping segments) inherit parent bend smoothly
          baseAngleOffset = parent.cumAngle * (0.55 + 0.45 * b.attachT);
        }
      }

      const nSegs = b.restSegs.length;
      let segAngleOffset = baseAngleOffset;
      for (let s = 0; s < nSegs; s++) {
        const seg = b.restSegs[s];
        const u = (s + 0.5) / nSegs;
        // Progressive elastic flex from base to tip preserves arc length identically
        segAngleOffset = baseAngleOffset + b.theta * (0.28 + 0.72 * u);
        const cos = Math.cos(segAngleOffset);
        const sin = Math.sin(segAngleOffset);
        b.pts[s + 1].x = b.pts[s].x + seg.dx * cos - seg.dy * sin;
        b.pts[s + 1].y = b.pts[s].y + seg.dx * sin + seg.dy * cos;
      }

      b.cumAngle = baseAngleOffset + b.theta;

      const tip = b.pts[b.pts.length - 1];
      if (dt > 0) {
        b.tipVx = (tip.x - b.prevTipX) / dt;
        b.tipVy = (tip.y - b.prevTipY) / dt;
      }
      b.prevTipX = tip.x;
      b.prevTipY = tip.y;
    }
  }

  _updateAnchorsAndSummary(dt) {
    let totalEnergy = 0;
    let totalDisp = 0;
    let leanSum = 0;
    let leanCount = 0;

    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];
      if (b.depth === 1) {
        leanSum += b.cumAngle;
        leanCount++;
      }
    }

    for (let i = 0; i < this.anchors.length; i++) {
      const a = this.anchors[i];
      const b = this.branches[a.branchIdx];
      const f = clamp(a.spineT, 0, 1) * (b.pts.length - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(b.pts.length - 1, i0 + 1);
      const frac = f - i0;

      const bx = b.pts[i0].x + (b.pts[i1].x - b.pts[i0].x) * frac;
      const by = b.pts[i0].y + (b.pts[i1].y - b.pts[i0].y) * frac;

      const cos = Math.cos(b.cumAngle);
      const sin = Math.sin(b.cumAngle);
      const nx = bx + a.localOffsetX * cos - a.localOffsetY * sin;
      const ny = by + a.localOffsetX * sin + a.localOffsetY * cos;

      if (dt > 0) {
        a.vx = (nx - a.x) / dt;
        a.vy = (ny - a.y) / dt;
      }
      a.x = nx;
      a.y = ny;
      a.angle = a.restAngle + b.cumAngle;

      const speed = Math.hypot(a.vx, a.vy);
      const freqScale = (this.species.physics.resonanceFreqHz || 1.85) / 1.85;
      const instantEnergy = clamp((Math.abs(b.omega) / freqScale) * 0.36 + speed / (210 * freqScale), 0, 2.2);
      a.shakeEnergy += (instantEnergy - a.shakeEnergy) * (1 - Math.exp(-12 * Math.max(dt, 0.016)));

      totalEnergy += a.shakeEnergy;
      totalDisp += Math.hypot(a.x - a.restX, a.y - a.restY);
    }

    const count = Math.max(1, this.anchors.length);
    this.shakeSummary.energy = totalEnergy / count;
    this.shakeSummary.tipDisplacement = totalDisp / count;
    this.shakeSummary.windLean = leanCount > 0 ? leanSum / leanCount : 0;
    this.shakeSummary.frequencyHz = this.smoothFreqHz;
    this.shakeSummary.resonanceFreqHz = this.species.physics.resonanceFreqHz || 1.85;
    this.shakeSummary.resonanceMatch = this.smoothResMatch;
  }

  getCanopyAnchors() {
    return this.anchors;
  }

  getShakeSummary() {
    return { ...this.shakeSummary };
  }

  // ---------------------------------------------------------------------------
  // Shadow & Organic Tapered Bark Rendering
  // ---------------------------------------------------------------------------
  drawShadow(ctx, layout) {
    if (!this.layout && !layout) return;
    const { width, height, treeBaseX, treeBaseY } = layout || this.layout;
    const lean = this.shakeSummary.windLean;

    ctx.save();

    // Wide soft crown shadow cast softly toward front-right on the ground
    const castX = treeBaseX + width * 0.055 + lean * width * 0.14;
    const castY = treeBaseY + height * 0.018;
    const rx = Math.min(width * 0.30, height * 0.17);
    const ry = height * 0.036;

    ctx.save();
    ctx.translate(castX, castY);
    ctx.scale(1, ry / Math.max(1, rx));
    const crownShadow = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    crownShadow.addColorStop(0, 'rgba(38, 33, 27, 0.20)');
    crownShadow.addColorStop(0.55, 'rgba(38, 33, 27, 0.10)');
    crownShadow.addColorStop(1, 'rgba(38, 33, 27, 0)');
    ctx.fillStyle = crownShadow;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tighter darker contact shadow directly under the flared root collar
    const rootRx = Math.max(18, width * 0.075);
    const rootRy = Math.max(5, height * 0.009);
    ctx.save();
    ctx.translate(treeBaseX + 3, treeBaseY + 2);
    ctx.scale(1, rootRy / rootRx);
    const rootShadow = ctx.createRadialGradient(0, 0, 1, 0, 0, rootRx);
    rootShadow.addColorStop(0, 'rgba(26, 21, 16, 0.34)');
    rootShadow.addColorStop(0.65, 'rgba(26, 21, 16, 0.14)');
    rootShadow.addColorStop(1, 'rgba(26, 21, 16, 0)');
    ctx.fillStyle = rootShadow;
    ctx.beginPath();
    ctx.arc(0, 0, rootRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _traceBranchPolygon(ctx, b) {
    const pts = b.pts;
    const radii = b.radii;
    const n = pts.length;
    const left = new Array(n);
    const right = new Array(n);

    for (let i = 0; i < n; i++) {
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(n - 1, i + 1)];
      let tx = pNext.x - pPrev.x;
      let ty = pNext.y - pPrev.y;
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      const nx = -ty;
      const ny = tx;
      const r = radii[i];
      left[i] = { x: pts[i].x + nx * r, y: pts[i].y + ny * r };
      right[i] = { x: pts[i].x - nx * r, y: pts[i].y - ny * r };
    }

    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < n - 1; i++) {
      const mx = (left[i].x + left[i + 1].x) * 0.5;
      const my = (left[i].y + left[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(left[i].x, left[i].y, mx, my);
    }
    ctx.lineTo(left[n - 1].x, left[n - 1].y);

    // Smooth rounded tip along actual tip growth tangent
    const tip = pts[n - 1];
    const prevTip = pts[Math.max(0, n - 2)];
    let tipDx = tip.x - prevTip.x;
    let tipDy = tip.y - prevTip.y;
    const tipLen = Math.hypot(tipDx, tipDy) || 1;
    tipDx /= tipLen;
    tipDy /= tipLen;
    const tipExt = radii[n - 1] * 1.15;
    ctx.quadraticCurveTo(
      tip.x + tipDx * tipExt,
      tip.y + tipDy * tipExt,
      right[n - 1].x,
      right[n - 1].y
    );

    for (let i = n - 2; i >= 1; i--) {
      const mx = (right[i].x + right[i - 1].x) * 0.5;
      const my = (right[i].y + right[i - 1].y) * 0.5;
      ctx.quadraticCurveTo(right[i].x, right[i].y, mx, my);
    }
    ctx.lineTo(right[0].x, right[0].y);

    // Root flare toe saddle on ground for trunk
    if (b.depth === 0) {
      const base = pts[0];
      ctx.quadraticCurveTo(base.x, base.y + 4.2, left[0].x, left[0].y);
    } else {
      ctx.closePath();
    }
  }

  _drawWeepShoot(ctx, b) {
    const pts = b.pts;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 3) {
      ctx.quadraticCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
    } else {
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = (b.radii[0] + b.radii[b.radii.length - 1]) * 0.95;
    ctx.strokeStyle = b.layerOrder === 0 ? '#3e422e' : '#585a41';
    ctx.globalAlpha = b.layerOrder === 0 ? 0.65 : 0.82;
    ctx.stroke();
  }

  _drawBarkDetails(ctx, b, bark) {
    const pts = b.pts;
    const radii = b.radii;
    const n = pts.length;

    // Longitudinal bark grain ridges following spine curvature
    if (b.grainLines.length > 0) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = bark.grain;
      for (let g = 0; g < b.grainLines.length; g++) {
        const gr = b.grainLines[g];
        const iStart = Math.max(0, Math.floor(gr.uStart * (n - 1)));
        const iEnd = Math.min(n - 1, Math.ceil(gr.uEnd * (n - 1)));
        if (iEnd <= iStart) continue;

        ctx.beginPath();
        for (let i = iStart; i <= iEnd; i++) {
          const pPrev = pts[Math.max(0, i - 1)];
          const pNext = pts[Math.min(n - 1, i + 1)];
          let tx = pNext.x - pPrev.x;
          let ty = pNext.y - pPrev.y;
          const len = Math.hypot(tx, ty) || 1;
          tx /= len;
          ty /= len;
          const nx = -ty;
          const ny = tx;

          const u = i / (n - 1);
          const off = (gr.offsetRatio + Math.sin(u * 5.0 + gr.phase) * gr.wobble) * radii[i] * 0.58;
          const gx = pts[i].x + nx * off;
          const gy = pts[i].y + ny * off;
          if (i === iStart) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        }
        ctx.lineWidth = b.depth === 0 ? 1.15 : 0.78;
        ctx.stroke();
      }
    }

    // Subtle horizontal lenticel bands for Cherry & Peach bark realism
    if (b.lenticels.length > 0 && bark.lenticel) {
      ctx.strokeStyle = bark.lenticel;
      ctx.lineCap = 'round';
      for (let l = 0; l < b.lenticels.length; l++) {
        const lt = b.lenticels[l];
        const f = lt.u * (n - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(n - 1, i0 + 1);
        const frac = f - i0;
        const cx = pts[i0].x + (pts[i1].x - pts[i0].x) * frac;
        const cy = pts[i0].y + (pts[i1].y - pts[i0].y) * frac;
        const r = radii[i0] + (radii[i1] - radii[i0]) * frac;

        const pPrev = pts[Math.max(0, i0)];
        const pNext = pts[Math.min(n - 1, i1)];
        let tx = pNext.x - pPrev.x;
        let ty = pNext.y - pPrev.y;
        const len = Math.hypot(tx, ty) || 1;
        tx /= len;
        ty /= len;
        const nx = -ty;
        const ny = tx;

        const mx = cx + nx * lt.sideOffset * r * 0.36;
        const my = cy + ny * lt.sideOffset * r * 0.36;
        const hw = r * lt.widthFactor * 0.48;

        ctx.lineWidth = b.depth === 0 ? 1.2 : 0.85;
        ctx.beginPath();
        ctx.moveTo(mx - nx * hw, my - ny * hw - 0.5);
        ctx.quadraticCurveTo(mx, my + 0.8, mx + nx * hw, my + ny * hw - 0.5);
        ctx.stroke();
      }
    }
  }

  drawTrunkAndBranches(ctx) {
    if (!this.branches.length) return;
    const bark = this.species.bark;

    ctx.save();

    for (let k = 0; k < this.drawOrder.length; k++) {
      const b = this.branches[this.drawOrder[k]];

      if (b.isWeep) {
        this._drawWeepShoot(ctx, b);
        continue;
      }

      this._traceBranchPolygon(ctx, b);

      // Cross-limb 3D cylindrical bark shading (upper-left lit -> core shadow lower-right)
      const p0 = b.pts[0];
      const pEnd = b.pts[b.pts.length - 1];
      let dx = pEnd.x - p0.x;
      let dy = pEnd.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      // Normal facing right/down relative to upward branch axis
      let nx = -dy;
      let ny = dx;
      // Ensure lit direction aligns consistently toward upper-left (-0.75, -0.55)
      if (nx * -0.75 + ny * -0.55 < 0) {
        nx = -nx;
        ny = -ny;
      }

      const midX = (p0.x + pEnd.x) * 0.5;
      const midY = (p0.y + pEnd.y) * 0.5;
      const midR = Math.max(1.5, (b.radii[0] + b.radii[b.radii.length - 1]) * 0.55);

      const grad = ctx.createLinearGradient(
        midX + nx * midR,
        midY + ny * midR,
        midX - nx * midR,
        midY - ny * midR
      );
      grad.addColorStop(0, bark.lit);
      grad.addColorStop(0.42, bark.base);
      grad.addColorStop(1, bark.shadow);

      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.fill();

      // Receding back limbs get subtle cool depth shadow
      if (b.layerOrder === 0) {
        ctx.fillStyle = 'rgba(20, 17, 22, 0.22)';
        ctx.fill();
      }

      // Draw subtle bark grain & lenticels on trunk and primary/secondary limbs
      if (b.depth <= 2) {
        ctx.save();
        ctx.clip();
        this._drawBarkDetails(ctx, b, bark);
        ctx.restore();
      }
    }

    ctx.restore();
  }
}
