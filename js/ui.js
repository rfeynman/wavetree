export class WaveTreeUI {
  constructor({
    initialTree = 'cherry',
    initialLimb = 'leg',
    onTreeChange,
    onLimbChange,
    onAmplitudeLockChange,
    onReset,
  } = {}) {
    this.onTreeChange = onTreeChange || null;
    this.onLimbChange = onLimbChange || null;
    this.onAmplitudeLockChange = onAmplitudeLockChange || null;
    this.onReset = onReset || null;

    this.limbToggle = document.getElementById('limb-toggle');
    this.amplitudeBar = document.getElementById('amplitude-bar');
    this.ampAutoBtn = document.getElementById('amp-auto-btn');
    this.resetTreeBtn = document.getElementById('reset-tree-btn');
    this.waveHint = document.getElementById('wave-hint');
    this.treePicker = document.getElementById('tree-picker');
    this.treePopout = document.getElementById('tree-popout');
    this.treeChooserBtn = document.getElementById('tree-chooser-btn');
    this.activeTreeDot = document.getElementById('active-tree-dot');

    this.limbBtns = this.limbToggle
      ? Array.from(this.limbToggle.querySelectorAll('.limb-btn[data-limb]'))
      : [];
    this.ampTierBtns = this.amplitudeBar
      ? Array.from(this.amplitudeBar.querySelectorAll('[data-amp]'))
      : [];
    this.treeChoiceBtns = this.treePopout
      ? Array.from(this.treePopout.querySelectorAll('.tree-choice[data-tree]'))
      : [];

    this.activeLimb = initialLimb;
    this.activeTree = initialTree;
    this.lockedAmplitude = null;
    this.isPopoutOpen = false;

    this._applyLimbUI(this.activeLimb);
    this._applyTreeUI(this.activeTree);
    this._applyAmplitudeLockUI(null);
    this._bindEvents();
  }

  _bindEvents() {
    for (const btn of this.limbBtns) {
      btn.addEventListener('click', () => {
        const limb = btn.dataset.limb === 'arm' ? 'arm' : 'leg';
        this.activeLimb = limb;
        this._applyLimbUI(limb);
        const force = limb === 'arm' ? 0.5 : 1.0;
        this.onLimbChange?.(limb, force);
      });
    }

    if (this.ampAutoBtn) {
      this.ampAutoBtn.addEventListener('click', () => {
        this.lockedAmplitude = null;
        this._applyAmplitudeLockUI(null);
        this.onAmplitudeLockChange?.(null);
      });
    }

    for (const btn of this.ampTierBtns) {
      btn.addEventListener('click', () => {
        const tier = Number(btn.dataset.amp);
        if (!Number.isFinite(tier)) return;

        if (this.lockedAmplitude !== null && Math.abs(this.lockedAmplitude - tier) < 0.001) {
          this.lockedAmplitude = null;
        } else {
          this.lockedAmplitude = tier;
        }

        this._applyAmplitudeLockUI(this.lockedAmplitude);
        this.onAmplitudeLockChange?.(this.lockedAmplitude);
      });
    }

    if (this.resetTreeBtn) {
      this.resetTreeBtn.addEventListener('click', () => {
        this.onReset?.();
      });
    }

    if (this.treeChooserBtn) {
      this.treeChooserBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._setPopoutOpen(!this.isPopoutOpen);
      });
    }

    for (const btn of this.treeChoiceBtns) {
      btn.addEventListener('click', () => {
        const treeId = btn.dataset.tree;
        if (!treeId) return;

        this.activeTree = treeId;
        this._applyTreeUI(treeId);
        this._setPopoutOpen(false);
        this.onTreeChange?.(treeId);
      });
    }

    this._onDocumentPointerDown = (e) => {
      if (!this.isPopoutOpen || !this.treePicker) return;
      if (!this.treePicker.contains(e.target)) {
        this._setPopoutOpen(false);
      }
    };
    document.addEventListener('pointerdown', this._onDocumentPointerDown);
  }

  _applyLimbUI(limb) {
    for (const btn of this.limbBtns) {
      const isSelected = btn.dataset.limb === limb;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    }
  }

  _applyTreeUI(treeId) {
    for (const btn of this.treeChoiceBtns) {
      btn.classList.toggle('active', btn.dataset.tree === treeId);
    }
    if (this.activeTreeDot) {
      this.activeTreeDot.className = `swatch swatch-${treeId}`;
    }
  }

  _applyAmplitudeLockUI(lockedTier) {
    const isAuto = lockedTier === null;
    if (this.ampAutoBtn) {
      this.ampAutoBtn.classList.toggle('active', isAuto);
    }

    for (const btn of this.ampTierBtns) {
      const btnTier = Number(btn.dataset.amp);
      const isActive = !isAuto && Math.abs(btnTier - lockedTier) < 0.001;
      btn.classList.toggle('active', isActive);
      if (!isAuto) {
        btn.classList.remove('detected');
      }
    }
  }

  _setPopoutOpen(open) {
    this.isPopoutOpen = Boolean(open);
    if (this.treePopout) {
      this.treePopout.classList.toggle('open', this.isPopoutOpen);
      this.treePopout.setAttribute('aria-hidden', this.isPopoutOpen ? 'false' : 'true');
    }
    if (this.treeChooserBtn) {
      this.treeChooserBtn.setAttribute('aria-expanded', this.isPopoutOpen ? 'true' : 'false');
    }
  }

  updateWaveDisplay({ active, detectedTier, lockedAmplitude } = {}) {
    const effectiveLocked =
      lockedAmplitude === undefined ? this.lockedAmplitude : lockedAmplitude;
    const isAuto = effectiveLocked === null;

    for (const btn of this.ampTierBtns) {
      const btnTier = Number(btn.dataset.amp);
      const highlight =
        isAuto &&
        Boolean(active) &&
        Number.isFinite(detectedTier) &&
        Math.abs(btnTier - detectedTier) < 0.001;
      btn.classList.toggle('detected', highlight);
    }
  }

  hideHint() {
    if (this.waveHint) {
      this.waveHint.classList.add('hidden');
    }
  }

  destroy() {
    if (this._onDocumentPointerDown) {
      document.removeEventListener('pointerdown', this._onDocumentPointerDown);
    }
  }
}
