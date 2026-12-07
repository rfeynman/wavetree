---
name: mobile-zen-ui
description: >-
  Use this skill when building or styling the iPhone-first minimalist HUD,
  touch gesture prevention, bottom pop-out 5-tree selector icon, Arm/Leg toggle,
  and 5-amplitude wave indicator for WaveTree.
---

# Mobile Zen UI Skill

Ensures WaveTree feels native, calm, and effortless on iPhone Safari while staying strictly minimalist.

## 1. iPhone Viewport & Touch Rules
- Use `height: 100dvh; width: 100vw; overflow: hidden; position: fixed; inset: 0;` on the root container.
- Apply `touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;` on the canvas so finger swinging never triggers browser scrolling, zoom, or text selection.
- Respect iPhone dynamic island and home indicator using `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.

## 2. Minimalist Control Layout
Keep the screen 92%+ pure landscape art (sky, quiet lake, realistic tree, leaf-covered foreground). Controls use translucent frosted glass (`backdrop-filter: blur(14px)`) with understated hairline borders:

1. **Top-Right / Top Floating Minimal Pill (`Arm` / `Leg` + Amplitude `10%–80%`)**:
   - Compact two-segment limb switch: **Arm** (`50%` force) | **Leg** (`100%` force).
   - Compact 5-step amplitude bar/pills: `10%`, `20%`, `40%`, `60%`, `80%`.
     - Includes an `Auto` / tap-to-select behavior: swinging across the window dynamically lights up the reached amplitude tier (`10%..80%`), and tapping any percentage pill locks/selects that amplitude (tapping again returns to auto-span or switches tier cleanly).
   - Discrete tiny "Regrow" / reset icon button to restore full canopy & clear ground leaves when desired.

2. **Bottom Center Tree Chooser Icon & Pop-Out Menu**:
   - A clean, minimalist circular **tree chooser icon button** anchored above the bottom safe-area (`bottom: calc(18px + env(safe-area-inset-bottom))`).
   - Clicking/tapping the chooser icon smoothly pops out **5 tree choices** (fanned arc or floating horizontal dock above the button) with distinct botanical color dots/icons and labels:
     1. **Cherry** — Pink flower (`#F7A8B8`)
     2. **Peach** — White flower (`#FFFDF9` with soft border)
     3. **Japanese Maple** — Red leaves (`#C92A2A`)
     4. **Willow** — Green leaves (`#5C9E6E`)
     5. **Ginkgo** — Yellow leaves (`#F0B91E`)
   - Selecting a tree gently transitions the scene to the chosen tree, resets/prepares its matching canopy and ground layer, and collapses the pop-out menu.

3. **Subtle Finger-Wave Ribbon**:
   - Render an ephemeral, airy wind-ribbon trail under the user's moving finger/cursor (`opacity < 0.25`) that fades within `350ms`, giving tactile feedback without cluttering the minimalist art.
