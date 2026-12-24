---
name: wave-physics-engine
description: >-
  Use this skill when implementing finger/mouse wave detection, the 5 amplitude
  levels (10%-80%), Arm vs Leg force scaling, branch harmonic vibration, decaying
  leaf-drop rates, and foreground leaf accumulation physics.
---

# Wave Physics Engine Skill

Implements coupled gesture-to-tree physics and perspective leaf carpeting for WaveTree.

## 1. Inputs: Amplitude Tiers, Wave Speed, & Limb Force
- **Five Discrete Wave Amplitudes**:
  `AMPLITUDE_TIERS = [0.10, 0.20, 0.40, 0.60, 0.80]` (`10%`, `20%`, `40%`, `60%`, `80%`).
  - **Auto + Manual Hybrid**: Measuring finger/mouse swing span (`waveSpanPx / viewportWidth`) maps continuously to the nearest tier (`10%`, `20%`, `40%`, `60%`, `80%`), OR if the user locks a specific amplitude tier in the UI, use the locked tier whenever waving occurs.
- **Two Limb Choices (`Arm` vs `Leg`)**:
  - `leg`: `limbForce = 1.0`
  - `arm`: `limbForce = 0.5` (Arm force is strictly 50% of Leg force).
- **Intrinsic Species Resonance Frequencies (`resonanceFreqHz`)**:
  - `willow`: `1.05 Hz`, `ginkgo`: `1.45 Hz`, `cherry`: `1.85 Hz`, `maple`: `2.30 Hz`, `peach`: `2.75 Hz`.
  - Bandpass resonance factor: `eta(f, f0) = 1 / (1 + Q^2 * (f/f0 - f0/f)^2)` (`Q = 1.45`), giving `waveGain = 0.65 + 0.35 * eta` and `dropGain = 0.34 + 1.24 * eta`.
  - Matching `f === f0` maximizes branch wave excursion and leaf-drop speed; swiping too slow (`f < f0`) or too fast (`f > f0`) slightly reduces branch wave amplitude and lowers leaf drop rate.

## 2. Harmonic Branch Vibration
- Each branch depth level (`d = 0..maxDepth`) carries angular offset `theta` and angular velocity `omega`.
- Stiffness decreases and flexibility increases toward outer twigs (and weeping strands on Willow):
  - `accel = windTorque(appliedForce, waveDirection, d) - stiffness[d] * theta - damping[d] * omega`
  - High wave speed + amplitude induces visible shudder/vibe in secondary branches and fine twigs, while trunk base stays anchored.

## 3. Leaf / Blossom Detachment & Depletion Curve
- **Initial Burst, Then Slow Down**:
  Track remaining canopy ratio `R = remainingCanopyCount / initialCanopyCount` (`0 <= R <= 1`, e.g., `initialCanopyCount ≈ 550–750` attachable leaves/blossoms).
  - Detachment rate per second during active wave:
    `dropRate = baseRate * Math.pow(limbForce * amplitudeTier, 1.25) * (0.4 + 0.9 * speedFactor) * Math.pow(R, 1.85)`
  - Because of `R^1.85`, leaves/blossoms shed rapidly at the beginning when the canopy is lush, and progressively slow down as fewer remain (keep a small residual aesthetic fraction or allow natural replenishment when switching trees / tapping reset).
- **Amplitude Effects on Fall Speed & Ground Range**:
  - **Faster Drop at Higher Amplitude**: Vertical terminal fall velocity scales up with `amplitudeTier`:
    `vyBase = 75 + 210 * amplitudeTier` (px/s), plus aerodynamic flutter oscillation `vx += Math.sin(phase) * flutter`.
  - **Wider Ground Scatter Range at Higher Amplitude**: Horizontal dispersion velocity and landing X-spread around the trunk scale directly with `amplitudeTier`:
    `maxGroundSpreadX = viewportWidth * (0.16 + 0.52 * amplitudeTier)`.

## 4. Foreground Ground Carpet & Perspective Scale
- Each falling particle is assigned a target landing depth `z in [0, 1]` on the ground plane (`0` = near tree base midground, `1` = front/bottom of screen):
  `landingY = groundTopY + Math.pow(z, 0.85) * (viewportHeight - groundTopY - bottomSafeMargin)`
- **Size & Clarity Rule**:
  - Canopy leaf/blossom base scale: `scaleCanopy ≈ 0.72 - 0.95`.
  - As a leaf falls toward its `landingY` and settles on the ground, interpolate its scale by depth `z` so front leaves are **clearly rendered and larger than tree leaves**:
    `scaleGround(z) = canopyAvgScale * (1.05 + 0.65 * z)` (front leaves reach `~1.35x–1.70x` canopy leaf size with crisp opacity `0.95–1.0` and subtle drop shadow/vein detail).
- **Color Fidelity**:
  - Settled leaves/flowers on the ground MUST sample from the active tree's exact species palette (`species.colors`) so ground coverage matches the canopy color 1:1.
- **Performance Baking**:
  - Maintain an offscreen `groundCarpetCanvas` buffer (sorted or stamped appropriately, or depth-bucketed layers) so hundreds/thousands of accumulated ground leaves render crisply at 60fps without mobile frame drops.
