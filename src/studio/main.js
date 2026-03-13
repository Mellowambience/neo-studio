import { registerServiceWorker } from "./pwa.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  mode: document.getElementById("mode"),
  scene: document.getElementById("scene"),
  bpm: document.getElementById("bpm"),
  beat: document.getElementById("beat"),
  window: document.getElementById("window"),
};

const editorUi = {
  panel: document.getElementById("editor"),
  palette: document.getElementById("palette"),
  export: document.getElementById("export"),
  file: document.getElementById("file"),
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

const judgments = [
  { name: "PERFECT", maxMs: 15, color: "#f6c945" },
  { name: "GOOD", maxMs: 35, color: "#7dff9c" },
  { name: "OKAY", maxMs: 60, color: "#ffb347" },
  { name: "MISS", maxMs: Infinity, color: "#ff6b6b" },
];

const feedback = [];

const editor = {
  enabled: false,
  activeTile: 1,
  tiles: Array.from({ length: world.height }, () =>
    Array.from({ length: world.width }, () => 0)
  ),
  collision: new Set(),
  spawn: { x: player.x, y: player.y },
};

const STORAGE_KEY = "neoStudio.map.v1";

const tilePalette = [
  { id: 0, color: "#0e151f" },
  { id: 1, color: "#1a2a3a" },
  { id: 2, color: "#2c3f55" },
  { id: 3, color: "#3a5a72" },
];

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
    const nextX = Math.max(0, Math.min(world.width - 1, player.x + dx));
    const nextY = Math.max(0, Math.min(world.height - 1, player.y + dy));
    if (!isBlocked(nextX, nextY)) {
      player.x = nextX;
      player.y = nextY;
      registerJudgment(now);
    } else {
      registerFeedback("BLOCK", "#7ee3ff");
    }
    input.pendingMove = null;
  } else if (rhythm.enabled) {
    // Off-beat input registered as a miss
    registerJudgment(now, true);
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
      const tileId = editor.tiles[y][x];
      const tile = tilePalette.find((t) => t.id === tileId) || tilePalette[0];
      ctx.fillStyle = tile.color;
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

function drawCollision() {
  ctx.fillStyle = "rgba(220, 80, 80, 0.35)";
  for (const key of editor.collision) {
    const [x, y] = key.split(",").map(Number);
    ctx.fillRect(x * world.tile, y * world.tile, world.tile, world.tile);
  }
}

function drawSpawn() {
  const px = editor.spawn.x * world.tile + world.tile / 2;
  const py = editor.spawn.y * world.tile + world.tile / 2;
  ctx.beginPath();
  ctx.arc(px, py, 8, 0, Math.PI * 2);
  ctx.strokeStyle = "#7ee3ff";
  ctx.lineWidth = 2;
  ctx.stroke();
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
  if (editor.enabled) {
    drawCollision();
    drawSpawn();
  }
  drawPlayer();
  drawFeedback(now);
  if (rhythm.enabled) drawBeatPulse(now);
}

function updateUi() {
  ui.mode.textContent = rhythm.enabled ? (rhythm.adaptive ? "Adaptive" : "Fixed") : "Free";
  ui.bpm.textContent = rhythm.bpm;
  ui.beat.textContent = rhythm.beatIndex;
  ui.window.textContent = `${rhythm.beatWindowMs}ms`;
  ui.scene.textContent = editor.enabled ? "Edit" : "Play";
  editorUi.panel.style.display = editor.enabled ? "block" : "none";
}

function loop(now) {
  updateBeat(now);
  if (!editor.enabled) {
    tryMove(now);
    tryAutoMove(now);
  }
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
    case "e":
    case "E":
      editor.enabled = !editor.enabled;
      break;
    case "f":
    case "F":
      window.location.href = "./editor/";
      break;
    case "x":
    case "X":
      if (editor.enabled) exportMap();
      break;
    case "l":
    case "L":
      if (editor.enabled) editorUi.file.click();
      break;
    default:
      break;
  }
});

canvas.addEventListener("click", (e) => {
  if (editor.enabled) return;
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
  const tileX = Math.max(0, Math.min(world.width - 1, Math.floor(x / world.tile)));
  const tileY = Math.max(0, Math.min(world.height - 1, Math.floor(y / world.tile)));
  input.target = { x: tileX, y: tileY };
});

canvas.addEventListener("mousedown", (e) => {
  if (!editor.enabled) return;
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
  const tileX = Math.max(0, Math.min(world.width - 1, Math.floor(x / world.tile)));
  const tileY = Math.max(0, Math.min(world.height - 1, Math.floor(y / world.tile)));

  if (e.ctrlKey) {
    editor.spawn = { x: tileX, y: tileY };
    player.x = tileX;
    player.y = tileY;
    exportMap();
    return;
  }

  if (e.shiftKey) {
    toggleCollision(tileX, tileY);
    exportMap();
    return;
  }

  paintTile(tileX, tileY, editor.activeTile);
  exportMap();
});

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

editorUi.file.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      loadMap(data);
    } catch (err) {
      console.error(err);
    }
  };
  reader.readAsText(file);
});

function buildPalette() {
  editorUi.palette.innerHTML = "";
  tilePalette.forEach((tile) => {
    const div = document.createElement("div");
    div.className = `tile${tile.id === editor.activeTile ? " active" : ""}`;
    div.style.background = tile.color;
    div.title = `Tile ${tile.id}`;
    div.addEventListener("click", () => {
      editor.activeTile = tile.id;
      buildPalette();
    });
    editorUi.palette.appendChild(div);
  });
}

function paintTile(x, y, id) {
  editor.tiles[y][x] = id;
}

function toggleCollision(x, y) {
  const key = `${x},${y}`;
  if (editor.collision.has(key)) editor.collision.delete(key);
  else editor.collision.add(key);
}

function isBlocked(x, y) {
  return editor.collision.has(`${x},${y}`);
}

function exportMap() {
  const data = {
    width: world.width,
    height: world.height,
    tiles: editor.tiles,
    collision: Array.from(editor.collision),
    spawn: editor.spawn,
  };
  editorUi.export.value = JSON.stringify(data, null, 2);
  localStorage.setItem(STORAGE_KEY, editorUi.export.value);
}

function loadMap(data) {
  if (!data || !Array.isArray(data.tiles)) return;
  editor.tiles = data.tiles;
  editor.collision = new Set(Array.isArray(data.collision) ? data.collision : []);
  if (data.spawn) {
    editor.spawn = data.spawn;
    player.x = data.spawn.x;
    player.y = data.spawn.y;
  }
  exportMap();
}

function registerJudgment(now, forceMiss = false) {
  if (!rhythm.enabled) {
    registerFeedback("FREE", "#8da2b5");
    return;
  }
  const delta = Math.abs(now - rhythm.lastBeatAt);
  const judgment = forceMiss
    ? { name: "MISS", color: "#ff6b6b" }
    : judgments.find((j) => delta <= j.maxMs) || judgments[judgments.length - 1];
  registerFeedback(judgment.name, judgment.color);
}

function registerFeedback(text, color) {
  feedback.push({ text, color, at: performance.now() });
  if (feedback.length > 3) feedback.shift();
}

function drawFeedback(now) {
  feedback.forEach((item, index) => {
    const age = (now - item.at) / 600;
    if (age > 1) return;
    const alpha = 1 - age;
    ctx.fillStyle = hexToRgba(item.color, alpha);
    ctx.font = "bold 14px Georgia";
    ctx.fillText(item.text, player.x * world.tile + 8, player.y * world.tile - 6 - index * 16);
  });
}

function hexToRgba(hex, alpha) {
  const cleaned = hex.replace("#", "");
  const bigint = parseInt(cleaned, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

buildPalette();
const saved = localStorage.getItem(STORAGE_KEY);
if (saved) {
  try {
    loadMap(JSON.parse(saved));
  } catch {}
}
registerServiceWorker();
requestAnimationFrame(loop);
