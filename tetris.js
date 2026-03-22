const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#00f5ff', // I - 청록
  '#ffdd00', // O - 노랑
  '#aa00ff', // T - 보라
  '#00cc44', // S - 초록
  '#ff4444', // Z - 빨강
  '#ff8800', // L - 주황
  '#0066ff', // J - 파랑
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                              // O
  [[0,3,0],[3,3,3],[0,0,0]],                 // T
  [[0,4,4],[4,4,0],[0,0,0]],                 // S
  [[5,5,0],[0,5,5],[0,0,0]],                 // Z
  [[6,0,0],[6,6,6],[0,0,0]],                 // L
  [[0,0,7],[7,7,7],[0,0,0]],                 // J
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');

let board, piece, nextPiece, score, level, lines, paused, gameOver, animId, dropInterval, lastTime, dropCounter;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const id = Math.floor(Math.random() * 7) + 1;
  const matrix = PIECES[id].map(row => [...row]);
  return {
    matrix,
    x: Math.floor(COLS / 2) - Math.floor(matrix[0].length / 2),
    y: 0,
    id,
  };
}

function rotate(matrix) {
  const N = matrix.length;
  const M = matrix[0].length;
  const result = Array.from({ length: M }, () => new Array(N).fill(0));
  for (let r = 0; r < N; r++)
    for (let c = 0; c < M; c++)
      result[c][N - 1 - r] = matrix[r][c];
  return result;
}

function collides(p, b) {
  for (let r = 0; r < p.matrix.length; r++) {
    for (let c = 0; c < p.matrix[r].length; c++) {
      if (!p.matrix[r][c]) continue;
      const nx = p.x + c;
      const ny = p.y + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && b[ny][nx]) return true;
    }
  }
  return false;
}

function merge() {
  piece.matrix.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) board[piece.y + r][piece.x + c] = val;
    });
  });
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(cell => cell !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    const points = [0, 100, 300, 500, 800];
    score += (points[cleared] || 800) * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateUI();
  }
}

function updateUI() {
  document.getElementById('score').textContent = score;
  document.getElementById('level').textContent = level;
  document.getElementById('lines').textContent = lines;
}

function drawBlock(context, x, y, colorId, size = BLOCK) {
  const color = COLORS[colorId];
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);

  // 하이라이트
  context.fillStyle = 'rgba(255,255,255,0.25)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 5);
  context.fillRect(x * size + 1, y * size + 1, 5, size - 2);

  // 그림자
  context.fillStyle = 'rgba(0,0,0,0.3)';
  context.fillRect(x * size + 1, y * size + size - 5, size - 2, 4);
  context.fillRect(x * size + size - 5, y * size + 1, 4, size - 2);
}

function drawGhost() {
  const ghost = { matrix: piece.matrix, x: piece.x, y: piece.y };
  while (!collides({ ...ghost, y: ghost.y + 1 }, board)) ghost.y++;
  if (ghost.y === piece.y) return;

  ghost.matrix.forEach((row, r) => {
    row.forEach((val, c) => {
      if (!val) return;
      const gx = ghost.x + c;
      const gy = ghost.y + r;
      if (gy < 0 || gy >= ROWS) return;
      ctx.strokeStyle = COLORS[val];
      ctx.lineWidth = 1;
      ctx.strokeRect(gx * BLOCK + 1, gy * BLOCK + 1, BLOCK - 2, BLOCK - 2);
    });
  });
}

function draw() {
  // 배경
  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 그리드 선
  ctx.strokeStyle = 'rgba(74,74,138,0.15)';
  ctx.lineWidth = 0.5;
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath(); ctx.moveTo(c * BLOCK, 0); ctx.lineTo(c * BLOCK, canvas.height); ctx.stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath(); ctx.moveTo(0, r * BLOCK); ctx.lineTo(canvas.width, r * BLOCK); ctx.stroke();
  }

  // 고정 블록
  board.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val) drawBlock(ctx, c, r, val);
    });
  });

  // 고스트
  if (!gameOver) drawGhost();

  // 현재 피스
  if (piece) {
    piece.matrix.forEach((row, r) => {
      row.forEach((val, c) => {
        if (val) drawBlock(ctx, piece.x + c, piece.y + r, val);
      });
    });
  }

  // 다음 피스
  nextCtx.fillStyle = '#0d0d1a';
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (nextPiece) {
    const size = 20;
    const offsetX = Math.floor((nextCanvas.width / size - nextPiece.matrix[0].length) / 2);
    const offsetY = Math.floor((nextCanvas.height / size - nextPiece.matrix.length) / 2);
    nextPiece.matrix.forEach((row, r) => {
      row.forEach((val, c) => {
        if (val) {
          nextCtx.fillStyle = COLORS[val];
          nextCtx.fillRect((offsetX + c) * size + 1, (offsetY + r) * size + 1, size - 2, size - 2);
        }
      });
    });
  }
}

function drop() {
  piece.y++;
  if (collides(piece, board)) {
    piece.y--;
    merge();
    clearLines();
    piece = nextPiece;
    nextPiece = randomPiece();
    if (collides(piece, board)) {
      showGameOver();
      return;
    }
  }
}

function hardDrop() {
  while (!collides({ ...piece, y: piece.y + 1 }, board)) piece.y++;
  drop();
  dropCounter = 0;
}

function move(dir) {
  piece.x += dir;
  if (collides(piece, board)) piece.x -= dir;
}

function rotatePiece() {
  const rotated = rotate(piece.matrix);
  const original = piece.matrix;
  piece.matrix = rotated;
  // 벽 킥
  const kicks = [0, 1, -1, 2, -2];
  for (const kick of kicks) {
    piece.x += kick;
    if (!collides(piece, board)) return;
    piece.x -= kick;
  }
  piece.matrix = original;
}

function showGameOver() {
  gameOver = true;
  cancelAnimationFrame(animId);
  document.getElementById('final-score').textContent = score;
  document.getElementById('msg-title').textContent = '게임 오버';
  document.getElementById('msg-sub').innerHTML = '최종 점수: <span id="final-score">' + score + '</span>';
  document.getElementById('message').style.display = 'block';
}

function startGame() {
  board = createBoard();
  score = 0;
  level = 1;
  lines = 0;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropCounter = 0;
  lastTime = 0;
  piece = randomPiece();
  nextPiece = randomPiece();
  updateUI();
  document.getElementById('message').style.display = 'none';
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

function loop(timestamp) {
  if (!paused && !gameOver) {
    const delta = timestamp - lastTime;
    lastTime = timestamp;
    dropCounter += delta;
    if (dropCounter >= dropInterval) {
      drop();
      dropCounter = 0;
    }
  }
  draw();
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':  e.preventDefault(); move(-1); break;
    case 'ArrowRight': e.preventDefault(); move(1); break;
    case 'ArrowDown':  e.preventDefault(); drop(); dropCounter = 0; break;
    case 'ArrowUp':    e.preventDefault(); rotatePiece(); break;
    case 'Space':      e.preventDefault(); hardDrop(); break;
    case 'KeyP':
      paused = !paused;
      if (!paused) lastTime = performance.now();
      break;
  }
});

// 모바일 스와이프 지원
let touchStartX, touchStartY;
canvas.addEventListener('touchstart', e => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });
canvas.addEventListener('touchend', e => {
  if (gameOver || paused) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (Math.abs(dx) > 20) move(dx > 0 ? 1 : -1);
  } else {
    if (dy > 30) hardDrop();
    else if (dy < -20) rotatePiece();
  }
}, { passive: true });

startGame();
