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

1. **Cherry (`cherry`)**: Soft pink 5-petal sakura blossoms and petals (**intrinsic resonance frequency: `1.85 Hz`**); **ground** is light, fresh new green early-spring meadow with tender sprout blades; **dog finale**: White Poodle.
2. **Peach (`peach`)**: Pure white 5-petal blossoms and petals (**intrinsic resonance frequency: `2.75 Hz`**); **ground** is light early-to-mid spring meadow green with fuller spring grass blades; **dog finale**: Golden Retriever.
3. **Japanese Maple (`maple`)**: Deep crimson palmate leaves (**intrinsic resonance frequency: `2.30 Hz`**); **ground** is a fall blend of green and golden-yellow grass patches and interwoven green/yellow blades; **dog finale**: Doge (Shiba Inu).
4. **Willow (`willow`)**: Fresh green slender lance leaves (**intrinsic resonance frequency: `1.05 Hz`**) on a full, rounded 7-bough fountain crown (with enriched top-center and top-right branches) whose weeping shoots curve outward first and then drape downward, swinging at `50%` amplitude (`swingScale = 0.50`); **ground** is damp, moist brown lakeside soil with light-green patches and tender young grass sprouts starting to grow; **dog finale**: Corgi.
5. **Ginkgo (`ginkgo`)**: Luminous golden-yellow fan leaves (**intrinsic resonance frequency: `1.45 Hz`**); **ground** is earthy brown soil topped with tufts of pale whitish-yellow dry grass; **dog finale**: Black & White Border Collie.

## Physics & Minimalist Controls

- **Leg-Only Swing Force & Top-Middle Stopwatch**:
  - Uses full **Leg** force (`limbForce = 1.0`) coupled automatically to finger/mouse swing amplitude (`10%`, `20%`, `40%`, `60%`, `80%`) and speed (`Arm` mode and the `Arm / Leg` toggle UI have been removed).
  - A minimalist **Stopwatch** (`00:00.0`) sits at the top middle of the screen, starts on the player's first swing, and **stops automatically** the instant all leaves/flowers have dropped down onto the ground.
- **Secret Long-Press "Wind" Tornado (`js/kick.js`)**:
  - After swinging the tree around **11 times** (randomized between **`9–13` swings**), a **"Wind"** button (with a curled wind-gust icon) appears at the bottom right.
  - Clicking **"Wind"** sends an animated **swirling wind tornado** sweeping across the hillside through the tree, vibrates the trunk and branches, and drops **`20%–40%` of the remaining leaves**.
  - Hidden discovery mechanic (no UI bar or hint): holding **"Wind"** from **`1 s` to `10 s`** scales the drop linearly from **`20%` to `40%`** of remaining leaves (capped at **`40%`** beyond `10 s`), and the **wind tornado size scales linearly with the leaf-drop percentage** (`sizeScale = dropFraction / 0.40` — `50%` smaller tornado at `20%` drop, scaling linearly up to `100%` full-tree-height tornado reaching the top of the crown at `40%` drop).
- **Amplitude & Intrinsic Resonance Frequency Physics (`js/species.js`, `js/gesture.js`, `js/tree.js`, `js/leaves.js`)**:
  - Both branch wave amplitude and leaf-drop rate are coupled functions of **swipe amplitude** (`10%`, `20%`, `40%`, `60%`, `80%`) and **swipe frequency (`frequencyHz`)** relative to each species' **intrinsic resonance frequency (`resonanceFreqHz`)**:
    - **Willow**: `1.05 Hz` (slow pendulous rhythm)
    - **Ginkgo**: `1.45 Hz` (steady medium-slow rhythm)
    - **Cherry**: `1.85 Hz` (balanced medium rhythm)
    - **Japanese Maple**: `2.30 Hz` (lively springy rhythm)
    - **Peach**: `2.75 Hz` (brisk stiff-branch rhythm)
  - Harmonic bandpass resonance response $\eta(f, f_0) = \frac{1}{1 + Q^2 (f/f_0 - f_0/f)^2}$ ($Q = 1.45$):
    - When swipe frequency $f$ matches $f_0$ ($\eta = 1.0$), the tree waves at **maximum amplitude** (`waveGain = 1.00`) and leaves **drop fast** (`dropGain = 1.58`, taking ~80–100 seconds of energetic resonant waving along $0.019 + 0.981 \cdot R^{1.80}$ to shed 100% of leaves to bare branches).
    - When swipe frequency is **too low ($f < f_0$)** or **too high ($f > f_0$)**, the tree's wave amplitude **slightly drops** (`waveGain` down toward `0.65`) and leaf-drop rate decreases (`dropGain` down toward `0.34`).
- **Center-Focused Foreground Leaf Carpet**:
  - Measures the active tree's actual horizontal branch-edge ground projection (`[branchMinX, branchMaxX]`) and samples an **untruncated 2D Gaussian bell curve** (`sigma = min(drip / 1.2816, halfScreen / 2.52)` with no border inset or edge clamping) so **~80%** of fallen leaves cluster around the trunk up to the ground projection of the tree's branch edges, **~19%** tail off smoothly across the outer ground, and **~1%** naturally reaches all the way to the screen edges without any artificial margin or border pile-up.
  - Uses a 2D perspective elliptical bell curve centered right on `(treeBaseX, treeBaseY)` so **~40%–45%** of fallen leaves blanket the hillside **behind and around the back of the trunk** (rendered behind the trunk base) while **~55%–60%** wrap seamlessly across the sides and front of the trunk with zero gap—embedding the trunk inside a natural 360° ring of fallen leaves.
  - Progressive soft inward air cushions guide both falling leaves and dog-kicked leaves gently back from the borders so no leaves ever accumulate along the screen edges.
  - Fallen leaves match the active tree's canopy palette and scale larger and sharper (`~1.4x–1.7x`) in the front foreground.
- **Tree-Matched Dog Finale (`js/dog.js`)**:
  - Once 100% of the tree's leaves/flowers have fallen and covered the ground, a `2x`-sized breed matched to the active tree (Cherry → White Poodle, Peach → Golden Retriever, Japanese Maple → Doge/Shiba Inu, Willow → Corgi, Ginkgo → Black & White Border Collie) runs in from outside the screen, bounds through the leaf carpet scuffing a trail and kicking clouds of leaves up along its trace, then sits front-and-center wagging its tail and making a happy smiling face at you.

## Recent Published Updates

- Upgraded branch wave and leaf-drop physics (`js/species.js`, `js/gesture.js`, `js/tree.js`, `js/leaves.js`, `js/main.js`) to be a function of **swipe amplitude and swipe frequency** matched against each tree species' **intrinsic resonance frequency** (`Willow: 1.05 Hz`, `Ginkgo: 1.45 Hz`, `Cherry: 1.85 Hz`, `Japanese Maple: 2.30 Hz`, `Peach: 2.75 Hz`): matching a tree's resonance frequency produces maximum branch wave amplitude and fast leaf drop, while swiping too fast or too slow slightly reduces branch wave amplitude and reduces leaf drop.

- Added `<meta name="description" content="A lovely little game for when you're bored — swipe to shake branches, summon a wind, blanket the ground in blossoms, and meet a happy puppy.">` (along with Open Graph & canonical tags in `index.html` and `description` in `manifest.json`) and marked HUD UI controls (`#stopwatch`, `#wave-hint`, `Wind`, `#tree-popout`) with `data-nosnippet` so Google Search displays the custom description instead of scraping button labels.

- Added Google Search Console site ownership verification file (`googlea3b2da7159d02bfb.html`) at `https://wave-tree.pages.dev/googlea3b2da7159d02bfb.html` (kept permanently in the repository and Pages manifest so ownership stays verified).
- Added the secret long-press **"Wind"** tornado mechanic (`js/kick.js`, `index.html`): unlocks after a random `9–13` swings (~11 swings) with a curled wind-gust **Wind** button, sweeps a swirling 3D wind tornado through the tree with trunk-to-crown vibration, drops `20%–40%` of remaining leaves based on an unhinted `1–10 s` hold (capped at `40%` beyond `10 s`), and scales tornado height & width strictly linearly with leaf-drop percentage (`sizeScale = dropFraction / 0.40`, from `50%` size at `20%` drop up to `100%` full-tree-height reaching `crownTopY` at `40%` drop).
- Removed `Arm` force and the `Arm / Leg` HUD toggle so swinging always uses `Leg` force (`1.0`) as a function of wave amplitude and speed.
- Added a top-middle **Stopwatch** (`#stopwatch`) that counts elapsed time on first swing and stops automatically once all leaves/flowers drop down to the ground.
- Upgraded `js/leaves.js` & `js/dog.js` fallen leaf carpet to an untruncated, unclamped 2D Gaussian bell curve (`sigma = min(drip / 1.2816, halfScreen / 2.52)`) anchored horizontally to the active tree's branch-edge ground projection and vertically around `(treeBaseX, treeBaseY)` (~80% inside branch projection, ~40%–45% behind the trunk wrapping 360° around the trunk base, ~1% natural Gaussian tail reaching screen edges without truncation or border pile-up, plus a soft inward air cushion on dog-kicked leaves).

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
