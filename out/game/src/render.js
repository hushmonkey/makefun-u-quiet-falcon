// ASCII rendering to canvas
import { REGION_W, REGION_H, TERRAIN } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let fontSize = 14;
  let charWidth = 0;
  let charHeight = 0;
  let cols = 0;
  let rows = 0;
  
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    // Calculate font size to fit region with some padding
    const maxFontByWidth = Math.floor(canvas.width / (REGION_W + 4));
    const maxFontByHeight = Math.floor((canvas.height - 100) / (REGION_H + 2));
    fontSize = Math.max(8, Math.min(20, maxFontByWidth, maxFontByHeight));
    
    ctx.font = `${fontSize}px monospace`;
    ctx.textBaseline = 'top';
    
    // Measure character dimensions
    const metrics = ctx.measureText('█');
    charWidth = Math.ceil(metrics.width);
    charHeight = fontSize + 2;
    
    cols = Math.floor(canvas.width / charWidth);
    rows = Math.floor(canvas.height / charHeight);
  }
  
  function drawTile(ch, x, y, color = '#ccc') {
    ctx.fillStyle = color;
    ctx.fillText(ch, x * charWidth, y * charHeight);
  }
  
  function getTerrainColor(tile) {
    switch (tile) {
      case TERRAIN.WALL: return '#555';
      case TERRAIN.FLOOR: return '#888';
      case TERRAIN.DOOR: return '#ffaa00';
      case TERRAIN.CHANGED: return '#00ff88';
      case TERRAIN.PLAYER: return '#ffffff';
      case TERRAIN.ENEMY: return '#ff4444';
      case TERRAIN.ITEM: return '#ffff00';
      case TERRAIN.RELIC: return '#00ffff';
      case TERRAIN.CURSE: return '#ff00ff';
      case TERRAIN.BEAST: return '#ff8800';
      case TERRAIN.CLUE: return '#88ffff';
      default: return '#ccc';
    }
  }
  
  function getFeatureColor(feature) {
    switch (feature.type) {
      case 'enemy': return '#ff4444';
      case 'beast': return '#ff8800';
      case 'gear': return '#ffff00';
      case 'clue': return '#88ffff';
      case 'relic': return '#00ffff';
      case 'curse': return '#ff00ff';
      default: return '#ffffff';
    }
  }
  
  return {
    resize,
    clear() {
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    },
    drawRegion(region, world) {
      const map = region.map;
      const player = region.player;
      const features = region.features;
      
      // Draw map
      for (let y = 0; y < REGION_H; y++) {
        for (let x = 0; x < REGION_W; x++) {
          const tile = map[y][x];
          if (tile !== TERRAIN.WALL || region.explored.has(`${x},${y}`)) {
            const ch = tile === TERRAIN.WALL && !region.explored.has(`${x},${y}`) ? ' ' : tile;
            const color = getTerrainColor(ch);
            drawTile(ch, x, y, color);
          }
        }
      }
      
      // Draw features
      for (const feature of features) {
        if (region.explored.has(`${feature.x},${feature.y}`) || 
            (player && Math.abs(player.x - feature.x) < 8 && Math.abs(player.y - feature.y) < 6)) {
          const ch = feature.type === 'enemy' ? TERRAIN.ENEMY :
                     feature.type === 'beast' ? TERRAIN.BEAST :
                     feature.type === 'gear' ? TERRAIN.ITEM :
                     feature.type === 'clue' ? TERRAIN.CLUE :
                     feature.type === 'relic' ? TERRAIN.RELIC :
                     feature.type === 'curse' ? TERRAIN.CURSE : '?';
          drawTile(ch, feature.x, feature.y, getFeatureColor(feature));
        }
      }
      
      // Draw player
      if (player) {
        drawTile(TERRAIN.PLAYER, player.x, player.y, '#ffffff');
      }
      
      // Draw explored fog
      for (let y = 0; y < REGION_H; y++) {
        for (let x = 0; x < REGION_W; x++) {
          if (!region.explored.has(`${x},${y}`)) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(x * charWidth, y * charHeight, charWidth, charHeight);
          }
        }
      }
    },
    drawUI(world) {
      const ui = document.getElementById('ui');
      if (!ui) return;
      
      const region = world.regions[world.currentRegion];
      const player = region.player;
      
      document.getElementById('ui-seed').textContent = `Seed: ${world.seed}  |  Region: ${world.currentRegion + 1}/9 (${region.type})`;
      document.getElementById('ui-region').textContent = `Position: ${player ? `${player.x},${player.y}` : '—'}  |  HP: ${player ? player.hp : 0}/${player ? player.maxHp : 0}`;
      
      const questNames = { relic: 'Recover the Relic', curse: 'Break the Curse', beast: 'Drive Out the Beast' };
      document.getElementById('ui-quest').textContent = `Quest: ${questNames[world.quest.type]}  ${world.quest.complete ? '✓ COMPLETE' : ''}`;
      
      const clue = world.regions[world.clueRegion]?.features?.find(f => f.type === 'clue');
      document.getElementById('ui-clue').textContent = clue ? `Clue: ${clue.text}` : 'Clue: Search the early regions...';
      
      const gearText = world.gear.length > 0 ? world.gear.map(g => `${g.name} (${g.type})`).join(', ') : 'None';
      document.getElementById('ui-gear').textContent = `Gear: ${gearText}`;
      
      document.getElementById('ui-message').textContent = world.messageLog[0] || '';
    },
    drawGameOver(victory, message) {
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      ctx.fillStyle = victory ? '#00ff88' : '#ff4444';
      ctx.font = `${Math.max(24, fontSize * 2)}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(victory ? 'VICTORY' : 'DEFEAT', canvas.width / 2, canvas.height / 2 - 40);
      
      ctx.fillStyle = '#ccc';
      ctx.font = `${fontSize}px monospace`;
      ctx.fillText(message, canvas.width / 2, canvas.height / 2 + 10);
      ctx.fillText('Press R to restart', canvas.width / 2, canvas.height / 2 + 40);
      ctx.textAlign = 'start';
    }
  };
}