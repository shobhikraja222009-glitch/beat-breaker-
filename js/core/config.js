/**
 * Central configuration for Beat Breaker.
 */
export const CONFIG = {
  bpm: 120,
  lanes: 4,
  laneKeys: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
  laneLabels: ['D', 'F', 'J', 'K'],
  maxDpr: 2,
  maxDeltaSeconds: 0.05,
  colors: {
    backgroundInner: '#0d0b24',
    backgroundOuter: '#04040e',
    grid: 'rgba(0, 245, 255, 0.12)',
    gridAccent: 'rgba(255, 43, 214, 0.18)',
    ring: 'rgba(139, 92, 246, 0.35)',
    core: '#00f5ff',
    laneColors: ['#00f5ff', '#ff2bd6', '#8b5cf6', '#ffbe0b'],
  },
  particles: {
    maxCount: 160,
  },
};
