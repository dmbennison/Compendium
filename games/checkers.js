// Classic Checkers / Draughts (2 Players face-to-face)
class CheckersGame {
  constructor() {
    this.players = [
      { id: 0, name: "Crimson", color: "#d62828", seat: "bottom", dir: -1, kingRow: 0 },
      { id: 1, name: "Obsidian", color: "#2b2d42", seat: "top", dir: 1, kingRow: 7 }
    ];
    this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          if (r < 3) this.board[r][c] = { player: 1, king: false };
          else if (r > 4) this.board[r][c] = { player: 0, king: false };
        }
      }
    }
    this.turnIdx = 0;
    this.selected = null;
    this.mustContinuePiece = null;
    this.validMoves = [];
    this.winner = null;
    this.statusMsg = "Select a piece to move";
  }

  getCurrentPlayer() {
    return this.players[this.turnIdx];
  }

  getSeatRotationAngle() {
    return this.getCurrentPlayer().seat === "bottom" ? 0 : 180;
  }

  getPieceMoves(r, c, jumpsOnly = false) {
    const piece = this.board[r][c];
    if (!piece) return [];
    const p = this.players[piece.player];
    const rowDirs = piece.king ? [-1, 1] : [p.dir];
    const colDirs = [-1, 1];
    const jumps = [];
    const steps = [];

    rowDirs.forEach(dr => {
      colDirs.forEach(dc => {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const adj = this.board[nr][nc];
          if (!adj && !jumpsOnly) {
            steps.push({ toR: nr, toC: nc, capR: null, capC: null });
          } else if (adj && adj.player !== piece.player) {
            const jr = nr + dr, jc = nc + dc;
            if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !this.board[jr][jc]) {
              jumps.push({ toR: jr, toC: jc, capR: nr, capC: nc });
            }
          }
        }
      });
    });

    return jumps.length > 0 ? jumps : (jumpsOnly ? [] : steps);
  }

  playerHasAnyJump(playerId) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const pc = this.board[r][c];
        if (pc && pc.player === playerId && this.getPieceMoves(r, c, true).length > 0) {
          return true;
        }
      }
    }
    return false;
  }

  playerHasAnyMove(playerId) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const pc = this.board[r][c];
        if (pc && pc.player === playerId && this.getPieceMoves(r, c, false).length > 0) {
          return true;
        }
      }
    }
    return false;
  }

  handleTap(x, y, size) {
    if (this.winner) return;
    const cell = size / 8;
    const c = Math.floor(x / cell);
    const r = Math.floor(y / cell);
    if (r < 0 || r >= 8 || c < 0 || c >= 8) return;

    const p = this.getCurrentPlayer();
    const forceJump = this.playerHasAnyJump(p.id);

    // Check if tapping a valid destination for currently selected piece
    if (this.selected) {
      const move = this.validMoves.find(m => m.toR === r && m.toC === c);
      if (move) {
        const piece = this.board[this.selected.r][this.selected.c];
        this.board[this.selected.r][this.selected.c] = null;
        this.board[r][c] = piece;

        let promoted = false;
        if (!piece.king && r === p.kingRow) {
          piece.king = true;
          promoted = true;
        }

        if (move.capR !== null) {
          this.board[move.capR][move.capC] = null;
          const nextJumps = promoted ? [] : this.getPieceMoves(r, c, true);
          if (nextJumps.length > 0) {
            this.selected = { r, c };
            this.mustContinuePiece = { r, c };
            this.validMoves = nextJumps;
            this.statusMsg = "Multi-jump! Keep jumping";
            if (this.onUpdate) this.onUpdate();
            return;
          }
        }

        // End turn
        this.selected = null;
        this.mustContinuePiece = null;
        this.validMoves = [];
        this.turnIdx = 1 - this.turnIdx;
        const nextP = this.getCurrentPlayer();

        if (!this.playerHasAnyMove(nextP.id)) {
          this.winner = p;
          this.statusMsg = `${p.name} wins!`;
        } else {
          this.statusMsg = this.playerHasAnyJump(nextP.id) ? "Jump available!" : "Select a piece to move";
        }
        if (this.onUpdate) this.onUpdate();
        return;
      }
    }

    // Otherwise select a piece
    if (this.mustContinuePiece) return;
    const tapped = this.board[r][c];
    if (tapped && tapped.player === p.id) {
      const moves = this.getPieceMoves(r, c, forceJump);
      if (forceJump && moves.length === 0) {
        this.statusMsg = "Mandatory jump available!";
        if (this.onUpdate) this.onUpdate();
        return;
      }
      this.selected = { r, c };
      this.validMoves = moves;
      this.statusMsg = moves.length > 0 ? "Tap highlighted square" : "No moves for piece";
      if (this.onUpdate) this.onUpdate();
    }
  }

  draw(ctx, size) {
    const cell = size / 8;
    ctx.clearRect(0, 0, size, size);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const isDark = (r + c) % 2 === 1;
        ctx.fillStyle = isDark ? "#6f4e37" : "#f3e5ab";
        ctx.fillRect(c * cell, r * cell, cell, cell);

        if (this.selected && this.selected.r === r && this.selected.c === c) {
          ctx.fillStyle = "rgba(255, 209, 102, 0.55)";
          ctx.fillRect(c * cell, r * cell, cell, cell);
        }

        if (this.validMoves.some(m => m.toR === r && m.toC === c)) {
          ctx.beginPath();
          ctx.arc((c + 0.5) * cell, (r + 0.5) * cell, cell * 0.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ffd166";
          ctx.fill();
        }

        const pc = this.board[r][c];
        if (pc) {
          const cx = (c + 0.5) * cell;
          const cy = (r + 0.5) * cell;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.37, 0, Math.PI * 2);
          ctx.fillStyle = pc.player === 0 ? "#d62828" : "#222638";
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = pc.player === 0 ? "#ff9b9b" : "#8d99ae";
          ctx.stroke();

          if (pc.king) {
            ctx.fillStyle = "#ffd166";
            ctx.font = `bold ${Math.floor(cell * 0.42)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("♛", cx, cy + 1);
          }
        }
      }
    }
  }
}
