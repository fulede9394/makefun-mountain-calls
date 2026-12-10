// The inhabitants of the pass, and the question each one asks you.
// Ordinary encounters are the game: a hound, a ram and a wraith standing in
// the same corridor demand three different answers, and the wrong answer
// costs blood. Nothing here is a stat-check in a costume.

export const ENEMY_KINDS = {
  hound: {
    glyph: 'h',
    name: 'scree hound',
    hp: 4,
    damage: 2,
    speed: 2,
    tell: 'It runs two strides to your one — break its line or finish it fast.',
  },
  ram: {
    glyph: 'R',
    name: 'stone ram',
    hp: 9,
    damage: 5,
    speed: 1,
    tell: 'When it paws the ground, step off its line. A missed charge leaves it stunned.',
  },
  wraith: {
    glyph: 'w',
    name: 'mist wraith',
    hp: 6,
    damage: 2,
    speed: 1,
    tell: 'Solid only every other turn, unless an iron bell is ringing.',
  },
  beast: {
    glyph: 'B',
    name: 'pass beast',
    hp: 16,
    damage: 6,
    speed: 1,
    tell: 'It charges like a ram and bites like a hound. Salt, then steel.',
  },
};

export function makeEnemy(kind, x, y, regionId) {
  const def = ENEMY_KINDS[kind];
  return {
    kind,
    name: def.name,
    glyph: def.glyph,
    x,
    y,
    regionId,
    hp: def.hp,
    maxHp: def.hp,
    damage: def.damage,
    speed: def.speed,
    stunned: 0,
    charging: null, // {dx, dy} while a charge is telegraphed
    alive: true,
  };
}

/** A wraith can only be struck while solid; the bell makes that always. */
export function isSolid(enemy, turn, hasBell) {
  if (enemy.kind !== 'wraith') return true;
  return hasBell || turn % 2 === 0;
}

const sign = (n) => (n === 0 ? 0 : n > 0 ? 1 : -1);

/**
 * One enemy's turn. `world` gives it eyes and footing:
 *   passable(x, y, enemy), playerAt(x, y), hurtPlayer(amount, source),
 *   log(text), player {x, y}
 * Returns nothing; it acts on the world directly.
 */
export function enemyTurn(enemy, world) {
  if (!enemy.alive) return;
  const { player } = world;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const distance = Math.abs(dx) + Math.abs(dy);

  if (enemy.stunned > 0) {
    enemy.stunned -= 1;
    if (enemy.stunned === 0) world.log(`The ${enemy.name} shakes itself awake.`);
    return;
  }

  // A telegraphed charge resolves first: the ram (or beast) barrels down the
  // line it showed you. Standing there was a choice; so was stepping away.
  if (enemy.charging) {
    const { dx: cx, dy: cy } = enemy.charging;
    enemy.charging = null;
    let steps = 0;
    while (steps < 7) {
      const nx = enemy.x + cx;
      const ny = enemy.y + cy;
      if (world.playerAt(nx, ny)) {
        world.hurtPlayer(enemy.damage, `the ${enemy.name}'s charge`);
        world.log(`The ${enemy.name} slams into you for ${enemy.damage}.`);
        return;
      }
      if (!world.passable(nx, ny, enemy)) {
        enemy.stunned = 2;
        world.log(`The ${enemy.name} crashes into rock and staggers, stunned — strike now!`);
        return;
      }
      enemy.x = nx;
      enemy.y = ny;
      steps += 1;
    }
    return;
  }

  // Rams and the beast telegraph when they have a clear line on you.
  if ((enemy.kind === 'ram' || enemy.kind === 'beast') && distance <= 6 && distance >= 2) {
    const aligned = dx === 0 || dy === 0;
    if (aligned && world.clearLine(enemy.x, enemy.y, player.x, player.y)) {
      enemy.charging = { dx: sign(dx), dy: sign(dy) };
      world.log(`The ${enemy.name} paws the ground, eyes locked — step off its line!`);
      return;
    }
  }

  if (distance > 9) return; // it has not noticed you yet

  // Otherwise it closes in: hounds twice as fast, wraiths through stone.
  for (let step = 0; step < enemy.speed; step += 1) {
    const mx = sign(player.x - enemy.x);
    const my = sign(player.y - enemy.y);
    const tries = Math.abs(player.x - enemy.x) >= Math.abs(player.y - enemy.y)
      ? [[mx, 0], [0, my]]
      : [[0, my], [mx, 0]];
    let moved = false;
    for (const [tx, ty] of tries) {
      if (tx === 0 && ty === 0) continue;
      const nx = enemy.x + tx;
      const ny = enemy.y + ty;
      if (world.playerAt(nx, ny)) {
        world.hurtPlayer(enemy.damage, `the ${enemy.name}`);
        world.log(`The ${enemy.name} bites you for ${enemy.damage}.`);
        moved = true;
        break;
      }
      if (world.passable(nx, ny, enemy) && !world.enemyAt(nx, ny)) {
        enemy.x = nx;
        enemy.y = ny;
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
}
