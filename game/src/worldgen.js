// World generation: one seeded mountain pass of nine connected regions.
// The pass is a 3x3 grid. You enter at the trailhead (region 1), the clue
// stone stands in the hollow at its heart (region 5), and the quest waits in
// the far corner (region 9). The six regions between are dealt a character
// each — riverford, icefall, chasm, dark cleft, pinewood, scree — in an order
// the seed chooses, so the road up is never quite the same road twice.

import { Rng } from './rng.js';

export const REGION_W = 36;
export const REGION_H = 20;

export const TILE = {
  ROCK: '#',
  PATH: '.',
  PINE: 'T',
  PEAK: '^',
  RIVER: '~',
  BRIDGE: '=',
  ICE: '*',
  CHASM: ':',
  SNOW: ',',
  TRAILHEAD: '<',
  CLUE: '?',
  RELIC: '&',
  SHRINE: 'Y',
};

const REGION_NAMES = {
  trailhead: 'Trailhead Pines',
  pinewood: 'Whisper Pinewood',
  scree: 'Broken Scree',
  riverford: 'Coldwater Ford',
  hollow: 'Clue Hollow',
  icefall: 'Glass Icefall',
  chasm: 'The Split',
  dark: 'Lanternless Cleft',
  summit: 'Summit Shrine',
};

const QUESTS = [
  {
    type: 'relic',
    title: 'Recover the Sun Relic',
    object: 'the Sun Relic',
    verb: 'Take it, then carry it home.',
  },
  {
    type: 'curse',
    title: 'Break the Hollow Curse',
    object: 'the curse shrine',
    verb: 'Stand at the shrine and break it.',
  },
  {
    type: 'beast',
    title: 'Drive Out the Pass Beast',
    object: 'the pass beast',
    verb: 'Face it. Do not let it charge you.',
  },
];

const GEAR = {
  crampons: { glyph: 'c', name: 'crampons', note: 'ice holds no fear now' },
  rope: { glyph: 'r', name: 'climbing rope', note: 'chasms and risen rivers can be crossed' },
  lantern: { glyph: 'l', name: 'storm lantern', note: 'dark places open up' },
  bell: { glyph: 'b', name: 'iron bell', note: 'mist wraiths stay solid' },
  salt: { glyph: 's', name: 'salt pouch', note: 'throw with F: stuns and stings' },
  tonic: { glyph: '!', name: 'ember tonic', note: 'drink with Q: mend 8 HP' },
};

export function gearInfo(kind) {
  return GEAR[kind];
}

function blankRegion(id, character) {
  const tiles = [];
  for (let y = 0; y < REGION_H; y += 1) {
    const row = [];
    for (let x = 0; x < REGION_W; x += 1) {
      const edge = x === 0 || y === 0 || x === REGION_W - 1 || y === REGION_H - 1;
      row.push(edge ? TILE.ROCK : TILE.PATH);
    }
    tiles.push(row);
  }
  return {
    id,
    gx: id % 3,
    gy: Math.floor(id / 3),
    character,
    name: REGION_NAMES[character],
    tiles,
    exits: {}, // dir -> {x, y, to}
    enemies: [],
    items: [],
    dark: character === 'dark',
  };
}

function carve(region, x, y, tile = TILE.PATH) {
  if (x > 0 && y > 0 && x < REGION_W - 1 && y < REGION_H - 1) region.tiles[y][x] = tile;
}

/** A drunkard's corridor between two points, so regions always connect. */
function carveCorridor(rng, region, from, to) {
  let { x, y } = from;
  let guard = 0;
  while ((x !== to.x || y !== to.y) && guard < 400) {
    guard += 1;
    carve(region, x, y);
    if (rng.chance(0.35)) carve(region, x + rng.int(-1, 1), y + rng.int(-1, 1));
    if (x !== to.x && (y === to.y || rng.chance(0.55))) x += Math.sign(to.x - x);
    else if (y !== to.y) y += Math.sign(to.y - y);
  }
  carve(region, to.x, to.y);
}

function scatter(rng, region, tile, count, avoid) {
  for (let i = 0; i < count; i += 1) {
    const x = rng.int(2, REGION_W - 3);
    const y = rng.int(2, REGION_H - 3);
    if (avoid.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 4)) continue;
    if (region.tiles[y][x] === TILE.PATH) region.tiles[y][x] = tile;
  }
}

function freeSpot(rng, region, avoid = []) {
  for (let tries = 0; tries < 200; tries += 1) {
    const x = rng.int(2, REGION_W - 3);
    const y = rng.int(2, REGION_H - 3);
    if (region.tiles[y][x] !== TILE.PATH) continue;
    if (avoid.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 3)) continue;
    if (region.items.some((it) => it.x === x && it.y === y)) continue;
    return { x, y };
  }
  return { x: REGION_W >> 1, y: REGION_H >> 1 };
}

/**
 * Build the whole pass from a seed. Pure and deterministic: the engine, the
 * playtest harness and the screenshot staging all call this same function.
 */
export function generatePass(seed) {
  const rng = new Rng(seed);
  const quest = { ...rng.pick(QUESTS) };

  // Deal the six middle characters around the fixed trailhead/hollow/summit.
  const middle = rng.shuffle(['pinewood', 'scree', 'riverford', 'icefall', 'chasm', 'dark']);
  const characters = [];
  let m = 0;
  for (let id = 0; id < 9; id += 1) {
    if (id === 0) characters.push('trailhead');
    else if (id === 4) characters.push('hollow');
    else if (id === 8) characters.push('summit');
    else characters.push(middle[m++]);
  }
  const regions = characters.map((character, id) => blankRegion(id, character));
  const byCharacter = (name) => regions.find((r) => r.character === name);

  // Exits: neighbouring regions share a gap position on their common border.
  const dirs = [
    { name: 'east', dx: 1, dy: 0, opposite: 'west' },
    { name: 'south', dx: 0, dy: 1, opposite: 'north' },
  ];
  for (const region of regions) {
    for (const dir of dirs) {
      const nx = region.gx + dir.dx;
      const ny = region.gy + dir.dy;
      if (nx > 2 || ny > 2) continue;
      const neighbour = regions[ny * 3 + nx];
      const along = dir.dx === 1 ? rng.int(4, REGION_H - 5) : rng.int(4, REGION_W - 5);
      const here = dir.dx === 1 ? { x: REGION_W - 1, y: along } : { x: along, y: REGION_H - 1 };
      const there = dir.dx === 1 ? { x: 0, y: along } : { x: along, y: 0 };
      region.tiles[here.y][here.x] = TILE.PATH;
      neighbour.tiles[there.y][there.x] = TILE.PATH;
      region.exits[dir.name] = { ...here, to: neighbour.id };
      neighbour.exits[dir.opposite] = { ...there, to: region.id };
    }
  }

  // Terrain flavour per character, then corridors stitching every exit and
  // the centre together so the whole pass is walkable end to end.
  for (const region of regions) {
    const r = rng.fork(`region-${region.id}`);
    const centre = { x: REGION_W >> 1, y: REGION_H >> 1 };
    const anchors = [centre, ...Object.values(region.exits).map((e) => ({
      x: Math.min(Math.max(e.x, 1), REGION_W - 2),
      y: Math.min(Math.max(e.y, 1), REGION_H - 2),
    }))];

    if (region.character === 'pinewood' || region.character === 'trailhead') {
      scatter(r, region, TILE.PINE, 46, anchors);
      scatter(r, region, TILE.ROCK, 10, anchors);
    } else if (region.character === 'scree' || region.character === 'summit') {
      scatter(r, region, TILE.ROCK, 52, anchors);
      scatter(r, region, TILE.PEAK, 14, anchors);
    } else if (region.character === 'hollow') {
      scatter(r, region, TILE.PINE, 22, anchors);
      scatter(r, region, TILE.ROCK, 16, anchors);
    } else if (region.character === 'dark') {
      scatter(r, region, TILE.ROCK, 64, anchors);
    } else if (region.character === 'riverford') {
      const riverX = r.int(14, 21);
      const bridgeY = r.int(5, REGION_H - 6);
      for (let y = 1; y < REGION_H - 1; y += 1) {
        region.tiles[y][riverX] = y === bridgeY ? TILE.BRIDGE : TILE.RIVER;
        if (r.chance(0.4)) region.tiles[y][riverX + 1] = TILE.RIVER;
      }
      region.bridge = { x: riverX, y: bridgeY };
      scatter(r, region, TILE.PINE, 16, anchors);
    } else if (region.character === 'icefall') {
      for (let i = 0; i < 90; i += 1) {
        const x = r.int(8, REGION_W - 4);
        const y = r.int(2, REGION_H - 3);
        if (region.tiles[y][x] === TILE.PATH) region.tiles[y][x] = TILE.ICE;
      }
      scatter(r, region, TILE.ROCK, 18, anchors);
    } else if (region.character === 'chasm') {
      const chasmY = r.int(8, 11);
      const crossingX = r.int(8, REGION_W - 9);
      for (let x = 1; x < REGION_W - 1; x += 1) {
        region.tiles[chasmY][x] = TILE.CHASM;
        if (r.chance(0.5)) region.tiles[chasmY + 1][x] = TILE.CHASM;
      }
      region.tiles[chasmY][crossingX] = TILE.PATH;
      region.tiles[chasmY + 1][crossingX] = TILE.PATH;
      region.ropeAnchor = { x: crossingX, y: chasmY };
      scatter(r, region, TILE.ROCK, 20, anchors);
    }

    for (let i = 1; i < anchors.length; i += 1) carveCorridor(r, region, anchors[i], centre);
    region.centre = centre;
  }

  // Trailhead: where you arrive, and where home is.
  const trailhead = regions[0];
  const start = { x: 3, y: REGION_H - 4 };
  carveCorridor(rng, trailhead, start, trailhead.centre);
  trailhead.tiles[start.y][start.x] = TILE.TRAILHEAD;

  // The clue stone in the hollow tells the truth about this seed's quest.
  const hollow = regions[4];
  const clueSpot = { x: hollow.centre.x, y: hollow.centre.y };
  hollow.tiles[clueSpot.y][clueSpot.x] = TILE.CLUE;
  const summit = regions[8];
  const gearHint = {
    relic: 'Crampons and a rope will earn their weight.',
    curse: 'Salt stings what the curse sends; a bell keeps mist honest.',
    beast: 'Never stand in its charge line. Salt buys you a breath.',
  }[quest.type];
  const clueText = `Carved deep: "${quest.object} waits in ${summit.name}, far to the southeast of here. ${gearHint}"`;

  // The quest object itself, deep in the summit region.
  const questSpot = freeSpot(rng, summit, [summit.centre]);
  carveCorridor(rng, summit, questSpot, summit.centre);
  if (quest.type === 'relic') summit.tiles[questSpot.y][questSpot.x] = TILE.RELIC;
  if (quest.type === 'curse') summit.tiles[questSpot.y][questSpot.x] = TILE.SHRINE;

  // Gear: the counter to each danger waits in a safer region before it, so a
  // careful climber is rewarded and a hurried one pays in blood.
  const place = (region, kind) => {
    const spot = freeSpot(rng.fork(`gear-${kind}`), region);
    region.items.push({ kind, ...spot });
  };
  place(trailhead, 'salt');
  place(byCharacter('pinewood'), 'crampons');
  place(byCharacter('scree'), 'rope');
  place(byCharacter('riverford'), 'lantern');
  place(hollow, 'bell');
  place(byCharacter('icefall'), 'tonic');
  place(byCharacter('chasm'), 'salt');
  place(byCharacter('dark'), 'tonic');
  place(summit, 'tonic');

  // Ordinary inhabitants. Each kind asks a different question of you (see
  // combat.js): hounds run you down, rams charge in lines, wraiths phase.
  const spawn = (region, kind, count) => {
    const r = rng.fork(`spawn-${region.id}-${kind}`);
    for (let i = 0; i < count; i += 1) {
      const spot = freeSpot(r, region, [region.centre]);
      region.enemies.push({ kind, ...spot });
    }
  };
  spawn(byCharacter('pinewood'), 'hound', 2);
  spawn(byCharacter('scree'), 'ram', 2);
  spawn(byCharacter('riverford'), 'hound', 2);
  spawn(byCharacter('icefall'), 'ram', 1);
  spawn(byCharacter('icefall'), 'hound', 1);
  spawn(byCharacter('chasm'), 'wraith', 1);
  spawn(byCharacter('dark'), 'wraith', 2);
  spawn(hollow, 'hound', 1);
  spawn(summit, 'ram', 1);
  spawn(summit, 'wraith', 1);
  if (quest.type === 'beast') {
    summit.enemies.push({ kind: 'beast', ...questSpot });
  }

  return {
    seed: String(seed),
    quest,
    regions,
    startRegion: 0,
    start,
    clueRegion: 4,
    clueSpot,
    clueText,
    questRegion: 8,
    questSpot,
  };
}
