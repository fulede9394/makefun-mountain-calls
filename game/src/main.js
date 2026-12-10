// Browser shell: one canvas, one game, keyboard turns. The seed comes from
// ?seed= when given (shareable mountains), else a fresh one is rolled and
// shown in the panel. ?shot= stages a screenshot scene (see shots.js).

import { Game } from './engine.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { bindKeys } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
let game = new Game(params.get('seed') ?? String(Math.floor(Math.random() * 900000) + 100000));
if (params.get('shot')) stageShot(params.get('shot'), game);

function redraw() {
  draw(ctx, game);
  document.getElementById('status').textContent =
    `${game.region.name}, HP ${game.player.hp}. ${game.tacticalHint()}`;
}

function restart(seed) {
  game = new Game(seed);
  redraw();
}

bindKeys(() => game, redraw, restart);
redraw();
