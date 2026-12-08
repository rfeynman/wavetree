// js/dog.js — Golden Retriever puppy finale: bounds in from off-screen after all leaves drop,
// kicks clouds of leaves along his curving trace, and sits front-and-center making a happy face!

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function cubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

export class GoldenRetrieverPuppy {
  constructor() {
    this.reset();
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
    this.facing = 1; // 1 = right, -1 = left
    this.scale = 2.0;

    this.stridePhase = 0;
    this.sitTime = 0;
    this.sitBounce = 0;
    this.excitement = 0;
  }

  _sampleRunPath(u, layout) {
    const { width, height, treeBaseX, treeBaseY } = layout;
    const frontSpan = Math.max(80, height - treeBaseY - 70);

    // Two-arc playful S-path through the thickest leaf carpet around the tree, ending center-front:
    // Part 1 (u in [0, 0.58]): enters from outside left screen, dashes across the dense leaf mound around the tree
    // Part 2 (u in [0.58, 1.0]): loops around right side & bounds forward to center-front facing the viewer!
    const split = 0.58;
    const pStart = { x: -145, y: treeBaseY + frontSpan * 0.18 };
    const pMidTurn = { x: Math.min(width - 76, treeBaseX + Math.min(width * 0.28, 140)), y: treeBaseY + frontSpan * 0.28 };
    const pSit = { x: treeBaseX, y: treeBaseY + frontSpan * 0.50 };

    if (u <= split) {
      const t = u / split;
      const c1 = { x: width * 0.18, y: treeBaseY + frontSpan * 0.08 };
      const c2 = { x: treeBaseX + width * 0.10, y: treeBaseY + frontSpan * 0.14 };
      return cubicBezier(pStart, c1, c2, pMidTurn, t);
    } else {
      const t = (u - split) / (1 - split);
      // Ease out softly into final landing spot
      const eased = 1 - Math.pow(1 - t, 1.45);
      const c1 = { x: Math.min(width - 24, pMidTurn.x + 28), y: treeBaseY + frontSpan * 0.44 };
      const c2 = { x: treeBaseX + width * 0.12, y: treeBaseY + frontSpan * 0.52 };
      return cubicBezier(pMidTurn, c1, c2, pSit, eased);
    }
  }

  update(dt, layout, foliage, gestureState) {
    if (!layout || !foliage) return;
    const safeDt = clamp(dt || 0, 0, 0.05);

    if (this.state === 'waiting') {
      const stats = foliage.getStats();
      // Trigger once ALL leaves/flowers have dropped from the tree and landed on the ground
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

      if (Math.abs(this.vx) > 12) {
        this.facing = this.vx >= 0 ? 1 : -1;
      }

      // Perspective scale (2x double-sized Golden Retriever!)
      const depthZ = clamp((this.y - layout.treeBaseY) / frontSpan, 0, 1);
      this.scale = (0.80 + 0.36 * depthZ) * 2.0;

      const speed = Math.hypot(this.vx, this.vy);
      this.stridePhase += safeDt * (10.5 + Math.min(8, speed * 0.028));

      // Kick clouds of leaves up along his trace once inside screen bounds!
      this.kickCooldown -= safeDt;
      if (this.kickCooldown <= 0 && this.x > -20 && this.x < layout.width + 20) {
        this.kickCooldown = 0.068;
        const pawX = this.x - this.facing * 11 * this.scale;
        const pawY = this.y + 4 * this.scale;
        foliage.kickLeavesAt(pawX, pawY, this.vx, 8, layout);
      }

      if (u >= 1) {
        // Celebratory little jump splash into the middle of the leaves!
        this.state = 'hop';
        this.timer = 0;
        foliage.kickLeavesAt(this.x - 28, this.y + 6, -160, 10, layout);
        foliage.kickLeavesAt(this.x + 28, this.y + 6, 160, 10, layout);
      }
      return;
    }

    if (this.state === 'hop') {
      this.timer += safeDt;
      const hopDur = 0.36;
      const t = clamp(this.timer / hopDur, 0, 1);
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
      this.scale = (0.80 + 0.36 * depthZ) * 2.0;

      // Extra joyful bounce & tail wag if user waves/pets near the puppy!
      if (gestureState?.active) {
        const dist = Math.hypot((gestureState.pointerX || 0) - this.x, (gestureState.pointerY || 0) - (this.y - 54));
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
    if (this.state === 'running') {
      this._drawRunningGolden(ctx);
    } else {
      this._drawHappySittingGolden(ctx, foliage);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 1. Side Bounding / Galloping Golden Retriever Puppy
  // ---------------------------------------------------------------------------
  _drawRunningGolden(ctx) {
    const s = this.scale;
    const phase = this.stridePhase;
    const boundY = -Math.abs(Math.sin(phase)) * 11 * s;
    const pitch = Math.cos(phase) * 0.14;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Soft ground shadow beneath bounding puppy
    const shadowScale = 1 - Math.min(0.28, Math.abs(boundY) / (45 * s));
    ctx.fillStyle = 'rgba(34, 27, 20, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 5 * s, 31 * s * shadowScale, 8.5 * s * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(this.facing * s, s);
    ctx.translate(0, boundY / s - 22);
    ctx.rotate(pitch);

    const drawRunLeg = (hipX, hipY, legPhase, color, pawColor) => {
      const swing = Math.sin(legPhase) * 0.68;
      const kneeBend = Math.max(0, -Math.cos(legPhase)) * 0.45;
      ctx.save();
      ctx.translate(hipX, hipY);
      ctx.rotate(swing);

      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineWidth = 7.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 11);
      ctx.stroke();

      ctx.translate(0, 11);
      ctx.rotate(kneeBend);
      ctx.lineWidth = 5.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1, 10);
      ctx.stroke();

      // Cute cream puppy paw
      ctx.fillStyle = pawColor;
      ctx.beginPath();
      ctx.ellipse(2.5, 10.5, 4.6, 3.1, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Far-side legs (warmer shaded gold)
    drawRunLeg(-15, 7, phase + Math.PI * 0.85, '#bd812e', '#e5c180');
    drawRunLeg(14, 6, phase + 0.35, '#bd812e', '#e5c180');

    // Fluffy feathered golden tail streaming & wagging behind
    const tailWag = Math.sin(phase * 1.8) * 0.28;
    ctx.save();
    ctx.translate(-22, -3);
    ctx.rotate(-0.42 + tailWag);
    const tailGrad = ctx.createLinearGradient(0, 0, -24, -8);
    tailGrad.addColorStop(0, '#dfa54c');
    tailGrad.addColorStop(1, '#f7dca0');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.quadraticCurveTo(-12, -10, -25, -5);
    ctx.quadraticCurveTo(-15, 7, 1, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Plump golden puppy torso
    const bodyGrad = ctx.createLinearGradient(0, -14, 0, 14);
    bodyGrad.addColorStop(0, '#f3ca7a');
    bodyGrad.addColorStop(0.55, '#e3aa50');
    bodyGrad.addColorStop(1, '#c88a32');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-1, 1, 24, 13.5, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy cream-gold chest ruff
    ctx.fillStyle = '#fae4b4';
    ctx.beginPath();
    ctx.ellipse(17, 2, 10.5, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Near-side legs
    drawRunLeg(-13, 8, phase + Math.PI * 1.1, '#e4ac53', '#fae4b6');
    drawRunLeg(16, 7, phase, '#e4ac53', '#fae4b6');

    // Bounding puppy head (looking eagerly ahead with happy tongue out!)
    ctx.save();
    ctx.translate(22, -10);
    ctx.rotate(-pitch * 0.45);

    // Rounded golden skull
    const headGrad = ctx.createRadialGradient(-2, -5, 2, 0, 0, 16);
    headGrad.addColorStop(0, '#f7d58d');
    headGrad.addColorStop(0.7, '#e4ac53');
    headGrad.addColorStop(1, '#ca8d36');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 13.2, 0, Math.PI * 2);
    ctx.fill();

    // Soft cream golden muzzle
    ctx.fillStyle = '#fae6bc';
    ctx.beginPath();
    ctx.ellipse(10.5, 2.5, 8.2, 6.0, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Cheerful little pink tongue streaming out!
    ctx.fillStyle = '#f28590';
    ctx.beginPath();
    ctx.ellipse(13.5, 7.2, 4.5, 2.6, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Smile mouth line
    ctx.strokeStyle = '#3b2820';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7.5, 4.8);
    ctx.quadraticCurveTo(12, 6.8, 16.2, 4.2);
    ctx.stroke();

    // Button truffle nose
    ctx.fillStyle = '#291c17';
    ctx.beginPath();
    ctx.ellipse(17.5, 0.6, 3.0, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright happy puppy eye with sparkle
    ctx.fillStyle = '#261914';
    ctx.beginPath();
    ctx.arc(5.5, -2.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6.2, -3.2, 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Floppy caramel-gold ear flying back in the wind!
    const earFlap = Math.sin(phase * 1.15) * 0.24;
    ctx.save();
    ctx.translate(-4, -5);
    ctx.rotate(-0.48 + earFlap);
    const earGrad = ctx.createLinearGradient(0, 0, -14, 12);
    earGrad.addColorStop(0, '#c68631');
    earGrad.addColorStop(1, '#9e631a');
    ctx.fillStyle = earGrad;
    ctx.beginPath();
    ctx.ellipse(-6, 6, 8.5, 5.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 2. Front-Facing Sitting Golden Retriever Making a Big Happy Face at You!
  // ---------------------------------------------------------------------------
  _drawHappySittingGolden(ctx, foliage) {
    const s = this.scale * 1.08;
    const t = this.sitTime;
    const pant = Math.sin(t * 10.5);
    const wagSpeed = 12.5 + this.excitement * 7;
    const wag = Math.sin(t * wagSpeed);
    const headTilt = Math.sin(t * 2.3) * 0.085 + (this.excitement > 0.2 ? 0.06 : 0);

    ctx.save();
    ctx.translate(this.x, this.y);

    // Warm grounded contact shadow on leaf carpet
    ctx.fillStyle = 'rgba(32, 25, 18, 0.27)';
    ctx.beginPath();
    ctx.ellipse(0, 6 * s, 29 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(s, s);
    ctx.translate(0, -this.sitBounce / s);

    // 1. Fast-wagging fluffy feathered golden tail peeking out behind body!
    ctx.save();
    ctx.translate(10 * wag, -12);
    ctx.rotate(0.55 * wag + (wag >= 0 ? 0.45 : -0.45));
    const tailGrad = ctx.createLinearGradient(0, 0, 26 * (wag >= 0 ? 1 : -1), -16);
    tailGrad.addColorStop(0, '#dca148');
    tailGrad.addColorStop(1, '#fae3af');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.ellipse(15 * (wag >= 0 ? 1 : -1), -6, 15, 6.2, (wag >= 0 ? -0.35 : 0.35), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Tucked plump golden hind haunches (left & right)
    ctx.fillStyle = '#cf9239';
    ctx.beginPath();
    ctx.ellipse(-16.5, -9, 9.5, 12.5, -0.22, 0, Math.PI * 2);
    ctx.ellipse(16.5, -9, 9.5, 12.5, 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Hind paw toes peeking out on left & right
    ctx.fillStyle = '#f3d292';
    ctx.beginPath();
    ctx.ellipse(-20, 2, 6.2, 3.8, -0.15, 0, Math.PI * 2);
    ctx.ellipse(20, 2, 6.2, 3.8, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // 3. Seated warm honey-gold puppy body
    const torsoGrad = ctx.createRadialGradient(-3, -24, 4, 0, -16, 26);
    torsoGrad.addColorStop(0, '#f5ce80');
    torsoGrad.addColorStop(0.65, '#e3aa50');
    torsoGrad.addColorStop(1, '#c58730');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.ellipse(0, -16, 18.5, 20.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Soft fluffy cream-gold chest ruff (heart-shaped fur bib)
    const ruffGrad = ctx.createRadialGradient(0, -24, 2, 0, -21, 15);
    ruffGrad.addColorStop(0, '#fff4da');
    ruffGrad.addColorStop(1, '#f5d99d');
    ctx.fillStyle = ruffGrad;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.bezierCurveTo(-15, -14, -16, -30, -4, -31);
    ctx.lineTo(4, -31);
    ctx.bezierCurveTo(16, -30, 15, -14, 0, -9);
    ctx.closePath();
    ctx.fill();

    // 5. Two neat golden front legs & cute cream paws planted in front
    ctx.fillStyle = '#e5ae56';
    ctx.beginPath();
    ctx.roundRect(-12.5, -15, 8.2, 18, 4);
    ctx.roundRect(4.3, -15, 8.2, 18, 4);
    ctx.fill();

    ctx.fillStyle = '#fbe8be';
    ctx.beginPath();
    ctx.ellipse(-8.5, 4, 6.2, 4.0, 0, 0, Math.PI * 2);
    ctx.ellipse(8.5, 4, 6.2, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle paw toe dividers
    ctx.strokeStyle = 'rgba(155, 105, 44, 0.38)';
    ctx.lineWidth = 1.0;
    for (const px of [-8.5, 8.5]) {
      ctx.beginPath();
      ctx.moveTo(px - 2, 2.5);
      ctx.lineTo(px - 2, 6.2);
      ctx.moveTo(px + 2, 2.5);
      ctx.lineTo(px + 2, 6.2);
      ctx.stroke();
    }

    // 6. Adorable Front-Facing Golden Retriever Head (tilting & panting happily!)
    ctx.save();
    ctx.translate(0, -42 + pant * 0.9);
    ctx.rotate(headTilt);

    // Floppy velvety caramel-gold ears framing left & right of face
    const earBounce = pant * 0.045;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 15.5, -7);
      ctx.rotate(side * (0.24 + earBounce));
      const earGrad = ctx.createLinearGradient(0, -6, side * 8, 18);
      earGrad.addColorStop(0, '#cc8c36');
      earGrad.addColorStop(0.6, '#b37423');
      earGrad.addColorStop(1, '#945b16');
      ctx.fillStyle = earGrad;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.bezierCurveTo(side * 10, -4, side * 13, 12, side * 6, 19);
      ctx.quadraticCurveTo(0, 21, -side * 2, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Rounded fluffy golden puppy head & cheeks
    const faceGrad = ctx.createRadialGradient(-3, -6, 3, 0, 0, 20);
    faceGrad.addColorStop(0, '#f9dc98');
    faceGrad.addColorStop(0.62, '#ebb65e');
    faceGrad.addColorStop(1, '#cf9238');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(0, -1, 17.5, 16.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute fluffy cheek puffs
    ctx.fillStyle = '#f3c978';
    ctx.beginPath();
    ctx.ellipse(-12.5, 3.5, 6.5, 5.5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(12.5, 3.5, 6.5, 5.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy golden top-knot fur tuft
    ctx.fillStyle = '#f8da95';
    ctx.beginPath();
    ctx.moveTo(-4, -16);
    ctx.quadraticCurveTo(-1, -21, 1, -17);
    ctx.quadraticCurveTo(4, -20.5, 5, -15.5);
    ctx.closePath();
    ctx.fill();

    // Soft cream brow markings & snout muzzle
    ctx.fillStyle = '#fdf0d2';
    ctx.beginPath();
    ctx.ellipse(-6.5, -6.8, 3.2, 1.9, -0.2, 0, Math.PI * 2);
    ctx.ellipse(6.5, -6.8, 3.2, 1.9, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, 5.2, 9.2, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rosy happy blush on cheeks!
    ctx.fillStyle = 'rgba(240, 126, 132, 0.30)';
    ctx.beginPath();
    ctx.ellipse(-10.8, 2.2, 3.8, 2.3, 0, 0, Math.PI * 2);
    ctx.ellipse(10.8, 2.2, 3.8, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Happy Puppy Eyes:
    // Looks at you with sparkling round puppy eyes for first 0.35s (and occasional quick peek),
    // then beams with big joyful curved happy-squint smile arcs (^ ^)!
    const showHappySquint = t > 0.32 && (t % 4.2 < 3.55);
    if (showHappySquint) {
      ctx.strokeStyle = '#2b1c16';
      ctx.lineWidth = 2.35;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const ex = side * 6.8;
        const ey = -2.4;
        ctx.beginPath();
        ctx.moveTo(ex - 3.6, ey + 1.2);
        ctx.quadraticCurveTo(ex, ey - 3.4, ex + 3.6, ey + 1.2);
        ctx.stroke();
      }
    } else {
      for (const side of [-1, 1]) {
        const ex = side * 6.8;
        const ey = -2.6;
        ctx.fillStyle = '#281a14';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 0.8, ey - 0.9, 1.05, 0, Math.PI * 2);
        ctx.arc(ex + 0.9, ey + 0.8, 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Open happy panting mouth & cheerful rosy pink tongue!
    const mouthOpen = 1 + pant * 0.16;
    ctx.fillStyle = '#632629';
    ctx.beginPath();
    ctx.moveTo(-5.6, 6.8);
    ctx.quadraticCurveTo(0, 13.5 * mouthOpen, 5.6, 6.8);
    ctx.closePath();
    ctx.fill();

    // Cheerful bobbing pink tongue
    const tongueGrad = ctx.createLinearGradient(0, 6.5, 0, 15.5);
    tongueGrad.addColorStop(0, '#e56f7c');
    tongueGrad.addColorStop(0.5, '#f7949f');
    tongueGrad.addColorStop(1, '#fbaab3');
    ctx.fillStyle = tongueGrad;
    ctx.beginPath();
    ctx.moveTo(-3.9, 7.6);
    ctx.lineTo(-3.9, 11.5 + pant * 0.9);
    ctx.quadraticCurveTo(0, 16.0 + pant * 1.1, 3.9, 11.5 + pant * 0.9);
    ctx.lineTo(3.9, 7.6);
    ctx.closePath();
    ctx.fill();

    // Subtle central tongue crease
    ctx.strokeStyle = 'rgba(184, 72, 86, 0.45)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, 8.0);
    ctx.lineTo(0, 12.6 + pant * 0.8);
    ctx.stroke();

    // Big W-shaped happy Golden Retriever smile (`ω`)!
    ctx.strokeStyle = '#2d1e18';
    ctx.lineWidth = 1.85;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.2, 5.4);
    ctx.quadraticCurveTo(-3.6, 8.8, 0, 5.8);
    ctx.quadraticCurveTo(3.6, 8.8, 7.2, 5.4);
    ctx.stroke();

    // Cute heart-shaped dark chocolate truffle nose with shine
    ctx.fillStyle = '#261914';
    ctx.beginPath();
    ctx.ellipse(0, 3.0, 3.8, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-1.1, 2.1, 1.3, 0.65, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Cute souvenir: one tiny matching fallen leaf/flower perched playfully on top of his golden head!
    if (foliage?.atlas?.sprites?.length) {
      const spSprite = foliage.atlas.sprites[0];
      ctx.save();
      ctx.translate(4.5, -16.2);
      ctx.rotate(0.32);
      ctx.drawImage(spSprite, -7.5, -7.5, 15, 15);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }
}
