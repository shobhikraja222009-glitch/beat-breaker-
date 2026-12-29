/**
 * Spawns, updates, and renders incoming neon target objects along the arena lanes.
 */
export class TargetManager {
  constructor(config) {
    this.config = config;
    this.targets = [];
    this.nextId = 1;
    this.travelDuration = 2.0; // seconds from horizon to receptor line
  }

  reset() {
    this.targets.length = 0;
    this.nextId = 1;
  }

  spawn(laneIndex, type = 'pulse') {
    const color =
      type === 'hazard'
        ? '#ff3b5c'
        : this.config.colors.laneColors[laneIndex % this.config.lanes];
    this.targets.push({
      id: this.nextId++,
      lane: laneIndex,
      type,
      color,
      progress: 0, // 0 = horizon, 1 = receptor line, >1 = past receptor
      spin: Math.random() * Math.PI * 2,
      spinSpeed: type === 'heavy' ? 2.4 : type === 'hazard' ? 5.2 : 3.6,
      radiusScale: type === 'heavy' ? 1.18 : 1.0,
      collided: false,
    });
  }

  spawnForBeat(beatNumber, level = {}) {
    // Level 3 beat variations: sweep patterns and faster bursts
    if (level.beatVariation) {
      const pattern = Math.floor(beatNumber / 4) % 3;
      const step = beatNumber % 4;
      let lane;
      if (pattern === 0) {
        // Left-to-right sweep
        lane = step;
      } else if (pattern === 1) {
        // Right-to-left sweep
        lane = this.config.lanes - 1 - step;
      } else {
        // Alternating outer/inner burst
        lane = step % 2 === 0 ? 0 : 2;
      }

      const isHeavy = beatNumber > 0 && beatNumber % 4 === 0;
      this.spawn(lane, isHeavy ? 'heavy' : 'pulse');

      if (pattern === 2) {
        this.spawn(lane + 1, 'pulse');
      } else if (beatNumber % 2 === 1) {
        this.spawn((lane + 2) % this.config.lanes, 'pulse');
      }

      if (level.hazards && beatNumber > 1 && beatNumber % 3 === 0) {
        this.spawn((lane + 1) % this.config.lanes, 'hazard');
      }
      return;
    }

    const lane = Math.floor(Math.random() * this.config.lanes);
    const isHeavy = beatNumber > 0 && beatNumber % 4 === 0;
    this.spawn(lane, isHeavy ? 'heavy' : 'pulse');

    // Competing dual-lane beat sequences in Level 2
    if (level.competingBeats && beatNumber > 0 && beatNumber % 2 === 0) {
      const otherLane = (lane + 1 + (beatNumber % 2)) % this.config.lanes;
      this.spawn(otherLane, 'pulse');
    } else if (beatNumber >= 8 && beatNumber % 8 === 0) {
      const otherLane = (lane + 2) % this.config.lanes;
      this.spawn(otherLane, 'pulse');
    }

    // Hazard spike patterns in Level 2
    if (level.hazards && beatNumber > 1 && beatNumber % 3 === 0) {
      const hazardLane = (lane + 2) % this.config.lanes;
      this.spawn(hazardLane, 'hazard');
    }
  }

  update(dt, onMiss) {
    const deltaProgress = dt / this.travelDuration;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      t.progress += deltaProgress;
      t.spin += t.spinSpeed * dt;

      // Mark missed once non-hazard targets cross past the hit window
      if (t.type !== 'hazard' && !t.missed && t.progress > 1.18) {
        t.missed = true;
        onMiss?.(t);
      }

      // Despawn once well past the receptor line
      if (t.progress > 1.28) {
        this.targets.splice(i, 1);
      }
    }
  }

  findHitTarget(laneIndex, minProgress = 0.72, maxProgress = 1.18) {
    let best = null;
    let bestDist = Infinity;
    for (const t of this.targets) {
      if (t.lane !== laneIndex || t.missed) continue;
      if (t.progress < minProgress || t.progress > maxProgress) continue;
      const dist = Math.abs(1.0 - t.progress);
      if (dist < bestDist) {
        bestDist = dist;
        best = t;
      }
    }
    return best;
  }

  getTargets() {
    return this.targets;
  }

  removeTarget(id) {
    const idx = this.targets.findIndex((t) => t.id === id);
    if (idx !== -1) {
      return this.targets.splice(idx, 1)[0];
    }
    return null;
  }

  draw(ctx, laneGeometry, state) {
    if (this.targets.length === 0) return;

    const { left, laneWidth, receptorY } = laneGeometry;
    const horizonY = state.viewportHeight ? state.viewportHeight * 0.28 : receptorY * 0.34;
    const travelDist = receptorY - horizonY;
    const baseRadius = Math.min(laneWidth * 0.22, 26);

    ctx.save();
    for (const t of this.targets) {
      // Ease slightly for perspective depth feel
      const eased = Math.pow(Math.max(0, t.progress), 1.35);
      const y = horizonY + eased * travelDist;
      const x = left + laneWidth * (t.lane + 0.5);
      const scale = (0.35 + eased * 0.72) * t.radiusScale;
      const r = baseRadius * scale;
      const alpha = t.progress > 1.05
        ? Math.max(0, 1 - (t.progress - 1.05) / 0.23)
        : Math.min(1, 0.25 + t.progress * 1.4);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);

      // Vertical glow trail
      const trailGrad = ctx.createLinearGradient(0, -r * 2.8, 0, 0);
      trailGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      trailGrad.addColorStop(1, t.color);
      ctx.fillStyle = trailGrad;
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillRect(-r * 0.35, -r * 2.8, r * 0.7, r * 2.8);
      ctx.globalAlpha = alpha;

      // Rotating neon shape
      ctx.rotate(t.spin);
      ctx.strokeStyle = t.color;
      ctx.fillStyle = t.color;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 14 + state.beatPulse * 8;
      ctx.lineWidth = Math.max(2, 3 * scale);

      if (t.type === 'hazard') {
        // Spiked red warning triangle
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const angle = (Math.PI * 2 * i) / 3 - Math.PI / 2;
          const px = Math.cos(angle) * r * 1.1;
          const py = Math.sin(angle) * r * 1.1;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.42;
        ctx.fill();
        ctx.globalAlpha = alpha;
      } else if (t.type === 'heavy') {
        // Hexagon core
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.32;
        ctx.fill();
        ctx.globalAlpha = alpha;
      } else {
        // Diamond pulse target
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.85, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.85, 0);
        ctx.closePath();
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.28;
        ctx.fill();
        ctx.globalAlpha = alpha;
      }

      // Bright inner dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, r * 0.26), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }
}
