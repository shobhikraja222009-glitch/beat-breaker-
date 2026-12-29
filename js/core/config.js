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
  levels: [
    {
      name: 'TUTORIAL',
      bpm: 120,
      targetGoal: 10,
      travelDuration: 2.0,
      instruction: 'Hit D F J K or SPACE when targets cross the ring',
    },
    {
      name: 'LEVEL 1',
      bpm: 135,
      targetGoal: 16,
      travelDuration: 1.7,
      instruction: 'Faster beats! Break heavy hexagons for 2× points',
    },
    {
      name: 'LEVEL 2',
      bpm: 158,
      targetGoal: 22,
      travelDuration: 1.32,
      timingTightness: 0.82,
      hazards: true,
      competingBeats: true,
      instruction: 'Dodge red hazards! Tight timing & dual-lane beats',
    },
    {
      name: 'LEVEL 3',
      bpm: 176,
      targetGoal: 28,
      travelDuration: 1.0,
      timingTightness: 0.7,
      hazards: true,
      competingBeats: true,
      beatVariation: true,
      instruction: 'OVERDRIVE: Sweep patterns, dual bursts & tight timing!',
    },
  ],
};
