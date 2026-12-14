// Player entity and actions
import { TERRAIN } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y,
    hp: 10,
    maxHp: 10,
    gear: [],
    hasRelic: false,
    curseBroken: false,
    beastSlain: false
  };
}

export function canMove(world, region, x, y) {
  if (x < 0 || x >= region.map[0].length || y < 0 || y >= region.map.length) return false;
  const tile = region.map[y][x];
  return tile === TERRAIN.FLOOR || tile === TERRAIN.DOOR || tile === TERRAIN.CHANGED || 
         tile === TERRAIN.CLUE || tile === TERRAIN.RELIC || tile === TERRAIN.CURSE || 
         tile === TERRAIN.BEAST || tile === TERRAIN.ITEM;
}

export function tryMove(world, dx, dy) {
  const region = world.regions[world.currentRegion];
  const player = region.player;
  if (!player) return { moved: false, event: null };
  
  const newX = player.x + dx;
  const newY = player.y + dy;
  
  if (!canMove(world, region, newX, newY)) {
    // Check for door
    const tile = region.map[newY]?.[newX];
    if (tile === TERRAIN.DOOR) {
      // Find which region this door leads to
      const door = region.doors?.find(d => d.x === newX && d.y === newY);
      if (door) {
        return { moved: false, event: 'door', targetRegion: door.to };
      }
    }
    return { moved: false, event: 'blocked' };
  }
  
  // Check for features at new position
  const feature = region.features.find(f => f.x === newX && f.y === newY);
  if (feature) {
    return handleFeature(world, region, feature, newX, newY);
  }
  
  // Move player
  player.x = newX;
  player.y = newY;
  region.explored.add(`${newX},${newY}`);
  
  return { moved: true, event: null };
}

function handleFeature(world, region, feature, x, y) {
  const player = region.player;
  
  switch (feature.type) {
    case 'gear':
      world.gear.push(feature.gear);
      world.messageLog.unshift(`Found: ${feature.gear.name} — ${feature.gear.desc}`);
      region.features = region.features.filter(f => f !== feature);
      player.x = x;
      player.y = y;
      return { moved: true, event: 'gear', gear: feature.gear };
      
    case 'clue':
      world.messageLog.unshift(`Clue: ${feature.text}`);
      region.features = region.features.filter(f => f !== feature);
      player.x = x;
      player.y = y;
      return { moved: true, event: 'clue', text: feature.text };
      
    case 'relic':
      if (hasGear(world, 'Hammer') || hasGear(world, 'Lens')) {
        world.quest.complete = true;
        player.hasRelic = true;
        world.messageLog.unshift('You claim the ancient relic! The mountain trembles...');
        world.victory = true;
        world.gameOver = true;
      } else {
        world.messageLog.unshift('The relic is sealed. You need the right tool...');
      }
      player.x = x;
      player.y = y;
      return { moved: true, event: 'relic' };
      
    case 'curse':
      if (hasGear(world, 'Amulet') || hasGear(world, 'Hammer')) {
        world.quest.complete = true;
        player.curseBroken = true;
        world.messageLog.unshift('The curse shatters! Light returns to the mountain.');
        world.victory = true;
        world.gameOver = true;
      } else {
        world.messageLog.unshift('The curse burns your touch. You need protection...');
        player.hp = Math.max(1, player.hp - 2);
      }
      player.x = x;
      player.y = y;
      return { moved: true, event: 'curse' };
      
    case 'beast':
      return handleCombat(world, region, feature, x, y);
      
    case 'enemy':
      return handleCombat(world, region, feature, x, y);
  }
  
  return { moved: false, event: null };
}

function handleCombat(world, region, feature, x, y) {
  const player = region.player;
  const isBeast = feature.type === 'beast';
  const enemyName = isBeast ? 'the Beast' : 'a foe';
  
  // Player attacks
  let damage = 1;
  if (hasGear(world, 'Hammer')) damage = 2;
  if (hasGear(world, 'Charm') && isBeast) damage = 3;
  
  feature.hp -= damage;
  world.messageLog.unshift(`You strike ${enemyName} for ${damage} damage!`);
  
  if (feature.hp <= 0) {
    world.messageLog.unshift(`${enemyName} falls!`);
    region.features = region.features.filter(f => f !== feature);
    if (isBeast) {
      world.quest.complete = true;
      player.beastSlain = true;
      world.messageLog.unshift('The beast is driven out! The pass is clear.');
      world.victory = true;
      world.gameOver = true;
    }
    player.x = x;
    player.y = y;
    return { moved: true, event: 'victory', beast: isBeast };
  }
  
  // Enemy counterattacks
  let enemyDamage = 1;
  if (hasGear(world, 'Amulet')) enemyDamage = 0;
  if (hasGear(world, 'Charm') && !isBeast) enemyDamage = 0;
  
  player.hp -= enemyDamage;
  if (enemyDamage > 0) {
    world.messageLog.unshift(`${enemyName} strikes back for ${enemyDamage} damage!`);
  } else {
    world.messageLog.unshift(`${enemyName} attacks but your gear protects you!`);
  }
  
  if (player.hp <= 0) {
    world.gameOver = true;
    world.messageLog.unshift('You have fallen... The mountain claims another.');
  }
  
  return { moved: false, event: 'combat', playerHp: player.hp, enemyHp: feature.hp };
}

function hasGear(world, gearName) {
  return world.gear.some(g => g.name === gearName);
}

export function addMessage(world, msg) {
  world.messageLog.unshift(msg);
  if (world.messageLog.length > 6) world.messageLog.pop();
}