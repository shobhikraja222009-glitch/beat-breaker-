/**
 * Renders the responsive neon rhythm arena on HTML5 Canvas.
 */
export class ArenaRenderer {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.config = config;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, this.config.maxDpr);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  getLaneGeometry() {
    const arenaWidth = Math.min(this.width * 0.86, 680);
    const laneWidth = arenaWidth / this.config.lanes;
    const left = (this.width - arenaWidth) / 2;
    const receptorY = this.height * 0.82;
    return { arenaWidth, laneWidth, left, receptorY };
  }

  getLaneCenter(laneIndex) {
    const { left, laneWidth, receptorY } = this.getLaneGeometry();
    return {
      x: left + laneWidth * (laneIndex + 0.5),
      y: receptorY,
    };
  }

  render(state, particles, player, targets) {
    const ctx = this.ctx;
    const { width, height } = this;
    const cx = width / 2;
    const cy = height / 2;
    const pulse = state.beatPulse;
    const laneGeometry = this.getLaneGeometry();
    const renderState = { ...state, viewportHeight: height };

    // Background radial glow
    const bg = ctx.createRadialGradient(
      cx,
      cy * 0.85,
      20,
      cx,
      cy,
      Math.max(width, height) * 0.72
    );
    bg.addColorStop(0, this.config.colors.backgroundInner);
    bg.addColorStop(1, this.config.colors.backgroundOuter);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    this.drawPerspectiveGrid(ctx, state, pulse);
    this.drawPulseRings(ctx, cx, cy, pulse, state.beatPhase);
    this.drawLanes(ctx, state, pulse);
    if (targets) {
      targets.draw(ctx, laneGeometry, renderState);
    }
    if (player) {
      player.draw(ctx, laneGeometry, state);
    }
    this.drawCenterCore(ctx, cx, cy * 0.48, pulse);
    this.drawBeatIndicator(ctx, laneGeometry, state);
    particles.draw(ctx);
  }

  drawBeatIndicator(ctx, laneGeometry, state) {
    if (state.status === 'idle') return;
    const cx = laneGeometry.left + laneGeometry.arenaWidth / 2;
    const y = this.height * 0.14;
    const barWidth = Math.min(laneGeometry.arenaWidth * 0.62, 340);
    const barHeight = 6;
    const half = barWidth / 2;

    // Distance to center target (converging from both sides)
    const offset = (1 - state.beatPhase) * half;

    ctx.save();
    // Base track
    ctx.fillStyle = 'rgba(238, 246, 255, 0.12)';
    ctx.fillRect(cx - half, y - barHeight / 2, barWidth, barHeight);

    // Sweet-spot zone
    const sweetW = barWidth * 0.14;
    ctx.fillStyle = 'rgba(0, 245, 255, 0.25)';
    ctx.fillRect(cx - sweetW / 2, y - barHeight / 2 - 2, sweetW, barHeight + 4);

    // Center diamond marker
    ctx.strokeStyle = state.beatPulse > 0.35 ? '#00f5ff' : 'rgba(238, 246, 255, 0.75)';
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 10 + state.beatPulse * 14;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, y - 12);
    ctx.lineTo(cx + 8, y);
    ctx.lineTo(cx, y + 12);
    ctx.lineTo(cx - 8, y);
    ctx.closePath();
    ctx.stroke();

    // Converging beat ticks
    const tickColor = '#ff2bd6';
    ctx.fillStyle = tickColor;
    ctx.shadowColor = tickColor;
    ctx.shadowBlur = 10;
    ctx.fillRect(cx - offset - 3, y - 9, 6, 18);
    ctx.fillRect(cx + offset - 3, y - 9, 6, 18);

    // Timing judgment popup
    if (state.lastJudgment) {
      const { label, color, timer } = state.lastJudgment;
      const alpha = Math.min(1, timer * 2.2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, y + 30);

      if (state.combo > 1) {
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = '#eef6ff';
        ctx.fillText(`${state.combo}x COMBO`, cx, y + 48);
      }
    }

    ctx.restore();
  }

  drawPerspectiveGrid(ctx, state, pulse) {
    const { width, height } = this;
    const horizonY = height * 0.28;
    const scroll = (state.elapsed * 0.65) % 1;

    ctx.save();
    ctx.strokeStyle = this.config.colors.grid;
    ctx.lineWidth = 1;

    // Vertical perspective lines
    const vCount = 12;
    for (let i = -vCount; i <= vCount; i++) {
      const topX = width / 2 + i * (width / 26);
      const bottomX = width / 2 + i * (width / 8);
      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(bottomX, height);
      ctx.stroke();
    }

    // Horizontal scrolling lines
    const hCount = 10;
    for (let i = 0; i < hCount; i++) {
      const t = (i + scroll) / hCount;
      const y = horizonY + Math.pow(t, 1.8) * (height - horizonY);
      ctx.globalAlpha = 0.2 + t * (0.45 + pulse * 0.25);
      ctx.strokeStyle = i % 2 === 0 ? this.config.colors.grid : this.config.colors.gridAccent;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPulseRings(ctx, cx, cy, pulse, beatPhase) {
    const baseRadius = Math.min(this.width, this.height) * 0.22;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const phase = (beatPhase + i / 3) % 1;
      const radius = baseRadius * (0.6 + phase * 1.45);
      const alpha = (1 - phase) * (0.28 + pulse * 0.22);
      ctx.strokeStyle = i % 2 === 0 ? this.config.colors.core : this.config.colors.ring;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2 + pulse * 2;
      ctx.beginPath();
      ctx.arc(cx, cy * 0.56, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCenterCore(ctx, cx, cy, pulse) {
    const r = Math.min(this.width, this.height) * (0.045 + pulse * 0.018);
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.4);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, this.config.colors.core);
    grad.addColorStop(1, 'rgba(0, 245, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawLanes(ctx, state, pulse) {
    const { left, laneWidth, arenaWidth, receptorY } = this.getLaneGeometry();
    const topY = this.height * 0.28;
    const receptorRadius = Math.min(laneWidth * 0.28, 34);

    ctx.save();
    // Subtle lane backdrop
    ctx.fillStyle = 'rgba(5, 8, 22, 0.55)';
    ctx.fillRect(left, topY, arenaWidth, this.height - topY);

    // Hit line
    ctx.strokeStyle = 'rgba(238, 246, 255, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, receptorY);
    ctx.lineTo(left + arenaWidth, receptorY);
    ctx.stroke();

    for (let i = 0; i < this.config.lanes; i++) {
      const x = left + i * laneWidth;
      const cx = x + laneWidth / 2;
      const color = this.config.colors.laneColors[i];
      const flash = state.laneFlashes[i];

      // Lane flash column
      if (flash > 0.01) {
        const laneGrad = ctx.createLinearGradient(cx, topY, cx, this.height);
        laneGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        laneGrad.addColorStop(1, color);
        ctx.globalAlpha = flash * 0.35;
        ctx.fillStyle = laneGrad;
        ctx.fillRect(x + 2, topY, laneWidth - 4, this.height - topY);
        ctx.globalAlpha = 1;
      }

      // Lane divider
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, this.height);
      ctx.stroke();

      // Receptor ring
      const r = receptorRadius * (1 + flash * 0.22 + pulse * 0.06);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10 + flash * 18;
      ctx.lineWidth = 3 + flash * 2;
      ctx.beginPath();
      ctx.arc(cx, receptorY, r, 0, Math.PI * 2);
      ctx.stroke();

      if (flash > 0.05) {
        ctx.globalAlpha = flash * 0.45;
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();

      // Key label
      ctx.fillStyle = 'rgba(238, 246, 255, 0.85)';
      ctx.font = `700 ${Math.round(Math.max(12, receptorRadius * 0.55))}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.config.laneLabels[i], cx, receptorY);
    }

    // Right outer divider
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + arenaWidth, topY);
    ctx.lineTo(left + arenaWidth, this.height);
    ctx.stroke();

    ctx.restore();
  }
}
