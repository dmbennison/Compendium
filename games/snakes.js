// Slides & Ladders (100-square board, 2-4 players)
class SnakesGame {
  constructor(playerCount) {
    this.playerCount = playerCount;
    const configs = [
      { id: 0, name: "Coral", color: "#e63946", seat: "bottom" },
      { id: 1, name: "Teal", color: "#2a9d8f", seat: "top" },
      { id: 2, name: "Gold", color: "#e9c46a", seat: "left" },
      { id: 3, name: "Cobalt", color: "#3a86ff", seat: "right" }
    ];

    if (playerCount === 2) {
      this.players = [configs[0], configs[1]];
    } else if (playerCount === 3) {
      this.players = [configs[0], configs[2], configs[1]];
    } else {
      this.players = [configs[0], configs[2], configs[1], configs[3]];
    }

    // Positions: 0 = off-board start, 1..100 = squares
    this.positions = {};
    this.players.forEach(p => this.positions[p.id] = 0);

    // Ladders (bottom -> top)
    this.ladders = {
      4: 14,
      9: 31,
      20: 38,
      28: 84,
      40: 59,
      51: 67,
      63: 81,
      71: 91
    };

    // Slides (top -> bottom)
    this.slides = {
      17: 7,
      54: 34,
      62: 19,
      64: 60,
      87: 24,
      93: 73,
      95: 75,
      99: 78
    };

    this.turnIdx = 0;
    this.diceValue = null;
    this.isAnimating = false;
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

  squareToCoords(sq) {
    if (sq <= 0) return [9.5, -0.4];
    const zeroIdx = sq - 1;
    const rowFromBottom = Math.floor(zeroIdx / 10);
    const colRaw = zeroIdx % 10;
    const row = 9 - rowFromBottom;
    const col = (rowFromBottom % 2 === 0) ? colRaw : (9 - colRaw);
    return [row, col];
  }

  rollDice() {
    if (this.isAnimating || this.winner) return null;
    this.isAnimating = true;
    const roll = Math.floor(Math.random() * 6) + 1;
    this.diceValue = roll;
    const p = this.getCurrentPlayer();
    let pos = this.positions[p.id];

    if (pos + roll > 100) {
      this.statusMsg = `Rolled ${roll} - Need exact roll!`;
      setTimeout(() => {
        this.isAnimating = false;
        this.nextTurn(roll === 6);
      }, 900);
      return roll;
    }

    this.statusMsg = `Rolled ${roll}! Moving...`;
    let target = pos + roll;
    this.positions[p.id] = target;
    if (this.onUpdate) this.onUpdate();

    setTimeout(() => {
      if (this.ladders[target]) {
        this.statusMsg = `Climbed ladder to ${this.ladders[target]}!`;
        this.positions[p.id] = this.ladders[target];
      } else if (this.slides[target]) {
        this.statusMsg = `Slid down to ${this.slides[target]}!`;
        this.positions[p.id] = this.slides[target];
      }

      if (this.positions[p.id] === 100) {
        this.winner = p;
        this.isAnimating = false;
        this.statusMsg = `${p.name} reaches 100!`;
        if (this.onUpdate) this.onUpdate();
        return;
      }

      if (this.onUpdate) this.onUpdate();
      setTimeout(() => {
        this.isAnimating = false;
        this.nextTurn(roll === 6);
      }, 650);
    }, 550);

    return roll;
  }

  nextTurn(bonus) {
    this.diceValue = null;
    if (!bonus) {
      this.turnIdx = (this.turnIdx + 1) % this.players.length;
    }
    this.statusMsg = bonus ? "Rolled 6! Bonus Roll" : "Tap Roll Dice";
    if (this.onUpdate) this.onUpdate();
  }

  handleTap() {}

  draw(ctx, size) {
    const cell = size / 10;
    ctx.clearRect(0, 0, size, size);

    const palette = ["#f7f1e1", "#e4dac2", "#dce8e2", "#f3e3d3"];
    for (let sq = 1; sq <= 100; sq++) {
      const [r, c] = this.squareToCoords(sq);
      ctx.fillStyle = palette[(r + c) % palette.length];
      ctx.fillRect(c * cell, r * cell, cell, cell);
      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.strokeRect(c * cell, r * cell, cell, cell);

      ctx.fillStyle = sq === 100 ? "#b5830d" : "rgba(35, 45, 40, 0.72)";
      ctx.font = `bold ${Math.floor(cell * 0.28)}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(sq === 100 ? "100 ★" : `${sq}`, c * cell + 4, r * cell + 3);
    }

    // Draw Ladders
    Object.entries(this.ladders).forEach(([from, to]) => {
      const [r1, c1] = this.squareToCoords(Number(from));
      const [r2, c2] = this.squareToCoords(Number(to));
      const x1 = (c1 + 0.5) * cell, y1 = (r1 + 0.5) * cell;
      const x2 = (c2 + 0.5) * cell, y2 = (r2 + 0.5) * cell;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const perp = angle + Math.PI / 2;
      const w = cell * 0.14;

      ctx.strokeStyle = "#8d5b2c";
      ctx.lineWidth = 3.5;
      // Rails
      [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.moveTo(x1 + Math.cos(perp) * w * side, y1 + Math.sin(perp) * w * side);
        ctx.lineTo(x2 + Math.cos(perp) * w * side, y2 + Math.sin(perp) * w * side);
        ctx.stroke();
      });
      // Rungs
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.floor(dist / (cell * 0.35));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const rx = x1 + (x2 - x1) * t;
        const ry = y1 + (y2 - y1) * t;
        ctx.beginPath();
        ctx.moveTo(rx - Math.cos(perp) * w, ry - Math.sin(perp) * w);
        ctx.lineTo(rx + Math.cos(perp) * w, ry + Math.sin(perp) * w);
        ctx.stroke();
      }
    });

    // Draw Slides (Curved Chutes)
    Object.entries(this.slides).forEach(([from, to]) => {
      const [r1, c1] = this.squareToCoords(Number(from));
      const [r2, c2] = this.squareToCoords(Number(to));
      const x1 = (c1 + 0.5) * cell, y1 = (r1 + 0.5) * cell;
      const x2 = (c2 + 0.5) * cell, y2 = (r2 + 0.5) * cell;
      const mx = (x1 + x2) / 2 + cell * 0.55;
      const my = (y1 + y2) / 2;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.strokeStyle = "rgba(214, 69, 69, 0.78)";
      ctx.lineWidth = cell * 0.22;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.strokeStyle = "#ffd6d6";
      ctx.lineWidth = cell * 0.08;
      ctx.stroke();
    });

    // Draw Player Tokens
    this.players.forEach((p, idx) => {
      const sq = this.positions[p.id];
      if (sq === 0) return;
      const [r, c] = this.squareToCoords(sq);
      const offsetAngle = (idx * Math.PI) / 2;
      const offsetDist = cell * 0.16;
      const px = (c + 0.5) * cell + Math.cos(offsetAngle) * offsetDist;
      const py = (r + 0.5) * cell + Math.sin(offsetAngle) * offsetDist;

      ctx.beginPath();
      ctx.arc(px, py, cell * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    });
  }
}
