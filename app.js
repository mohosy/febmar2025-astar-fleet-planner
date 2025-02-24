const canvas = document.getElementById("gridCanvas");
const ctx = canvas.getContext("2d");

const randomBtn = document.getElementById("randomBtn");
const solveBtn = document.getElementById("solveBtn");
const clearPathBtn = document.getElementById("clearPathBtn");
const resetBtn = document.getElementById("resetBtn");

const statusStat = document.getElementById("statusStat");
const expandedStat = document.getElementById("expandedStat");
const pathStat = document.getElementById("pathStat");
const runtimeStat = document.getElementById("runtimeStat");

const toolButtons = [...document.querySelectorAll(".tool")];

const COLS = 45;
const ROWS = 25;
const CELL_W = canvas.width / COLS;
const CELL_H = canvas.height / ROWS;

const state = {
  walls: new Set(),
  start: { x: 2, y: 12 },
  goal: { x: 40, y: 12 },
  tool: "wall",
  visitedOrder: [],
  path: [],
  animTimer: null,
  animIndex: 0,
  pathIndex: 0,
  metrics: {
    status: "idle",
    expanded: 0,
    pathLength: 0,
    runtimeMs: 0
  }
};

function key(x, y) {
  return `${x},${y}`;
}

function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function neighbors(cell) {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  const out = [];
  for (const [dx, dy] of dirs) {
    const nx = cell.x + dx;
    const ny = cell.y + dy;
    if (!inBounds(nx, ny)) continue;
    if (state.walls.has(key(nx, ny))) continue;
    out.push({ x: nx, y: ny });
  }
  return out;
}

function reconstruct(cameFrom, endKey) {
  const path = [];
  let cur = endKey;
  while (cur) {
    const [x, y] = cur.split(",").map(Number);
    path.unshift({ x, y });
    cur = cameFrom.get(cur) || null;
  }
  return path;
}

function runAStar() {
  const t0 = performance.now();

  const startKey = key(state.start.x, state.start.y);
  const goalKey = key(state.goal.x, state.goal.y);

  const open = [{ ...state.start, f: manhattan(state.start, state.goal), g: 0 }];
  const openKeys = new Set([startKey]);

  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);

  const visitedOrder = [];

  while (open.length) {
    open.sort((a, b) => a.f - b.f || a.g - b.g);
    const current = open.shift();
    const currentKey = key(current.x, current.y);
    openKeys.delete(currentKey);

    visitedOrder.push({ x: current.x, y: current.y });

    if (currentKey === goalKey) {
      const runtimeMs = performance.now() - t0;
      return {
        found: true,
        path: reconstruct(cameFrom, goalKey),
        visitedOrder,
        runtimeMs
      };
    }

    for (const next of neighbors(current)) {
      const nextKey = key(next.x, next.y);
      const tentative = (gScore.get(currentKey) ?? Infinity) + 1;

      if (tentative < (gScore.get(nextKey) ?? Infinity)) {
        cameFrom.set(nextKey, currentKey);
        gScore.set(nextKey, tentative);

        if (!openKeys.has(nextKey)) {
          const f = tentative + manhattan(next, state.goal);
          open.push({ ...next, g: tentative, f });
          openKeys.add(nextKey);
        }
      }
    }
  }

  const runtimeMs = performance.now() - t0;
  return { found: false, path: [], visitedOrder, runtimeMs };
}

function clearSearchArtifacts() {
  state.visitedOrder = [];
  state.path = [];
  state.animIndex = 0;
  state.pathIndex = 0;

  if (state.animTimer) {
    clearInterval(state.animTimer);
    state.animTimer = null;
  }
}

function setStatus(status) {
  state.metrics.status = status;
}

function updateStats() {
  statusStat.textContent = state.metrics.status;
  expandedStat.textContent = String(state.metrics.expanded);
  pathStat.textContent = String(state.metrics.pathLength);
  runtimeStat.textContent = `${state.metrics.runtimeMs.toFixed(1)} ms`;
}

function drawCell(x, y, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W + 0.5, CELL_H + 0.5);
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#0d1f1b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  state.walls.forEach((cellKey) => {
    const [x, y] = cellKey.split(",").map(Number);
    drawCell(x, y, "#2c5a50");
  });

  const exploredVisible = state.visitedOrder.slice(0, state.animIndex);
  exploredVisible.forEach((cell) => {
    if (!sameCell(cell, state.start) && !sameCell(cell, state.goal)) {
      drawCell(cell.x, cell.y, "rgba(244, 211, 94, 0.45)");
    }
  });

  const pathVisible = state.path.slice(0, state.pathIndex);
  pathVisible.forEach((cell) => {
    if (!sameCell(cell, state.start) && !sameCell(cell, state.goal)) {
      drawCell(cell.x, cell.y, "#4bd0ad");
    }
  });

  drawCell(state.start.x, state.start.y, "#68f3cf");
  drawCell(state.goal.x, state.goal.y, "#f4d35e");

  ctx.strokeStyle = "rgba(110, 178, 160, 0.16)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x += 1) {
    const xp = x * CELL_W;
    ctx.beginPath();
    ctx.moveTo(xp, 0);
    ctx.lineTo(xp, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y += 1) {
    const yp = y * CELL_H;
    ctx.beginPath();
    ctx.moveTo(0, yp);
    ctx.lineTo(canvas.width, yp);
    ctx.stroke();
  }
}

function animateSearch() {
  state.animIndex = 0;
  state.pathIndex = 0;

  state.animTimer = setInterval(() => {
    if (state.animIndex < state.visitedOrder.length) {
      state.animIndex += 2;
      render();
      return;
    }

    if (state.pathIndex < state.path.length) {
      state.pathIndex += 1;
      render();
      return;
    }

    clearInterval(state.animTimer);
    state.animTimer = null;
    setStatus(state.path.length ? "route_found" : "no_route");
    updateStats();
  }, 22);
}

function randomMaze() {
  clearSearchArtifacts();
  state.walls.clear();

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (Math.random() < 0.24) {
        state.walls.add(key(x, y));
      }
    }
  }

  state.walls.delete(key(state.start.x, state.start.y));
  state.walls.delete(key(state.goal.x, state.goal.y));

  state.metrics.expanded = 0;
  state.metrics.pathLength = 0;
  state.metrics.runtimeMs = 0;
  setStatus("maze_ready");
  updateStats();
  render();
}

function canvasToCell(event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  return {
    x: Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL_W))),
    y: Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL_H)))
  };
}

let painting = false;

function applyTool(cell) {
  const k = key(cell.x, cell.y);

  if (state.tool === "wall") {
    if (!sameCell(cell, state.start) && !sameCell(cell, state.goal)) {
      state.walls.add(k);
    }
  } else if (state.tool === "erase") {
    state.walls.delete(k);
  } else if (state.tool === "start") {
    if (!sameCell(cell, state.goal)) {
      state.start = cell;
      state.walls.delete(k);
    }
  } else if (state.tool === "goal") {
    if (!sameCell(cell, state.start)) {
      state.goal = cell;
      state.walls.delete(k);
    }
  }

  setStatus("editing");
  render();
}

canvas.addEventListener("pointerdown", (event) => {
  painting = true;
  clearSearchArtifacts();
  applyTool(canvasToCell(event));
});

canvas.addEventListener("pointermove", (event) => {
  if (!painting) return;
  if (state.tool === "start" || state.tool === "goal") return;
  applyTool(canvasToCell(event));
});

window.addEventListener("pointerup", () => {
  painting = false;
});

toolButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    toolButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.tool = btn.dataset.tool;
  });
});

randomBtn.addEventListener("click", randomMaze);

solveBtn.addEventListener("click", () => {
  clearSearchArtifacts();
  setStatus("solving");

  const result = runAStar();
  state.visitedOrder = result.visitedOrder;
  state.path = result.path;

  state.metrics.expanded = result.visitedOrder.length;
  state.metrics.pathLength = result.path.length ? result.path.length - 1 : 0;
  state.metrics.runtimeMs = result.runtimeMs;
  updateStats();

  animateSearch();
});

clearPathBtn.addEventListener("click", () => {
  clearSearchArtifacts();
  state.metrics.expanded = 0;
  state.metrics.pathLength = 0;
  state.metrics.runtimeMs = 0;
  setStatus("idle");
  updateStats();
  render();
});

resetBtn.addEventListener("click", () => {
  clearSearchArtifacts();
  state.walls.clear();
  state.start = { x: 2, y: 12 };
  state.goal = { x: 40, y: 12 };
  state.metrics.expanded = 0;
  state.metrics.pathLength = 0;
  state.metrics.runtimeMs = 0;
  setStatus("idle");
  updateStats();
  render();
});

updateStats();
render();
