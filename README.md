# WaveTree

Minimalist zen tree and quiet lake simulator optimized for iPhone Safari (`https://wave-tree.pages.dev`).

## Overview

WaveTree renders a tranquil minimalist canvas featuring a quiet distant lake, ground plane, and procedural 5-species trees whose branches wave responsively to finger/mouse gestures.

## Tree Species

1. **Cherry**: Delicate pink blossoms with gentle harmonic sway.
2. **Peach**: Pure white blossoms and graceful airy branching.
3. **Japanese Maple**: Deep crimson palmate leaves with delicate autumn drift.
4. **Willow**: Weeping cascading branches with fluid motion.
5. **Ginkgo**: Fan-shaped golden leaves and serene posture.

## Physics & Interaction Models

- **Force Model (`Arm` vs `Leg`)**:
  - **Arm (50% Force)**: Lighter, more delicate tactile response suited for subtle finger interaction.
  - **Leg (100% Force)**: Full torque amplitude response for robust swaying and leaf-drop dynamics.
- **Wave Amplitudes (`10% – 80%` & `Auto`)**:
  - Choose fixed amplitude thresholds from 10% to 80% or leave on **Auto** to dynamically scale wave intensity based on swipe velocity and gesture amplitude.
- **Leaf Accumulation**: Leaves detach gracefully under strong oscillation and accumulate along the shoreline ground plane.

## Documentation & Skills

Project structure and agentic workflows are organized under `.agents/skills/`:
- `botanical-canvas-renderer/`
- `mobile-zen-ui/`
- `wave-physics-engine/`
- `pages-github-deploy/`
