export type ArcadeGameId =
  | 'minesweeper'
  | '2048'
  | 'snake'
  | 'memory'
  | 'reaction'
  | 'tictactoe'
  | 'connectfour'
  | 'simon';

export type CasinoGameId =
  | 'alleyloot'
  | 'ashfall'
  | 'mines'
  | 'plinko'
  | 'dice'
  | 'limbo'
  | 'towers'
  | 'blackjack'
  | 'roulette'
  | 'crash'
  | 'slots'
  | 'slots5'
  | 'fruitcascade'
  | 'videopoker'
  | 'hilo';

export type GameId = ArcadeGameId | CasinoGameId;
export type ViewId = GameId | 'hub' | 'apps';
export type HubFilter = 'all' | 'arcade' | 'casino' | 'slots';

export type MinesweeperDifficulty = 'beginner' | 'intermediate' | 'expert' | 'custom';
export type SnakeSpeed = 'chill' | 'classic' | 'turbo';
export type MemorySize = '4x4' | '6x4';

export interface MinesweeperPresetRecord {
  bestSeconds: number | null;
  wins: number;
  played: number;
}

export interface MemorySizeRecord {
  bestMoves: number | null;
  bestSeconds: number | null;
  wins: number;
}

export interface BankrollEntry {
  id: number;
  game: string;
  wager: number;
  delta: number;
  balanceAfter: number;
  note: string;
  timestamp: number;
}

export interface LifeRecord {
  lifeNumber: number;
  startingBalance: number;
  endingBalance: number;
  peakBalance: number;
  netPL: number;
  returnPct: number;
  roundsPlayed: number;
  biggestWin: number;
  reason: 'retired' | 'bankrupt';
  startedAt: number;
  endedAt: number;
}

export interface BankrollState {
  lifeNumber: number;
  startedAt: number;
  balance: number;
  startingBalance: number;
  peakBalance: number;
  roundsPlayed: number;
  totalRoundsPlayed: number;
  dailyTopUpDate: string;
  dailyTopUpUsed: number;
  biggestWin: number;
  history: BankrollEntry[];
  lives: LifeRecord[];
}

export interface GameRecords {
  minesweeper: {
    beginner: MinesweeperPresetRecord;
    intermediate: MinesweeperPresetRecord;
    expert: MinesweeperPresetRecord;
    custom: MinesweeperPresetRecord;
    currentStreak: number;
    bestStreak: number;
  };
  game2048: {
    bestScore: number;
    bestTile: number;
    wins: number;
    played: number;
  };
  snake: {
    highScore: {
      chill: number;
      classic: number;
      turbo: number;
    };
    played: number;
  };
  memory: {
    '4x4': MemorySizeRecord;
    '6x4': MemorySizeRecord;
  };
  reaction: {
    bestMs: number | null;
    bestAverageMs: number | null;
    attempts: number;
  };
  tictactoe: {
    wins: number;
    losses: number;
    draws: number;
  };
  connectfour: {
    wins: number;
    losses: number;
    draws: number;
  };
  simon: {
    bestLevel: number;
    played: number;
  };
  bankroll: BankrollState;
}

export interface GamePreferences {
  muted: boolean;
  minesweeperDifficulty: MinesweeperDifficulty;
  snakeSpeed: SnakeSpeed;
  snakeWrap: boolean;
  memorySize: MemorySize;
}
