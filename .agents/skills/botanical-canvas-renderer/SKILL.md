---
name: botanical-canvas-renderer
description: >-
  Use this skill when building, modifying, or tuning the minimalist landscape
  (quiet distant lake and ground plane) and realistic procedural 5-species trees
  on a Retina HTML5 Canvas for WaveTree.
---

# Botanical Canvas Renderer Skill

Follow these rendering rules to achieve a realistic botanical tree within a calm, minimalist iPhone-first landscape.

## 1. Scene Composition & Minimalist Atmosphere
- **Retina Canvas**: Scale backing buffer by `Math.min(window.devicePixelRatio || 1, 3)` for crisp iPhone rendering.
- **Sky & Far Quiet Lake**:
  - Render a soft vertical zen sky gradient (warm ivory/misty dawn tones subtly harmonized with the active species).
  - Draw ultra-soft, low-contrast distant hill silhouettes across the horizon (`y ≈ 0.56 * height`) veiled in atmospheric mist.
  - Render a **quiet lake** below the distant hills (`y ≈ 0.56 * height` to `0.68 * height`) using calm mirror gradients, faint reflection bands of the sky/tree tone, and 6–10 hairline horizontal water shimmer strokes.
- **Ground Plane**:
  - From `y ≈ 0.67 * height` down to `1.0 * height`, draw a clean, minimalist gently curved hillside/shoreline silhouette where the tree stands (`x ≈ 0.50 * width`, `baseY ≈ 0.71 * height`), leaving generous foreground ground space (`0.71 * height` to `1.0 * height`) for fallen leaves/blossoms to accumulate clearly.

## 2. Realistic Procedural Tree Skeleton
- **Organic Tapered Bark**:
  - Never draw straight stick lines. Render each branch segment as a filled tapered quadratic Bezier polygon (`startRadius` -> `endRadius`) with subtle bark shading (warm dark umber/charcoal highlight on one edge, deeper shadow on the other, plus subtle root flare at the ground contact and soft ground contact shadow).
- **Species-Specific Branch Architecture**:
  1. **Cherry (`cherry`)**: Graceful, wide-spreading dark-barked boughs with gentle upward tips and dense blossom clusters.
  2. **Peach (`peach`)**: Airy, open vase-shaped branches with medium warm-brown bark and delicate white blossoms along twigs.
  3. **Japanese Maple (`maple`)**: Sculptural, sinuous S-curved trunk and tiered horizontal/layered limbs.
  4. **Willow (`willow`)**: Sturdy furrowed trunk rising into arched crown limbs that spawn long, flexible pendulous weeping curtain strands hanging downward.
  5. **Ginkgo (`ginkgo`)**: Tall, stately upright central leader with ascending asymmetrical boughs and dense golden fan clusters.

## 3. Species Foliage & Blossom Geometry
Pre-render high-DPI offscreen sprite variants (`3–5` color/shade variations per species) so thousands of canopy and fallen elements draw at 60fps on iPhone:
- **Cherry**: Pink 5-petal sakura blossom with signature V-notched petal tips and tiny crimson/gold stamens, plus single detached pink petals.
- **Peach**: Warm pure-white rounded 5-petal blossom with soft blush center stamens, plus single white petals.
- **Japanese Maple**: Deep red/crimson 5-to-7-lobed sharply serrated palmate leaf with delicate central vein lines.
- **Willow**: Slender, elongated emerald/sage lance-shaped leaf with slight natural curve.
- **Ginkgo**: Golden-yellow fan-shaped biloba leaf with central cleft notch and subtle radiating striations.
