// Keyboard input: arrows, WASD and vi keys all walk the same mountain.
// Bump into a foe to attack it; every keypress that acts costs a turn.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

export function bindKeys(getGame, redraw, restart) {
  window.addEventListener('keydown', (event) => {
    const game = getGame();
    const key = event.key;
    if (MOVES[key] && !(key === 'n' && game.over)) {
      event.preventDefault();
      const [dx, dy] = MOVES[key];
      game.move(dx, dy);
    } else if (key === '.' || key === ' ') {
      event.preventDefault();
      game.wait();
    } else if (key === 'f' || key === 'F') {
      game.throwSalt();
    } else if (key === 'q' || key === 'Q') {
      game.drinkTonic();
    } else if (key === 'r' || key === 'R') {
      restart(game.seed);
      return;
    } else if (key === 'N') {
      restart(String(Math.floor(Math.random() * 900000) + 100000));
      return;
    } else {
      return;
    }
    redraw();
  });
}
