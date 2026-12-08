// js/main.js — WaveTree main orchestrator: Retina canvas loop, gesture-to-physics coupling, & UI state

import { getSpecies } from './species.js';
import { LandscapeScene } from './scene.js';
import { ProceduralTree } from './tree.js';
import { FoliageSystem } from './leaves.js';
import { TreePuppy } from './dog.js';
import { WaveGestureTracker } from './gesture.js';
import { WaveTreeUI } from './ui.js';

class WaveTreeApp {
  constructor() {
    this.canvas = document.getElementById('scene-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.themeMeta = document.querySelector('meta[name="theme-color"]');

    this.activeSpeciesId = 'cherry';
    this.limb = 'leg';
    this.limbForce = 1.0; // Leg = 1.0 (100%), Arm = 0.5 (50%)

    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.scene = new LandscapeScene();
    this.tree = new ProceduralTree(this.activeSpeciesId);
    this.foliage = new FoliageSystem();
    this.dog = new TreePuppy(getSpecies(this.activeSpeciesId).dogBreed);

    this.ui = new WaveTreeUI({
      initialTree: this.activeSpeciesId,
      initialLimb: this.limb,
      onTreeChange: (treeId) => this.setSpecies(treeId),
      onLimbChange: (limb, force) => {
        this.limb = limb;
        this.limbForce = force;
      },
      onReset: () => this.resetCurrentTree(),
    });

    this.gesture = new WaveGestureTracker(this.canvas, {
      onWaveStart: () => {
        this.ui.hideHint();
      },
      onWaveUpdate: (state) => {
        this.ui.updateWaveDisplay(state);
      },
    });

    this.lastFrameTime = performance.now();
    this._rafId = null;

    this._handleResize = this._onResize.bind(this);
    window.addEventListener('resize', this._handleResize);
    window.addEventListener('orientationchange', this._handleResize);

    this._initViewport();
    this._syncThemeColor(this.activeSpeciesId);
    this._startLoop();
  }

  _initViewport() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(280, Math.round(rect.width || window.innerWidth || 390));
    const height = Math.max(400, Math.round(rect.height || window.innerHeight || 844));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    this.scene.resize(width, height, dpr);
    this.scene.setSpecies(this.activeSpeciesId);

    const layout = this.scene.getLayout();
    this.tree.build(this.activeSpeciesId, layout);
    this.foliage.resize(width, height, dpr);
    this.foliage.initForTree(this.activeSpeciesId, this.tree, layout);
  }

  _onResize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(280, Math.round(rect.width || window.innerWidth));
    const height = Math.max(400, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    if (
      Math.abs(width - this.width) < 3 &&
      Math.abs(height - this.height) < 3 &&
      Math.abs(dpr - this.dpr) < 0.01
    ) {
      return;
    }

    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    this.scene.resize(width, height, dpr);
    const layout = this.scene.getLayout();
    this.tree.build(this.activeSpeciesId, layout);
    this.foliage.resize(width, height, dpr);
    this.foliage.initForTree(this.activeSpeciesId, this.tree, layout);
  }

  _syncThemeColor(speciesId) {
    const sp = getSpecies(speciesId);
    if (this.themeMeta && sp?.atmosphere?.skyTop) {
      this.themeMeta.setAttribute('content', sp.atmosphere.skyTop);
    }
  }

  setSpecies(speciesId) {
    const sp = getSpecies(speciesId);
    this.activeSpeciesId = sp.id;
    this._syncThemeColor(sp.id);

    this.scene.setSpecies(sp.id);
    const layout = this.scene.getLayout();
    this.tree.build(sp.id, layout);
    this.foliage.initForTree(sp.id, this.tree, layout);
    this.dog.setBreed(sp.dogBreed);
    this.dog.reset();
  }

  resetCurrentTree() {
    const layout = this.scene.getLayout();
    this.foliage.resetCanopy(this.tree, layout);
    this.dog.reset();
  }

  _drawWaveRibbon(ctx, trailPoints) {
    if (!trailPoints || trailPoints.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < trailPoints.length; i++) {
      const p0 = trailPoints[i - 1];
      const p1 = trailPoints[i];
      const life = 1 - Math.min(1, p1.age / (p1.maxAge || 0.34));
      if (life <= 0.02) continue;

      const progress = i / trailPoints.length;
      const alpha = life * progress * 0.19;
      const width = 1.2 + life * progress * 3.2;

      ctx.strokeStyle = `rgba(255, 253, 249, ${alpha.toFixed(3)})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  _startLoop() {
    const tick = (now) => {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(0.045, Math.max(0.001, rawDt));

      const gestureState = this.gesture.update(dt);
      this.ui.updateWaveDisplay(gestureState);

      const waveInput = {
        active: gestureState.active,
        limbForce: this.limbForce,
        amplitudeTier: gestureState.amplitudeTier,
        speedFactor: gestureState.speedFactor,
        directionX: gestureState.directionX,
        reversalsPerSec: gestureState.reversalsPerSec,
      };

      const layout = this.scene.getLayout();
      this.scene.update(dt);
      this.tree.update(dt, waveInput);
      this.foliage.update(dt, this.tree, layout, waveInput);
      this.dog.update(dt, layout, this.foliage, gestureState);

      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Minimalist back-to-front painter's composition
      this.scene.drawBackground(ctx);
      this.scene.drawGroundBase(ctx);
      this.tree.drawShadow(ctx, layout);
      this.foliage.drawGroundLeavesBack(ctx);
      this.foliage.drawCanopyBack(ctx);
      this.tree.drawTrunkAndBranches(ctx);
      this.foliage.drawCanopyFront(ctx);
      this.foliage.drawGroundLeavesFront(ctx);
      this.dog.draw(ctx, this.foliage);
      this.foliage.drawFallingLeaves(ctx);
      this._drawWaveRibbon(ctx, this.gesture.getTrailPoints());

      this._rafId = requestAnimationFrame(tick);
    };

    this._rafId = requestAnimationFrame(tick);
  }
}

const app = new WaveTreeApp();
window.__wavetree = app;
