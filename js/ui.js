export class WaveTreeUI {
  constructor({
    initialTree = 'cherry',
    initialLimb = 'leg',
    onTreeChange,
    onLimbChange,
    onReset,
  } = {}) {
    this.onTreeChange = onTreeChange || null;
    this.onLimbChange = onLimbChange || null;
    this.onReset = onReset || null;

    this.limbToggle = document.getElementById('limb-toggle');
    this.resetTreeBtn = document.getElementById('reset-tree-btn');
    this.waveHint = document.getElementById('wave-hint');
    this.treePicker = document.getElementById('tree-picker');
    this.treePopout = document.getElementById('tree-popout');
    this.treeChooserBtn = document.getElementById('tree-chooser-btn');
    this.activeTreeDot = document.getElementById('active-tree-dot');

    this.limbBtns = this.limbToggle
      ? Array.from(this.limbToggle.querySelectorAll('.limb-btn[data-limb]'))
      : [];
    this.treeChoiceBtns = this.treePopout
      ? Array.from(this.treePopout.querySelectorAll('.tree-choice[data-tree]'))
      : [];

    this.activeLimb = initialLimb;
    this.activeTree = initialTree;
    this.isPopoutOpen = false;

    this._applyLimbUI(this.activeLimb);
    this._applyTreeUI(this.activeTree);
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

  updateWaveDisplay() {
    // Amplitude runs purely in automatic detection mode without HUD bar clutter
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
