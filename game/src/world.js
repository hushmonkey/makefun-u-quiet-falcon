// World generation: 9 connected regions forming a mountain pass
import { createRNG } from './rng.js';

export const REGION_COUNT = 9;
export const REGION_W = 40;
export const REGION_H = 20;

export const TERRAIN = {
  FLOOR: '.',
  WALL: '#',
  DOOR: '+',
  UP: '<',
  DOWN: '>',
  PLAYER: '@',
  ITEM: '*',
  ENEMY: 'M',
  RELIC: '♦',
  CURSE: '☠',
  BEAST: '▓',
  CLUE: '?',
  CHANGED: '~'
};

export const REGION_TYPES = [
  'cave', 'ridge', 'chasm', 'shrine', 'ruins', 'pass', 'summit', 'depths', 'exit'
];

export function generateWorld(seed) {
  const rng = createRNG(seed);
  
  // Generate region graph: 9 regions in a roughly linear chain with some branches
  const regions = [];
  const connections = new Map(); // regionId -> Set of connected regionIds
  
  // Create base path: 0-1-2-3-4-5-6-7-8 (linear mountain pass)
  for (let i = 0; i < REGION_COUNT; i++) {
    connections.set(i, new Set());
    if (i > 0) {
      connections.get(i).add(i - 1);
      connections.get(i - 1).add(i);
    }
  }
  
  // Add 2-3 extra connections for branching
  const extraConnections = 2 + rng.int(2);
  for (let k = 0; k < extraConnections; k++) {
    const a = rng.int(REGION_COUNT - 1);
    const b = rng.range(a + 1, REGION_COUNT - 1);
    if (!connections.get(a).has(b)) {
      connections.get(a).add(b);
      connections.get(b).add(a);
    }
  }
  
  // Assign region types (shuffled, but start=0 is 'cave', end=8 is 'exit')
  const types = [...REGION_TYPES];
  rng.shuffle(types);
  types[0] = 'cave';
  types[8] = 'exit';
  
  // Generate each region's layout
  for (let i = 0; i < REGION_COUNT; i++) {
    regions.push(generateRegion(i, types[i], rng));
  }
  
  // Place doors at connections
  placeDoors(regions, connections, rng);
  
  // Quest setup
  const questType = rng.pick(['relic', 'curse', 'beast']);
  const questRegion = rng.range(3, 7); // Middle regions
  const clueRegion = rng.range(1, questRegion - 1);
  
  // Place quest objective
  regions[questRegion].quest = { type: questType, complete: false };
  if (questType === 'relic') regions[questRegion].features.push({ type: 'relic', x: 0, y: 0 });
  else if (questType === 'curse') regions[questRegion].features.push({ type: 'curse', x: 0, y: 0 });
  else regions[questRegion].features.push({ type: 'beast', x: 0, y: 0, hp: 3 });
  
  // Place true clue in clueRegion
  regions[clueRegion].features.push({ 
    type: 'clue', 
    x: 0, y: 0, 
    text: generateClue(questType, questRegion, rng) 
  });
  
  // Place gear in regions 1-6
  for (let i = 1; i <= 6; i++) {
    if (rng.bool(0.6)) {
      regions[i].features.push({ 
        type: 'gear', 
        x: 0, y: 0, 
        gear: generateGear(rng) 
      });
    }
  }
  
  // Place enemies
  for (let i = 2; i <= 7; i++) {
    const count = rng.range(1, 3);
    for (let k = 0; k < count; k++) {
      regions[i].features.push({ type: 'enemy', x: 0, y: 0, hp: rng.range(1, 2) });
    }
  }
  
  // Find valid positions for all features
  for (const region of regions) {
    placeFeatures(region, rng);
  }
  
  // Player starts at region 0, find a floor tile
  const startRegion = regions[0];
  const startPos = findFloor(startRegion);
  startRegion.player = { x: startPos.x, y: startPos.y };
  
  return {
    seed,
    regions,
    connections,
    currentRegion: 0,
    quest: { type: questType, region: questRegion, complete: false },
    clueRegion,
    messageLog: ['The mountain calls. Nine regions lie ahead.'],
    turn: 0,
    gameOver: false,
    victory: false,
    gear: [],
    visitedRegions: new Set([0]),
    regionStates: regions.map(r => ({ changed: false, originalMap: copyMap(r.map) }))
  };
}

function generateRegion(id, type, rng) {
  const map = [];
  for (let y = 0; y < REGION_H; y++) {
    const row = [];
    for (let x = 0; x < REGION_W; x++) {
      row.push(TERRAIN.WALL);
    }
    map.push(row);
  }
  
  // Carve rooms and corridors based on type
  const rooms = carveRegion(map, type, rng);
  
  return {
    id,
    type,
    map,
    rooms,
    features: [],
    player: null,
    explored: new Set()
  };
}

function carveRegion(map, type, rng) {
  const rooms = [];
  const roomCount = rng.range(2, 4);
  
  for (let i = 0; i < roomCount; i++) {
    const w = rng.range(6, 12);
    const h = rng.range(4, 8);
    const x = rng.range(1, REGION_W - w - 1);
    const y = rng.range(1, REGION_H - h - 1);
    
    // Check overlap
    let overlap = false;
    for (const r of rooms) {
      if (x < r.x + r.w + 1 && x + w + 1 > r.x && y < r.y + r.h + 1 && y + h + 1 > r.y) {
        overlap = true; break;
      }
    }
    if (overlap) continue;
    
    // Carve room
    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        map[ry][rx] = TERRAIN.FLOOR;
      }
    }
    rooms.push({ x, y, w, h, cx: x + Math.floor(w/2), cy: y + Math.floor(h/2) });
  }
  
  // Connect rooms with corridors
  for (let i = 1; i < rooms.length; i++) {
    carveCorridor(map, rooms[i-1].cx, rooms[i-1].cy, rooms[i].cx, rooms[i].cy, rng);
  }
  
  // Add some extra corridors for exploration
  for (let i = 0; i < rng.range(1, 3); i++) {
    const x1 = rng.range(1, REGION_W - 2);
    const y1 = rng.range(1, REGION_H - 2);
    const x2 = rng.range(1, REGION_W - 2);
    const y2 = rng.range(1, REGION_H - 2);
    carveCorridor(map, x1, y1, x2, y2, rng);
  }
  
  return rooms;
}

function carveCorridor(map, x1, y1, x2, y2, rng) {
  let x = x1, y = y1;
  let horizontalFirst = rng.bool();
  
  while (x !== x2 || y !== y2) {
    map[y][x] = TERRAIN.FLOOR;
    if (horizontalFirst) {
      if (x < x2) x++;
      else if (x > x2) x--;
      else horizontalFirst = false;
    } else {
      if (y < y2) y++;
      else if (y > y2) y--;
      else horizontalFirst = true;
    }
  }
  map[y][x] = TERRAIN.FLOOR;
}

function placeDoors(regions, connections, rng) {
  // For each connection, place a door at the edge of both regions
  for (const [a, connected] of connections) {
    for (const b of connected) {
      if (a > b) continue; // Process each connection once
      
      const regionA = regions[a];
      const regionB = regions[b];
      
      // Find edge floor tiles in both regions
      const edgeA = findEdgeFloors(regionA);
      const edgeB = findEdgeFloors(regionB);
      
      if (edgeA.length > 0 && edgeB.length > 0) {
        const doorA = rng.pick(edgeA);
        const doorB = rng.pick(edgeB);
        regionA.map[doorA.y][doorA.x] = TERRAIN.DOOR;
        regionB.map[doorB.y][doorB.x] = TERRAIN.DOOR;
        regionA.doors = regionA.doors || [];
        regionB.doors = regionB.doors || [];
        regionA.doors.push({ x: doorA.x, y: doorA.y, to: b });
        regionB.doors.push({ x: doorB.x, y: doorB.y, to: a });
      }
    }
  }
}

function findEdgeFloors(region) {
  const edges = [];
  for (let y = 0; y < REGION_H; y++) {
    for (let x = 0; x < REGION_W; x++) {
      if (region.map[y][x] === TERRAIN.FLOOR) {
        if (x === 0 || x === REGION_W - 1 || y === 0 || y === REGION_H - 1) {
          edges.push({ x, y });
        }
      }
    }
  }
  return edges;
}

function findFloor(region) {
  for (let y = 0; y < REGION_H; y++) {
    for (let x = 0; x < REGION_W; x++) {
      if (region.map[y][x] === TERRAIN.FLOOR) return { x, y };
    }
  }
  return { x: 1, y: 1 };
}

function placeFeatures(region, rng) {
  const floors = [];
  for (let y = 0; y < REGION_H; y++) {
    for (let x = 0; x < REGION_W; x++) {
      if (region.map[y][x] === TERRAIN.FLOOR) {
        floors.push({ x, y });
      }
    }
  }
  rng.shuffle(floors);
  
  for (const feature of region.features) {
    if (floors.length > 0) {
      const pos = floors.pop();
      feature.x = pos.x;
      feature.y = pos.y;
    }
  }
}

function generateClue(questType, questRegion, rng) {
  const regionNames = ['cave', 'ridge', 'chasm', 'shrine', 'ruins', 'pass', 'summit', 'depths', 'exit'];
  const targetName = regionNames[questRegion];
  
  const clues = {
    relic: [
      `The relic rests in the ${targetName}, guarded by stone and silence.`,
      `Seek the ${targetName}; the ancient relic awaits the worthy.`,
      `In the ${targetName} lies what was lost. The path is perilous but true.`
    ],
    curse: [
      `The curse festers in the ${targetName}. Break the seal, free the land.`,
      `A dark curse binds the ${targetName}. Shatter its heart to lift the shadow.`,
      `The source of the blight hides in the ${targetName}. End it there.`
    ],
    beast: [
      `A terrible beast lairs in the ${targetName}. Drive it out or perish.`,
      `The ${targetName} trembles with the beast's roar. Hunt it in its den.`,
      `No peace until the beast of the ${targetName} falls.`
    ]
  };
  
  return rng.pick(clues[questType]);
}

const GEAR_TYPES = [
  { name: 'Torch', desc: 'Reveals hidden doors', type: 'utility' },
  { name: 'Amulet', desc: 'Resists curses', type: 'protection' },
  { name: 'Boots', desc: 'Safe passage on changed ground', type: 'movement' },
  { name: 'Lens', desc: 'Reads true clues clearly', type: 'insight' },
  { name: 'Hammer', desc: 'Breaks cursed seals', type: 'offense' },
  { name: 'Rope', desc: 'Crosses chasms safely', type: 'movement' },
  { name: 'Map', desc: 'Shows region connections', type: 'utility' },
  { name: 'Charm', desc: 'Beasts hesitate to attack', type: 'protection' }
];

function generateGear(rng) {
  return rng.pick(GEAR_TYPES);
}

function copyMap(map) {
  return map.map(row => [...row]);
}

export function getRegion(world, id) {
  return world.regions[id];
}

export function getCurrentRegion(world) {
  return world.regions[world.currentRegion];
}

export function changeRegion(world, newRegionId) {
  const oldRegion = world.regions[world.currentRegion];
  const newRegion = world.regions[newRegionId];
  
  // Save player position in old region
  if (oldRegion.player) {
    oldRegion.lastPlayerPos = { x: oldRegion.player.x, y: oldRegion.player.y };
  }
  
  world.currentRegion = newRegionId;
  world.visitedRegions.add(newRegionId);
  
  // Check if region has changed on return
  const state = world.regionStates[newRegionId];
  if (state.changed) {
    world.messageLog.unshift(`The ${newRegion.type} has changed since you last passed...`);
  } else if (world.visitedRegions.has(newRegionId) && !state.changed && Math.random() < 0.3) {
    // 30% chance region changes on revisit
    mutateRegion(newRegion, world.regions, world.currentRegion);
    state.changed = true;
    world.messageLog.unshift(`The ground shifts... the ${newRegion.type} is not as you left it.`);
  }
  
  // Place player at door or last position
  if (newRegion.lastPlayerPos && !state.changed) {
    newRegion.player = { ...newRegion.lastPlayerPos };
  } else {
    // Find nearest door or floor
    const doors = newRegion.doors || [];
    const entryDoor = doors.find(d => d.to === oldRegion.id);
    if (entryDoor) {
      newRegion.player = { x: entryDoor.x, y: entryDoor.y };
    } else {
      const pos = findFloor(newRegion);
      newRegion.player = { x: pos.x, y: pos.y };
    }
  }
}

function mutateRegion(region, allRegions, regionId) {
  // Change some floors to CHANGED terrain, move some walls
  for (let y = 0; y < REGION_H; y++) {
    for (let x = 0; x < REGION_W; x++) {
      if (region.map[y][x] === TERRAIN.FLOOR && Math.random() < 0.15) {
        region.map[y][x] = TERRAIN.CHANGED;
      }
    }
  }
  // Move some features
  for (const feature of region.features) {
    if (Math.random() < 0.3) {
      const pos = findFloor(region);
      feature.x = pos.x;
      feature.y = pos.y;
    }
  }
}