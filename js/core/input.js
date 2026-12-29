/**
 * Keyboard, pointer, and touch input handler for the rhythm arena.
 */
export class InputHandler {
  constructor({ canvas, laneKeys, onLanePress, onPauseToggle, onAttack, onPointerMove, onMove }) {
    this.canvas = canvas;
    this.laneKeys = laneKeys;
    this.onLanePress = onLanePress;
    this.onPauseToggle = onPauseToggle;
    this.onAttack = onAttack;
    this.onPointerMove = onPointerMove;
    this.onMove = onMove;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
  }

  attach() {
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
  }

  detach() {
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
  }

  handleKeyDown(event) {
    if (event.repeat) return;

    if (event.code === 'KeyP' || event.code === 'Escape') {
      this.onPauseToggle?.();
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      this.onAttack?.();
      return;
    }

    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      this.onMove?.(-1);
      return;
    }

    if (event.code === 'ArrowRight' || event.code === 'KeyL') {
      this.onMove?.(1);
      return;
    }

    const laneIndex = this.laneKeys.indexOf(event.code);
    if (laneIndex !== -1) {
      this.onLanePress?.(laneIndex);
    }
  }

  handlePointerMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    const clientX = event.clientX - rect.left;
    this.onPointerMove?.(clientX);
  }

  handlePointerDown(event) {
    const rect = this.canvas.getBoundingClientRect();
    const clientX = event.clientX - rect.left;
    const relX = clientX / rect.width;
    const laneCount = this.laneKeys.length;
    const laneIndex = Math.max(0, Math.min(laneCount - 1, Math.floor(relX * laneCount)));
    this.onPointerMove?.(clientX);
    this.onAttack?.(laneIndex);
  }
}
