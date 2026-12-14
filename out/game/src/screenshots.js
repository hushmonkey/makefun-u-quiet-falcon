// Screenshot staging for When the Mountain Calls
// ?shot=start|play|end|victory (with &seed=N) stages that scene for screenshots.
import { generateWorld, getCurrentRegion, changeRegion, TERRAIN } from './world.js';
import { tryMove, addMessage } from './player.js';
import { createInput } from './input.js';

const START_TURNS = 0;
const PLAY_TURNS = 30;
const END_TURNS = 60;
const VICTORY_TURNS = 10;

function simulateAutoplay(world, turns) {
  const region = getCurrentRegion(world);
  const player = region.player;
  if (!player) return;
  
  const directions = [
    { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 0, dy: -1 },
    { dx: 1, dy: 1 }, { dx: -1, dy: 1 }, { dx: -1, dy: -1 }, { dx: 1, dy: -1 }
  ];
  
  for (let t = 0; t < turns && !world.gameOver; t++) {
    // Find best move: toward unexplored, items, or doors
    let bestMove = null;
    let bestScore = -Infinity;
    
    for (const dir of directions) {
      const nx = player.x + dir.dx;
      const ny = player.y + dir.dy;
      
      if (nx < 0 || nx >= region.map[0].length || ny < 0 || ny >= region.map.length) continue;
      const tile = region.map[ny][nx];
      if (tile === TERRAIN.WALL) continue;
      
      let score = 0;
      
      // Prefer unexplored
      if (!region.explored.has(`${nx},${ny}`)) score += 10;
      
      // Prefer features
      const feature = region.features.find(f => f.x === nx && f.y === ny);
      if (feature) {
        if (feature.type === 'gear') score += 50;
        else if (feature.type === 'clue') score += 40;
        else if (feature.type === 'relic' || feature.type === 'curse' || feature.type === 'beast') score += 60;
        else if (feature.type === 'enemy') score += 20;
      }
      
      // Prefer doors
      if (tile === TERRAIN.DOOR) score += 30;
      
      // Prefer changed terrain (shows the mutation mechanic)
      if (tile === TERRAIN.CHANGED) score += 15;
      
      if (score > bestScore) {
        bestScore = score;
        bestMove = dir;
      }
    }
    
    if (bestMove) {
      const result = tryMove(world, bestMove.dx, bestMove.dy);
      if (result.event === 'door') {
        changeRegion(world, result.targetRegion);
      }
    }
    
    world.turn++;
  }
}

export function stageShot(name, world, renderer) {
  // Reset world to fresh state for consistent screenshots
  const freshWorld = generateWorld(world.seed);
  Object.assign(world, freshWorld);
  
  const region = getCurrentRegion(world);
  
  if (name === 'start' || !name) {
    // Starting region, no turns
    return { region, world };
  }
  
  if (name === 'play') {
    // Mid-game: explore a few regions
    simulateAutoplay(world, PLAY_TURNS);
    return { region: getCurrentRegion(world), world };
  }
  
  if (name === 'end') {
    // Late game: more exploration, possibly changed regions
    simulateAutoplay(world, END_TURNS);
    return { region: getCurrentRegion(world), world };
  }
  
  if (name === 'victory') {
    // Victory screen: simulate to completion
    simulateAutoplay(world, VICTORY_TURNS + 100);
    // Force victory if not achieved
    if (!world.victory) {
      world.victory = true;
      world.gameOver = true;
      world.quest.complete = true;
    }
    return { region: getCurrentRegion(world), world };
  }
  
  return { region, world };
}