# WaveTree

Minimalist interactive botanical tree and quiet lake experience optimized for iPhone (`https://wave-tree.pages.dev`).

## Local Preview & Development Links

- **Local Chrome / iPhone Wi-Fi URL:** http://192.168.1.175:8080
- **Local iPhone Bezel Simulator (Mac Chrome):** http://192.168.1.175:8080/iphone-preview.html
- **Local Loopback URL:** http://127.0.0.1:8080
- **Production URL (Cloudflare Pages):** https://wave-tree.pages.dev
- **GitHub Repository:** https://github.com/rfeynman/wavetree

### Starting the Local Server
- Double-click `Start-Local.command` in Finder, or run:
  ```zsh
  python3 dev_server.py 8080
  ```
- For zero-server offline viewing, open `local-preview.html` (rebuilt automatically by `dev_server.py` or via `python3 build_local.py`).
- Local edits remain strictly on this Mac until explicitly published to GitHub and Cloudflare Pages.

## Five Tree Species & Seasonal Grounds

Selected from the bottom pop-out tree chooser button:

1. **Cherry (`cherry`)**: Soft pink 5-petal sakura blossoms and petals; **ground** is light, fresh new green early-spring meadow with tender sprout blades; **dog finale**: White Poodle.
2. **Peach (`peach`)**: Pure white 5-petal blossoms and petals; **ground** is light early-to-mid spring meadow green with fuller spring grass blades; **dog finale**: Golden Retriever.
3. **Japanese Maple (`maple`)**: Deep crimson palmate leaves; **ground** is a fall blend of green and golden-yellow grass patches and interwoven green/yellow blades; **dog finale**: Doge (Shiba Inu).
4. **Willow (`willow`)**: Fresh green slender lance leaves on a full, rounded 7-bough fountain crown (with enriched top-center and top-right branches) whose weeping shoots curve outward first and then drape downward, swinging at `50%` amplitude (`swingScale = 0.50`); **ground** is damp, moist brown lakeside soil with light-green patches and tender young grass sprouts starting to grow; **dog finale**: Corgi.
5. **Ginkgo (`ginkgo`)**: Luminous golden-yellow fan leaves; **ground** is earthy brown soil topped with tufts of pale whitish-yellow dry grass; **dog finale**: Black & White Border Collie.

## Physics & Minimalist Controls

- **Limb Toggle (`Arm` | `Leg`)**:
  - Clean minimalist labels without percentage text on screen.
  - **Arm** applies `50%` of **Leg** force (`0.5` vs `1.0`).
- **Automatic Wave Amplitudes (`10%`, `20%`, `40%`, `60%`, `80%`)**:
  - Works automatically from finger/mouse swing excursion and speed (no manual percentage selector bar on screen).
  - Higher amplitude accelerates leaf drop speed and widens ground scatter range.
  - Shedding follows a long-tail decaying canopy curve ($0.019 + 0.981 \cdot R^{1.80}$, `minKeep = 0`, background clusters fading to `0`, `dropRateBase` `65–85`): drops abundantly at the beginning, slows down naturally, and takes **~80–100 seconds of energetic waving** to shake all 100% of leaves off down to bare branches.
- **Center-Focused Foreground Leaf Carpet**:
  - ~78% of fallen leaves/flowers cluster around and beneath the tree via a 4-sample bell curve, while the outer ~22% tapers smoothly to zero right before the screen edges (with a soft air cushion on kicked leaves) so leaves barely reach the edge and never pile up along borders.
  - Fallen leaves match the active tree's canopy palette and scale larger and sharper (`~1.4x–1.7x`) in the front foreground.
- **Tree-Matched Dog Finale (`js/dog.js`)**:
  - Once 100% of the tree's leaves/flowers have fallen and covered the ground, a `2x`-sized breed matched to the active tree (Cherry → White Poodle, Peach → Golden Retriever, Japanese Maple → Doge/Shiba Inu, Willow → Corgi, Ginkgo → Black & White Border Collie) runs in from outside the screen, bounds through the leaf carpet scuffing a trail and kicking clouds of leaves up along its trace, then sits front-and-center wagging its tail and making a happy smiling face at you.

## Recent Published Updates

- Added 5 tree-matched dog breeds in `js/dog.js` (`TreePuppy`): White Poodle for Cherry, Golden Retriever for Peach, Doge (Shiba Inu) for Japanese Maple, Corgi for Willow, and Black & White Border Collie for Ginkgo.
- Reduced Willow branch swinging amplitude by `50%` (`swingScale: 0.50` in `js/species.js` and `js/tree.js`).
- Replaced hard edge clamping in `js/leaves.js` with bell-tapered center-heavy landing distributions and an inward edge cushion so leaves concentrate around the tree, barely reach the screen edge at maximum spread, and no longer accumulate at the borders.
- Added local live-reload workbench (`dev_server.py`, `Start-Local.command`, `iphone-preview.html`, `build_local.py`) served at `http://192.168.1.175:8080`.
- Removed the on-screen `Auto / 10%–80%` amplitude selector bar (runs purely in automatic mode) and hid `50%` / `100%` text from the `Arm` and `Leg` buttons.
- Implemented 5 species-specific seasonal grounds (Cherry early-spring new green, Peach early-to-mid spring green, Japanese Maple mixed green/yellow fall grass, Willow wet bare brown earth, Ginkgo brown soil with whitish-yellow grass).
- Rebuilt Willow crown and weeping shoot geometry so branches curve gracefully outward before draping downward, and enriched the Willow top dome—especially the top-right crown—with 7 primary fountain boughs, high-arching secondary limbs, and denser upper-canopy foliage (`980` leaves).
- Updated `wet_earth_sprouts` Willow ground with glowing light-green patches and clusters of short tender new grass sprouts beginning to grow.
- Adjusted fallen leaf distribution in `js/leaves.js` so most leaves accumulate around and beneath the tree while a wind-blown portion scatters further away.
- Removed the `6%` canopy leaf floor (`minKeep = 0`) and faded background foliage clusters completely to `0` so sustained swinging shakes 100% of leaves off down to bare branches.
- Added the Golden Retriever puppy finale (`js/dog.js`, rendered at `2x` double size): after all leaves/flowers land on the ground, a happy Golden Retriever runs in from off-screen, kicks sprays of leaves along his curving trace, and sits facing the user with a big smiling puppy grin.
- Lengthened the leaf-shedding tail (`decayCurve = 0.019 + 0.981 * R^1.80`, `dropRateBase` `65–85`) so energetic waving takes ~80–100 seconds to drop 100% of leaves, and doubled the Golden Retriever's size (`2x`).

## Workspace Skills (`.agents/skills/`)

- `botanical-canvas-renderer/`
- `wave-physics-engine/`
- `mobile-zen-ui/`
- `pages-github-deploy/`
