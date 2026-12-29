/**
 * Player-controlled neon rhythm striker with movement animation and glowing attack effects.
 */
export class RhythmStriker {
  constructor(config) {
    this.config = config;
    this.normX = 0.5; // normalized position across the arena (0..1)
    this.targetNormX = 0.5;
    this.vx = 0;
    this.attackTimer = 0;
    this.attackDuration = 0.28;
    this.attackColor = config.colors.core;
    this.shockwaves = [];
  }

  reset() {
    this.normX = 0.5;
    this.targetNormX = 0.5;
    this.vx = 0;
    this.attackTimer = 0;
    this.shockwaves.length = 0;
  }

  setTargetNormX(value) {
    this.targetNormX = Math.max(0.06, Math.min(0.94, value));
  }

  nudge(delta) {
    this.setTargetNormX(this.targetNormX + delta);
  }

  setLane(laneIndex) {
    const laneNorm = (laneIndex + 0.5) / this.config.lanes;
    this.setTargetNormX(laneNorm);
  }

  triggerAttack({ color, x, y, onBeat = false }) {
    this.attackTimer = this.attackDuration;
    this.attackColor = color || this.config.colors.core;
    this.shockwaves.push({
      x,
      y,
      color: this.attackColor,
      progress: 0,
      speed: onBeat ? 3.2 : 3.8,
      maxRadius: onBeat ? 150 : 105,
      onBeat,
    });
  }

  update(dt) {
    // Smooth spring-like horizontal follow
    const prevX = this.normX;
    const followSpeed = Math.min(1, dt * 16);
    this.normX += (this.targetNormX - this.normX) * followSpeed;
    this.vx = dt > 0 ? (this.normX - prevX) / dt : 0;

    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const wave = this.shockwaves[i];
      wave.progress += dt * wave.speed;
      if (wave.progress >= 1) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  getWorldPosition(laneGeometry) {
    return {
      x: laneGeometry.left + laneGeometry.arenaWidth * this.normX,
      y: laneGeometry.receptorY,
    };
  }

  draw(ctx, laneGeometry, state) {
    const { x, y } = this.getWorldPosition(laneGeometry);
    const baseSize = Math.min(laneGeometry.laneWidth * 0.24, 28);
    const attackRatio = this.attackTimer / this.attackDuration;
    const bob = Math.sin(state.elapsed * 6.5) * 3.5;
    const pulseScale = 1 + state.beatPulse * 0.14 + attackRatio * 0.32;
    const tilt = Math.max(-0.28, Math.min(0.28, this.vx * 0.12));

    // Expanding glowing attack shockwaves
    ctx.save();
    for (const wave of this.shockwaves) {
      const alpha = 1 - wave.progress;
      const radius = 14 + wave.progress * wave.maxRadius;

      // Vertical neon strike beam
      if (wave.progress < 0.7) {
        const beamAlpha = (1 - wave.progress / 0.7) * (wave.onBeat ? 0.55 : 0.35);
        const beamWidth = (wave.onBeat ? 36 : 22) * (1 - wave.progress * 0.6);
        const beamGrad = ctx.createLinearGradient(wave.x, wave.y - 260, wave.x, wave.y + 10);
        beamGrad.addColorStop(0, 'rgba(0, 245, 255, 0)');
        beamGrad.addColorStop(1, wave.color);
        ctx.globalAlpha = beamAlpha;
        ctx.fillStyle = beamGrad;
        ctx.fillRect(wave.x - beamWidth / 2, wave.y - 260, beamWidth, 270);
      }

      // Expanding ring
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = wave.color;
      ctx.shadowColor = wave.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = (wave.onBeat ? 5 : 3) * alpha + 1;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Striker body
    ctx.save();
    ctx.translate(x, y + bob - attackRatio * 10);
    ctx.rotate(tilt);
    ctx.scale(pulseScale, pulseScale);

    // Outer ambient glow
    const glowColor = attackRatio > 0.1 ? this.attackColor : this.config.colors.core;
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, baseSize * 2.1);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    aura.addColorStop(0.4, glowColor);
    aura.addColorStop(1, 'rgba(0, 245, 255, 0)');
    ctx.globalAlpha = 0.38 + state.beatPulse * 0.25 + attackRatio * 0.45;
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, baseSize * 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Orbiting wing blades
    const orbit = state.elapsed * 2.8;
    ctx.strokeStyle = '#ff2bd6';
    ctx.shadowColor = '#ff2bd6';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const wx = side * (baseSize * 1.15 + Math.sin(orbit) * 3);
      ctx.beginPath();
      ctx.moveTo(wx, -baseSize * 0.35);
      ctx.lineTo(wx + side * 6, 0);
      ctx.lineTo(wx, baseSize * 0.35);
      ctx.stroke();
    }

    // Core diamond striker
    ctx.fillStyle = attackRatio > 0.25 ? '#ffffff' : glowColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 16 + attackRatio * 18;
    ctx.beginPath();
    ctx.moveTo(0, -baseSize * 1.05);
    ctx.lineTo(baseSize * 0.72, 0);
    ctx.lineTo(0, baseSize * 0.78);
    ctx.lineTo(-baseSize * 0.72, 0);
    ctx.closePath();
    ctx.fill();

    // Inner bright core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -baseSize * 0.48);
    ctx.lineTo(baseSize * 0.32, 0);
    ctx.lineTo(0, baseSize * 0.34);
    ctx.lineTo(-baseSize * 0.32, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
