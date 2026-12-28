import type { BankrollEntry, BankrollState, GamePreferences, GameRecords, LifeRecord } from './types';

const RECORDS_KEY = 'compil-play:records:v1';
const PREFS_KEY = 'compil-play:prefs:v1';

export const STARTING_BANKROLL = 10000;
export const START_BALANCE_PRESETS = [1000, 10000, 50000, 100000] as const;

export function createEmptyBankroll(
  startingBalance = STARTING_BANKROLL,
  lifeNumber = 1,
  lives: LifeRecord[] = [],
  totalRoundsPlayed = 0,
  dailyTopUpDate = '',
  dailyTopUpUsed = 0,
): BankrollState {
  const safeStart = Math.max(100, Math.round(startingBalance));
  return {
    lifeNumber,
    startedAt: Date.now(),
    balance: safeStart,
    startingBalance: safeStart,
    peakBalance: safeStart,
    roundsPlayed: 0,
    totalRoundsPlayed: Math.max(0, Math.floor(totalRoundsPlayed)),
    dailyTopUpDate,
    dailyTopUpUsed: Math.max(0, Math.floor(dailyTopUpUsed)),
    biggestWin: 0,
    history: [] as BankrollEntry[],
    lives,
  };
}

export function archiveCurrentLife(
  current: BankrollState,
  nextStartingBalance = STARTING_BANKROLL,
): BankrollState {
  const netPL = current.balance - current.startingBalance;
  const returnPct =
    current.startingBalance > 0
      ? Math.round((netPL / current.startingBalance) * 1000) / 10
      : 0;
  const shouldArchive = current.roundsPlayed > 0 || current.balance !== current.startingBalance;
  const nextLives = shouldArchive
    ? [
        {
          lifeNumber: current.lifeNumber,
          startingBalance: current.startingBalance,
          endingBalance: current.balance,
          peakBalance: current.peakBalance,
          netPL,
          returnPct,
          roundsPlayed: current.roundsPlayed,
          biggestWin: current.biggestWin,
          reason: current.balance <= 0 ? ('bankrupt' as const) : ('retired' as const),
          startedAt: current.startedAt,
          endedAt: Date.now(),
        },
        ...current.lives,
      ].slice(0, 50)
    : current.lives;

  const archivedRounds = nextLives.reduce((sum, l) => sum + (l.roundsPlayed || 0), 0);
  const keptTotalRounds = Math.max(
    current.totalRoundsPlayed || 0,
    archivedRounds,
    current.roundsPlayed + current.lives.reduce((sum, l) => sum + (l.roundsPlayed || 0), 0),
  );
  const nextLifeNumber = shouldArchive ? current.lifeNumber + 1 : current.lifeNumber;
  return createEmptyBankroll(
    nextStartingBalance,
    nextLifeNumber,
    nextLives,
    keptTotalRounds,
    current.dailyTopUpDate || '',
    current.dailyTopUpUsed || 0,
  );
}

export function createEmptyRecords(): GameRecords {
  return {
    minesweeper: {
      beginner: { bestSeconds: null, wins: 0, played: 0 },
      intermediate: { bestSeconds: null, wins: 0, played: 0 },
      expert: { bestSeconds: null, wins: 0, played: 0 },
      custom: { bestSeconds: null, wins: 0, played: 0 },
      currentStreak: 0,
      bestStreak: 0,
    },
    game2048: {
      bestScore: 0,
      bestTile: 0,
      wins: 0,
      played: 0,
    },
    snake: {
      highScore: {
        chill: 0,
        classic: 0,
        turbo: 0,
      },
      played: 0,
    },
    memory: {
      '4x4': { bestMoves: null, bestSeconds: null, wins: 0 },
      '6x4': { bestMoves: null, bestSeconds: null, wins: 0 },
    },
    reaction: {
      bestMs: null,
      bestAverageMs: null,
      attempts: 0,
    },
    tictactoe: {
      wins: 0,
      losses: 0,
      draws: 0,
    },
    connectfour: {
      wins: 0,
      losses: 0,
      draws: 0,
    },
    simon: {
      bestLevel: 0,
      played: 0,
    },
    bankroll: createEmptyBankroll(),
  };
}

export const DEFAULT_PREFERENCES: GamePreferences = {
  muted: false,
  minesweeperDifficulty: 'beginner',
  snakeSpeed: 'classic',
  snakeWrap: false,
  memorySize: '4x4',
};

function mergePreset(
  base: { bestSeconds: number | null; wins: number; played: number },
  raw: unknown,
) {
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  return {
    bestSeconds:
      typeof r.bestSeconds === 'number' && Number.isFinite(r.bestSeconds) ? r.bestSeconds : null,
    wins: typeof r.wins === 'number' && r.wins >= 0 ? Math.floor(r.wins) : 0,
    played: typeof r.played === 'number' && r.played >= 0 ? Math.floor(r.played) : 0,
  };
}

function mergeMemorySize(
  base: { bestMoves: number | null; bestSeconds: number | null; wins: number },
  raw: unknown,
) {
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  return {
    bestMoves: typeof r.bestMoves === 'number' && r.bestMoves > 0 ? Math.floor(r.bestMoves) : null,
    bestSeconds:
      typeof r.bestSeconds === 'number' && Number.isFinite(r.bestSeconds) ? r.bestSeconds : null,
    wins: typeof r.wins === 'number' && r.wins >= 0 ? Math.floor(r.wins) : 0,
  };
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback;
}

export function loadRecords(): GameRecords {
  const empty = createEmptyRecords();
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const ms = (parsed.minesweeper as Record<string, unknown>) || {};
    const g2048 = (parsed.game2048 as Record<string, unknown>) || {};
    const snk = (parsed.snake as Record<string, unknown>) || {};
    const snkHigh = (snk.highScore as Record<string, unknown>) || {};
    const mem = (parsed.memory as Record<string, unknown>) || {};
    const react = (parsed.reaction as Record<string, unknown>) || {};
    const ttt = (parsed.tictactoe as Record<string, unknown>) || {};
    const c4 = (parsed.connectfour as Record<string, unknown>) || {};
    const sim = (parsed.simon as Record<string, unknown>) || {};
    const br = (parsed.bankroll as Record<string, unknown>) || {};

    const startingBalance =
      typeof br.startingBalance === 'number' && br.startingBalance >= 100
        ? Math.round(br.startingBalance)
        : STARTING_BANKROLL;
    const balance =
      typeof br.balance === 'number' && Number.isFinite(br.balance) && br.balance >= 0
        ? Math.round(br.balance)
        : startingBalance;
    const history = Array.isArray(br.history)
      ? br.history
          .filter(
            (e): e is BankrollEntry =>
              Boolean(e) &&
              typeof e === 'object' &&
              typeof (e as BankrollEntry).game === 'string' &&
              typeof (e as BankrollEntry).delta === 'number',
          )
          .slice(0, 20)
      : [];
    const lives = Array.isArray(br.lives)
      ? br.lives
          .filter(
            (l): l is LifeRecord =>
              Boolean(l) &&
              typeof l === 'object' &&
              typeof (l as LifeRecord).lifeNumber === 'number' &&
              typeof (l as LifeRecord).peakBalance === 'number',
          )
          .slice(0, 50)
      : [];

    return {
      minesweeper: {
        beginner: mergePreset(empty.minesweeper.beginner, ms.beginner),
        intermediate: mergePreset(empty.minesweeper.intermediate, ms.intermediate),
        expert: mergePreset(empty.minesweeper.expert, ms.expert),
        custom: mergePreset(empty.minesweeper.custom, ms.custom),
        currentStreak: num(ms.currentStreak),
        bestStreak: num(ms.bestStreak),
      },
      game2048: {
        bestScore: num(g2048.bestScore),
        bestTile: num(g2048.bestTile),
        wins: num(g2048.wins),
        played: num(g2048.played),
      },
      snake: {
        highScore: {
          chill: num(snkHigh.chill),
          classic: num(snkHigh.classic),
          turbo: num(snkHigh.turbo),
        },
        played: num(snk.played),
      },
      memory: {
        '4x4': mergeMemorySize(empty.memory['4x4'], mem['4x4']),
        '6x4': mergeMemorySize(empty.memory['6x4'], mem['6x4']),
      },
      reaction: {
        bestMs:
          typeof react.bestMs === 'number' && react.bestMs > 0 ? Math.round(react.bestMs) : null,
        bestAverageMs:
          typeof react.bestAverageMs === 'number' && react.bestAverageMs > 0
            ? Math.round(react.bestAverageMs)
            : null,
        attempts: num(react.attempts),
      },
      tictactoe: {
        wins: num(ttt.wins),
        losses: num(ttt.losses),
        draws: num(ttt.draws),
      },
      connectfour: {
        wins: num(c4.wins),
        losses: num(c4.losses),
        draws: num(c4.draws),
      },
      simon: {
        bestLevel: num(sim.bestLevel),
        played: num(sim.played),
      },
      bankroll: {
        lifeNumber: Math.max(1, num(br.lifeNumber, lives.length + 1)),
        startedAt: typeof br.startedAt === 'number' ? br.startedAt : Date.now(),
        balance,
        startingBalance,
        peakBalance: Math.max(balance, startingBalance, num(br.peakBalance, startingBalance)),
        roundsPlayed: num(br.roundsPlayed),
        totalRoundsPlayed: Math.max(
          num(br.totalRoundsPlayed),
          num(br.roundsPlayed) + lives.reduce((sum, l) => sum + num(l.roundsPlayed), 0),
        ),
        dailyTopUpDate: typeof br.dailyTopUpDate === 'string' ? br.dailyTopUpDate : '',
        dailyTopUpUsed: num(br.dailyTopUpUsed),
        biggestWin: num(br.biggestWin),
        history,
        lives,
      },
    };
  } catch {
    return empty;
  }
}

export function saveRecords(records: GameRecords): void {
  try {
    window.localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota or private-mode errors gracefully
  }
}

export function clearRecordsStorage(): void {
  try {
    window.localStorage.removeItem(RECORDS_KEY);
  } catch {
    // Ignore
  }
}

export function loadPreferences(): GamePreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const p = JSON.parse(raw) as Partial<GamePreferences>;
    return {
      muted: typeof p.muted === 'boolean' ? p.muted : DEFAULT_PREFERENCES.muted,
      minesweeperDifficulty:
        p.minesweeperDifficulty === 'beginner' ||
        p.minesweeperDifficulty === 'intermediate' ||
        p.minesweeperDifficulty === 'expert' ||
        p.minesweeperDifficulty === 'custom'
          ? p.minesweeperDifficulty
          : DEFAULT_PREFERENCES.minesweeperDifficulty,
      snakeSpeed:
        p.snakeSpeed === 'chill' || p.snakeSpeed === 'classic' || p.snakeSpeed === 'turbo'
          ? p.snakeSpeed
          : DEFAULT_PREFERENCES.snakeSpeed,
      snakeWrap: typeof p.snakeWrap === 'boolean' ? p.snakeWrap : DEFAULT_PREFERENCES.snakeWrap,
      memorySize:
        p.memorySize === '4x4' || p.memorySize === '6x4'
          ? p.memorySize
          : DEFAULT_PREFERENCES.memorySize,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: GamePreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export function formatSeconds(totalSeconds: number | null): string {
  if (totalSeconds === null || !Number.isFinite(totalSeconds)) return '—';
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMoney(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString();
  return rounded < 0 ? `-$${abs}` : `$${abs}`;
}

export function formatSignedMoney(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString();
  if (rounded > 0) return `+$${abs}`;
  if (rounded < 0) return `-$${abs}`;
  return '$0';
}

export function formatShortDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}
