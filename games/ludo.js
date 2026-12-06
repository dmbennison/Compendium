// Ludo Game Engine (2 to 4 players seated around the table)
class LudoGame {
  constructor(playerCount) {
    this.playerCount = playerCount;
    // Seat mapping around table:
    // 2 players: Bottom (Red) vs Top (Yellow)
    // 3 players: Bottom (Red), Left (Green), Top (Yellow)
    // 4 players: Bottom (Red), Left (Green), Top (Yellow), Right (Blue)
    const allConfigs = [
      { id: 0, name: "Red", color: "#e63946", light: "#ffccd0", seat: "bottom", startIdx: 0, homeEntry: 50 },
      { id: 1, name: "Green", color: "#2a9d8f", light: "#c7f0ea", seat: "left", startIdx: 13, homeEntry: 11 },
      { id: 2, name: "Yellow", color: "#e9c46a", light: "#fcf0cf", seat: "top", startIdx: 26, homeEntry: 24 },
      { id: 3, name: "Blue", color: "#3a86ff", light: "#cfe2ff", seat: "right", startIdx: 39, homeEntry: 37 }
    ];

    if (playerCount === 2) {
      this.players = [allConfigs[0], allConfigs[2]];
    } else if (playerCount === 3) {
      this.players = [allConfigs[0], allConfigs[1], allConfigs[2]];
    } else {
      this.players = allConfigs;
    }

    // 52 outer track coordinates on 15x15 grid (row, col)
    this.track = [
      [13,6],[12,6],[11,6],[10,6],[9,6],
      [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
      [7,0],[6,0],
      [6,1],[6,2],[6,3],[6,4],[6,5],
      [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
      [0,7],[0,8],
      [1,8],[2,8],[3,8],[4,8],[5,8],
      [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
      [7,14],[8,14],
      [8,13],[8,12],[8,11],[8,10],[8,9],
      [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
      [14,7],[14,6]
    ];

    this.safeSquares = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

    this.homeColumns = {
      0: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]],
      1: [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
      2: [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
      3: [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]]
    };

    this.yards = {
      0: [[11,2],[11,3],[12,2],[12,3]],
      1: [[2,2],[2,3],[3,2],[3,3]],
      2: [[2,11],[2,12],[3,11],[3,12]],
      3: [[11,11],[11,12],[12,11],[12,12]]
    };

    // Each token: progress = -1 (yard), 0..50 (outer track steps from start), 51..56 (home column, 56 = finished)
    this.tokens = {};
    this.players.forEach(p => {
      this.tokens[p.id] = [-1, -1, -1, -1];
    });

    this.turnIdx = 0;
    this.diceValue = null;
    this.hasRolled = false;
    this.movableTokens = [];
    this.winner = null;
    this.statusMsg = "Tap Roll Dice";
  }

  getCurrentPlayer() {
    return this.players[this.turnIdx];
  }

  getSeatRotationAngle() {
    const seat = this.getCurrentPlayer().seat;
    if (seat === "bottom") return 0;
    if (seat === "left") return 90;
    if (seat === "top") return 180;
    if (seat === "right") return -90;
    return 0;
  }

  rollDice() {
    if (this.hasRolled || this.winner) return null;
    this.diceValue = Math.floor(Math.random() * 6) + 1;
    this.hasRolled = true;
    const p = this.getCurrentPlayer();
    this.movableTokens = this.getValidMoves(p.id, this.diceValue);

    if (this.movableTokens.length === 0) {
      this.statusMsg = `Rolled ${this.diceValue} - No moves`;
      setTimeout(() => {
        if (!this.winner) this.nextTurn(false);
      }, 900);
    } else if (this.movableTokens.length === 1) {
      this.statusMsg = `Rolled ${this.diceValue} - Moving...`;
      setTimeout(() => {
        if (!this.winner) this.moveToken(this.movableTokens[0]);
      }, 450);
    } else {
      this.statusMsg = `Rolled ${this.diceValue} - Tap a glowing piece`;
    }
    return this.diceValue;
  }

  getValidMoves(playerId, roll) {
    const list = this.tokens[playerId];
    const valid = [];
    list.forEach((prog, idx) => {
      if (prog === -1 && roll === 6) {
        valid.push(idx);
      } else if (prog >= 0 && prog + roll <= 56) {
        valid.push(idx);
      }
    });
    return valid;
  }

  moveToken(tokenIdx) {
    if (!this.hasRolled || !this.movableTokens.includes(tokenIdx)) return false;
    const p = this.getCurrentPlayer();
    const currentProg = this.tokens[p.id][tokenIdx];
    let bonusTurn = (this.diceValue === 6);

    if (currentProg === -1) {
      this.tokens[p.id][tokenIdx] = 0;
    } else {
      const nextProg = currentProg + this.diceValue;
      this.tokens[p.id][tokenIdx] = nextProg;

      if (nextProg === 56) {
        bonusTurn = true;
      } else if (nextProg <= 50) {
        const globalIdx = (p.startIdx + nextProg) % 52;
        if (!this.safeSquares.has(globalIdx)) {
          // Check captures
          this.players.forEach(other => {
            if (other.id !== p.id) {
              this.tokens[other.id].forEach((oProg, oIdx) => {
                if (oProg >= 0 && oProg <= 50) {
                  const oGlobal = (other.startIdx + oProg) % 52;
                  if (oGlobal === globalIdx) {
                    this.tokens[other.id][oIdx] = -1;
                    bonusTurn = true;
                  }
                }
              });
            }
          });
        }
      }
    }

    // Check win condition
    if (this.tokens[p.id].every(v => v === 56)) {
      this.winner = p;
      this.statusMsg = `${p.name} wins!`;
      return true;
    }

    this.nextTurn(bonusTurn);
    return true;
  }

  nextTurn(keepTurn) {
    this.hasRolled = false;
    this.diceValue = null;
    this.movableTokens = [];
    if (!keepTurn) {
      this.turnIdx = (this.turnIdx + 1) % this.players.length;
    }
    this.statusMsg = keepTurn ? "Bonus roll! Tap Roll" : "Tap Roll Dice";
    if (this.onUpdate) this.onUpdate();
  }

  getTokenCoords(playerId, prog, tokenIdx) {
    const p = this.players.find(pl => pl.id === playerId);
    if (prog === -1) {
      return this.yards[playerId][tokenIdx];
    }
    if (prog <= 50) {
      const globalIdx = (p.startIdx + prog) % 52;
      return this.track[globalIdx];
    }
    return this.homeColumns[playerId][prog - 51];
  }

  handleTap(x, y, size) {
    if (!this.hasRolled || this.movableTokens.length === 0) return;
    const cell = size / 15;
    const p = this.getCurrentPlayer();

    for (const idx of this.movableTokens) {
      const [r, c] = this.getTokenCoords(p.id, this.tokens[p.id][idx], idx);
      const cx = (c + 0.5) * cell;
      const cy = (r + 0.5) * cell;
      if (Math.hypot(x - cx, y - cy) <= cell * 0.75) {
        this.moveToken(idx);
        break;
      }
    }
  }

  draw(ctx, size) {
    const cell = size / 15;
    ctx.clearRect(0, 0, size, size);

    // Base white board
    ctx.fillStyle = "#faf6eb";
    ctx.fillRect(0, 0, size, size);

    // Draw 4 corner yards
    const yardBoxes = [
      { r: 9, c: 0, color: "#e63946", inner: this.yards[0] },
      { r: 0, c: 0, color: "#2a9d8f", inner: this.yards[1] },
      { r: 0, c: 9, color: "#e9c46a", inner: this.yards[2] },
      { r: 9, c: 9, color: "#3a86ff", inner: this.yards[3] }
    ];

    yardBoxes.forEach(yb => {
      ctx.fillStyle = yb.color;
      ctx.fillRect(yb.c * cell, yb.r * cell, 6 * cell, 6 * cell);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect((yb.c + 1) * cell, (yb.r + 1) * cell, 4 * cell, 4 * cell);
      yb.inner.forEach(([ir, ic]) => {
        ctx.beginPath();
        ctx.arc((ic + 0.5) * cell, (ir + 0.5) * cell, cell * 0.38, 0, Math.PI * 2);
        ctx.fillStyle = yb.color;
        ctx.fill();
      });
    });

    // Home columns
    const homeColors = { 0: "#e63946", 1: "#2a9d8f", 2: "#e9c46a", 3: "#3a86ff" };
    Object.keys(this.homeColumns).forEach(id => {
      ctx.fillStyle = homeColors[id];
      this.homeColumns[id].slice(0, 5).forEach(([r, c]) => {
        ctx.fillRect(c * cell, r * cell, cell, cell);
      });
    });

    // Start squares colored
    const starts = [
      { r: 13, c: 6, color: "#e63946" },
      { r: 6, c: 1, color: "#2a9d8f" },
      { r: 1, c: 8, color: "#e9c46a" },
      { r: 8, c: 13, color: "#3a86ff" }
    ];
    starts.forEach(s => {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.c * cell, s.r * cell, cell, cell);
    });

    // Safe star squares
    this.safeSquares.forEach(idx => {
      const [r, c] = this.track[idx];
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.font = `${Math.floor(cell * 0.6)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("★", (c + 0.5) * cell, (r + 0.52) * cell);
    });

    // Center triangles
    const cx = size / 2, cy = size / 2;
    const tris = [
      { pts: [[6*cell,9*cell],[9*cell,9*cell],[cx,cy]], color: "#e63946" },
      { pts: [[6*cell,6*cell],[6*cell,9*cell],[cx,cy]], color: "#2a9d8f" },
      { pts: [[6*cell,6*cell],[9*cell,6*cell],[cx,cy]], color: "#e9c46a" },
      { pts: [[9*cell,6*cell],[9*cell,9*cell],[cx,cy]], color: "#3a86ff" }
    ];
    tris.forEach(t => {
      ctx.beginPath();
      ctx.moveTo(t.pts[0][0], t.pts[0][1]);
      ctx.lineTo(t.pts[1][0], t.pts[1][1]);
      ctx.lineTo(t.pts[2][0], t.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = t.color;
      ctx.fill();
    });

    // Grid lines
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 15; i++) {
      // Skip yard interiors
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }

    // Group tokens by cell to offset stacked pieces
    const cellGroups = {};
    this.players.forEach(p => {
      this.tokens[p.id].forEach((prog, idx) => {
        const [r, c] = this.getTokenCoords(p.id, prog, idx);
        const key = `${r},${c}`;
        if (!cellGroups[key]) cellGroups[key] = [];
        cellGroups[key].push({ p, prog, idx, r, c });
      });
    });

    const curP = this.getCurrentPlayer();
    Object.values(cellGroups).forEach(group => {
      group.forEach((item, i) => {
        const offset = group.length > 1 ? ((i - (group.length - 1) / 2) * cell * 0.22) : 0;
        const px = (item.c + 0.5) * cell + offset;
        const py = (item.r + 0.5) * cell + offset;
        const isMovable = (item.p.id === curP.id && this.movableTokens.includes(item.idx));

        if (isMovable) {
          ctx.beginPath();
          ctx.arc(px, py, cell * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 215, 0, 0.7)";
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(px, py, cell * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = item.p.color;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
      });
    });
  }
}
