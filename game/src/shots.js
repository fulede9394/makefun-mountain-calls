// Screenshot staging behind ?shot=cover|clue|return|end&seed=N.
// Each scene drives the real engine into a real moment of a run — an ordinary
// encounter with its choice showing, the clue read, the changed pass on the
// way home, and a run's end — so the frames are the game, not a mock-up.

import { TILE } from './worldgen.js';

function placePlayer(game, regionId, x, y) {
  game.player.regionId = regionId;
  game.player.x = x;
  game.player.y = y;
}

function freeNear(game, region, cx, cy) {
  for (let r = 0; r < 8; r += 1) {
    for (let y = cy - r; y <= cy + r; y += 1) {
      for (let x = cx - r; x <= cx + r; x += 1) {
        if (region.tiles[y]?.[x] === TILE.PATH && !game.enemyAt(x, y, region.id)) return { x, y };
      }
    }
  }
  return { x: cx, y: cy };
}

export function stageShot(name, game) {
  if (name === 'clue') {
    // Standing by the clue stone in the hollow, clue just read, bell in pack.
    const hollow = game.regions[4];
    const spot = freeNear(game, hollow, hollow.centre.x + 2, hollow.centre.y + 1);
    placePlayer(game, 4, spot.x, spot.y);
    game.player.gear.add('crampons');
    game.readClue();
    game.turn = 64;
    game.log('Region 5 of 9. The stone tells the truth; the road is yours to choose.');
    return;
  }

  if (name === 'return') {
    // Quest done, snow falling, bridge gone: crossing the changed riverford
    // on the rope, hounds closing in.
    game.clueRead = true;
    game.player.gear.add('crampons');
    game.player.gear.add('rope');
    game.player.gear.add('lantern');
    game.player.hp = 13;
    game.completeQuest('Quest done. Now the mountain tests the walk home.');
    const river = game.regions.find((r) => r.character === 'riverford');
    const bridge = river.bridge ?? { x: 17, y: 10 };
    const spot = freeNear(game, river, bridge.x - 3, bridge.y);
    placePlayer(game, river.id, spot.x, spot.y);
    game.turn = 168;
    game.log('The bridge is gone. Your rope is the only way over the risen river.');
    return;
  }

  if (name === 'end') {
    // A run's end, honestly come by: walk into the summit ram's charge.
    game.clueRead = true;
    game.player.gear.add('rope');
    game.player.hp = 4;
    const summit = game.regions[8];
    const spot = freeNear(game, summit, summit.centre.x, summit.centre.y);
    placePlayer(game, 8, spot.x, spot.y);
    game.turn = 211;
    game.hurtPlayer(99, 'the stone ram\'s charge');
    return;
  }

  // Cover: an ordinary encounter, mid-choice. A ram has telegraphed its
  // charge down your row; a hound is closing from the pines. Gear carried,
  // clue read, panel naming seed, region, quest and the decision.
  game.clueRead = true;
  game.player.gear.add('crampons');
  game.player.salt = 2;
  game.player.hp = 17;
  const scree = game.regions.find((r) => r.character === 'scree');
  const ram = game.enemies.find((e) => e.kind === 'ram' && e.regionId === scree.id);
  const hound = game.enemies.find((e) => e.kind === 'hound');
  // Put the ram on a clear row with the player four tiles west of it.
  let row = null;
  for (let y = 3; y < 17 && row === null; y += 1) {
    let clear = true;
    for (let x = 12; x <= 20; x += 1) {
      if ([TILE.ROCK, TILE.PINE, TILE.PEAK].includes(scree.tiles[y][x])) clear = false;
    }
    if (clear) row = y;
  }
  row = row ?? scree.centre.y;
  for (let x = 12; x <= 20; x += 1) scree.tiles[row][x] = TILE.PATH;
  placePlayer(game, scree.id, 14, row);
  if (ram) {
    ram.x = 19;
    ram.y = row;
    ram.charging = { dx: -1, dy: 0 };
  }
  if (hound) {
    hound.regionId = scree.id;
    const spot = freeNear(game, scree, 11, row - 3);
    hound.x = spot.x;
    hound.y = spot.y;
  }
  game.turn = 87;
  game.log('The stone ram paws the ground, eyes locked — step off its line!');
  game.log('A scree hound is closing from the pines, two strides to your one.');
}
