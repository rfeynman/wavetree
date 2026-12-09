export const AMPLITUDE_TIERS = [0.10, 0.20, 0.40, 0.60, 0.80];

const SLIDING_WINDOW_MS = 480;
const REVERSAL_WINDOW_MS = 900;
const IDLE_TIMEOUT_MS = 110;
const TRAIL_MAX_AGE_SEC = 0.34;
const TRAIL_MAX_POINTS = 48;

export function snapAmplitudeTier(spanRatio) {
  if (spanRatio < 0.15) return 0.10;
  if (spanRatio < 0.30) return 0.20;
  if (spanRatio < 0.50) return 0.40;
  if (spanRatio < 0.70) return 0.60;
  return 0.80;
}

export class WaveGestureTracker {
  constructor(canvas, { onWaveStart, onWaveUpdate, onSwing } = {}) {
    this.canvas = canvas;
    this.onWaveStart = onWaveStart || null;
    this.onWaveUpdate = onWaveUpdate || null;
    this.onSwing = onSwing || null;

    this.activePointerId = null;
    this.isPointerDown = false;
    this.active = false;
    this.lockedAmplitude = null;

    this.samples = [];
    this.reversals = [];
    this.trailPoints = [];

    this.rawSpan = 0;
    this.detectedTier = AMPLITUDE_TIERS[0];
    this.amplitudeTier = AMPLITUDE_TIERS[0];

    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.speedFactor = 0;
    this.directionX = 0;
    this.reversalsPerSec = 0;

    this.pointerX = 0;
    this.pointerY = 0;
    this.lastSample = null;
    this.lastMoveTime = 0;
    this.lastDirectionSign = 0;
    this.lastTrailPoint = null;
    this.waveStartedForPress = false;
    this.swingAnchorX = 0;
    this.swingAnchorY = 0;
    this.countedInitialSwing = false;

    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onTouchPrevent = this._handleTouchPrevent.bind(this);

    if (this.canvas) {
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      this.canvas.addEventListener('pointermove', this._onPointerMove);
      this.canvas.addEventListener('pointerup', this._onPointerUp);
      this.canvas.addEventListener('pointercancel', this._onPointerUp);
      this.canvas.addEventListener('touchstart', this._onTouchPrevent, { passive: false });
      this.canvas.addEventListener('touchmove', this._onTouchPrevent, { passive: false });
    }
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  _handleTouchPrevent(e) {
    e.preventDefault();
  }

  _handlePointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    e.preventDefault();

    const now = performance.now();
    this.activePointerId = e.pointerId;
    this.isPointerDown = true;
    this.waveStartedForPress = false;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.lastMoveTime = now;

    this.samples = [{ x: e.clientX, y: e.clientY, t: now }];
    this.reversals = [];
    this.lastSample = { x: e.clientX, y: e.clientY, t: now };
    this.lastDirectionSign = 0;
    this.swingAnchorX = e.clientX;
    this.swingAnchorY = e.clientY;
    this.countedInitialSwing = false;
    this.lastTrailPoint = { x: e.clientX, y: e.clientY };
    this.trailPoints.push({
      x: e.clientX,
      y: e.clientY,
      age: 0,
      maxAge: TRAIL_MAX_AGE_SEC,
    });
    if (this.trailPoints.length > TRAIL_MAX_POINTS) {
      this.trailPoints.shift();
    }

    if (this.canvas) {
      this.canvas.classList.add('dragging');
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch (_) {
        // Ignore capture errors on synthetic or unsupported events
      }
    }
  }

  _handlePointerMove(e) {
    e.preventDefault();
    if (!this.isPointerDown || e.pointerId !== this.activePointerId) {
      return;
    }

    const now = performance.now();
    const x = e.clientX;
    const y = e.clientY;
    this.pointerX = x;
    this.pointerY = y;

    if (this.lastSample) {
      const dx = x - this.lastSample.x;
      const dy = y - this.lastSample.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.5 && now - this.lastSample.t < 8) {
        return;
      }

      const dtSec = Math.max(0.004, (now - this.lastSample.t) / 1000);
      const instVx = dx / dtSec;
      const instVy = dy / dtSec;

      const alpha = 0.38;
      this.vx = this.vx * (1 - alpha) + instVx * alpha;
      this.vy = this.vy * (1 - alpha) + instVy * alpha;

      // Track back-and-forth swing reversals & count distinct swings of the tree
      const swingDist = Math.hypot(x - this.swingAnchorX, y - this.swingAnchorY);
      if (!this.countedInitialSwing && swingDist >= 36) {
        this.countedInitialSwing = true;
        this.swingAnchorX = x;
        this.swingAnchorY = y;
        this.onSwing?.();
      }

      if (Math.abs(this.vx) > 45) {
        const sign = this.vx > 0 ? 1 : -1;
        if (this.lastDirectionSign !== 0 && sign !== this.lastDirectionSign) {
          this.reversals.push(now);
          if (this.countedInitialSwing && swingDist >= 28) {
            this.swingAnchorX = x;
            this.swingAnchorY = y;
            this.onSwing?.();
          }
        }
        this.lastDirectionSign = sign;
      }
    }

    this.lastSample = { x, y, t: now };
    this.lastMoveTime = now;
    this.samples.push({ x, y, t: now });
    this._pruneWindows(now);
    this._recomputeMetrics(now);

    if (!this.lastTrailPoint || Math.hypot(x - this.lastTrailPoint.x, y - this.lastTrailPoint.y) >= 4) {
      this.trailPoints.push({
        x,
        y,
        age: 0,
        maxAge: TRAIL_MAX_AGE_SEC,
      });
      if (this.trailPoints.length > TRAIL_MAX_POINTS) {
        this.trailPoints.shift();
      }
      this.lastTrailPoint = { x, y };
    }

    if (this.speed > 15 || this.rawSpan > 0.01) {
      this.active = true;
      if (!this.waveStartedForPress) {
        this.waveStartedForPress = true;
        this.onWaveStart?.(this.getState());
      }
    }

    this.onWaveUpdate?.(this.getState());
  }

  _handlePointerUp(e) {
    if (!this.isPointerDown || e.pointerId !== this.activePointerId) {
      return;
    }

    this.isPointerDown = false;
    this.activePointerId = null;
    this.lastSample = null;
    this.lastTrailPoint = null;

    if (this.canvas) {
      this.canvas.classList.remove('dragging');
      try {
        if (this.canvas.hasPointerCapture?.(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
      } catch (_) {
        // Ignore release errors
      }
    }
  }

  _pruneWindows(now) {
    const sampleCutoff = now - SLIDING_WINDOW_MS;
    while (this.samples.length > 0 && this.samples[0].t < sampleCutoff) {
      this.samples.shift();
    }

    const reversalCutoff = now - REVERSAL_WINDOW_MS;
    while (this.reversals.length > 0 && this.reversals[0] < reversalCutoff) {
      this.reversals.shift();
    }
  }

  _recomputeMetrics(now) {
    if (this.samples.length >= 2) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (let i = 0; i < this.samples.length; i += 1) {
        const s = this.samples[i];
        if (s.x < minX) minX = s.x;
        if (s.x > maxX) maxX = s.x;
        if (s.y < minY) minY = s.y;
        if (s.y > maxY) maxY = s.y;
      }

      const normWidth = Math.max(280, window.innerWidth || 375);
      this.rawSpan = Math.hypot(maxX - minX, (maxY - minY) * 0.65) / normWidth;
    } else {
      this.rawSpan = 0;
    }

    this.detectedTier = snapAmplitudeTier(this.rawSpan);
    this.amplitudeTier = this.lockedAmplitude !== null ? this.lockedAmplitude : this.detectedTier;

    this.reversalsPerSec = this.reversals.length / (REVERSAL_WINDOW_MS / 1000);
    const resonanceBoost = 1 + Math.min(0.28, this.reversalsPerSec * 0.06);

    this.speed = Math.hypot(this.vx, this.vy);
    this.speedFactor = Math.min(2.2, Math.max(0, (this.speed / 750) * resonanceBoost));
    this.directionX = Math.max(-1, Math.min(1, this.vx / 520));
  }

  setLockedAmplitude(tier) {
    if (tier === null || tier === undefined) {
      this.lockedAmplitude = null;
    } else {
      const numeric = Number(tier);
      this.lockedAmplitude = Number.isFinite(numeric) ? numeric : null;
    }
    this.amplitudeTier = this.lockedAmplitude !== null ? this.lockedAmplitude : this.detectedTier;
  }

  getTrailPoints() {
    return this.trailPoints;
  }

  update(dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    const now = performance.now();

    // Age out airy trail points
    if (this.trailPoints.length > 0) {
      const nextTrail = [];
      for (let i = 0; i < this.trailPoints.length; i += 1) {
        const pt = this.trailPoints[i];
        pt.age += safeDt;
        if (pt.age < pt.maxAge) {
          nextTrail.push(pt);
        }
      }
      this.trailPoints = nextTrail;
    }

    this._pruneWindows(now);

    const idleMs = now - this.lastMoveTime;
    const wasActive = this.active;

    if (!this.isPointerDown || idleMs > IDLE_TIMEOUT_MS) {
      this.active = false;
      const decay = Math.exp(-safeDt * 12);
      this.vx *= decay;
      this.vy *= decay;
      if (Math.abs(this.vx) < 0.5) this.vx = 0;
      if (Math.abs(this.vy) < 0.5) this.vy = 0;
      this._recomputeMetrics(now);
    }

    const state = this.getState();
    if (wasActive && !this.active) {
      this.onWaveUpdate?.(state);
    }
    return state;
  }

  getState() {
    return {
      active: this.active,
      isPointerDown: this.isPointerDown,
      amplitudeTier: this.amplitudeTier,
      detectedTier: this.detectedTier,
      lockedAmplitude: this.lockedAmplitude,
      rawSpan: this.rawSpan,
      speed: this.speed,
      speedFactor: this.speedFactor,
      vx: this.vx,
      vy: this.vy,
      directionX: this.directionX,
      reversalsPerSec: this.reversalsPerSec,
      pointerX: this.pointerX,
      pointerY: this.pointerY,
    };
  }

  destroy() {
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('pointermove', this._onPointerMove);
      this.canvas.removeEventListener('pointerup', this._onPointerUp);
      this.canvas.removeEventListener('pointercancel', this._onPointerUp);
      this.canvas.removeEventListener('touchstart', this._onTouchPrevent);
      this.canvas.removeEventListener('touchmove', this._onTouchPrevent);
      this.canvas.classList.remove('dragging');
    }
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }
}
