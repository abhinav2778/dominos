/* ══════════════════════════════════════════════════════════
   DOMINOES — Full Game Logic
   28 tiles (double-six set), 2-4 players, Classic & Block mode
   ══════════════════════════════════════════════════════════ */

// ── Player colours ─────────────────────────────────────────
const PLAYER_COLORS = ['#E74C3C','#3498DB','#2ECC71','#F39C12'];
const PLAYER_DEFAULTS = ['Player 1','Player 2','Player 3','Player 4'];

// ── State ───────────────────────────────────────────────────
let G = {};          // game state
let UI = {           // dashboard state
  playerCount: 2,
  gameMode: 'classic'
};

// ── On load: build dashboard ────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderPlayerNameInputs();
  updateStepperButtons();
});

// ── Dashboard helpers ───────────────────────────────────────
function adjustPlayers(delta) {
  UI.playerCount = Math.max(2, Math.min(4, UI.playerCount + delta));
  document.getElementById('player-count-display').textContent = UI.playerCount;
  renderPlayerNameInputs();
  updateStepperButtons();
}

function updateStepperButtons() {
  document.getElementById('btn-minus').disabled = UI.playerCount <= 2;
  document.getElementById('btn-plus').disabled  = UI.playerCount >= 4;
}

function renderPlayerNameInputs() {
  const list = document.getElementById('player-names-list');
  list.innerHTML = '';
  for (let i = 0; i < UI.playerCount; i++) {
    const existing = list.children[i];
    const prevVal = existing ? existing.querySelector('input').value : PLAYER_DEFAULTS[i];
    const row = document.createElement('div');
    row.className = 'player-name-row';
    row.innerHTML = `
      <span class="player-color-dot" style="background:${PLAYER_COLORS[i]}"></span>
      <input class="player-name-input" type="text" placeholder="${PLAYER_DEFAULTS[i]}"
             value="${prevVal}" maxlength="16" id="pname-${i}"/>
    `;
    list.appendChild(row);
  }
}

function selectMode(btn) {
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  UI.gameMode = btn.dataset.mode;
}

// ── Build the 28-tile set ────────────────────────────────────
function buildTileSet() {
  const tiles = [];
  for (let a = 0; a <= 6; a++)
    for (let b = a; b <= 6; b++)
      tiles.push({ a, b, id: tiles.length });
  return tiles; // exactly 28
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ── Start game ───────────────────────────────────────────────
function startGame() {
  const names = [];
  for (let i = 0; i < UI.playerCount; i++) {
    const inp = document.getElementById(`pname-${i}`);
    names.push((inp && inp.value.trim()) || PLAYER_DEFAULTS[i]);
  }

  const tiles = shuffle(buildTileSet());

  // Deal: 7 each for 2-3 players, 6 each for 4 players (leaves boneyard)
  const handSize = UI.playerCount <= 3 ? 7 : 6;

  const players = names.map((name, i) => ({
    id: i,
    name,
    color: PLAYER_COLORS[i],
    hand: tiles.splice(0, handSize),
    score: 0,
    passedThisTurn: false
  }));

  G = {
    players,
    boneyard: tiles,
    chain: [],          // { tile, flipped, position: 'left'|'right'|'mid' }
    leftEnd: null,      // pip value at left end of chain
    rightEnd: null,     // pip value at right end of chain
    currentPlayer: 0,
    mode: UI.gameMode,
    selectedTile: null, // index into current player's hand
    gameOver: false,
    consecutivePasses: 0
  };

  // Determine who goes first: highest double, or heaviest tile
  let startPlayer = 0;
  let bestDouble = -1;
  for (let i = 0; i < players.length; i++) {
    for (const t of players[i].hand) {
      if (t.a === t.b && t.a > bestDouble) {
        bestDouble = t.a;
        startPlayer = i;
      }
    }
  }
  if (bestDouble === -1) {
    // No doubles – find heaviest tile
    let bestSum = -1;
    for (let i = 0; i < players.length; i++) {
      for (const t of players[i].hand) {
        if (t.a + t.b > bestSum) { bestSum = t.a + t.b; startPlayer = i; }
      }
    }
  }
  G.currentPlayer = startPlayer;

  showScreen('game');
  renderAll();
  showToast(`${G.players[G.currentPlayer].name} goes first!`);
}

// ── Screen switcher ──────────────────────────────────────────
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(`screen-${name}`).classList.add('active');
}

function backToDashboard() {
  showScreen('dashboard');
  renderPlayerNameInputs();
  updateStepperButtons();
}

function toggleRules() {
  document.getElementById('rules-panel').classList.toggle('hidden');
}

// ── Render everything ────────────────────────────────────────
function renderAll() {
  renderPlayersPanel();
  renderBoard();
  renderHand();
}

// ── Players panel ────────────────────────────────────────────
function renderPlayersPanel() {
  const panel = document.getElementById('players-panel');
  panel.innerHTML = '';
  G.players.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'player-card' + (i === G.currentPlayer ? ' active-turn' : '');
    card.innerHTML = `
      <div class="player-card-name">
        <span class="player-dot" style="background:${p.color}"></span>
        <span>${esc(p.name)}</span>
      </div>
      <div class="player-card-tiles">🁣 ${p.hand.length} tile${p.hand.length !== 1 ? 's' : ''}</div>
      <div class="player-card-score">Points: ${p.score}</div>
      ${i === G.currentPlayer ? '<div class="turn-indicator">▶ Your turn</div>' : ''}
    `;
    panel.appendChild(card);
  });
}

// ── Board ────────────────────────────────────────────────────
function renderBoard() {
  document.getElementById('boneyard-count').textContent = G.boneyard.length;

  const drawBtn = document.getElementById('btn-draw');
  const canDraw = G.boneyard.length > 0 && !G.gameOver && G.mode === 'classic';
  drawBtn.disabled = !canDraw;

  const hint = document.getElementById('board-hint');
  hint.style.display = G.chain.length === 0 ? 'block' : 'none';

  const chain = document.getElementById('board-chain');
  chain.innerHTML = '';

  // Show "place left" button if tile selected and chain has tiles
  if (G.selectedTile !== null && G.chain.length > 0) {
    const selTile = G.players[G.currentPlayer].hand[G.selectedTile];
    const canL = canFitEnd(selTile, 'left');
    const canR = canFitEnd(selTile, 'right');

    if (canL) {
      const btnW = document.createElement('div');
      btnW.className = 'end-btn-wrap';
      const btn = document.createElement('button');
      btn.className = 'place-end-btn';
      btn.textContent = `← Place Left (${G.leftEnd})`;
      btn.onclick = () => placeTile('left');
      btnW.appendChild(btn);
      chain.appendChild(btnW);
    }
  }

  // Draw chain tiles
  G.chain.forEach((entry, idx) => {
    const el = buildTileEl(entry.tile, entry.flipped, 'h');
    if (idx === 0) el.classList.add('board-left');
    if (idx === G.chain.length - 1) el.classList.add('board-right');
    chain.appendChild(el);
  });

  // Show "place right" button
  if (G.selectedTile !== null && G.chain.length > 0) {
    const selTile = G.players[G.currentPlayer].hand[G.selectedTile];
    const canR = canFitEnd(selTile, 'right');

    if (canR) {
      const btnW = document.createElement('div');
      btnW.className = 'end-btn-wrap';
      const btn = document.createElement('button');
      btn.className = 'place-end-btn';
      btn.textContent = `Place Right (${G.rightEnd}) →`;
      btn.onclick = () => placeTile('right');
      btnW.appendChild(btn);
      chain.appendChild(btnW);
    }
  }
}

// ── Hand ─────────────────────────────────────────────────────
function renderHand() {
  const player = G.players[G.currentPlayer];
  document.getElementById('hand-label').textContent =
    `${player.name}'s Hand (${player.hand.length} tile${player.hand.length !== 1 ? 's' : ''})`;

  const container = document.getElementById('hand-tiles');
  container.innerHTML = '';

  const playable = G.chain.length === 0
    ? player.hand.map((_, i) => i)  // first move: all tiles playable
    : player.hand.map((t, i) => canFitAny(t) ? i : -1).filter(i => i !== -1);

  const canPlayAny = playable.length > 0;

  // Show pass button
  const passBtn = document.getElementById('btn-pass');
  const showPass = !canPlayAny && (G.boneyard.length === 0 || G.mode === 'block');
  passBtn.classList.toggle('hidden', !showPass || G.gameOver);

  player.hand.forEach((tile, idx) => {
    const isPlayable = playable.includes(idx);
    const isSelected = G.selectedTile === idx;

    const el = buildTileEl(tile, false, 'h');
    el.classList.add(isPlayable ? 'playable' : 'unplayable');
    if (isSelected) el.classList.add('selected');
    if (isPlayable && !G.gameOver) {
      el.onclick = () => onTileClick(idx);
    }

    container.appendChild(el);
  });

  // Placement hint
  let hint = container.parentElement.querySelector('.placement-hint');
  if (!hint) {
    hint = document.createElement('div');
    hint.className = 'placement-hint';
    container.parentElement.insertBefore(hint, container.nextSibling);
  }
  if (G.selectedTile !== null && G.chain.length > 0) {
    hint.textContent = 'Now click ← Place Left or Place Right → on the board above';
  } else if (G.selectedTile !== null && G.chain.length === 0) {
    hint.textContent = 'First tile! It will be placed automatically.';
  } else if (canPlayAny) {
    hint.textContent = 'Tap a highlighted tile to select it.';
  } else if (G.boneyard.length > 0 && G.mode === 'classic') {
    hint.textContent = 'No playable tiles — draw from the boneyard.';
  } else {
    hint.textContent = 'No moves available — pass your turn.';
  }
}

// ── Tile click (hand) ─────────────────────────────────────────
function onTileClick(idx) {
  if (G.gameOver) return;
  if (G.selectedTile === idx) {
    // Deselect
    G.selectedTile = null;
    renderBoard();
    renderHand();
    return;
  }
  const tile = G.players[G.currentPlayer].hand[idx];
  if (!canFitAny(tile) && G.chain.length > 0) return; // unplayable

  G.selectedTile = idx;

  // If first tile on board, place immediately
  if (G.chain.length === 0) {
    placeTile('first');
    return;
  }

  // Otherwise highlight and show end buttons
  renderBoard();
  renderHand();
}

// ── Place tile logic ──────────────────────────────────────────
function placeTile(side) {
  const player = G.players[G.currentPlayer];
  const tileIdx = G.selectedTile;
  if (tileIdx === null) return;
  const tile = player.hand[tileIdx];

  let flipped = false;

  if (side === 'first') {
    // Place as-is, left end = a, right end = b
    G.chain.push({ tile, flipped: false });
    G.leftEnd = tile.a;
    G.rightEnd = tile.b;
  } else if (side === 'left') {
    // We need tile.a or tile.b to match G.leftEnd
    if (tile.b === G.leftEnd) {
      flipped = false;
    } else if (tile.a === G.leftEnd) {
      flipped = true; // flip so b faces right (into chain), a becomes new left
    }
    G.chain.unshift({ tile, flipped });
    G.leftEnd = flipped ? tile.b : tile.a;
  } else if (side === 'right') {
    // We need tile.a or tile.b to match G.rightEnd
    if (tile.a === G.rightEnd) {
      flipped = false;
    } else if (tile.b === G.rightEnd) {
      flipped = true; // flip so a faces left, b becomes new right
    }
    G.chain.push({ tile, flipped });
    G.rightEnd = flipped ? tile.a : tile.b;
  }

  // Remove from hand
  player.hand.splice(tileIdx, 1);
  G.selectedTile = null;
  G.consecutivePasses = 0;

  // Check win
  if (player.hand.length === 0) {
    endGame(player.id, 'emptied hand');
    return;
  }

  nextTurn();
}

// ── Draw tile ─────────────────────────────────────────────────
function drawTile() {
  if (G.boneyard.length === 0 || G.gameOver) return;
  const player = G.players[G.currentPlayer];
  const drawn = G.boneyard.pop();
  player.hand.push(drawn);
  G.selectedTile = null;
  showToast(`${player.name} drew a tile.`);
  G.consecutivePasses = 0;
  renderAll();
}

// ── Pass turn ─────────────────────────────────────────────────
function passTurn() {
  if (G.gameOver) return;
  const player = G.players[G.currentPlayer];
  showToast(`${player.name} passed.`);
  G.consecutivePasses++;
  G.selectedTile = null;

  // If all players pass in a row → blocked game
  if (G.consecutivePasses >= G.players.length) {
    endGame(null, 'blocked');
    return;
  }

  nextTurn();
}

// ── Next turn ─────────────────────────────────────────────────
function nextTurn() {
  G.currentPlayer = (G.currentPlayer + 1) % G.players.length;
  renderAll();
}

// ── Can fit checks ────────────────────────────────────────────
function canFitEnd(tile, side) {
  if (G.chain.length === 0) return true;
  const end = side === 'left' ? G.leftEnd : G.rightEnd;
  return tile.a === end || tile.b === end;
}

function canFitAny(tile) {
  if (G.chain.length === 0) return true;
  return canFitEnd(tile, 'left') || canFitEnd(tile, 'right');
}

// ── End game ───────────────────────────────────────────────────
function endGame(winnerId, reason) {
  G.gameOver = true;

  // Calculate pip totals remaining in each hand
  G.players.forEach(p => {
    p.pipTotal = p.hand.reduce((s, t) => s + t.a + t.b, 0);
  });

  let winner;
  if (reason === 'emptied hand') {
    winner = G.players[winnerId];
    // Winner gets points equal to sum of all other players' pips
    winner.score += G.players
      .filter(p => p.id !== winnerId)
      .reduce((s, p) => s + p.pipTotal, 0);
  } else {
    // Blocked: lowest pip total wins; ties split
    const minPips = Math.min(...G.players.map(p => p.pipTotal));
    const winners = G.players.filter(p => p.pipTotal === minPips);
    winner = winners[0];
  }

  showWinScreen(winner, reason);
}

function showWinScreen(winner, reason) {
  document.getElementById('win-title').textContent = `${winner.name} Wins!`;
  document.getElementById('win-subtitle').textContent =
    reason === 'blocked'
      ? 'Game blocked — lowest pip count wins!'
      : 'First to empty their hand!';

  const scoresEl = document.getElementById('win-scores');
  scoresEl.innerHTML = '<div style="color:rgba(255,255,255,0.4);font-size:0.75rem;margin-bottom:4px;text-transform:uppercase;letter-spacing:1px;">Final Pip Counts</div>';
  G.players
    .sort((a, b) => a.pipTotal - b.pipTotal)
    .forEach(p => {
      const row = document.createElement('div');
      row.className = 'win-score-row' + (p.id === winner.id ? ' winner' : '');
      row.innerHTML = `
        <span style="display:flex;align-items:center;gap:6px">
          <span style="width:8px;height:8px;border-radius:50%;background:${p.color};display:inline-block"></span>
          ${esc(p.name)}${p.id === winner.id ? ' 🏆' : ''}
        </span>
        <span>${p.pipTotal} pips · ${p.hand.length} tiles</span>
      `;
      scoresEl.appendChild(row);
    });

  showScreen('win');
}

// ── Build tile DOM element ─────────────────────────────────────
function buildTileEl(tile, flipped, orientation) {
  const el = document.createElement('div');
  el.className = `domino ${orientation}`;

  // When flipped: swap a and b for display
  const a = flipped ? tile.b : tile.a;
  const b = flipped ? tile.a : tile.b;

  const halfA = document.createElement('div');
  halfA.className = 'dom-half';
  halfA.appendChild(buildPipGrid(a));

  const div = document.createElement('div');
  div.className = 'dom-div';

  const halfB = document.createElement('div');
  halfB.className = 'dom-half';
  halfB.appendChild(buildPipGrid(b));

  el.appendChild(halfA);
  el.appendChild(div);
  el.appendChild(halfB);

  return el;
}

// ── Pip grid: classic domino pip positions ────────────────────
const PIP_POSITIONS = {
  0: [],
  1: [[1,1]],
  2: [[0,0],[2,2]],
  3: [[0,0],[1,1],[2,2]],
  4: [[0,0],[0,2],[2,0],[2,2]],
  5: [[0,0],[0,2],[1,1],[2,0],[2,2]],
  6: [[0,0],[0,1],[0,2],[2,0],[2,1],[2,2]],
};

function buildPipGrid(count) {
  const grid = document.createElement('div');
  grid.className = 'pip-grid';
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);width:100%;height:100%;padding:3px;gap:1px;';

  // Build 3×3 cells
  const cells = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const cell = document.createElement('div');
      cell.style.cssText = 'display:flex;align-items:center;justify-content:center;';
      cells.push(cell);
      grid.appendChild(cell);
    }
  }

  // Place pips
  (PIP_POSITIONS[count] || []).forEach(([r, c]) => {
    const dot = document.createElement('span');
    dot.className = 'pip-dot';
    cells[r * 3 + c].appendChild(dot);
  });

  return grid;
}

// ── Toast ─────────────────────────────────────────────────────
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.add('hidden');
    t.classList.remove('show');
  }, 2200);
}

// ── Utility ───────────────────────────────────────────────────
function esc(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}