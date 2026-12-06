// Chinese Checkers (Sternhalma) for 2, 3, 4, or 6 players around the table
class ChineseCheckersGame {
  constructor(playerCount) {
    this.playerCount = playerCount;
    // Star points numbered 0..5 clockwise starting from Bottom point:
    // 0: Bottom, 1: Bottom-Left, 2: Top-Left, 3: Top, 4: Top-Right, 5: Bottom-Right
    const cornerMeta = [
      { corner: 0, name: "Red", color: "#e63946", seat: "bottom", angle: 0 },
      { corner: 1, name: "Orange", color: "#f4a261", seat: "left", angle: 60 },
      { corner: 2, name: "Yellow", color: "#e9c46a", seat: "top-left", angle: 120 },
      { corner: 3, name: "Green", color: "#2a9d8f", seat: "top", angle: 180 },
      { corner: 4, name: "Blue", color: "#3a86ff", seat: "right", angle: -120 },
      { corner: 5, name: "Purple", color: "#9b5de5", seat: "bottom-right", angle: -60 }
    ];

    let activeCorners = [];
    if (playerCount === 2) activeCorners = [0, 3];
    else if (playerCount === 3) activeCorners = [0, 2, 4];
    else if (playerCount === 4) activeCorners = [1, 2, 4, 5];
    else activeCorners = [0, 1, 2, 3, 4, 5];

    this.players = activeCorners.map((cIdx, i) => ({
      id: i,
      corner: cIdx,
      targetCorner: (cIdx + 3) % 6,
      name: cornerMeta[cIdx].name,
      color: cornerMeta[cIdx].color,
      seat: cornerMeta[cIdx].seat,
      angle: cornerMeta[cIdx].angle
    }));

    this.buildBoard();
    this.turnIdx = 0;
    this.selectedKey = null;
    this.validMoves = [];
    this.winner = null;
    this.statusMsg = "Select a marble to move";
  }

  buildBoard() {
    // Axial hex coordinates (q, r) for 121-hole Chinese Checkers star
    // A coordinate (q, r, s = -q-r) is on the star if at least two of |q|, |r|, |s| are <= 4
    // and max(|q|, |r|, |s|) <= 8.
    this.nodes = new Map();
    for (let q = -8; q <= 8; q++) {
      for (let r = -8; r <= 8; r++) {
        const s = -q - r;
        const coords = [Math.abs(q), Math.abs(r), Math.abs(s)].sort((a, b) => a - b);
        if (coords[2] <= 8 && coords[1] <= 4) {
          const homeCorner = this.getCornerForCoord(q, r, s);
          this.nodes.set(`${q},${r}`, {
            q, r, s,
            homeCorner,
            occupant: null
          });
        }
      }
    }

    // Populate marbles for active players
    this.players.forEach(p => {
      this.nodes.forEach(node => {
        if (node.homeCorner === p.corner) {
          node.occupant = p.id;
        }
      });
    });
  }

  getCornerForCoord(q, r, s) {
    if (r >= 5) return 0;   // Bottom
    if (q <= -5) return 1;  // Bottom-Left
    if (s >= 5) return 2;   // Top-Left
    if (r <= -5) return 3;  // Top
    if (q >= 5) return 4;   // Top-Right
    if (s <= -5) return 5;  // Bottom-Right
    return -1;              // Center hexagon
  }

  getCurrentPlayer() {
    return this.players[this.turnIdx];
  }

  getSeatRotationAngle() {
    return this.getCurrentPlayer().angle;
  }

  computeValidMoves(startKey) {
    const start = this.nodes.get(startKey);
    if (!start) return [];
    const dirs = [
      [1, 0], [1, -1], [0, -1],
      [-1, 0], [-1, 1], [0, 1]
    ];
    const moves = new Set();

    // 1. Adjacent single steps
    dirs.forEach(([dq, dr]) => {
      const k = `${start.q + dq},${start.r + dr}`;
      const n = this.nodes.get(k);
      if (n && n.occupant === null) {
        moves.add(k);
      }
    });

    // 2. Chain hops (BFS)
    const visited = new Set([startKey]);
    const queue = [start];
    while (queue.length > 0) {
      const curr = queue.shift();
      dirs.forEach(([dq, dr]) => {
        const midKey = `${curr.q + dq},${curr.r + dr}`;
        const landKey = `${curr.q + 2 * dq},${curr.r + 2 * dr}`;
        const mid = this.nodes.get(midKey);
        const land = this.nodes.get(landKey);
        if (mid && mid.occupant !== null && land && land.occupant === null && !visited.has(landKey)) {
          visited.add(landKey);
          moves.add(landKey);
          queue.push(land);
        }
      });
    }

    return Array.from(moves);
  }

  checkWinner(player) {
    let count = 0;
    this.nodes.forEach(node => {
      if (node.homeCorner === player.targetCorner && node.occupant === player.id) {
        count++;
      }
    });
    return count === 10;
  }

  axialToPixel(q, r, size) {
    const spacing = size / 18.2;
    const x = size / 2 + spacing * (q + r * 0.5);
    const y = size / 2 + spacing * (r * Math.sqrt(3) / 2);
    return [x, y, spacing * 0.38];
  }

  handleTap(x, y, size) {
    if (this.winner) return;
    const p = this.getCurrentPlayer();

    let tappedKey = null;
    this.nodes.forEach((node, key) => {
      const [nx, ny, rad] = this.axialToPixel(node.q, node.r, size);
      if (Math.hypot(x - nx, y - ny) <= rad * 1.35) {
        tappedKey = key;
      }
    });

    if (!tappedKey) return;
    const tappedNode = this.nodes.get(tappedKey);

    // Select own marble
    if (tappedNode.occupant === p.id) {
      this.selectedKey = tappedKey;
      this.validMoves = this.computeValidMoves(tappedKey);
      this.statusMsg = this.validMoves.length > 0 ? "Tap highlighted hole to move" : "No moves for this marble";
      if (this.onUpdate) this.onUpdate();
      return;
    }

    // Move to valid destination
    if (this.selectedKey && this.validMoves.includes(tappedKey)) {
      const fromNode = this.nodes.get(this.selectedKey);
      tappedNode.occupant = p.id;
      fromNode.occupant = null;
      this.selectedKey = null;
      this.validMoves = [];

      if (this.checkWinner(p)) {
        this.winner = p;
        this.statusMsg = `${p.name} wins!`;
        if (this.onUpdate) this.onUpdate();
        return;
      }

      this.turnIdx = (this.turnIdx + 1) % this.players.length;
      this.statusMsg = "Select a marble to move";
      if (this.onUpdate) this.onUpdate();
    }
  }

  draw(ctx, size) {
    ctx.clearRect(0, 0, size, size);

    // Wooden circular board base
    const cx = size / 2, cy = size / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.485, 0, Math.PI * 2);
    ctx.fillStyle = "#e8d2a6";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#8c6239";
    ctx.stroke();

    const cornerColors = {
      0: "rgba(230, 57, 70, 0.25)",
      1: "rgba(244, 162, 97, 0.25)",
      2: "rgba(233, 196, 106, 0.32)",
      3: "rgba(42, 157, 143, 0.25)",
      4: "rgba(58, 134, 255, 0.25)",
      5: "rgba(155, 93, 229, 0.25)",
      "-1": "rgba(120, 95, 65, 0.16)"
    };

    const playerColorMap = {};
    this.players.forEach(p => playerColorMap[p.id] = p.color);

    this.nodes.forEach((node, key) => {
      const [nx, ny, rad] = this.axialToPixel(node.q, node.r, size);

      // Hole background
      ctx.beginPath();
      ctx.arc(nx, ny, rad, 0, Math.PI * 2);
      ctx.fillStyle = cornerColors[node.homeCorner];
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(80, 55, 30, 0.35)";
      ctx.stroke();

      // Valid move highlight
      if (this.validMoves.includes(key)) {
        ctx.beginPath();
        ctx.arc(nx, ny, rad * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 225, 90, 0.9)";
        ctx.fill();
      }

      // Marble
      if (node.occupant !== null) {
        if (this.selectedKey === key) {
          ctx.beginPath();
          ctx.arc(nx, ny, rad * 1.18, 0, Math.PI * 2);
          ctx.fillStyle = "#ffd166";
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(nx, ny, rad * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = playerColorMap[node.occupant];
        ctx.fill();

        // Specular shine
        ctx.beginPath();
        ctx.arc(nx - rad * 0.25, ny - rad * 0.25, rad * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.fill();
      }
    });
  }
}
