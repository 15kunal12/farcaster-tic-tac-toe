// Game state
const cells = Array.from(document.querySelectorAll(".cell"));
const statusText = document.getElementById("statusText");
const restartBtn = document.getElementById("restartBtn");
const modeChips = Array.from(document.querySelectorAll(".mode-toggle .chip"));
const diffRow = document.getElementById("difficultyRow");
const diffChips = Array.from(document.querySelectorAll(".difficulty .chip"));

let board, current, gameOver, mode, difficulty;

const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8], // rows
  [0,3,6],[1,4,7],[2,5,8], // cols
  [0,4,8],[2,4,6]          // diags
];

init();

function init() {
  board = Array(9).fill(null);
  current = "X";
  gameOver = false;
  mode = document.querySelector('.mode-toggle .chip.active')?.dataset.mode || 'friend';
  difficulty = document.querySelector('.difficulty .chip.active')?.dataset.diff || 'easy';
  updateUI();
  wireEvents();
}

function wireEvents(){
  cells.forEach(c => {
    c.textContent = "";
    c.className = "cell";
    c.addEventListener("click", onCellClick);
  });
  restartBtn.addEventListener("click", reset);
  modeChips.forEach(chip => chip.addEventListener("click", onModeChange));
  diffChips.forEach(chip => chip.addEventListener("click", onDiffChange));
}

function onModeChange(e){
  modeChips.forEach(c => c.classList.remove("active"));
  e.currentTarget.classList.add("active");
  mode = e.currentTarget.dataset.mode;
  diffRow.hidden = mode !== "computer";
  reset();
}

function onDiffChange(e){
  diffChips.forEach(c => c.classList.remove("active"));
  e.currentTarget.classList.add("active");
  difficulty = e.currentTarget.dataset.diff;
  reset();
}

function reset(){
  board = Array(9).fill(null);
  current = "X";
  gameOver = false;
  cells.forEach(c => {
    c.textContent = "";
    c.className = "cell";
    c.disabled = false;
  });
  updateStatus();
  if(mode === "computer" && current === "O"){
    aiMove(); // (we always start X, so this won't run unless you change starter)
  }
}

function onCellClick(e){
  const idx = +e.currentTarget.dataset.idx;
  if (gameOver || board[idx]) return;
  makeMove(idx, current);
  const winner = getWinner(board);
  if (winner || isFull(board)) {
    endGame(winner);
    return;
  }
  swapTurn();
  if (mode === "computer" && current === "O") {
    // Small delay for UX
    setTimeout(aiMove, 180);
  }
}

function swapTurn(){
  current = current === "X" ? "O" : "X";
  updateStatus();
}

function updateUI(){
  // show/hide difficulty
  diffRow.hidden = mode !== "computer";
  updateStatus();
}

function updateStatus(){
  if (gameOver) return;
  statusText.textContent = `${current}’s turn`;
}

function makeMove(idx, player){
  board[idx] = player;
  const cell = cells[idx];
  cell.textContent = player;
  cell.classList.add(player.toLowerCase());
  cell.disabled = true;
}

function endGame(winner){
  gameOver = true;
  cells.forEach(c => c.disabled = true);
  if (winner) {
    statusText.textContent = `${winner} wins!`;
    const line = WIN_LINES.find(([a,b,c]) => board[a] && board[a]===board[b] && board[a]===board[c]);
    if (line) line.forEach(i => cells[i].classList.add("win"));
  } else {
    statusText.textContent = `It's a draw.`;
  }
}

function getWinner(b){
  for (const [a,b2,c] of WIN_LINES){
    if (b[a] && b[a] === b[b2] && b[a] === b[c]) return b[a];
  }
  return null;
}
function isFull(b){ return b.every(Boolean); }
function availableMoves(b){ return b.map((v,i)=>v?null:i).filter(v=>v!==null); }

// --- AI ---

function aiMove(){
  let idx;
  if (difficulty === "easy") {
    idx = randomMove(board);
  } else if (difficulty === "medium") {
    idx = mediumMove(board);
  } else {
    idx = bestMoveMinimax(board, "O").index;
  }
  makeMove(idx, "O");
  const winner = getWinner(board);
  if (winner || isFull(board)) {
    endGame(winner);
  } else {
    swapTurn();
  }
}

function randomMove(b){
  const moves = availableMoves(b);
  return moves[(Math.random()*moves.length)|0];
}

// Medium: take win if exists; block if needed; otherwise center -> corner -> random
function mediumMove(b){
  // 1) win
  const win = findTactical(b, "O");
  if (win != null) return win;
  // 2) block
  const block = findTactical(b, "X");
  if (block != null) return block;
  // 3) center
  if (!b[4]) return 4;
  // 4) corner
  const corners = [0,2,6,8].filter(i=>!b[i]);
  if (corners.length) return corners[(Math.random()*corners.length)|0];
  // 5) random
  return randomMove(b);
}

function findTactical(b, p){
  for (const [a,c,d] of WIN_LINES){
    const line = [a,c,d];
    const marks = line.map(i => b[i]);
    if (marks.filter(m => m===p).length === 2 && marks.includes(null)) {
      return line[marks.indexOf(null)];
    }
  }
  return null;
}

// Hard: full minimax with pruning
function bestMoveMinimax(b, aiPlayer){
  const huPlayer = aiPlayer === "O" ? "X" : "O";
  const res = minimax(b.slice(), aiPlayer, aiPlayer, huPlayer, -Infinity, Infinity);
  return res;
}

function minimax(b, player, aiPlayer, huPlayer, alpha, beta){
  const winner = getWinner(b);
  if (winner === aiPlayer) return { score: 10, index: null };
  if (winner === huPlayer) return { score: -10, index: null };
  if (isFull(b)) return { score: 0, index: null };

  const isMax = player === aiPlayer;
  let best = { score: isMax ? -Infinity : Infinity, index: null };

  for (const idx of availableMoves(b)){
    b[idx] = player;
    const next = minimax(b, player === "X" ? "O" : "X", aiPlayer, huPlayer, alpha, beta);
    b[idx] = null;

    const score = next.score + heuristic(b, aiPlayer); // tiny tie-breaker to prefer quicker wins
    if (isMax) {
      if (score > best.score) best = { score, index: idx };
      alpha = Math.max(alpha, score);
    } else {
      if (score < best.score) best = { score, index: idx };
      beta = Math.min(beta, score);
    }
    if (beta <= alpha) break; // prune
  }
  return best;
}

// Light heuristic: favor center, then corners, slight value for 2-in-line potential
function heuristic(b, ai){
  let val = 0;
  if (b[4] === ai) val += 0.2;
  [0,2,6,8].forEach(i => { if (b[i] === ai) val += 0.1; });
  for (const [a,c,d] of WIN_LINES){
    const marks = [b[a],b[c],b[d]];
    const aiCount = marks.filter(m => m===ai).length;
    const empty = marks.filter(m => !m).length;
    if (aiCount===1 && empty===2) val += 0.05;
    if (aiCount===2 && empty===1) val += 0.15;
  }
  return val / 100; // keep it very small
}
