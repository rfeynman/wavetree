export class WaveTreeUI {
  constructor({
    initialTree = 'cherry',
    onTreeChange,
    onReset,
    onKickRelease,
  } = {}) {
    this.onTreeChange = onTreeChange || null;
    this.onReset = onReset || null;
    this.onKickRelease = onKickRelease || null;

    this.stopwatchEl = document.getElementById('stopwatch');
    this.stopwatchTimeEl = document.getElementById('stopwatch-time');
    this.resetTreeBtn = document.getElementById('reset-tree-btn');
    this.waveHint = document.getElementById('wave-hint');
    this.kickBtn = document.getElementById('kick-btn');
    this.treePicker = document.getElementById('tree-picker');
    this.treePopout = document.getElementById('tree-popout');
    this.treeChooserBtn = document.getElementById('tree-chooser-btn');
    this.activeTreeDot = document.getElementById('active-tree-dot');

    this.treeChoiceBtns = this.treePopout
      ? Array.from(this.treePopout.querySelectorAll('.tree-choice[data-tree]'))
      : [];

    this.activeTree = initialTree;
    this.isPopoutOpen = false;
    this.isKickVisible = false;
    this.kickPressStartMs = null;
    this.kickPointerId = null;
    this._lastRenderedTimeStr = '';

    this._applyTreeUI(this.activeTree);
    this.setKickVisible(false);
    this.updateStopwatch(0, false);
    this._bindEvents();
  }

  _bindEvents() {
    if (this.resetTreeBtn) {
      this.resetTreeBtn.addEventListener('click', () => {
        this.onReset?.();
      });
    }

    if (this.kickBtn) {
      this._onKickDown = (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        e.stopPropagation();
        if (!this.isKickVisible) return;

        this.kickPressStartMs = performance.now();
        this.kickPointerId = e.pointerId ?? null;
        this.kickBtn.classList.add('pressing');
        try {
          if (e.pointerId !== undefined) {
            this.kickBtn.setPointerCapture?.(e.pointerId);
          }
        } catch (_) {}
      };

      this._onKickUp = (e) => {
        if (this.kickPressStartMs === null) return;
        if (
          this.kickPointerId !== null &&
          e.pointerId !== undefined &&
          e.pointerId !== this.kickPointerId
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();

        const heldSec = Math.max(0, (performance.now() - this.kickPressStartMs) / 1000);
        const pid = this.kickPointerId;
        this.kickPressStartMs = null;
        this.kickPointerId = null;
        this.kickBtn.classList.remove('pressing');
        try {
          if (pid !== null && this.kickBtn.hasPointerCapture?.(pid)) {
            this.kickBtn.releasePointerCapture(pid);
          }
        } catch (_) {}

        this.setKickVisible(false);
        this.onKickRelease?.(heldSec);
      };

      this.kickBtn.addEventListener('pointerdown', this._onKickDown);
      this.kickBtn.addEventListener('pointerup', this._onKickUp);
      this.kickBtn.addEventListener('pointercancel', this._onKickUp);
      this.kickBtn.addEventListener('contextmenu', (e) => e.preventDefault());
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

  setKickVisible(visible) {
    this.isKickVisible = Boolean(visible);
    if (!this.isKickVisible) {
      this.kickPressStartMs = null;
      this.kickPointerId = null;
    }
    if (this.kickBtn) {
      this.kickBtn.classList.toggle('hidden', !this.isKickVisible);
      this.kickBtn.classList.remove('pressing');
      this.kickBtn.setAttribute('aria-hidden', this.isKickVisible ? 'false' : 'true');
    }
  }

  updateStopwatch(elapsedSec, stopped = false) {
    const safe = Math.max(0, elapsedSec || 0);
    const totalTenths = Math.floor(safe * 10);
    const tenths = totalTenths % 10;
    const totalSeconds = Math.floor(totalTenths / 10);
    const secs = totalSeconds % 60;
    const mins = Math.floor(totalSeconds / 60);

    const mm = mins < 10 ? `0${mins}` : `${mins}`;
    const ss = secs < 10 ? `0${secs}` : `${secs}`;
    const formatted = `${mm}:${ss}.${tenths}`;

    if (this.stopwatchTimeEl && formatted !== this._lastRenderedTimeStr) {
      this._lastRenderedTimeStr = formatted;
      this.stopwatchTimeEl.textContent = formatted;
    }
    if (this.stopwatchEl) {
      this.stopwatchEl.classList.toggle('stopped', Boolean(stopped));
    }
  }

  updateWaveDisplay() {}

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
