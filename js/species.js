// js/species.js — Botanical species definitions, palettes, and physics profiles for WaveTree

export const SPECIES_ORDER = ['cherry', 'peach', 'maple', 'willow', 'ginkgo'];

export const SPECIES = {
  cherry: {
    id: 'cherry',
    name: 'Cherry',
    dogBreed: 'poodle',
    leafShape: 'sakura',
    hasSinglePetals: true,
    singlePetalRatio: 0.26,
    colors: ['#f9c2d1', '#f3a0b8', '#fcdce5', '#ec86a4', '#fdebf0'],
    shadowColors: ['#cf869c', '#b76e85'],
    accent: {
      center: '#8b2442',
      stamen: '#f4c76b',
      vein: '#df8aa5',
      outline: 'rgba(176, 98, 124, 0.34)',
      innerShade: 'rgba(229, 138, 166, 0.38)',
    },
    bark: {
      base: '#3b2b27',
      lit: '#5d4740',
      shadow: '#231714',
      grain: 'rgba(24, 15, 13, 0.52)',
      lenticel: 'rgba(178, 140, 128, 0.28)',
      style: 'cherry',
    },
    atmosphere: {
      skyTop: '#c4d2de',
      skyMid: '#e1e2e4',
      skyHorizon: '#f1ebe4',
      sunGlow: 'rgba(255, 245, 238, 0.32)',
      hillFar: 'rgba(165, 177, 189, 0.45)',
      hillNear: 'rgba(147, 159, 171, 0.56)',
      lakeTop: '#becbd5',
      lakeBottom: '#d9dfe2',
      reflectionTint: 'rgba(240, 182, 200, 0.18)',
      groundStyle: 'early_spring',
      groundTop: '#cbe0a2',
      groundMid: '#b5cd8a',
      groundBottom: '#9ab66d',
    },
    physics: {
      canopyCount: 780,
      clusterCount: 84,
      baseScale: 0.85,
      spriteDrawSize: 25,
      stiffnessScale: 1.0,
      resonanceFreqHz: 1.85,
      flutterAmp: 28,
      flutterFreq: 2.5,
      terminalVyBase: 72,
      terminalVyAmp: 205,
      dropRateBase: 68,
    },
  },

  peach: {
    id: 'peach',
    name: 'Peach',
    dogBreed: 'golden',
    leafShape: 'peach',
    hasSinglePetals: true,
    singlePetalRatio: 0.25,
    colors: ['#ffffff', '#fdfaf3', '#f9f2e7', '#fff8f5', '#f6eee1'],
    shadowColors: ['#dfd5c8', '#cdc1b3'],
    accent: {
      center: '#d67e87',
      stamen: '#e3b25a',
      vein: '#d9c8b8',
      outline: 'rgba(154, 135, 122, 0.48)',
      innerShade: 'rgba(222, 203, 188, 0.45)',
    },
    bark: {
      base: '#5c4335',
      lit: '#80614e',
      shadow: '#3b291f',
      grain: 'rgba(42, 28, 20, 0.48)',
      lenticel: 'rgba(196, 158, 132, 0.24)',
      style: 'peach',
    },
    atmosphere: {
      skyTop: '#b8cad8',
      skyMid: '#d3dee5',
      skyHorizon: '#e5e7e1',
      sunGlow: 'rgba(255, 250, 240, 0.26)',
      hillFar: 'rgba(152, 169, 181, 0.48)',
      hillNear: 'rgba(136, 153, 165, 0.58)',
      lakeTop: '#b7c7d3',
      lakeBottom: '#d0dce1',
      reflectionTint: 'rgba(255, 250, 245, 0.20)',
      groundStyle: 'mid_spring',
      groundTop: '#bdd692',
      groundMid: '#a2c176',
      groundBottom: '#85a55b',
    },
    physics: {
      canopyCount: 740,
      clusterCount: 76,
      baseScale: 0.85,
      spriteDrawSize: 25,
      stiffnessScale: 1.06,
      resonanceFreqHz: 2.75,
      flutterAmp: 26,
      flutterFreq: 2.4,
      terminalVyBase: 74,
      terminalVyAmp: 205,
      dropRateBase: 65,
    },
  },

  maple: {
    id: 'maple',
    name: 'Japanese Maple',
    dogBreed: 'doge',
    leafShape: 'maple',
    hasSinglePetals: false,
    singlePetalRatio: 0,
    colors: ['#c9322c', '#df4b37', '#a82222', '#ea673e', '#8f1b1d'],
    shadowColors: ['#7d1b1d', '#621417'],
    accent: {
      center: '#731618',
      stamen: '#eab168',
      vein: 'rgba(92, 14, 16, 0.55)',
      outline: 'rgba(92, 16, 18, 0.32)',
      innerShade: 'rgba(138, 24, 24, 0.28)',
    },
    bark: {
      base: '#594f49',
      lit: '#7b7068',
      shadow: '#37302c',
      grain: 'rgba(38, 32, 29, 0.45)',
      lenticel: 'rgba(155, 144, 134, 0.16)',
      style: 'maple',
    },
    atmosphere: {
      skyTop: '#c6d2dc',
      skyMid: '#dfe4e3',
      skyHorizon: '#edeae1',
      sunGlow: 'rgba(255, 244, 232, 0.28)',
      hillFar: 'rgba(161, 173, 183, 0.46)',
      hillNear: 'rgba(143, 155, 164, 0.56)',
      lakeTop: '#bbc7cf',
      lakeBottom: '#d4dce0',
      reflectionTint: 'rgba(198, 72, 62, 0.14)',
      groundStyle: 'autumn_mix',
      groundTop: '#b7bf76',
      groundMid: '#a1ab62',
      groundBottom: '#868f4e',
    },
    physics: {
      canopyCount: 760,
      clusterCount: 82,
      baseScale: 0.86,
      spriteDrawSize: 26,
      stiffnessScale: 0.96,
      resonanceFreqHz: 2.30,
      flutterAmp: 32,
      flutterFreq: 2.2,
      terminalVyBase: 76,
      terminalVyAmp: 210,
      dropRateBase: 66,
    },
  },

  willow: {
    id: 'willow',
    name: 'Willow',
    dogBreed: 'corgi',
    leafShape: 'willow',
    hasSinglePetals: false,
    singlePetalRatio: 0,
    colors: ['#639753', '#78aa63', '#4f8043', '#8db973', '#6da05b'],
    shadowColors: ['#3f6b36', '#31542a'],
    accent: {
      center: '#3d6334',
      stamen: '#a6cc82',
      vein: 'rgba(46, 78, 39, 0.52)',
      outline: 'rgba(48, 78, 41, 0.28)',
      innerShade: 'rgba(66, 106, 56, 0.30)',
    },
    bark: {
      base: '#4c453b',
      lit: '#6c6355',
      shadow: '#2e2922',
      grain: 'rgba(32, 27, 21, 0.58)',
      lenticel: 'rgba(128, 118, 100, 0.22)',
      style: 'willow',
    },
    atmosphere: {
      skyTop: '#c4d3da',
      skyMid: '#dce4e4',
      skyHorizon: '#eaeae2',
      sunGlow: 'rgba(250, 252, 244, 0.26)',
      hillFar: 'rgba(156, 172, 177, 0.45)',
      hillNear: 'rgba(139, 155, 160, 0.56)',
      lakeTop: '#bed0d4',
      lakeBottom: '#d6e1e1',
      reflectionTint: 'rgba(104, 152, 92, 0.16)',
      groundStyle: 'wet_earth_sprouts',
      groundTop: '#847558',
      groundMid: '#705e46',
      groundBottom: '#594836',
    },
    physics: {
      canopyCount: 980,
      clusterCount: 94,
      baseScale: 0.86,
      spriteDrawSize: 27,
      stiffnessScale: 0.84,
      swingScale: 0.50,
      resonanceFreqHz: 1.05,
      flutterAmp: 24,
      flutterFreq: 2.8,
      terminalVyBase: 78,
      terminalVyAmp: 215,
      dropRateBase: 85,
    },
  },

  ginkgo: {
    id: 'ginkgo',
    name: 'Ginkgo',
    dogBreed: 'collie',
    leafShape: 'ginkgo',
    hasSinglePetals: false,
    singlePetalRatio: 0,
    colors: ['#f2c433', '#f7d855', '#dda41f', '#f4cb42', '#cc9418'],
    shadowColors: ['#be8918', '#9c6e12'],
    accent: {
      center: '#a97714',
      stamen: '#fbe88a',
      vein: 'rgba(170, 118, 18, 0.42)',
      outline: 'rgba(158, 112, 18, 0.34)',
      innerShade: 'rgba(202, 148, 22, 0.32)',
    },
    bark: {
      base: '#524b42',
      lit: '#736a5e',
      shadow: '#332e28',
      grain: 'rgba(38, 33, 28, 0.55)',
      lenticel: 'rgba(145, 136, 122, 0.20)',
      style: 'ginkgo',
    },
    atmosphere: {
      skyTop: '#c1d1df',
      skyMid: '#dce4e9',
      skyHorizon: '#ede9df',
      sunGlow: 'rgba(255, 248, 228, 0.30)',
      hillFar: 'rgba(157, 171, 184, 0.46)',
      hillNear: 'rgba(141, 154, 166, 0.56)',
      lakeTop: '#bdcdd8',
      lakeBottom: '#d6dfe4',
      reflectionTint: 'rgba(235, 192, 60, 0.16)',
      groundStyle: 'brown_pale_grass',
      groundTop: '#967f64',
      groundMid: '#7f6950',
      groundBottom: '#66533d',
    },
    physics: {
      canopyCount: 760,
      clusterCount: 80,
      baseScale: 0.85,
      spriteDrawSize: 25,
      stiffnessScale: 1.04,
      resonanceFreqHz: 1.45,
      flutterAmp: 30,
      flutterFreq: 2.35,
      terminalVyBase: 76,
      terminalVyAmp: 210,
      dropRateBase: 66,
    },
  },
};

export function getSpecies(id) {
  return SPECIES[id] || SPECIES.cherry;
}

/**
 * Evaluates harmonic resonance matching between the player's swipe frequency `frequencyHz`
 * and a tree species' intrinsic resonance frequency `resonanceFreqHz`.
 *
 * Uses a classical damped-oscillator bandpass resonance curve:
 *   eta(f, f0) = 1 / (1 + Q^2 * (f / f0 - f0 / f)^2)
 * - Peaks at eta = 1.0 when f === f0 (maximum tree wave amplitude & fast leaf drop).
 * - Falls off symmetrically when f < f0 (too slow) or f > f0 (too fast):
 *   - `waveGain` slightly drops (~0.66-0.72 off-resonance vs 1.00 at resonance).
 *   - `dropGain` reduces leaf-drop rate (~0.45-0.55 off-resonance vs 1.85 at resonance).
 */
export function computeResonanceResponse(frequencyHz, resonanceFreqHz = 1.85) {
  const f0 = Number.isFinite(resonanceFreqHz) && resonanceFreqHz > 0.1 ? resonanceFreqHz : 1.85;
  const f = Number.isFinite(frequencyHz) && frequencyHz > 0.05 ? frequencyHz : f0 * 0.45;
  const ratio = f / f0;
  const detune = ratio - 1 / ratio;
  const Q = 1.45;
  const match = 1 / (1 + Q * Q * detune * detune);

  const waveGain = 0.65 + 0.35 * match;
  const dropGain = 0.34 + 1.24 * match;

  return {
    frequencyHz: f,
    resonanceFreqHz: f0,
    freqRatio: ratio,
    match,
    waveGain,
    dropGain,
  };
}
