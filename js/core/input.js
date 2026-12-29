/**
 * Keyboard, pointer, and touch input handler for the rhythm arena.
 */
export class InputHandler {
  constructor({ canvas, laneKeys, onLanePress, onPauseToggle }) {
    this.canvas = canvas;
    this.laneKeys = laneKeys;
    this.onLanePress = onLanePress;
    this.onPauseToggle = onPauseToggle;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
  }

  attach() {
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
  }

  detach() {
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
  }

  handleKeyDown(event) {
    if (event.repeat) return;

    if (event.code === 'KeyP' || event.code === 'Escape') {
      this.onPauseToggle?.();
      return;
    }

    const laneIndex = this.laneKeys.indexOf(event.code);
    if (laneIndex !== -1) {
      this.onLanePress?.(laneIndex);
    }
  }

  handlePointerDown(event) {
    const rect = this.canvas.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width;
    const laneCount = this.laneKeys.length;
    const laneIndex = Math.max(0, Math.min(laneCount - 1, Math.floor(relX * laneCount)));
    this.onLanePress?.(laneIndex);
  }
}
