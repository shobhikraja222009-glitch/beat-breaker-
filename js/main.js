import { CONFIG } from './core/config.js';
import { AudioEngine } from './core/audio.js';
import { InputHandler } from './core/input.js';
import { GameEngine } from './core/engine.js';
import { ArenaRenderer } from './arena/renderer.js';

const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const hudBpm = document.getElementById('hud-bpm');
const hudBeat = document.getElementById('hud-beat');
const hudCombo = document.getElementById('hud-combo');
const hudScore = document.getElementById('hud-score');
const hudHp = document.getElementById('hud-hp');
const hudHpFill = document.getElementById('hud-hp-fill');
const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');

const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnRestart = document.getElementById('btn-restart');

const renderer = new ArenaRenderer(canvas, CONFIG);
const audio = new AudioEngine();

const engine = new GameEngine({
  config: CONFIG,
  renderer,
  audio,
  onStateChange(snapshot) {
    hudBpm.textContent = String(snapshot.bpm);
    hudBeat.textContent = String(snapshot.beat);
    hudCombo.textContent = `${snapshot.combo}x`;
    hudScore.textContent = String(snapshot.score).padStart(6, '0');
    const hpPct = Math.max(0, Math.min(100, (snapshot.health / snapshot.maxHealth) * 100));
    hudHp.textContent = String(Math.round(snapshot.health));
    hudHpFill.style.width = `${hpPct}%`;
    hudHpFill.classList.toggle('low', hpPct <= 30);

    const isIdle = snapshot.status === 'idle';
    const isPaused = snapshot.status === 'paused';

    hud.classList.toggle('hidden', isIdle);
    overlayStart.classList.toggle('hidden', !isIdle);
    overlayPause.classList.toggle('hidden', !isPaused);
  },
});

const input = new InputHandler({
  canvas,
  laneKeys: CONFIG.laneKeys,
  onLanePress: (laneIndex) => engine.triggerLane(laneIndex),
  onPauseToggle: () => engine.togglePause(),
  onAttack: (laneIndex) => engine.triggerAttack(laneIndex),
  onPointerMove: (clientX) => engine.movePlayerToClientX(clientX),
  onMove: (direction) => engine.nudgePlayer(direction),
});

btnStart.addEventListener('click', () => engine.start());
btnPause.addEventListener('click', () => engine.togglePause());
btnResume.addEventListener('click', () => engine.resume());
btnRestart.addEventListener('click', () => engine.start());

input.attach();
engine.init();
