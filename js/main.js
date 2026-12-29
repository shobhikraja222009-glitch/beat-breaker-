import { CONFIG } from './core/config.js';
import { AudioEngine } from './core/audio.js';
import { InputHandler } from './core/input.js';
import { GameEngine } from './core/engine.js';
import { ArenaRenderer } from './arena/renderer.js';

const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const hudBpm = document.getElementById('hud-bpm');
const hudLevel = document.getElementById('hud-level');
const hudProgress = document.getElementById('hud-progress');
const hudCombo = document.getElementById('hud-combo');
const hudScore = document.getElementById('hud-score');
const hudHp = document.getElementById('hud-hp');
const hudHpFill = document.getElementById('hud-hp-fill');
const instructionBanner = document.getElementById('instruction-banner');
const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');
const overlayComplete = document.getElementById('overlay-complete');
const overlayGameover = document.getElementById('overlay-gameover');
const completeScore = document.getElementById('complete-score');
const completeCombo = document.getElementById('complete-combo');
const gameoverScore = document.getElementById('gameover-score');
const gameoverCombo = document.getElementById('gameover-combo');

const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnRestart = document.getElementById('btn-restart');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnNextLevel = document.getElementById('btn-next-level');
const btnRetry = document.getElementById('btn-retry');

const renderer = new ArenaRenderer(canvas, CONFIG);
const audio = new AudioEngine();

const engine = new GameEngine({
  config: CONFIG,
  renderer,
  audio,
  onStateChange(snapshot) {
    hudBpm.textContent = String(snapshot.bpm);
    hudLevel.textContent = snapshot.levelName;
    hudProgress.textContent = `${snapshot.targetsBroken}/${snapshot.targetGoal}`;
    hudCombo.textContent = `${snapshot.combo}x`;
    hudScore.textContent = String(snapshot.score).padStart(6, '0');
    instructionBanner.textContent = snapshot.levelInstruction;
    const hpPct = Math.max(0, Math.min(100, (snapshot.health / snapshot.maxHealth) * 100));
    hudHp.textContent = String(Math.round(snapshot.health));
    hudHpFill.style.width = `${hpPct}%`;
    hudHpFill.classList.toggle('low', hpPct <= 30);

    const isIdle = snapshot.status === 'idle';
    const isPaused = snapshot.status === 'paused';
    const isComplete = snapshot.status === 'complete';
    const isGameover = snapshot.status === 'gameover';

    hud.classList.toggle('hidden', isIdle);
    instructionBanner.classList.toggle('hidden', snapshot.status !== 'running');
    overlayStart.classList.toggle('hidden', !isIdle);
    overlayPause.classList.toggle('hidden', !isPaused);
    overlayComplete.classList.toggle('hidden', !isComplete);
    overlayGameover.classList.toggle('hidden', !isGameover);

    if (isComplete) {
      completeScore.textContent = String(snapshot.score).padStart(6, '0');
      completeCombo.textContent = `${snapshot.bestCombo}x`;
      btnNextLevel.style.display = snapshot.hasNextLevel ? 'inline-block' : 'none';
    }
    if (isGameover) {
      gameoverScore.textContent = String(snapshot.score).padStart(6, '0');
      gameoverCombo.textContent = `${snapshot.bestCombo}x`;
    }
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

btnStart.addEventListener('click', () => engine.start(0));
document.getElementById('btn-lvl-0')?.addEventListener('click', () => engine.start(0));
document.getElementById('btn-lvl-1')?.addEventListener('click', () => engine.start(1));
document.getElementById('btn-lvl-2')?.addEventListener('click', () => engine.start(2));
document.getElementById('btn-lvl-3')?.addEventListener('click', () => engine.start(3));
btnPause.addEventListener('click', () => engine.togglePause());
btnResume.addEventListener('click', () => engine.resume());
btnRestart.addEventListener('click', () => engine.start());
btnPlayAgain.addEventListener('click', () => engine.start(0));
btnNextLevel.addEventListener('click', () => engine.nextLevel());
btnRetry.addEventListener('click', () => engine.start(engine.state.levelIndex));

input.attach();
engine.init();
