const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  mode: document.getElementById("mode"),
  bpm: document.getElementById("bpm"),
  beat: document.getElementById("beat"),
  window: document.getElementById("window"),
};

const world = {
  width: 24,
  height: 14,
  tile: 40,
};

const player = {
  x: 6,
  y: 6,
  color: "#f6c945",
};

const rhythm = {
  enabled: true,
  bpm: 100,
  beatIndex: 0,
  lastBeatAt: performance.now(),
  beatWindowMs: 120,
  tapTimes: [],
  adaptive: true,
};

const input = {
  pendingMove: null,
  target: null,
};

function beatDurationMs() {
  return 60000 / rhythm.bpm;
}

function updateBeat(now) {
  const duration = beatDurationMs();
  if (now - rhythm.lastBeatAt >= duration) {
    const beatsPassed = Math.floor((now - rhythm.lastBeatAt) / duration);
    rhythm.beatIndex += beatsPassed;
    rhythm.lastBeatAt += beatsPassed * duration;
  }
}

function isOnBeat(now) {
  const delta = Math.abs(now - rhythm.lastBeatAt);
  return delta <= rhythm.beatWindowMs;
}

function queueMove(dx, dy) {
  input.pendingMove = { dx, dy, at: performance.now() };
}

function tryMove(now) {
  if (!input.pendingMove) return;

  if (!rhythm.enabled || isOnBeat(now)) {
    const { dx, dy } = input.pendingMove;
    player.x = Math.max(0, Math.min(world.width - 1, player.x + dx));
    player.y = Math.max(0, Math.min(world.height - 1, player.y + dy));
    input.pendingMove = null;
  }
}

function tryAutoMove(now) {
  if (!input.target || input.pendingMove) return;
  if (rhythm.enabled && !isOnBeat(now)) return;

  const dx = Math.sign(input.target.x - player.x);
  const dy = Math.sign(input.target.y - player.y);

  if (dx === 0 && dy === 0) {
    input.target = null;
    return;
  }

  // Prefer horizontal movement for a classic grid feel.
  if (dx !== 0) {
    queueMove(dx, 0);
  } else if (dy !== 0) {
    queueMove(0, dy);
  }
}

function registerTap() {
  const now = performance.now();
  rhythm.tapTimes.push(now);
  if (rhythm.tapTimes.length > 6) rhythm.tapTimes.shift();

  if (rhythm.tapTimes.length >= 4) {
    const intervals = [];
    for (let i = 1; i < rhythm.tapTimes.length; i++) {
      intervals.push(rhythm.tapTimes[i] - rhythm.tapTimes[i - 1]);
    }
    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const newBpm = Math.max(60, Math.min(180, Math.round(60000 / avg)));
    rhythm.bpm = newBpm;
  }
}

function adaptBpmFromPlay() {
  if (!rhythm.adaptive) return;
  if (rhythm.tapTimes.length < 4) return;
  // Light smoothing so it doesn't jitter
  const avgInterval = (rhythm.tapTimes[rhythm.tapTimes.length - 1] - rhythm.tapTimes[0]) / (rhythm.tapTimes.length - 1);
  const target = Math.max(70, Math.min(160, Math.round(60000 / avgInterval)));
  rhythm.bpm = Math.round(rhythm.bpm * 0.85 + target * 0.15);
}

function drawGrid() {
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const px = x * world.tile;
      const py = y * world.tile;
      const shade = (x + y) % 2 === 0 ? "#0e151f" : "#111a26";
      ctx.fillStyle = shade;
      ctx.fillRect(px, py, world.tile, world.tile);
    }
  }
}

function drawPlayer() {
  const px = player.x * world.tile + 10;
  const py = player.y * world.tile + 8;
  ctx.fillStyle = player.color;
  ctx.fillRect(px, py, 20, 24);
  ctx.fillStyle = "#f9f2d0";
  ctx.fillRect(px + 5, py + 6, 4, 4);
}

function drawBeatPulse(now) {
  const delta = Math.abs(now - rhythm.lastBeatAt);
  const t = Math.max(0, 1 - delta / beatDurationMs());
  const alpha = 0.2 + 0.5 * t;
  ctx.strokeStyle = `rgba(246, 201, 69, ${alpha})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
}

function render(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawPlayer();
  if (rhythm.enabled) drawBeatPulse(now);
}

function updateUi() {
  ui.mode.textContent = rhythm.enabled ? (rhythm.adaptive ? "Adaptive" : "Fixed") : "Free";
  ui.bpm.textContent = rhythm.bpm;
  ui.beat.textContent = rhythm.beatIndex;
  ui.window.textContent = `${rhythm.beatWindowMs}ms`;
}

function loop(now) {
  updateBeat(now);
  tryMove(now);
  tryAutoMove(now);
  adaptBpmFromPlay();
  render(now);
  updateUi();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  switch (e.key) {
    case "ArrowUp":
      queueMove(0, -1);
      break;
    case "ArrowDown":
      queueMove(0, 1);
      break;
    case "ArrowLeft":
      queueMove(-1, 0);
      break;
    case "ArrowRight":
      queueMove(1, 0);
      break;
    case "r":
    case "R":
      rhythm.enabled = !rhythm.enabled;
      break;
    case "t":
    case "T":
      registerTap();
      break;
    case "a":
    case "A":
      rhythm.adaptive = !rhythm.adaptive;
      break;
    default:
      break;
  }
});

canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
  const tileX = Math.max(0, Math.min(world.width - 1, Math.floor(x / world.tile)));
  const tileY = Math.max(0, Math.min(world.height - 1, Math.floor(y / world.tile)));
  input.target = { x: tileX, y: tileY };
});

requestAnimationFrame(loop);
