import { ParticleSystem } from '../arena/particles.js';
import { RhythmStriker } from '../arena/player.js';
import { TargetManager } from '../arena/targets.js';

/**
 * Core game loop and state manager for Beat Breaker.
 */
export class GameEngine {
  constructor({ config, renderer, audio, onStateChange }) {
    this.config = config;
    this.renderer = renderer;
    this.audio = audio;
    this.onStateChange = onStateChange;

    this.particles = new ParticleSystem(config.particles.maxCount);
    this.player = new RhythmStriker(config);
    this.targets = new TargetManager(config);
    this.rafId = null;
    this.lastTimestamp = 0;

    this.state = {
      status: 'idle', // 'idle' | 'running' | 'paused'
      elapsed: 0,
      beat: 0,
      beatPhase: 0,
      beatPulse: 0,
      score: 0,
      health: 100,
      maxHealth: 100,
      combo: 0,
      bestCombo: 0,
      levelIndex: 0,
      targetsBroken: 0,
      targetGoal: 10,
      lastJudgment: null, // { label, color, timer }
      laneFlashes: new Array(config.lanes).fill(0),
    };

    this.tick = this.tick.bind(this);
    this.handleResize = this.handleResize.bind(this);
  }

  init() {
    this.renderer.resize();
    window.addEventListener('resize', this.handleResize);
    this.emitState();
    this.renderer.render(this.state, this.particles, this.player, this.targets);
    this.startLoop();
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
  }

  handleResize() {
    this.renderer.resize();
  }

  start(levelIndex = 0) {
    this.audio.unlock();
    const level = this.config.levels[levelIndex] || this.config.levels[0];
    this.state.levelIndex = levelIndex;
    this.state.status = 'running';
    this.state.elapsed = 0;
    this.state.beat = 0;
    this.state.beatPhase = 0;
    this.state.beatPulse = 1;
    this.state.score = levelIndex === 0 ? 0 : this.state.score;
    this.state.health = this.state.maxHealth;
    this.state.combo = 0;
    if (levelIndex === 0) this.state.bestCombo = 0;
    this.state.targetsBroken = 0;
    this.state.targetGoal = level.targetGoal;
    this.state.lastJudgment = null;
    this.state.laneFlashes.fill(0);
    this.particles.clear();
    this.player.reset();
    this.targets.reset();
    this.targets.travelDuration = level.travelDuration;
    this.targets.spawnForBeat(0, level);
    this.audio.playBeat(true);
    this.emitState();
  }

  nextLevel() {
    const nextIndex = this.state.levelIndex + 1;
    if (nextIndex < this.config.levels.length) {
      this.start(nextIndex);
    } else {
      this.start(0);
    }
  }

  resume() {
    if (this.state.status !== 'paused') return;
    this.audio.unlock();
    this.state.status = 'running';
    this.lastTimestamp = performance.now();
    this.emitState();
  }

  pause() {
    if (this.state.status !== 'running') return;
    this.state.status = 'paused';
    this.emitState();
  }

  togglePause() {
    if (this.state.status === 'running') {
      this.pause();
    } else if (this.state.status === 'paused') {
      this.resume();
    }
  }

  evaluateBeatTiming() {
    const level = this.config.levels[this.state.levelIndex] || this.config.levels[0];
    const tightness = level.timingTightness || 1.0;
    const dist = Math.min(this.state.beatPhase, 1 - this.state.beatPhase);
    if (dist <= 0.14 * tightness) {
      this.state.combo += 1;
      this.state.bestCombo = Math.max(this.state.bestCombo, this.state.combo);
      return { label: 'PERFECT', color: '#00f5ff', points: 150, onBeat: true };
    }
    if (dist <= 0.26 * tightness) {
      this.state.combo += 1;
      this.state.bestCombo = Math.max(this.state.bestCombo, this.state.combo);
      return { label: 'GOOD', color: '#ffbe0b', points: 75, onBeat: false };
    }
    this.state.combo = 0;
    return { label: 'OFF BEAT', color: '#ff2bd6', points: 15, onBeat: false };
  }

  triggerLane(laneIndex) {
    if (this.state.status !== 'running') return;
    this.state.laneFlashes[laneIndex] = 1;
    this.player.setLane(laneIndex);
    this.audio.playLaneHit(laneIndex);

    const hitTarget = this.targets.findHitTarget(laneIndex);
    const { x, y } = this.renderer.getLaneCenter(laneIndex);

    if (hitTarget) {
      this.targets.removeTarget(hitTarget.id);
      if (hitTarget.type === 'hazard') {
        this.applyHazardHit(x, y);
        this.emitState();
        return;
      }
      this.state.targetsBroken += 1;
      const judgment = this.evaluateBeatTiming();
      const multiplier = hitTarget.type === 'heavy' ? 2 : 1;
      const points = judgment.points * multiplier;
      this.state.score += points;
      if (judgment.onBeat) {
        this.state.health = Math.min(this.state.maxHealth, this.state.health + 2);
      }
      this.state.lastJudgment = {
        ...judgment,
        label: hitTarget.type === 'heavy' ? `${judgment.label}!` : judgment.label,
        timer: 0.6,
      };
      this.particles.emit({
        x,
        y,
        color: hitTarget.color,
        count: judgment.onBeat ? 28 : 18,
        speedMin: 120,
        speedMax: 320,
      });
      this.checkLevelStatus();
    } else {
      const judgment = this.evaluateBeatTiming();
      const penalty = judgment.onBeat ? 0 : 25;
      this.state.score = Math.max(0, this.state.score - penalty);
      if (!judgment.onBeat) {
        this.state.health = Math.max(0, this.state.health - 5);
        this.state.combo = 0;
        this.state.lastJudgment = { label: 'MISS', color: '#ff3b5c', timer: 0.5 };
      } else {
        this.state.score += 20;
        this.state.lastJudgment = { ...judgment, timer: 0.45 };
      }
      this.particles.emit({
        x,
        y,
        color: this.config.colors.laneColors[laneIndex],
        count: 8,
      });
    }
    this.emitState();
  }

  movePlayerToClientX(clientX) {
    const geometry = this.renderer.getLaneGeometry();
    const normX = (clientX - geometry.left) / geometry.arenaWidth;
    this.player.setTargetNormX(normX);
  }

  nudgePlayer(direction) {
    this.player.nudge(direction * 0.25);
  }

  triggerAttack(optionalLaneIndex) {
    if (this.state.status !== 'running') return;

    const laneIndex =
      typeof optionalLaneIndex === 'number'
        ? optionalLaneIndex
        : Math.max(0, Math.min(this.config.lanes - 1, Math.floor(this.player.normX * this.config.lanes)));

    this.state.laneFlashes[laneIndex] = 1;
    const geometry = this.renderer.getLaneGeometry();
    const { x, y } = this.player.getWorldPosition(geometry);
    const color = this.config.colors.laneColors[laneIndex];

    const hitTarget = this.targets.findHitTarget(laneIndex);
    const judgment = this.evaluateBeatTiming();
    let { onBeat } = judgment;

    if (hitTarget) {
      this.targets.removeTarget(hitTarget.id);
      if (hitTarget.type === 'hazard') {
        this.applyHazardHit(x, y);
        this.player.triggerAttack({ color: '#ff3b5c', x, y, onBeat: false });
        this.emitState();
        return;
      }
      this.state.targetsBroken += 1;
      const multiplier = hitTarget.type === 'heavy' ? 2 : 1;
      this.state.score += judgment.points * multiplier;
      if (judgment.onBeat) {
        this.state.health = Math.min(this.state.maxHealth, this.state.health + 2);
      }
      this.state.lastJudgment = {
        ...judgment,
        label: onBeat ? 'BEAT BREAK!' : judgment.label,
        timer: 0.65,
      };
      onBeat = true;
      this.checkLevelStatus();
    } else {
      const penalty = onBeat ? 0 : 30;
      this.state.score = Math.max(0, this.state.score - penalty);
      if (!onBeat) {
        this.state.health = Math.max(0, this.state.health - 5);
        this.state.combo = 0;
        this.state.lastJudgment = { label: 'OFF BEAT', color: '#ff3b5c', timer: 0.5 };
      } else {
        this.state.score += 25;
        this.state.lastJudgment = { ...judgment, timer: 0.45 };
      }
    }

    this.player.triggerAttack({ color, x, y, onBeat });
    this.audio.playAttack(onBeat);
    this.particles.emit({
      x,
      y,
      color,
      count: onBeat ? 26 : 14,
      speedMin: 110,
      speedMax: 300,
    });
    this.emitState();
  }

  startLoop() {
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  tick(timestamp) {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), this.config.maxDeltaSeconds);

    this.update(dt);
    this.renderer.render(this.state, this.particles, this.player, this.targets);

    this.rafId = requestAnimationFrame(this.tick);
  }

  update(dt) {
    const activeLevel = this.config.levels[this.state.levelIndex] || this.config.levels[0];
    const secondsPerBeat = 60 / activeLevel.bpm;

    if (this.state.status === 'running') {
      this.state.elapsed += dt;
      const totalBeats = this.state.elapsed / secondsPerBeat;
      const currentBeat = Math.floor(totalBeats);
      this.state.beatPhase = totalBeats - currentBeat;

      if (currentBeat > this.state.beat) {
        this.state.beat = currentBeat;
        this.state.beatPulse = 1;
        this.targets.spawnForBeat(currentBeat, activeLevel);
        this.audio.playBeat(currentBeat % 4 === 0);
        this.emitState();
      }

      this.targets.update(dt, () => {
        this.state.combo = 0;
        this.state.score = Math.max(0, this.state.score - 50);
        this.state.health = Math.max(0, this.state.health - 15);
        this.state.lastJudgment = { label: 'MISS', color: '#ff3b5c', timer: 0.55 };
        this.checkLevelStatus();
        this.emitState();
      });

      // Check striker collision with incoming hazards at the receptor line
      const playerLane = Math.max(
        0,
        Math.min(this.config.lanes - 1, Math.floor(this.player.normX * this.config.lanes))
      );
      for (const t of this.targets.getTargets()) {
        if (t.type !== 'hazard' || t.collided) continue;
        if (t.lane === playerLane && t.progress >= 0.92 && t.progress <= 1.08) {
          t.collided = true;
          const pos = this.renderer.getLaneCenter(t.lane);
          this.applyHazardHit(pos.x, pos.y);
          this.emitState();
        }
      }
    } else if (this.state.status === 'idle') {
      // Gentle ambient pulse on title screen
      this.state.elapsed += dt * 0.5;
      this.state.beatPhase = (this.state.elapsed / secondsPerBeat) % 1;
    }

    // Decay visual pulses
    this.state.beatPulse = Math.max(0, this.state.beatPulse - dt * 3.4);
    if (this.state.lastJudgment) {
      this.state.lastJudgment.timer -= dt;
      if (this.state.lastJudgment.timer <= 0) {
        this.state.lastJudgment = null;
      }
    }
    for (let i = 0; i < this.state.laneFlashes.length; i++) {
      this.state.laneFlashes[i] = Math.max(0, this.state.laneFlashes[i] - dt * 4.5);
    }

    this.player.update(dt);
    this.particles.update(dt);
  }

  applyHazardHit(x, y) {
    this.state.combo = 0;
    this.state.score = Math.max(0, this.state.score - 80);
    this.state.health = Math.max(0, this.state.health - 20);
    this.state.lastJudgment = { label: 'HAZARD!', color: '#ff3b5c', timer: 0.65 };
    this.particles.emit({
      x,
      y,
      color: '#ff3b5c',
      count: 22,
      speedMin: 120,
      speedMax: 300,
    });
    this.checkLevelStatus();
  }

  checkLevelStatus() {
    if (this.state.status !== 'running') return;
    if (this.state.health <= 0) {
      this.state.status = 'gameover';
      this.emitState();
    } else if (this.state.targetsBroken >= this.state.targetGoal) {
      this.state.status = 'complete';
      this.emitState();
    }
  }

  emitState() {
    const level = this.config.levels[this.state.levelIndex] || this.config.levels[0];
    this.onStateChange?.({
      status: this.state.status,
      bpm: level.bpm,
      beat: this.state.beat,
      score: this.state.score,
      health: this.state.health,
      maxHealth: this.state.maxHealth,
      combo: this.state.combo,
      bestCombo: this.state.bestCombo,
      levelIndex: this.state.levelIndex,
      levelName: level.name,
      levelInstruction: level.instruction,
      hasNextLevel: this.state.levelIndex < this.config.levels.length - 1,
      targetsBroken: this.state.targetsBroken,
      targetGoal: this.state.targetGoal,
    });
  }
}
