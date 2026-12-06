// Main Application Controller for Tabletop Compendium
(() => {
  const launcher = document.getElementById("launcher");
  const tableScreen = document.getElementById("table-screen");
  const setupPanel = document.getElementById("setup-panel");
  const setupTitle = document.getElementById("setup-title");
  const playerCountBtns = document.getElementById("player-count-btns");
  const autoRotateToggle = document.getElementById("auto-rotate-toggle");
  const btnRotateMode = document.getElementById("btn-rotate-mode");
  const gameHeaderTitle = document.getElementById("game-header-title");
  const boardWrapper = document.getElementById("board-wrapper");
  const canvas = document.getElementById("board-canvas");
  const ctx = canvas.getContext("2d");
  const winnerModal = document.getElementById("winner-modal");
  const winnerText = document.getElementById("winner-text");

  const gameConfigs = {
    ludo: { title: "Ludo", counts: [2, 3, 4], hasDice: true },
    snakes: { title: "Slides & Ladders", counts: [2, 3, 4], hasDice: true },
    chinese: { title: "Chinese Checkers", counts: [2, 3, 4, 6], hasDice: false },
    checkers: { title: "Checkers", counts: [2], hasDice: false }
  };

  let selectedGameKey = null;
  let selectedPlayerCount = 2;
  let autoRotate = true;
  let currentGame = null;
  let boardSize = 400;

  // Game selection buttons
  document.querySelectorAll(".game-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      selectedGameKey = btn.dataset.game;
      const cfg = gameConfigs[selectedGameKey];
      setupTitle.textContent = cfg.title;
      playerCountBtns.innerHTML = "";
      selectedPlayerCount = cfg.counts[0];

      cfg.counts.forEach((cnt, idx) => {
        const pill = document.createElement("button");
        pill.className = "pill-btn" + (idx === 0 ? " active" : "");
        pill.textContent = `${cnt} Players`;
        pill.addEventListener("click", () => {
          document.querySelectorAll(".pill-btn").forEach(p => p.classList.remove("active"));
          pill.classList.add("active");
          selectedPlayerCount = cnt;
        });
        playerCountBtns.appendChild(pill);
      });

      setupPanel.classList.remove("hidden");
    });
  });

  document.getElementById("cancel-setup").addEventListener("click", () => {
    setupPanel.classList.add("hidden");
  });

  document.getElementById("start-game").addEventListener("click", () => {
    autoRotate = autoRotateToggle.checked;
    updateRotateBtnLabel();
    startGame(selectedGameKey, selectedPlayerCount);
  });

  document.getElementById("btn-menu").addEventListener("click", returnToMenu);
  document.getElementById("btn-modal-menu").addEventListener("click", returnToMenu);

  document.getElementById("btn-play-again").addEventListener("click", () => {
    winnerModal.classList.add("hidden");
    startGame(selectedGameKey, selectedPlayerCount);
  });

  btnRotateMode.addEventListener("click", () => {
    autoRotate = !autoRotate;
    updateRotateBtnLabel();
    renderAll();
  });

  function updateRotateBtnLabel() {
    btnRotateMode.textContent = `🔄 Rotate: ${autoRotate ? "ON" : "OFF"}`;
  }

  function returnToMenu() {
    winnerModal.classList.add("hidden");
    tableScreen.classList.remove("active");
    launcher.classList.add("active");
    currentGame = null;
  }

  function startGame(key, count) {
    launcher.classList.remove("active");
    tableScreen.classList.add("active");
    winnerModal.classList.add("hidden");
    gameHeaderTitle.textContent = gameConfigs[key].title;

    if (key === "ludo") currentGame = new LudoGame(count);
    else if (key === "snakes") currentGame = new SnakesGame(count);
    else if (key === "chinese") currentGame = new ChineseCheckersGame(count);
    else if (key === "checkers") currentGame = new CheckersGame();

    currentGame.onUpdate = () => renderAll();
    resizeBoard();
    renderAll();
  }

  function resizeBoard() {
    if (!tableScreen.classList.contains("active")) return;
    const arena = document.querySelector(".table-arena");
    const rect = arena.getBoundingClientRect();
    // Leave room around edges for seated player HUDs
    const minDim = Math.min(rect.width - 170, rect.height - 170);
    boardSize = Math.max(240, Math.min(680, minDim));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = boardSize * dpr;
    canvas.height = boardSize * dpr;
    canvas.style.width = `${boardSize}px`;
    canvas.style.height = `${boardSize}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (currentGame) currentGame.draw(ctx, boardSize);
  }

  window.addEventListener("resize", resizeBoard);

  // Handle Touch / Click coordinates accurately even when board is CSS rotated
  canvas.addEventListener("pointerdown", (e) => {
    if (!currentGame || currentGame.winner) return;
    const rect = canvas.getBoundingClientRect();
    // Center-relative coordinates
    const cx = e.clientX - (rect.left + rect.width / 2);
    const cy = e.clientY - (rect.top + rect.height / 2);

    const angleDeg = autoRotate ? currentGame.getSeatRotationAngle() : 0;
    const rad = (-angleDeg * Math.PI) / 180;
    const rotX = cx * Math.cos(rad) - cy * Math.sin(rad);
    const rotY = cx * Math.sin(rad) + cy * Math.cos(rad);

    const boardX = rotX + boardSize / 2;
    const boardY = rotY + boardSize / 2;

    currentGame.handleTap(boardX, boardY, boardSize);
    renderAll();
  });

  function renderAll() {
    if (!currentGame) return;

    // Rotate board toward active player's seat if enabled
    const angle = autoRotate ? currentGame.getSeatRotationAngle() : 0;
    boardWrapper.style.transform = `rotate(${angle}deg)`;

    currentGame.draw(ctx, boardSize);
    renderSeatHUDs();

    if (currentGame.winner) {
      winnerText.textContent = `${currentGame.winner.name} Wins!`;
      winnerModal.classList.remove("hidden");
    }
  }

  function renderSeatHUDs() {
    const seatIds = ["bottom", "top", "left", "right", "top-left", "bottom-right"];
    seatIds.forEach(s => {
      const el = document.querySelector(`.seat-${s}`);
      if (el) {
        el.classList.remove("visible", "active-turn");
        el.innerHTML = "";
      }
    });

    const activePlayer = currentGame.getCurrentPlayer();
    const hasDice = gameConfigs[selectedGameKey].hasDice;

    currentGame.players.forEach(p => {
      const hud = document.querySelector(`.seat-${p.seat}`);
      if (!hud) return;
      const isTurn = p.id === activePlayer.id;
      hud.classList.add("visible");
      if (isTurn) hud.classList.add("active-turn");

      const nameRow = document.createElement("div");
      nameRow.className = "seat-name";
      nameRow.innerHTML = `<span class="seat-dot" style="background:${p.color}"></span><span>${p.name}</span>`;
      hud.appendChild(nameRow);

      const status = document.createElement("div");
      status.className = "seat-status";
      status.textContent = isTurn ? currentGame.statusMsg : "Waiting...";
      hud.appendChild(status);

      if (hasDice) {
        const diceBtn = document.createElement("button");
        diceBtn.className = "dice-btn";
        const diceFaces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
        if (isTurn) {
          if (currentGame.diceValue) {
            diceBtn.textContent = `${diceFaces[currentGame.diceValue - 1]} (${currentGame.diceValue})`;
            diceBtn.disabled = true;
          } else {
            diceBtn.textContent = "🎲 Roll Dice";
            diceBtn.disabled = !!currentGame.isAnimating;
            diceBtn.addEventListener("click", () => {
              currentGame.rollDice();
              renderAll();
            });
          }
        } else {
          diceBtn.textContent = "🎲";
          diceBtn.disabled = true;
        }
        hud.appendChild(diceBtn);
      }
    });
  }
})();
