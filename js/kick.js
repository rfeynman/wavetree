// js/kick.js — Secret long-press "Wind" calculation & full-tree-height swirling wind tornado animation

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Maps how long the player held the "Wind" button (in seconds) to the fraction
 * of remaining leaves dropped:
 * - <= 1s  -> 20% (0.20)
 * - 1..10s -> linearly 20%..40% (0.20..0.40)
 * - >= 10s -> capped at 40% (0.40)
 */
export function computeKickDropFraction(heldSeconds) {
  const s = Number.isFinite(heldSeconds) ? Math.max(0, heldSeconds) : 0;
  if (s <= 1.0) return 0.20;
  if (s >= 10.0) return 0.40;
  return 0.20 + 0.20 * ((s - 1.0) / 9.0);
}

export class TrunkKickAnimator {
  constructor() {
    this.reset();
  }

  reset() {
    this.active = false;
    this.elapsed = 0;
    this.duration = 1.08;
    this.impactTime = 0.30;
    this.impactFired = false;
    this.dropFraction = 0.20;
    this.intensity = 0; // 0..1 (20%..40%)
    this.sizeScale = 0.50; // linear with dropFraction: dropFraction / 0.40 (0.50 at 20% .. 1.00 at 40%)
    this.onImpact = null;
    this.spinPhase = 0;
    this.motes = [];
    this.orbitDebris = [];
    this.strikeX = 0;
    this.strikeY = 0;
    this.groundY = 0;
    this.crownTopY = 120;
    this.viewportWidth = 390;
    this.lastFunnelH = 0;
    this.lastRTop = 0;
  }

  trigger({ heldSeconds = 0, onImpact = null } = {}) {
    this.dropFraction = computeKickDropFraction(heldSeconds);
    this.intensity = clamp((this.dropFraction - 0.20) / 0.20, 0, 1);
    // Strictly linear with leaf-drop percentage: 20% -> 0.50x, 30% -> 0.75x, 40% -> 1.00x (full current size)
    this.sizeScale = this.dropFraction / 0.40;
    this.active = true;
    this.elapsed = 0;
    this.impactFired = false;
    this.onImpact = onImpact;
    this.spinPhase = 0;
    this.motes = [];
    this._initOrbitDebris();
  }

  _initOrbitDebris() {
    this.orbitDebris = [];
    const count = Math.max(16, Math.round(48 * this.sizeScale));
    for (let i = 0; i < count; i++) {
      this.orbitDebris.push({
        u: Math.random(), // normalized height 0..1 along the scaled tornado funnel
        uSpeed: 0.42 + Math.random() * 0.65,
        angle: Math.random() * Math.PI * 2,
        angSpeed: (13 + Math.random() * 9) * (0.85 + 0.40 * this.sizeScale),
        radMult: 0.72 + Math.random() * 0.52,
        size: 1.4 + Math.random() * 2.2,
        light: i % 2 === 0,
      });
    }
  }

  _computeTreeBounds(tree, layout) {
    const baseX = layout ? layout.treeBaseX : 195;
    const baseY = layout ? layout.treeBaseY : 596;
    const w = layout ? layout.width : 390;
    const h = layout ? layout.height : 844;

    let minY = baseY - h * 0.54;
    let foundTop = Infinity;

    if (tree?.anchors?.length) {
      for (let i = 0; i < tree.anchors.length; i++) {
        const ay = tree.anchors[i].y - (tree.anchors[i].spreadRadius || 12);
        if (ay < foundTop) foundTop = ay;
      }
    }
    if (tree?.branches?.length) {
      for (let i = 0; i < tree.branches.length; i++) {
        const pts = tree.branches[i].pts || tree.branches[i].restPts || [];
        for (let j = 0; j < pts.length; j++) {
          if (pts[j].y < foundTop) foundTop = pts[j].y;
        }
      }
    }

    if (Number.isFinite(foundTop)) {
      minY = Math.max(16, foundTop);
    }

    let strikeX = baseX;
    let strikeY = baseY - (baseY - minY) * 0.42;
    if (tree?.branches?.length) {
      const trunk = tree.branches[0];
      if (trunk?.pts?.length >= 3) {
        const idx = Math.min(trunk.pts.length - 1, Math.max(1, Math.round((trunk.pts.length - 1) * 0.35)));
        strikeX = trunk.pts[idx].x;
        strikeY = trunk.pts[idx].y;
      }
    }

    return {
      x: strikeX,
      y: strikeY,
      groundY: baseY + 4,
      crownTopY: minY,
      width: w,
    };
  }

  _spawnImpactMotes(x, groundY, crownTopY) {
    this.motes = [];
    const scale = this.sizeScale;
    const scaledH = Math.max(140, groundY - crownTopY) * scale;
    const count = Math.max(14, Math.round(38 * scale));
    for (let i = 0; i < count; i++) {
      const uH = Math.random();
      const angle = (Math.random() - 0.5) * 1.4;
      const speed = (85 + Math.random() * 175) * (0.65 + 0.65 * scale);
      this.motes.push({
        x: x + (Math.random() - 0.5) * (24 + uH * 70) * scale,
        y: groundY - uH * scaledH * 0.95,
        vx: Math.cos(angle) * speed + 45 * scale,
        vy: Math.sin(angle) * speed * 0.5 - 45 * scale,
        r: (1.4 + Math.random() * 2.3) * (0.65 + 0.35 * scale),
        age: 0,
        maxAge: 0.38 + Math.random() * 0.26,
        light: i % 3 !== 0,
      });
    }
  }

  update(dt, tree, layout) {
    if (!this.active) return;
    const safeDt = clamp(dt || 0, 0, 0.05);
    this.elapsed += safeDt;
    this.spinPhase += safeDt * (21 + 9 * this.intensity);

    const bounds = this._computeTreeBounds(tree, layout);
    this.strikeX = bounds.x;
    this.strikeY = bounds.y;
    this.groundY = bounds.groundY;
    this.crownTopY = bounds.crownTopY;
    this.viewportWidth = bounds.width;

    if (!this.impactFired && this.elapsed >= this.impactTime) {
      this.impactFired = true;
      this._spawnImpactMotes(this.strikeX, this.groundY, this.crownTopY);
      this.onImpact?.(this.dropFraction, this.intensity);
    }

    for (let i = 0; i < this.orbitDebris.length; i++) {
      const d = this.orbitDebris[i];
      d.u += d.uSpeed * safeDt;
      if (d.u > 1) d.u -= 1;
      d.angle += d.angSpeed * safeDt;
    }

    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      m.age += safeDt;
      m.vy += 110 * safeDt;
      m.vx *= Math.exp(-2.1 * safeDt);
      m.x += m.vx * safeDt;
      m.y += m.vy * safeDt;
      if (m.age >= m.maxAge) {
        this.motes.splice(i, 1);
      }
    }

    if (this.elapsed >= this.duration && this.motes.length === 0) {
      this.active = false;
    }
  }

  draw(ctx) {
    if (!this.active) return;

    const t = this.elapsed;
    const strikeX = this.strikeX;
    const groundY = this.groundY;
    const treeHeight = Math.max(180, groundY - this.crownTopY);
    const sizeScale = this.sizeScale; // 0.50 at 20% .. 1.00 at 40%

    ctx.save();

    // 1. Expanding multi-altitude wind vortex rings scaled linearly with sizeScale
    if (this.impactFired) {
      const postT = Math.max(0, t - this.impactTime);
      const ringDur = 0.46;
      if (postT < ringDur) {
        const u = postT / ringDur;
        const ease = 1 - Math.pow(1 - u, 2.3);
        const alpha = (1 - u) * (0.48 + 0.22 * this.intensity);
        const levels = [
          { hFrac: 0.28, rFull: 72 },
          { hFrac: 0.62, rFull: 104 },
          { hFrac: 0.92, rFull: 133 },
        ];

        for (let l = 0; l < levels.length; l++) {
          const lv = levels[l];
          const maxR = lv.rFull * sizeScale * ease;
          const ry = groundY - treeHeight * sizeScale * lv.hFrac;
          ctx.save();
          ctx.translate(strikeX + l * 6 * sizeScale, ry);
          ctx.strokeStyle =
            l % 2 === 0
              ? `rgba(250, 248, 242, ${alpha.toFixed(3)})`
              : `rgba(145, 158, 168, ${(alpha * 0.78).toFixed(3)})`;
          ctx.lineWidth = (2.1 - l * 0.25) * (0.72 + 0.28 * sizeScale) * (1 - u * 0.55);
          ctx.beginPath();
          ctx.ellipse(0, 0, maxR, maxR * 0.26, -0.05, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        const life = 1 - clamp(m.age / m.maxAge, 0, 1);
        ctx.fillStyle = m.light
          ? `rgba(248, 245, 236, ${(life * 0.78).toFixed(3)})`
          : `rgba(112, 122, 130, ${(life * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * (0.5 + 0.5 * life), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Swirling Wind Tornado whose size is strictly linear with leaf-drop percentage (20% -> 0.50x, 40% -> 1.00x full tree height)
    if (t <= this.duration) {
      let cx;
      let alpha = 1;
      let heightGrow = 1;
      let flare = 1;
      const approachSpan = Math.min(200, this.viewportWidth * 0.46) * (0.72 + 0.28 * sizeScale);

      if (t < this.impactTime) {
        // Rises & sweeps swiftly across the hillside into the tree
        const u = clamp(t / this.impactTime, 0, 1);
        const ease = 1 - Math.pow(1 - u, 1.65);
        cx = strikeX - approachSpan * (1 - ease);
        heightGrow = 0.76 + 0.26 * ease;
        alpha = clamp(u * 2.8, 0, 1);
      } else if (t < this.impactTime + 0.20) {
        // Sweeps through the tree at its target size (50% at 20% drop .. 100% full-tree-height at 40% drop)
        const u = (t - this.impactTime) / 0.20;
        cx = strikeX + u * 18 * sizeScale;
        heightGrow = 1.00 + 0.03 * Math.sin(u * Math.PI);
        flare = 1 + Math.sin(u * Math.PI) * 0.26;
        alpha = 1;
      } else {
        // Sweeps past while dissolving into wind coils
        const u = clamp((t - (this.impactTime + 0.20)) / (this.duration - this.impactTime - 0.20), 0, 1);
        cx = strikeX + (18 + u * 86) * sizeScale;
        heightGrow = 1.01 + u * 0.10;
        flare = 1 + u * 0.30;
        alpha = Math.pow(1 - u, 1.45);
      }

      if (alpha > 0.015) {
        // Full 40% size matches current full-tree-height & width; scales linearly by sizeScale = dropFraction / 0.40
        const fullFunnelH = treeHeight * 1.01 * heightGrow;
        const fullRBottom = 7.5;
        const fullBaseTopRadius = clamp(
          treeHeight * 0.19,
          64,
          Math.min(125, this.viewportWidth * 0.27)
        );

        const funnelH = fullFunnelH * sizeScale;
        const baseY = groundY + 2;
        const rBottom = fullRBottom * sizeScale;
        const rTop = fullBaseTopRadius * flare * sizeScale;
        const strokeScale = 0.72 + 0.28 * sizeScale;

        this.lastFunnelH = funnelH;
        this.lastRTop = rTop;

        // Graceful living S-curved funnel spine scaled linearly by sizeScale
        const spineAt = (u) => {
          const sWave =
            Math.sin(this.spinPhase * 0.45 - u * 4.8) *
            (4.5 + 14.0 * u * (1 - u * 0.35)) *
            sizeScale;
          const forwardLean = Math.pow(u, 1.28) * 26 * sizeScale;
          const x = cx + forwardLean + sWave;
          const y = baseY - u * funnelH;
          const r = rBottom + (rTop - rBottom) * Math.pow(u, 1.38);
          return { x, y, r };
        };

        ctx.save();
        ctx.globalAlpha = alpha;

        // A. Ground dust/wind contact swirl ring at the dancing tornado foot
        const foot = spineAt(0);
        const groundSwirlR = rBottom * (2.8 + 0.35 * Math.sin(this.spinPhase * 1.4));
        const dustGrad = ctx.createRadialGradient(
          foot.x,
          foot.y,
          Math.max(0.5, sizeScale),
          foot.x,
          foot.y,
          groundSwirlR
        );
        dustGrad.addColorStop(0, 'rgba(236, 234, 226, 0.48)');
        dustGrad.addColorStop(0.55, 'rgba(168, 174, 176, 0.24)');
        dustGrad.addColorStop(1, 'rgba(168, 174, 176, 0)');
        ctx.save();
        ctx.translate(foot.x, foot.y);
        ctx.scale(1, 0.30);
        ctx.fillStyle = dustGrad;
        ctx.beginPath();
        ctx.arc(0, 0, groundSwirlR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // B. Soft translucent misty funnel veil
        const steps = 24;
        const leftEdge = [];
        const rightEdge = [];
        for (let i = 0; i <= steps; i++) {
          const s = spineAt(i / steps);
          leftEdge.push({ x: s.x - s.r, y: s.y });
          rightEdge.push({ x: s.x + s.r, y: s.y });
        }

        const topPt = spineAt(1);
        const bodyGrad = ctx.createLinearGradient(
          topPt.x - rTop,
          baseY - funnelH * 0.5,
          topPt.x + rTop,
          baseY - funnelH * 0.5
        );
        bodyGrad.addColorStop(0, 'rgba(130, 144, 154, 0.13)');
        bodyGrad.addColorStop(0.38, 'rgba(240, 244, 247, 0.28)');
        bodyGrad.addColorStop(0.72, 'rgba(195, 206, 214, 0.23)');
        bodyGrad.addColorStop(1, 'rgba(112, 125, 136, 0.14)');

        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.moveTo(leftEdge[0].x, leftEdge[0].y);
        for (let i = 1; i <= steps; i++) {
          ctx.lineTo(leftEdge[i].x, leftEdge[i].y);
        }
        ctx.quadraticCurveTo(
          topPt.x,
          topPt.y - 8 * sizeScale,
          rightEdge[steps].x,
          rightEdge[steps].y
        );
        for (let i = steps - 1; i >= 0; i--) {
          ctx.lineTo(rightEdge[i].x, rightEdge[i].y);
        }
        ctx.closePath();
        ctx.fill();

        // C. Stacked fast-revolving 3D elliptical vortex wind coils (coil count scales with height for uniform spacing)
        const ringCount = Math.max(16, Math.round(36 * sizeScale));
        ctx.lineCap = 'round';
        for (let i = 0; i < ringCount; i++) {
          const u = (i + 0.4) / ringCount;
          const s = spineAt(u);
          const rot = this.spinPhase + i * 0.88;
          const arcSpan = Math.PI * (1.12 + 0.26 * Math.sin(i * 1.7));
          const edgeFade = Math.pow(Math.sin(u * Math.PI), 0.72);

          // Shaded cool slate back coil
          ctx.strokeStyle = `rgba(108, 122, 134, ${(0.15 + 0.26 * edgeFade).toFixed(3)})`;
          ctx.lineWidth = (1.0 + 1.25 * u) * strokeScale;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y, s.r, s.r * 0.24, -0.05, rot + Math.PI, rot + Math.PI + arcSpan);
          ctx.stroke();

          // Luminous ivory-white front wind coil
          ctx.strokeStyle = `rgba(252, 250, 244, ${(0.30 + 0.44 * edgeFade).toFixed(3)})`;
          ctx.lineWidth = (1.15 + 1.5 * u) * strokeScale;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y, s.r * 0.96, s.r * 0.23, -0.05, rot, rot + arcSpan);
          ctx.stroke();
        }

        // D. Three continuous helical updraft wind streams corkscrewing from ground to tornado top
        for (let strand = 0; strand < 3; strand++) {
          const phaseOffset = (strand * Math.PI * 2) / 3;
          ctx.strokeStyle =
            strand === 1 ? 'rgba(142, 156, 166, 0.32)' : 'rgba(255, 253, 248, 0.46)';
          ctx.lineWidth = (strand === 1 ? 1.25 : 1.65) * strokeScale;
          ctx.beginPath();
          const helixSteps = Math.max(24, Math.round(42 * sizeScale));
          for (let k = 0; k <= helixSteps; k++) {
            const u = k / helixSteps;
            const s = spineAt(u);
            const ang = -this.spinPhase * 0.85 + u * Math.PI * 7.4 + phaseOffset;
            const hx = s.x + Math.cos(ang) * s.r * 0.92;
            const hy = s.y + Math.sin(ang) * s.r * 0.22;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.stroke();
        }

        // E. Orbiting vortex wind/dust particles spiraling up the scaled funnel
        for (let i = 0; i < this.orbitDebris.length; i++) {
          const d = this.orbitDebris[i];
          const s = spineAt(d.u);
          const ox = s.x + Math.cos(d.angle) * s.r * d.radMult;
          const oy = s.y + Math.sin(d.angle) * s.r * 0.24 * d.radMult;
          const depthFront = 0.55 + 0.45 * Math.sin(d.angle);
          ctx.fillStyle = d.light
            ? `rgba(252, 249, 242, ${(0.72 * depthFront).toFixed(3)})`
            : `rgba(96, 108, 118, ${(0.56 * depthFront).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(
            ox,
            oy,
            Math.max(1.0, d.size * (0.7 + 0.6 * d.u) * sizeScale),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        ctx.restore();
      }
    }

    ctx.restore();
  }
}
