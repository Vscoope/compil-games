import type { MinesweeperDifficulty } from '../../lib/types';

export interface BoardConfig {
  rows: number;
  cols: number;
  mines: number;
}

export interface Cell {
  row: number;
  col: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  isExploded: boolean;
  isWrongFlag: boolean;
  adjacent: number;
}

export type MinesweeperPhase = 'ready' | 'playing' | 'won' | 'lost';

export const PRESET_CONFIGS: Record<Exclude<MinesweeperDifficulty, 'custom'>, BoardConfig> = {
  beginner: { rows: 9, cols: 9, mines: 10 },
  intermediate: { rows: 16, cols: 16, mines: 40 },
  expert: { rows: 16, cols: 30, mines: 99 },
};

export function createEmptyGrid(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ({
      row,
      col,
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      isExploded: false,
      isWrongFlag: false,
      adjacent: 0,
    })),
  );
}

export function getNeighbors(rows: number, cols: number, r: number, c: number): [number, number][] {
  const result: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        result.push([nr, nc]);
      }
    }
  }
  return result;
}

export function placeMinesSafe(
  grid: Cell[][],
  config: BoardConfig,
  safeRow: number,
  safeCol: number,
): Cell[][] {
  const { rows, cols, mines } = config;
  const totalCells = rows * cols;
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));

  const safeSet = new Set<number>();
  safeSet.add(safeRow * cols + safeCol);
  if (totalCells - mines >= 9) {
    for (const [nr, nc] of getNeighbors(rows, cols, safeRow, safeCol)) {
      safeSet.add(nr * cols + nc);
    }
  }

  const candidates: number[] = [];
  for (let i = 0; i < totalCells; i++) {
    if (!safeSet.has(i)) candidates.push(i);
  }

  // Fisher-Yates shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const count = Math.min(mines, candidates.length);
  for (let i = 0; i < count; i++) {
    const idx = candidates[i];
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    next[r][c].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].isMine) continue;
      let adj = 0;
      for (const [nr, nc] of getNeighbors(rows, cols, r, c)) {
        if (next[nr][nc].isMine) adj++;
      }
      next[r][c].adjacent = adj;
    }
  }

  return next;
}

export function revealFromCell(
  grid: Cell[][],
  startRow: number,
  startCol: number,
): { grid: Cell[][]; hitMine: boolean; revealedCount: number } {
  const rows = grid.length;
  const cols = grid[0].length;
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  const start = next[startRow][startCol];

  if (start.isRevealed || start.isFlagged) {
    return { grid, hitMine: false, revealedCount: 0 };
  }

  if (start.isMine) {
    start.isRevealed = true;
    start.isExploded = true;
    return { grid: revealBoardOnLoss(next), hitMine: true, revealedCount: 1 };
  }

  const queue: [number, number][] = [[startRow, startCol]];
  let revealedCount = 0;

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const cell = next[r][c];
    if (cell.isRevealed || cell.isFlagged || cell.isMine) continue;
    cell.isRevealed = true;
    revealedCount++;
    if (cell.adjacent === 0) {
      for (const [nr, nc] of getNeighbors(rows, cols, r, c)) {
        const neighbor = next[nr][nc];
        if (!neighbor.isRevealed && !neighbor.isFlagged && !neighbor.isMine) {
          queue.push([nr, nc]);
        }
      }
    }
  }

  return { grid: next, hitMine: false, revealedCount };
}

export function chordCell(
  grid: Cell[][],
  row: number,
  col: number,
): { grid: Cell[][]; hitMine: boolean; revealedCount: number } {
  const rows = grid.length;
  const cols = grid[0].length;
  const cell = grid[row][col];

  if (!cell.isRevealed || cell.adjacent === 0) {
    return { grid, hitMine: false, revealedCount: 0 };
  }

  const neighbors = getNeighbors(rows, cols, row, col);
  const flaggedCount = neighbors.reduce((acc, [nr, nc]) => acc + (grid[nr][nc].isFlagged ? 1 : 0), 0);

  if (flaggedCount !== cell.adjacent) {
    return { grid, hitMine: false, revealedCount: 0 };
  }

  let working = grid.map((r) => r.map((c) => ({ ...c })));
  let totalRevealed = 0;
  let hitMine = false;

  for (const [nr, nc] of neighbors) {
    const n = working[nr][nc];
    if (!n.isRevealed && !n.isFlagged) {
      if (n.isMine) {
        working[nr][nc].isRevealed = true;
        working[nr][nc].isExploded = true;
        hitMine = true;
      } else {
        const res = revealFromCell(working, nr, nc);
        working = res.grid;
        totalRevealed += res.revealedCount;
      }
    }
  }

  if (hitMine) {
    return { grid: revealBoardOnLoss(working), hitMine: true, revealedCount: totalRevealed };
  }

  return { grid: working, hitMine: false, revealedCount: totalRevealed };
}

function revealBoardOnLoss(grid: Cell[][]): Cell[][] {
  return grid.map((row) =>
    row.map((cell) => {
      if (cell.isMine && !cell.isFlagged) {
        return { ...cell, isRevealed: true };
      }
      if (!cell.isMine && cell.isFlagged) {
        return { ...cell, isWrongFlag: true };
      }
      return cell;
    }),
  );
}

export function autoFlagOnWin(grid: Cell[][]): Cell[][] {
  return grid.map((row) =>
    row.map((cell) => (cell.isMine ? { ...cell, isFlagged: true } : cell)),
  );
}

export function countStats(grid: Cell[][]) {
  let revealed = 0;
  let flagged = 0;
  let mines = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell.isRevealed && !cell.isMine) revealed++;
      if (cell.isFlagged) flagged++;
      if (cell.isMine) mines++;
    }
  }
  return { revealed, flagged, mines };
}

export function isWinState(grid: Cell[][], totalMines: number): boolean {
  const totalSafe = grid.length * grid[0].length - totalMines;
  let revealedSafe = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell.isRevealed && !cell.isMine) revealedSafe++;
    }
  }
  return revealedSafe === totalSafe;
}
