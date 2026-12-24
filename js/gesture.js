export const AMPLITUDE_TIERS = [0.10, 0.20, 0.40, 0.60, 0.80];

const MAX_SAMPLE_RETENTION_MS = 1600;
const STROKE_WINDOW_MS = 2600;
const STROKE_IDLE_RESET_MS = 1600;
const REVERSAL_MIN_DT_MS = 58;
const REVERSAL_MIN_DIST_PX = 16;
const IDLE_TIMEOUT_MS = 130;
const TRAIL_MAX_AGE_SEC = 0.34;
const TRAIL_MAX_POINTS = 48;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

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
    this.strokeTimes = [];
    this.trailPoints = [];

    this.rawSpan = 0;
    this.lastStrokeSpan = 0;
    this.lastStrokeSpanTime = 0;
    this.detectedTier = AMPLITUDE_TIERS[0];
    this.amplitudeTier = AMPLITUDE_TIERS[0];

    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.peakSpeed = 240;
    this.speedFactor = 0;
    this.directionX = 0;
    this.reversalsPerSec = 0;
    this.rawFrequencyHz = 0;
    this.frequencyHz = 0;

    this.pointerX = 0;
    this.pointerY = 0;
    this.lastSample = null;
    this.lastMoveTime = 0;
    this.lastDirectionSign = 0;
    this.lastStrokeTime = 0;
    this.lastPressStartTime = 0;
    this.reversalsInPress = 0;
    this.turnX = 0;
    this.turnY = 0;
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
    if (this.lastMoveTime > 0 && now - this.lastMoveTime > STROKE_IDLE_RESET_MS) {
      this.strokeTimes = [];
      this.frequencyHz = 0;
      this.rawFrequencyHz = 0;
      this.lastStrokeSpan = 0;
      this.lastPressStartTime = 0;
    }

    this.activePointerId = e.pointerId;
    this.isPointerDown = true;
    this.waveStartedForPress = false;
    this.reversalsInPress = 0;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.lastMoveTime = now;

    this.samples = [{ x: e.clientX, y: e.clientY, t: now }];
    this.lastSample = { x: e.clientX, y: e.clientY, t: now };
    this.lastDirectionSign = 0;
    this.turnX = e.clientX;
    this.turnY = e.clientY;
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
    const normWidth = Math.max(280, window.innerWidth || 375);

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

      const alpha = 0.42;
      this.vx = this.vx * (1 - alpha) + instVx * alpha;
      this.vy = this.vy * (1 - alpha) + instVy * alpha;

      const swingDist = Math.hypot(x - this.swingAnchorX, y - this.swingAnchorY);
      if (!this.countedInitialSwing && swingDist >= 36) {
        this.countedInitialSwing = true;
        this.swingAnchorX = x;
        this.swingAnchorY = y;
        // Support repeated discrete lifted-finger swipes as rhythmic strokes too
        if (
          this.reversalsInPress === 0 &&
          this.lastPressStartTime > 0 &&
          now - this.lastPressStartTime <= STROKE_IDLE_RESET_MS &&
          now - this.lastStrokeTime >= REVERSAL_MIN_DT_MS
        ) {
          this.strokeTimes.push(now);
          this.lastStrokeTime = now;
        }
        this.lastPressStartTime = now;
        this.onSwing?.();
      }

      // Dominant oscillation axis (supports horizontal, diagonal, and vertical waving)
      const domV = Math.abs(this.vx) >= Math.abs(this.vy) * 0.65 ? this.vx : this.vy;
      const turnDist = Math.hypot(x - this.turnX, y - this.turnY);

      if (Math.abs(domV) > 38) {
        const sign = domV > 0 ? 1 : -1;
        if (this.lastDirectionSign === 0 && turnDist >= 10) {
          this.lastDirectionSign = sign;
        } else if (this.lastDirectionSign !== 0 && sign !== this.lastDirectionSign) {
          if (
            turnDist >= REVERSAL_MIN_DIST_PX &&
            (this.lastStrokeTime === 0 || now - this.lastStrokeTime >= REVERSAL_MIN_DT_MS)
          ) {
            const completedSpan =
              Math.hypot(x - this.turnX, (y - this.turnY) * 0.65) / normWidth;
            this.lastStrokeSpan = completedSpan;
            this.lastStrokeSpanTime = now;
            this.turnX = x;
            this.turnY = y;
            this.strokeTimes.push(now);
            this.lastStrokeTime = now;
            this.reversalsInPress += 1;
            this.lastDirectionSign = sign;

            if (this.countedInitialSwing && swingDist >= 28) {
              this.swingAnchorX = x;
              this.swingAnchorY = y;
              this.onSwing?.();
            }
          }
        }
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

    const now = performance.now();
    const normWidth = Math.max(280, window.innerWidth || 375);
    const turnSpan =
      Math.hypot(this.pointerX - this.turnX, (this.pointerY - this.turnY) * 0.65) / normWidth;
    if (turnSpan > 0.06) {
      this.lastStrokeSpan = Math.max(this.lastStrokeSpan * 0.6, turnSpan);
      this.lastStrokeSpanTime = now;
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
    const sampleCutoff = now - MAX_SAMPLE_RETENTION_MS;
    while (this.samples.length > 0 && this.samples[0].t < sampleCutoff) {
      this.samples.shift();
    }

    const strokeCutoff = now - STROKE_WINDOW_MS;
    while (this.strokeTimes.length > 0 && this.strokeTimes[0] < strokeCutoff) {
      this.strokeTimes.shift();
    }
  }

  _recomputeMetrics(now) {
    const normWidth = Math.max(280, window.innerWidth || 375);
    this.speed = Math.hypot(this.vx, this.vy);
    if (this.speed > this.peakSpeed) {
      this.peakSpeed = this.speed;
    }

    // 1. Estimate swipe frequency in Hz (full back-and-forth cycles per second; 2 strokes = 1 cycle)
    let targetFreqHz = this.rawFrequencyHz;
    if (this.strokeTimes.length >= 2) {
      const startIdx = Math.max(1, this.strokeTimes.length - 4);
      let weightedSum = 0;
      let weightTotal = 0;
      let w = 1.0;
      for (let i = startIdx; i < this.strokeTimes.length; i++) {
        const halfDt = clamp((this.strokeTimes[i] - this.strokeTimes[i - 1]) / 1000, 0.055, 1.6);
        weightedSum += halfDt * w;
        weightTotal += w;
        w *= 1.45;
      }
      let avgHalfPeriod = weightTotal > 0 ? weightedSum / weightTotal : 0.35;
      const sinceLast = (now - this.strokeTimes[this.strokeTimes.length - 1]) / 1000;
      if (this.isPointerDown && sinceLast > avgHalfPeriod * 1.18) {
        avgHalfPeriod = Math.max(avgHalfPeriod, (avgHalfPeriod + sinceLast) * 0.52);
      }
      targetFreqHz = clamp(1 / (2 * avgHalfPeriod), 0.25, 6.0);
    } else if (this.isPointerDown && this.speed > 18) {
      // Initial half-stroke fallback before first reversal completes: v_rms ≈ 2.22 * A * f
      const curTurnSpanPx = Math.hypot(
        this.pointerX - this.turnX,
        (this.pointerY - this.turnY) * 0.65
      );
      const estSpanPx = Math.max(70, curTurnSpanPx, this.rawSpan * normWidth);
      targetFreqHz = clamp(this.speed / (2.35 * estSpanPx), 0.35, 4.8);
    }

    if (this.isPointerDown && targetFreqHz > 0) {
      this.rawFrequencyHz = targetFreqHz;
      if (this.frequencyHz <= 0.01) {
        this.frequencyHz = targetFreqHz;
      } else {
        this.frequencyHz += (targetFreqHz - this.frequencyHz) * 0.34;
      }
    }

    // 2. Measure swipe amplitude across a frequency-adapted window so slow waves measure full span too
    const estHalfPeriodMs =
      this.frequencyHz > 0.22 ? clamp(500 / this.frequencyHz, 340, 1450) : 650;
    const activeWindowMs = clamp(estHalfPeriodMs * 1.28, 460, MAX_SAMPLE_RETENTION_MS);
    const winCutoff = now - activeWindowMs;

    let windowSpan = 0;
    if (this.samples.length >= 2) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let count = 0;

      for (let i = this.samples.length - 1; i >= 0; i--) {
        const s = this.samples[i];
        if (s.t < winCutoff && count >= 2) break;
        if (s.x < minX) minX = s.x;
        if (s.x > maxX) maxX = s.x;
        if (s.y < minY) minY = s.y;
        if (s.y > maxY) maxY = s.y;
        count++;
      }

      if (count >= 2) {
        windowSpan = Math.hypot(maxX - minX, (maxY - minY) * 0.65) / normWidth;
      }
    }

    let strokeHoldSpan = 0;
    if (this.lastStrokeSpan > 0) {
      const ageMs = Math.max(0, now - this.lastStrokeSpanTime);
      const holdMs = Math.max(520, estHalfPeriodMs * 1.45);
      if (ageMs <= holdMs) {
        strokeHoldSpan = this.lastStrokeSpan;
      } else {
        const fade = Math.exp(-(ageMs - holdMs) / 420);
        strokeHoldSpan = this.lastStrokeSpan * fade;
      }
    }

    this.rawSpan = Math.max(windowSpan, strokeHoldSpan);
    this.detectedTier = snapAmplitudeTier(this.rawSpan);
    this.amplitudeTier = this.lockedAmplitude !== null ? this.lockedAmplitude : this.detectedTier;

    this.reversalsPerSec = this.frequencyHz * 2;
    this.speedFactor = clamp(this.speed / 750, 0, 2.2);

    // Unit-normalized oscillatory stroke direction in [-1, 1] regardless of slow vs fast wave speed
    const signedV =
      Math.abs(this.vx) >= Math.abs(this.vy) * 0.65 ? this.vx : this.vx + this.vy * 0.75;
    const normSpeed = Math.max(85, this.peakSpeed * 0.68);
    this.directionX = clamp(signedV / normSpeed, -1, 1);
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

    this.peakSpeed = Math.max(120, this.peakSpeed * Math.exp(-safeDt * 1.9));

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
      frequencyHz: this.frequencyHz,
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
