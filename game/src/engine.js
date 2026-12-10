// The engine: game state and the turn loop. No DOM in here — the browser
// shell (main.js), the Node playtest harness and the screenshot staging all
// drive this same code, so what the screenshots show is what the game does.

import { generatePass, gearInfo, REGION_W, REGION_H, TILE } from './worldgen.js';
import { makeEnemy, enemyTurn, isSolid, ENEMY_KINDS } from './combat.js';

export class Game {
  constructor(seed) {
    const pass = generatePass(seed);
    this.seed = pass.seed;
    this.quest = pass.quest;
    this.regions = pass.regions;
    this.clueText = pass.clueText;
    this.clueRead = false;
    this.questRegion = pass.questRegion;
    this.questSpot = pass.questSpot;
    this.questDone = false;
    this.returning = false;
    this.turn = 0;
    this.over = null; // {won, headline, detail}
    this.messages = [];
    this.player = {
      x: pass.start.x,
      y: pass.start.y,
      regionId: pass.startRegion,
      hp: 22,
      maxHp: 22,
      gear: new Set(),
      salt: 1,
      tonics: 1,
    };
    this.enemies = [];
    for (const region of this.regions) {
      for (const spawn of region.enemies) {
        this.enemies.push(makeEnemy(spawn.kind, spawn.x, spawn.y, region.id));
      }
    }
    this.log(`The mountain called. Quest: ${this.quest.title}.`);
    this.log('Find the clue stone in Clue Hollow, at the heart of the pass.');
  }

  get region() {
    return this.regions[this.player.regionId];
  }

  log(text) {
    this.messages.push(text);
    if (this.messages.length > 30) this.messages.shift();
  }

  tileAt(region, x, y) {
    if (x < 0 || y < 0 || x >= REGION_W || y >= REGION_H) return TILE.ROCK;
    return region.tiles[y][x];
  }

  enemyAt(x, y, regionId = this.player.regionId) {
    return this.enemies.find((e) => e.alive && e.regionId === regionId && e.x === x && e.y === y);
  }

  /** Can the player stand here? Gear turns some dangers into roads. */
  playerPassable(x, y) {
    const tile = this.tileAt(this.region, x, y);
    if ([TILE.ROCK, TILE.PINE, TILE.PEAK, TILE.CLUE, TILE.SHRINE].includes(tile)) return false;
    if (tile === TILE.RIVER) return this.player.gear.has('rope');
    if (tile === TILE.CHASM) return this.player.gear.has('rope');
    return true;
  }

  hurtPlayer(amount, source) {
    this.player.hp -= amount;
    if (this.player.hp <= 0 && !this.over) {
      this.player.hp = 0;
      this.over = {
        won: false,
        headline: 'THE MOUNTAIN KEEPS YOU',
        detail: `Slain by ${source} in ${this.region.name}, turn ${this.turn}. Seed ${this.seed}.`,
      };
      this.log('You fall. The pass goes quiet.');
    }
  }

  /** The one verb: try to move (or bump-attack) by dx, dy. */
  move(dx, dy) {
    if (this.over) return;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    const foe = this.enemyAt(nx, ny);
    if (foe) {
      this.attack(foe);
      this.endTurn();
      return;
    }
    // Crossing a border gap walks into the neighbouring region.
    const exit = Object.values(this.region.exits).find((e) => e.x === this.player.x && e.y === this.player.y);
    if (exit && (nx < 0 || ny < 0 || nx >= REGION_W || ny >= REGION_H)) {
      const target = this.regions[exit.to];
      const back = Object.values(target.exits).find((e) => e.to === this.player.regionId);
      this.player.regionId = exit.to;
      this.player.x = back.x + (back.x === 0 ? 1 : back.x === REGION_W - 1 ? -1 : 0);
      this.player.y = back.y + (back.y === 0 ? 1 : back.y === REGION_H - 1 ? -1 : 0);
      this.log(`${target.name} — region ${target.id + 1} of 9.${target.dark && !this.player.gear.has('lantern') ? ' Pitch dark. A lantern would help.' : ''}`);
      this.endTurn();
      return;
    }
    if (!this.playerPassable(nx, ny)) {
      const tile = this.tileAt(this.region, nx, ny);
      if (tile === TILE.RIVER) this.log('The river is too strong. A rope could cross it.');
      else if (tile === TILE.CHASM) this.log('A chasm. Without a rope, find the narrow crossing.');
      else if (tile === TILE.CLUE) this.readClue();
      else if (tile === TILE.SHRINE) this.touchShrine();
      return; // bumping scenery costs no turn
    }
    this.player.x = nx;
    this.player.y = ny;
    this.stepOnTile();
    if (!this.over) this.endTurn();
  }

  attack(foe) {
    if (!isSolid(foe, this.turn, this.player.gear.has('bell'))) {
      this.log(`Your blade passes through the ${foe.name} — it is mist this turn. Wait, or ring a bell.`);
      return;
    }
    const bonus = foe.stunned > 0 ? 3 : 0;
    const damage = 3 + bonus;
    foe.hp -= damage;
    this.log(`You hit the ${foe.name} for ${damage}${bonus ? ' (stunned — it counts double)' : ''}.`);
    if (foe.hp <= 0) {
      foe.alive = false;
      this.log(`The ${foe.name} falls.`);
      if (foe.kind === 'beast') this.completeQuest('The pass beast is driven out, bleeding into the snow.');
    }
  }

  readClue() {
    if (!this.clueRead) {
      this.clueRead = true;
      this.log(this.clueText);
    } else {
      this.log('The clue stone has said its piece.');
    }
  }

  touchShrine() {
    if (this.quest.type !== 'curse' || this.questDone) {
      this.log('Cold stone. Nothing answers.');
      return;
    }
    this.completeQuest('You speak the unbinding. The curse breaks like ice on a lake.');
  }

  stepOnTile() {
    const tile = this.tileAt(this.region, this.player.x, this.player.y);
    const itemIndex = this.region.items.findIndex((it) => it.x === this.player.x && it.y === this.player.y);
    if (itemIndex >= 0) {
      const [item] = this.region.items.splice(itemIndex, 1);
      const info = gearInfo(item.kind);
      if (item.kind === 'salt') this.player.salt += 1;
      else if (item.kind === 'tonic') this.player.tonics += 1;
      else this.player.gear.add(item.kind);
      this.log(`Picked up ${info.name} — ${info.note}.`);
    }
    if (tile === TILE.ICE && !this.player.gear.has('crampons')) {
      this.log('You skid on glass ice and crack a knee (-1 HP). Crampons would grip.');
      this.hurtPlayer(1, 'the ice');
    }
    if (tile === TILE.RELIC && this.quest.type === 'relic' && !this.questDone) {
      this.region.tiles[this.player.y][this.player.x] = TILE.PATH;
      this.completeQuest('The Sun Relic is warm in your pack. Now get home.');
    }
    if (tile === TILE.TRAILHEAD && this.questDone && !this.over) {
      this.over = {
        won: true,
        headline: 'YOU CAME DOWN ALIVE',
        detail: `${this.quest.title} — done, and home by turn ${this.turn} with ${this.player.hp} HP. Seed ${this.seed}.`,
      };
      this.log('The trail down. Pine smoke. Home.');
    }
  }

  completeQuest(message) {
    this.questDone = true;
    this.returning = true;
    this.log(message);
    this.changeThePass();
  }

  /**
   * The return journey: the mountain does not let you walk the same road
   * twice. Snow falls, the river rises and takes its bridge, and fresh
   * hounds come down to see what you are carrying.
   */
  changeThePass() {
    this.log('THE PASS HAS CHANGED: snow falls, the river rises, the bridge is gone.');
    for (const region of this.regions) {
      for (let y = 1; y < REGION_H - 1; y += 1) {
        for (let x = 1; x < REGION_W - 1; x += 1) {
          if (region.tiles[y][x] === TILE.PATH && (x * 7 + y * 13 + region.id) % 5 === 0) {
            region.tiles[y][x] = TILE.SNOW;
          }
        }
      }
      if (region.bridge) {
        region.tiles[region.bridge.y][region.bridge.x] = TILE.RIVER;
      }
    }
    for (const regionId of [4, 2, 6]) {
      const region = this.regions[regionId];
      const spot = region.centre;
      if (!this.enemyAt(spot.x, spot.y, regionId)) {
        this.enemies.push(makeEnemy('hound', spot.x, spot.y, regionId));
      }
    }
  }

  wait() {
    if (this.over) return;
    this.log('You wait, watching.');
    this.endTurn();
  }

  drinkTonic() {
    if (this.over) return;
    if (this.player.tonics <= 0) {
      this.log('No ember tonic left.');
      return;
    }
    this.player.tonics -= 1;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 8);
    this.log(`Ember tonic: warmth spreads. HP ${this.player.hp}/${this.player.maxHp}.`);
    this.endTurn();
  }

  throwSalt() {
    if (this.over) return;
    if (this.player.salt <= 0) {
      this.log('No salt pouches left.');
      return;
    }
    const foes = this.enemies
      .filter((e) => e.alive && e.regionId === this.player.regionId)
      .map((e) => ({ e, d: Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y) }))
      .filter(({ d }) => d <= 4)
      .sort((a, b) => a.d - b.d);
    if (foes.length === 0) {
      this.log('No foe within salt-throwing range.');
      return;
    }
    this.player.salt -= 1;
    const foe = foes[0].e;
    foe.hp -= 2;
    foe.stunned = Math.max(foe.stunned, 2);
    foe.charging = null;
    this.log(`Salt bursts over the ${foe.name}: stunned, stinging (-2 HP).`);
    if (foe.hp <= 0) {
      foe.alive = false;
      this.log(`The ${foe.name} falls.`);
      if (foe.kind === 'beast') this.completeQuest('The pass beast is driven out, salt-blind and limping.');
    }
    this.endTurn();
  }

  endTurn() {
    this.turn += 1;
    if (this.over) return;
    const world = {
      player: this.player,
      log: (text) => this.log(text),
      hurtPlayer: (amount, source) => this.hurtPlayer(amount, source),
      playerAt: (x, y) => x === this.player.x && y === this.player.y,
      enemyAt: (x, y) => this.enemyAt(x, y),
      passable: (x, y, enemy) => {
        if (enemy.kind === 'wraith') return x > 0 && y > 0 && x < REGION_W - 1 && y < REGION_H - 1;
        const tile = this.tileAt(this.region, x, y);
        return ![TILE.ROCK, TILE.PINE, TILE.PEAK, TILE.RIVER, TILE.CHASM, TILE.CLUE, TILE.SHRINE].includes(tile);
      },
      clearLine: (x1, y1, x2, y2) => {
        const dx = Math.sign(x2 - x1);
        const dy = Math.sign(y2 - y1);
        let x = x1 + dx;
        let y = y1 + dy;
        while (x !== x2 || y !== y2) {
          const tile = this.tileAt(this.region, x, y);
          if ([TILE.ROCK, TILE.PINE, TILE.PEAK].includes(tile)) return false;
          x += dx;
          y += dy;
        }
        return true;
      },
    };
    for (const enemy of this.enemies) {
      if (enemy.regionId !== this.player.regionId) continue;
      enemyTurn(enemy, world);
      if (this.over) return;
    }
  }

  /** The contextual hint the panel shows: the choice in front of you, named. */
  tacticalHint() {
    const here = this.enemies.filter((e) => e.alive && e.regionId === this.player.regionId);
    const charging = here.find((e) => e.charging);
    if (charging) return `⚠ The ${charging.name} will charge down the ! line. Move off it, or salt it (F).`;
    const stunned = here.find((e) => e.stunned > 0 && Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y) <= 2);
    if (stunned) return `The ${stunned.name} is stunned — hits count double. Finish it.`;
    const wraith = here.find((e) => e.kind === 'wraith' && Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y) <= 3);
    if (wraith && !isSolid(wraith, this.turn, this.player.gear.has('bell'))) {
      return 'The wraith is mist this turn. Wait (.) or step back — do not waste the swing.';
    }
    const near = here
      .map((e) => ({ e, d: Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y) }))
      .filter(({ d }) => d <= 4)
      .sort((a, b) => a.d - b.d)[0];
    if (near) return `${ENEMY_KINDS[near.e.kind].tell}`;
    if (this.questDone) return 'Quest done. The pass has changed — get back to the Trailhead (<).';
    if (!this.clueRead) return 'Reach Clue Hollow (centre region) and read the clue stone (?).';
    return `${this.quest.verb} It waits in ${this.regions[this.questRegion].name}.`;
  }
}
