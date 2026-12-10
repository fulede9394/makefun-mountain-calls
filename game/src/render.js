// Rendering: the whole region on the left, everything you need to decide on
// the right. ASCII drawn large and in colour, so the map, the quest and the
// choice in front of you read at a glance — even shrunk to a thumbnail.

import { REGION_W, REGION_H, TILE, gearInfo } from './worldgen.js';
import { isSolid } from './combat.js';

export const VIEW_W = 1600;
export const VIEW_H = 1000;
const TILE_PX = 31;
const MAP_X = 24;
const MAP_Y = 92;
const PANEL_X = MAP_X + REGION_W * TILE_PX + 28;

const TILE_STYLE = {
  [TILE.ROCK]: { glyph: '#', color: '#8a93a6' },
  [TILE.PATH]: { glyph: '·', color: '#4a4f5e' },
  [TILE.PINE]: { glyph: 'T', color: '#3fae6a' },
  [TILE.PEAK]: { glyph: '^', color: '#cfd8ea' },
  [TILE.RIVER]: { glyph: '~', color: '#3fa9e0' },
  [TILE.BRIDGE]: { glyph: '=', color: '#d8a860' },
  [TILE.ICE]: { glyph: '*', color: '#aee6ff' },
  [TILE.CHASM]: { glyph: ':', color: '#20182e' },
  [TILE.SNOW]: { glyph: ',', color: '#e8f2ff' },
  [TILE.TRAILHEAD]: { glyph: '<', color: '#ffd75e' },
  [TILE.CLUE]: { glyph: '?', color: '#ffd75e' },
  [TILE.RELIC]: { glyph: '&', color: '#ffb02e' },
  [TILE.SHRINE]: { glyph: 'Y', color: '#c77dff' },
};

const ENEMY_COLOR = { hound: '#ff8a5c', ram: '#ff5c5c', wraith: '#9be7ff', beast: '#ff2e88' };

function text(ctx, value, x, y, size, color, weight = 'normal') {
  ctx.font = `${weight} ${size}px "DejaVu Sans Mono", ui-monospace, monospace`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  ctx.fillText(value, x, y);
}

function wrap(ctx, value, maxWidth, size) {
  ctx.font = `${size}px "DejaVu Sans Mono", ui-monospace, monospace`;
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

export function draw(ctx, game) {
  ctx.fillStyle = '#10131c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  text(ctx, 'WHEN THE MOUNTAIN CALLS', MAP_X, 18, 40, '#ffd75e', 'bold');
  text(ctx, 'an ASCII roguelike of one pass, one quest, and the walk home', MAP_X, 62, 19, '#9aa5b8');

  drawMap(ctx, game);
  drawMinimap(ctx, game);
  drawPanel(ctx, game);
  if (game.over) drawEnd(ctx, game);
}

function drawMap(ctx, game) {
  const region = game.region;
  const dark = region.dark;
  const radius = !dark ? 99 : game.player.gear.has('lantern') ? 10 : 4.5;

  // Charge telegraphs first, under everything: the line you must not stand in.
  const telegraph = new Set();
  for (const enemy of game.enemies) {
    if (!enemy.alive || enemy.regionId !== region.id || !enemy.charging) continue;
    let x = enemy.x;
    let y = enemy.y;
    for (let i = 0; i < 7; i += 1) {
      x += enemy.charging.dx;
      y += enemy.charging.dy;
      telegraph.add(`${x},${y}`);
    }
  }

  ctx.font = `bold ${TILE_PX - 4}px "DejaVu Sans Mono", ui-monospace, monospace`;
  ctx.textBaseline = 'top';
  for (let y = 0; y < REGION_H; y += 1) {
    for (let x = 0; x < REGION_W; x += 1) {
      const px = MAP_X + x * TILE_PX;
      const py = MAP_Y + y * TILE_PX;
      const dist = Math.hypot(x - game.player.x, y - game.player.y);
      if (dist > radius) {
        ctx.fillStyle = '#05070c';
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        continue;
      }
      const tile = region.tiles[y][x];
      if (telegraph.has(`${x},${y}`)) {
        ctx.fillStyle = 'rgba(255,60,60,0.35)';
        ctx.fillRect(px, py, TILE_PX, TILE_PX);
        ctx.fillStyle = '#ff5c5c';
        ctx.fillText('!', px + 9, py + 2);
        continue;
      }
      const style = TILE_STYLE[tile] ?? TILE_STYLE[TILE.PATH];
      ctx.fillStyle = style.color;
      ctx.fillText(style.glyph, px + 5, py + 2);
    }
  }

  for (const item of region.items) {
    if (Math.hypot(item.x - game.player.x, item.y - game.player.y) > radius) continue;
    const px = MAP_X + item.x * TILE_PX;
    const py = MAP_Y + item.y * TILE_PX;
    ctx.fillStyle = '#ffd75e';
    ctx.fillText(gearInfo(item.kind).glyph, px + 5, py + 2);
  }

  for (const enemy of game.enemies) {
    if (!enemy.alive || enemy.regionId !== region.id) continue;
    if (Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y) > radius) continue;
    const px = MAP_X + enemy.x * TILE_PX;
    const py = MAP_Y + enemy.y * TILE_PX;
    const solid = isSolid(enemy, game.turn, game.player.gear.has('bell'));
    ctx.globalAlpha = solid ? 1 : 0.35;
    ctx.fillStyle = ENEMY_COLOR[enemy.kind];
    ctx.fillText(enemy.glyph, px + 5, py + 2);
    ctx.globalAlpha = 1;
    if (enemy.hp < enemy.maxHp) {
      ctx.fillStyle = '#2a2f3e';
      ctx.fillRect(px + 2, py + TILE_PX - 5, TILE_PX - 4, 4);
      ctx.fillStyle = '#ff5c5c';
      ctx.fillRect(px + 2, py + TILE_PX - 5, (TILE_PX - 4) * (enemy.hp / enemy.maxHp), 4);
    }
  }

  // You, unmistakable.
  const px = MAP_X + game.player.x * TILE_PX;
  const py = MAP_Y + game.player.y * TILE_PX;
  ctx.fillStyle = 'rgba(255,215,94,0.25)';
  ctx.fillRect(px, py, TILE_PX, TILE_PX);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('@', px + 4, py + 2);
}

/** The whole pass at a glance: nine regions, where you are, where it ends. */
function drawMinimap(ctx, game) {
  const top = MAP_Y + REGION_H * TILE_PX + 26;
  text(ctx, 'THE PASS — NINE REGIONS', MAP_X, top, 19, '#9aa5b8', 'bold');
  const boxW = 134;
  const boxH = 52;
  for (const region of game.regions) {
    const bx = MAP_X + region.gx * (boxW + 8);
    const by = top + 30 + region.gy * (boxH + 8);
    const here = region.id === game.player.regionId;
    ctx.fillStyle = here ? 'rgba(255,215,94,0.22)' : '#171c28';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = here ? '#ffd75e' : '#39415a';
    ctx.lineWidth = here ? 3 : 1;
    ctx.strokeRect(bx, by, boxW, boxH);
    const marker = here ? '@ ' : region.id === 4 ? '? ' : region.id === 8 ? '& ' : region.id === 0 ? '< ' : '';
    text(ctx, `${marker}${region.id + 1}. ${region.name.split(' ')[0]}`, bx + 8, by + 7, 15, here ? '#ffffff' : '#aab6cc', here ? 'bold' : 'normal');
    text(ctx, region.name.split(' ').slice(1).join(' ') || ' ', bx + 8, by + 28, 15, '#7c879e');
  }
  const lx = MAP_X + 3 * (boxW + 8) + 26;
  text(ctx, 'h scree hound — runs 2 strides', lx, top + 30, 18, '#ff8a5c');
  text(ctx, 'R stone ram — charges in a line (!)', lx, top + 60, 18, '#ff5c5c');
  text(ctx, 'w mist wraith — solid every 2nd turn', lx, top + 90, 18, '#9be7ff');
  text(ctx, '~ river   * ice   : chasm   T pine   # rock', lx, top + 126, 18, '#9aa5b8');
  text(ctx, 'Gear gates danger: crampons, rope,', lx, top + 156, 18, '#aee6ff');
  text(ctx, 'lantern and bell each open a road.', lx, top + 182, 18, '#aee6ff');
}

function drawPanel(ctx, game) {
  const x = PANEL_X;
  const width = VIEW_W - x - 24;
  let y = 92;
  const line = (value, size, color, weight, gap = 6) => {
    for (const part of wrap(ctx, value, width, size)) {
      text(ctx, part, x, y, size, color, weight);
      y += size + 4;
    }
    y += gap;
  };

  line(`SEED ${game.seed}   TURN ${game.turn}`, 20, '#9aa5b8', 'bold');
  line(`REGION ${game.region.id + 1}/9 — ${game.region.name}`, 24, '#ffffff', 'bold');
  line(`QUEST: ${game.quest.title}${game.questDone ? ' ✓ DONE — GO HOME' : ''}`, 21, game.questDone ? '#7dff8a' : '#ffd75e', 'bold');
  line(game.clueRead ? game.clueText : 'Clue: not yet read. The stone (?) stands in Clue Hollow, region 5.', 18, '#c9d4e8');
  y += 4;

  // HP bar.
  text(ctx, `HP ${game.player.hp}/${game.player.maxHp}`, x, y, 22, '#ffffff', 'bold');
  ctx.fillStyle = '#2a2f3e';
  ctx.fillRect(x + 130, y + 2, width - 130, 20);
  ctx.fillStyle = game.player.hp > 7 ? '#7dff8a' : '#ff5c5c';
  ctx.fillRect(x + 130, y + 2, (width - 130) * (game.player.hp / game.player.maxHp), 20);
  y += 38;

  const gear = [...game.player.gear].map((kind) => gearInfo(kind).name);
  line(`GEAR: ${gear.length ? gear.join(', ') : '— nothing yet —'}`, 19, '#aee6ff');
  line(`Salt pouches (F): ${game.player.salt}    Ember tonics (Q): ${game.player.tonics}`, 19, '#aee6ff');
  y += 4;

  // The choice in front of you, boxed so it cannot be missed.
  const hintLines = wrap(ctx, game.tacticalHint(), width - 24, 20);
  const boxH = hintLines.length * 25 + 20;
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, boxH);
  let hy = y + 10;
  for (const part of hintLines) {
    text(ctx, part, x + 12, hy, 20, '#ffe9a8', 'bold');
    hy += 25;
  }
  y += boxH + 16;

  for (const message of game.messages.slice(-5)) {
    line(message, 17, '#8f9bb3', 'normal', 2);
  }

  y = VIEW_H - 118;
  line('Move/attack: arrows, WASD or vi keys · Wait: . · Salt: F · Tonic: Q · New seed: N', 16, '#6b768c');
  line('Original game, drawn in ASCII. No external art or libraries. Death ends the run.', 16, '#6b768c');
}

function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(5,7,12,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  text(ctx, game.over.won ? '☀' : '†', cx, 250, 90, game.over.won ? '#ffd75e' : '#ff5c5c', 'bold');
  text(ctx, game.over.headline, cx, 370, 56, '#ffffff', 'bold');
  let y = 460;
  for (const part of wrap(ctx, game.over.detail, 900, 26)) {
    text(ctx, part, cx, y, 26, '#c9d4e8');
    y += 36;
  }
  text(ctx, 'Press N for a new mountain, or R to retry this seed.', cx, y + 30, 22, '#9aa5b8');
  text(ctx, 'When the Mountain Calls — original ASCII roguelike, no external art.', cx, y + 90, 18, '#6b768c');
  ctx.textAlign = 'left';
}
