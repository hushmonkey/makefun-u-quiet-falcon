// Boot and main loop for When the Mountain Calls
// ?seed=N fixes the world. ?shot=start|play|end|victory (with &seed=N) stages that scene for screenshots.
import { createRNG } from './rng.js';
import { generateWorld, getCurrentRegion, changeRegion, TERRAIN } from './world.js';
import { tryMove, addMessage } from './player.js';
import { createInput, ACTION_WAIT, ACTION_RESTART } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './screenshots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = generateWorld(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world, renderer);
  let painted = 0;
  function paint() {
    renderer.clear();
    renderer.drawRegion(scene.region, world);
    renderer.drawUI(world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let last = performance.now();
  let accumulator = 0;
  let waitingForInput = true;
  
  function announce(message) {
    status.textContent = message;
    addMessage(world, message);
  }
  
  function handleTurn() {
    if (world.gameOver) return;
    
    const move = input.takeMove();
    const actions = input.takeActions();
    
    if (actions & ACTION_RESTART) {
      location.reload();
      return;
    }
    
    if (move) {
      const result = tryMove(world, move.dx, move.dy);
      world.turn++;
      
      if (result.event === 'door') {
        changeRegion(world, result.targetRegion);
        announce(`You pass through to the ${world.regions[result.targetRegion].type}.`);
      } else if (result.event === 'gear') {
        announce(`Acquired ${result.gear.name}!`);
      } else if (result.event === 'clue') {
        announce(`Clue found: ${result.text}`);
      } else if (result.event === 'relic') {
        // handled in tryMove
      } else if (result.event === 'curse') {
        // handled in tryMove
      } else if (result.event === 'beast' || result.event === 'victory') {
        // handled in tryMove
      } else if (result.event === 'combat') {
        if (world.gameOver) {
          announce('You have fallen. The mountain claims another.');
        }
      } else if (result.moved) {
        // Normal movement
        const region = getCurrentRegion(world);
        const feature = region.features.find(f => f.x === region.player.x && f.y === region.player.y);
        if (feature && feature.type === 'clue') {
          announce(`Clue: ${feature.text}`);
        }
      }
      
      waitingForInput = false;
    } else if (actions & ACTION_WAIT) {
      world.turn++;
      waitingForInput = false;
    }
    
    // Check win condition
    if (world.victory && !world.gameOver) {
      world.gameOver = true;
      announce('The mountain\'s call is answered. You emerge victorious!');
    }
  }
  
  function frame(now) {
    requestAnimationFrame(frame);
    
    if (!world.gameOver) {
      accumulator += Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      
      // Turn-based: wait for input
      if (waitingForInput) {
        handleTurn();
      }
    }
    
    renderer.clear();
    const region = getCurrentRegion(world);
    renderer.drawRegion(region, world);
    renderer.drawUI(world);
    
    if (world.gameOver) {
      renderer.drawGameOver(world.victory, world.victory ? 'The mountain\'s call is answered.' : 'You have fallen. The mountain claims another.');
    }
  }
  
  announce('The mountain calls. Nine regions lie ahead. Use arrow keys to move. Space to wait. R to restart.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();