import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Clover,
  Coins,
  FastForward,
  Info,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { fairRandomInt } from '../../lib/fairRng';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';
import {
  ensureServerSeedHash,
  loadProvablyFairState,
  rotateSeedPair,
  saveProvablyFairState,
  type ProvablyFairState,
} from '../../lib/provablyFair';
import { ProvablyFairModal } from './ProvablyFairModal';
import {
  ALLEY_COLS,
  ALLEY_ROWS,
  BIG_WIN_MULT,
  BONUS_BUY_CONFIG,
  BONUS_RETRIGGER_SPINS,
  BRONZE_VALUES,
  CLUSTER_PAYS,
  CLOVER_MULTS,
  getClusterPay,
  GOLD_VALUES,
  MAX_WIN_MULT,
  MEGA_WIN_MULT,
  POOL_BASE,
  POOL_BONUS,
  POOL_FEATURE,
  POOL_SUPER,
  REVEAL_WEIGHTS_BASE,
  REVEAL_WEIGHTS_SUPER,
  SENSATIONAL_MULT,
  SILVER_VALUES,
  SYM_RAINBOW,
  SYM_SCATTER,
  SYM_WILD,
  SYMBOL_LABELS,
  type BonusMode,
  type RevealKind,
  type WeightedValue,
} from './alleyLootMathConfig';

interface AlleyLootGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const BACKDROP_URL = '/src/assets/images/alley_backdrop_1798443671631.jpg';
const SYM_IMAGES: Record<number, string> = {
  0: '/src/assets/images/sym_bandit_badge_1798443673803.jpg',
  1: '/src/assets/images/sym_tophat_1798443671230.jpg',
  2: '/src/assets/images/sym_croissant_1798443670979.jpg',
  3: '/src/assets/images/sym_cheese_1798443670451.jpg',
  [SYM_RAINBOW]: '/src/assets/images/sym_rainbow_1798443674645.jpg',
};

type SlotPhase =
  | 'IDLE'
  | 'DROPPING'
  | 'EVALUATING'
  | 'CASCADING'
  | 'RAINBOW_REVEAL'
  | 'SETTLING';

interface RevealedCell {
  kind: RevealKind;
  value: number; // multiplier for coins/pot; multiplier factor for clover
  boosted?: boolean;
}

function cellKey(r: number, c: number): number {
  return r * ALLEY_COLS + c;
}

function pickFromPool(pool: readonly { sym: number; cum: number }[]): number {
  const total = pool[pool.length - 1].cum;
  const scale = 10000;
  const r = fairRandomInt(Math.max(1, Math.round(total * scale))) / scale;
  for (const item of pool) {
    if (r < item.cum) return item.sym;
  }
  return pool[0].sym;
}

function pickWeighted<T>(items: readonly WeightedValue<T>[]): T {
  const scale = 100;
  const total = items.reduce((s, it) => s + it.weight, 0);
  let r = fairRandomInt(Math.max(1, Math.round(total * scale))) / scale;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function generateBoard(pool: readonly { sym: number; cum: number }[], forceScatters = 0): number[][] {
  const g: number[][] = Array.from({ length: ALLEY_ROWS }, () =>
    Array.from({ length: ALLEY_COLS }, () => pickFromPool(pool)),
  );
  if (forceScatters > 0) {
    const positions: [number, number][] = [];
    for (let r = 0; r < ALLEY_ROWS; r++) {
      for (let c = 0; c < ALLEY_COLS; c++) positions.push([r, c]);
    }
    let placed = 0;
    while (placed < forceScatters && positions.length > 0) {
      const idx = fairRandomInt(positions.length);
      const [r, c] = positions.splice(idx, 1)[0];
      g[r][c] = SYM_SCATTER;
      placed++;
    }
  }
  return g;
}

function findClusters(grid: number[][]): { payout: number; winSet: Set<number>; clustersCount: number } {
  const winSet = new Set<number>();
  let payout = 0;
  let clustersCount = 0;

  for (let target = 0; target <= 8; target++) {
    const visited = Array.from({ length: ALLEY_ROWS }, () => Array<boolean>(ALLEY_COLS).fill(false));
    for (let r = 0; r < ALLEY_ROWS; r++) {
      for (let c = 0; c < ALLEY_COLS; c++) {
        if (visited[r][c] || grid[r][c] !== target) continue;
        const stack: [number, number][] = [[r, c]];
        const comp: [number, number][] = [];
        visited[r][c] = true;

        while (stack.length > 0) {
          const [cr, cc] = stack.pop()!;
          comp.push([cr, cc]);
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          for (const [dr, dc] of dirs) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr < 0 || nr >= ALLEY_ROWS || nc < 0 || nc >= ALLEY_COLS || visited[nr][nc]) continue;
            if (grid[nr][nc] === target || grid[nr][nc] === SYM_WILD) {
              visited[nr][nc] = true;
              stack.push([nr, nc]);
            }
          }
        }

        if (comp.length >= 5) {
          payout += getClusterPay(target, comp.length);
          clustersCount++;
          for (const [cr, cc] of comp) winSet.add(cellKey(cr, cc));
        }
      }
    }
  }

  return { payout, winSet, clustersCount };
}

function cascadeBoard(
  grid: number[][],
  winSet: Set<number>,
  pool: readonly { sym: number; cum: number }[],
): { nextGrid: number[][]; droppedKeys: Set<number> } {
  const nextGrid: number[][] = Array.from({ length: ALLEY_ROWS }, () =>
    Array<number>(ALLEY_COLS).fill(0),
  );
  const droppedKeys = new Set<number>();

  for (let c = 0; c < ALLEY_COLS; c++) {
    const survivors: number[] = [];
    for (let r = ALLEY_ROWS - 1; r >= 0; r--) {
      if (!winSet.has(cellKey(r, c))) survivors.push(grid[r][c]);
    }
    const newCount = ALLEY_ROWS - survivors.length;
    for (let r = ALLEY_ROWS - 1; r >= 0; r--) {
      const idx = ALLEY_ROWS - 1 - r;
      if (idx < survivors.length) {
        nextGrid[r][c] = survivors[idx];
      } else {
        nextGrid[r][c] = pickFromPool(pool);
        droppedKeys.add(cellKey(r, c));
      }
    }
    if (newCount > 0) {
      for (let r = 0; r < ALLEY_ROWS; r++) droppedKeys.add(cellKey(r, c));
    }
  }
  return { nextGrid, droppedKeys };
}

function rollGoldenReveal(
  golden: Set<number>,
  isSuper: boolean,
): { cells: Map<number, RevealedCell>; totalMult: number; cloverCount: number; potCount: number } {
  const revWeights = isSuper ? REVEAL_WEIGHTS_SUPER : REVEAL_WEIGHTS_BASE;
  const cells = new Map<number, RevealedCell>();
  let cloverCount = 0;
  let potCount = 0;

  for (const key of golden) {
    const kind = pickWeighted(revWeights);
    if (kind === 'bronze') cells.set(key, { kind, value: pickWeighted(BRONZE_VALUES) });
    else if (kind === 'silver') cells.set(key, { kind, value: pickWeighted(SILVER_VALUES) });
    else if (kind === 'gold') cells.set(key, { kind, value: pickWeighted(GOLD_VALUES) });
    else if (kind === 'clover') {
      cloverCount++;
      cells.set(key, { kind, value: pickWeighted(CLOVER_MULTS) });
    } else {
      potCount++;
      cells.set(key, { kind: 'pot', value: 0 });
    }
  }

  // Apply clovers to all 8 surrounding coins/pots
  for (const [key, cell] of cells) {
    if (cell.kind !== 'clover') continue;
    const r = Math.floor(key / ALLEY_COLS);
    const c = key % ALLEY_COLS;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= ALLEY_ROWS || nc < 0 || nc >= ALLEY_COLS) continue;
        const neighbor = cells.get(cellKey(nr, nc));
        if (neighbor && neighbor.kind !== 'clover') {
          neighbor.value = Math.round(neighbor.value * cell.value * 100) / 100;
          neighbor.boosted = true;
        }
      }
    }
  }

  // Collector pots absorb every coin value on the board
  let coinSum = 0;
  for (const [, cell] of cells) {
    if (cell.kind === 'bronze' || cell.kind === 'silver' || cell.kind === 'gold') {
      coinSum += cell.value;
    }
  }
  coinSum = Math.round(coinSum * 100) / 100;
  for (const [, cell] of cells) {
    if (cell.kind === 'pot') {
      cell.value = coinSum;
    }
  }

  let totalMult = 0;
  for (const [, cell] of cells) {
    if (cell.kind !== 'clover') totalMult += cell.value;
  }

  return { cells, totalMult: Math.round(totalMult * 100) / 100, cloverCount, potCount };
}

function initialDisplayBoard(): number[][] {
  return [
    [0, 5, 2, 1, 6, 3],
    [4, 0, 11, 2, 7, 1],
    [2, 9, 0, 4, 3, 10],
    [6, 1, 3, 5, 0, 7],
    [8, 4, 7, 2, 8, 5],
  ];
}

export function AlleyLootGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: AlleyLootGameProps) {
  const [betInput, setBetInput] = useState('100');
  const baseBet = Math.max(1, Math.min(25000, Math.round(Number(betInput) || 100)));

  const [controlMode, setControlMode] = useState<'manual' | 'auto'>('manual');
  const [autoCountInput, setAutoCountInput] = useState(25);
  const [stopOnBonus, setStopOnBonus] = useState(true);
  const [turbo, setTurbo] = useState(false);
  const [featureSpins, setFeatureSpins] = useState(false);

  const [phase, setPhase] = useState<SlotPhase>('IDLE');
  const [grid, setGrid] = useState<number[][]>(() => initialDisplayBoard());
  const [droppingKeys, setDroppingKeys] = useState<Set<number>>(new Set());
  const [burstingKeys, setBurstingKeys] = useState<Set<number>>(new Set());
  const [goldenCells, setGoldenCells] = useState<Set<number>>(new Set());
  const [revealedMap, setRevealedMap] = useState<Map<number, RevealedCell>>(new Map());
  const [stoppedCols, setStoppedCols] = useState<number>(ALLEY_COLS);
  const [shaking, setShaking] = useState(false);
  const [anticipation, setAnticipation] = useState(false);

  const [bonusMode, setBonusMode] = useState<BonusMode>('none');
  const [freeLeft, setFreeLeft] = useState(0);
  const [bonusWinTotal, setBonusWinTotal] = useState(0);
  const [bonusBuyCost, setBonusBuyCost] = useState(0);

  const [spinWin, setSpinWin] = useState(0);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [winBanner, setWinBanner] = useState<{ label: string; amount: number; mult: number } | null>(null);

  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showPaytable, setShowPaytable] = useState(false);
  const [showFairness, setShowFairness] = useState(false);
  const [pfState, setPfState] = useState<ProvablyFairState>(() => loadProvablyFairState());

  const [autoRemaining, setAutoRemaining] = useState(0);

  const timersRef = useRef<number[]>([]);
  const balanceRef = useRef(balance);
  const turboRef = useRef(turbo);
  const bonusModeRef = useRef<BonusMode>('none');
  const goldenRef = useRef<Set<number>>(new Set());
  const busyRef = useRef(false);
  const autoRef = useRef(0);
  const stopOnBonusRef = useRef(stopOnBonus);
  const performSpinRef = useRef<() => void>(() => {});
  const pfRef = useRef(pfState);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);
  useEffect(() => {
    turboRef.current = turbo;
  }, [turbo]);
  useEffect(() => {
    bonusModeRef.current = bonusMode;
  }, [bonusMode]);
  useEffect(() => {
    stopOnBonusRef.current = stopOnBonus;
  }, [stopOnBonus]);
  useEffect(() => {
    pfRef.current = pfState;
  }, [pfState]);

  useEffect(() => {
    ensureServerSeedHash(pfState).then((hydrated) => {
      if (hydrated.serverSeedHash !== pfState.serverSeedHash) setPfState(hydrated);
    });
  }, []);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const bumpNonce = useCallback(() => {
    setPfState((prev) => {
      const next = { ...prev, nonce: prev.nonce + 1 };
      saveProvablyFairState(next);
      return next;
    });
  }, []);

  const handleRotateSeeds = useCallback(async (nextClientSeed: string) => {
    const next = await rotateSeedPair(pfRef.current, nextClientSeed);
    setPfState(next);
    playSound('chip');
  }, []);

  const triggerShakeAndBanner = (amount: number, refBet: number) => {
    const mult = refBet > 0 ? amount / refBet : 0;
    let label = '';
    if (mult >= SENSATIONAL_MULT) label = 'SENSATIONAL WIN';
    else if (mult >= MEGA_WIN_MULT) label = 'MEGA WIN';
    else if (mult >= BIG_WIN_MULT) label = 'BIG WIN';
    if (!label) return;

    setShaking(true);
    setWinBanner({ label, amount, mult });
    schedule(() => setShaking(false), 380);
    schedule(() => setWinBanner(null), turboRef.current ? 1150 : 2100);
  };

  /**
   * Executes one full board drop + all cluster cascades + optional Rainbow Golden Square reveal.
   */
  const playBoardCycle = useCallback(
    (
      pool: readonly { sym: number; cum: number }[],
      persistGoldenAfterReveal: boolean,
      isSuperBonus: boolean,
      forceScatters: number,
      onDone: (result: {
        spinMult: number;
        scatters: number;
        rainbowHit: boolean;
        revealMult: number;
        cascadeSteps: number;
      }) => void,
    ) => {
      const tDropCol = turboRef.current ? 35 : 72;
      const tBurst = turboRef.current ? 130 : 260;
      const tRefill = turboRef.current ? 110 : 210;
      const tReveal = turboRef.current ? 380 : 880;

      const board = generateBoard(pool, forceScatters);
      let scatterCount = 0;
      let rainbowSeen = false;
      for (let r = 0; r < ALLEY_ROWS; r++) {
        for (let c = 0; c < ALLEY_COLS; c++) {
          if (board[r][c] === SYM_SCATTER) scatterCount++;
          if (board[r][c] === SYM_RAINBOW) rainbowSeen = true;
        }
      }
      const hasAnticipation = scatterCount >= 2 && forceScatters === 0;
      setAnticipation(hasAnticipation);
      setRevealedMap(new Map());
      setBurstingKeys(new Set());
      setDroppingKeys(new Set());
      setStoppedCols(0);
      setGrid(board);
      setPhase('DROPPING');

      let elapsed = 0;
      for (let c = 1; c <= ALLEY_COLS; c++) {
        const extraSlow = hasAnticipation && c >= 4 ? (turboRef.current ? 65 : 190) : 0;
        elapsed += tDropCol + extraSlow;
        schedule(() => {
          setStoppedCols(c);
          playSound('click');
        }, elapsed);
      }

      let currentBoard = board;
      let totalMult = 0;
      let maxScatters = scatterCount;
      let cascadeSteps = 0;

      const stepCascade = () => {
        setAnticipation(false);
        setPhase('EVALUATING');
        const { payout, winSet } = findClusters(currentBoard);

        if (winSet.size === 0 || cascadeSteps >= 12) {
          // Check if a Rainbow landed AND there are golden squares to activate
          if (rainbowSeen && goldenRef.current.size > 0) {
            setPhase('RAINBOW_REVEAL');
            playSound('jackpot');
            const reveal = rollGoldenReveal(goldenRef.current, isSuperBonus);
            setRevealedMap(reveal.cells);
            totalMult += reveal.totalMult;
            if (reveal.totalMult > 0) {
              setShaking(true);
              schedule(() => setShaking(false), 320);
            }
            schedule(() => {
              if (!persistGoldenAfterReveal) {
                goldenRef.current = new Set();
                setGoldenCells(new Set());
              }
              setRevealedMap(new Map());
              onDone({
                spinMult: Math.min(MAX_WIN_MULT, totalMult),
                scatters: maxScatters,
                rainbowHit: true,
                revealMult: reveal.totalMult,
                cascadeSteps,
              });
            }, tReveal);
            return;
          }

          // Clear golden squares on end of base spin if no Rainbow hit
          if (bonusModeRef.current === 'none') {
            goldenRef.current = new Set();
            setGoldenCells(new Set());
          }
          onDone({
            spinMult: Math.min(MAX_WIN_MULT, totalMult),
            scatters: maxScatters,
            rainbowHit: false,
            revealMult: 0,
            cascadeSteps,
          });
          return;
        }

        // Winning cluster found -> burst, mark golden, cascade down
        cascadeSteps++;
        totalMult += payout;
        playSound(cascadeSteps >= 3 ? 'cashout' : 'merge');
        setPhase('CASCADING');
        setBurstingKeys(new Set(winSet));

        const nextGolden = new Set(goldenRef.current);
        for (const k of winSet) nextGolden.add(k);
        goldenRef.current = nextGolden;
        setGoldenCells(nextGolden);

        schedule(() => {
          const { nextGrid, droppedKeys } = cascadeBoard(currentBoard, winSet, pool);
          currentBoard = nextGrid;
          let curR = false;
          let curS = 0;
          for (let r = 0; r < ALLEY_ROWS; r++) {
            for (let c = 0; c < ALLEY_COLS; c++) {
              if (currentBoard[r][c] === SYM_RAINBOW) curR = true;
              if (currentBoard[r][c] === SYM_SCATTER) curS++;
            }
          }
          if (curR) rainbowSeen = true;
          maxScatters = Math.max(maxScatters, curS);

          setBurstingKeys(new Set());
          setDroppingKeys(droppedKeys);
          setGrid(currentBoard);

          schedule(stepCascade, tRefill);
        }, tBurst);
      };

      schedule(stepCascade, elapsed + (turboRef.current ? 40 : 120));
    },
    [],
  );

  /**
   * Runs a full Bonus Round (12 Free Spins, retrigger +2 on 2+ scatters).
   */
  const runBonusRound = useCallback(
    (
      mode: 'luck' | 'heist',
      spinWager: number,
      costPaid: number,
      initialWin = 0,
      playIntroScatter = false,
    ) => {
      clearTimers();
      busyRef.current = true;
      setBonusMode(mode);
      bonusModeRef.current = mode;
      setBonusBuyCost(costPaid);
      setBonusWinTotal(initialWin);
      setFreeLeft(12);
      setWinBanner(null);
      if (stopOnBonusRef.current) {
        autoRef.current = 0;
        setAutoRemaining(0);
      }

      goldenRef.current = new Set();
      setGoldenCells(new Set());
      setRevealedMap(new Map());

      const pool = mode === 'heist' ? POOL_SUPER : POOL_BONUS;
      const persistAfterReveal = mode === 'heist';
      let cumulative = initialWin;
      let spinsRemaining = 12;

      const nextFreeSpin = () => {
        if (spinsRemaining <= 0 || cumulative >= spinWager * MAX_WIN_MULT) {
          setPhase('SETTLING');
          const capped = Math.min(cumulative, spinWager * MAX_WIN_MULT);
          const delta = capped - costPaid;
          setBonusMode('none');
          bonusModeRef.current = 'none';
          setBonusBuyCost(0);
          setFreeLeft(0);
          goldenRef.current = new Set();
          setGoldenCells(new Set());
          setSpinWin(capped);
          setLastDelta(delta);
          setStatusNote(
            `${mode === 'heist' ? 'Grand Heist' : 'Luck of the Alley'} complete · ${formatMoney(capped)}`,
          );
          onSettle(
            'Alley Loot',
            costPaid,
            delta,
            mode === 'heist' ? 'Grand Heist (250×)' : 'Luck of the Alley (100×)',
          );
          triggerShakeAndBanner(capped, spinWager);
          playSound(capped >= spinWager * 50 ? 'jackpot' : delta > 0 ? 'cashout' : 'lose');
          busyRef.current = false;
          setPhase('IDLE');
          return;
        }

        setFreeLeft(spinsRemaining);
        bumpNonce();

        playBoardCycle(pool, persistAfterReveal, mode === 'heist', 0, (res) => {
          const winAmt = Math.round(spinWager * res.spinMult);
          cumulative += winAmt;
          setBonusWinTotal(cumulative);
          setSpinWin(winAmt);

          if (res.scatters >= 2) {
            spinsRemaining += BONUS_RETRIGGER_SPINS;
            setStatusNote(`+${BONUS_RETRIGGER_SPINS} extra Free Spins`);
            playSound('win');
          } else if (res.rainbowHit && res.revealMult > 0) {
            setStatusNote(`Rainbow revealed ${res.revealMult.toFixed(1)}× in Coins`);
          } else if (winAmt > 0) {
            playSound(winAmt >= spinWager * 10 ? 'jackpot' : 'cashout');
          }

          spinsRemaining -= 1;
          schedule(nextFreeSpin, turboRef.current ? 210 : 480);
        });
      };

      if (playIntroScatter) {
        const forceCount = mode === 'heist' ? 4 : 3;
        playSound('jackpot');
        setStatusNote(
          mode === 'heist' ? '4 Scatters — Grand Heist Triggered' : '3 Scatters — Luck of the Alley Triggered',
        );
        playBoardCycle(POOL_BASE, false, false, forceCount, () => {
          goldenRef.current = new Set();
          setGoldenCells(new Set());
          schedule(nextFreeSpin, turboRef.current ? 260 : 620);
        });
      } else {
        schedule(nextFreeSpin, 220);
      }
    },
    [bumpNonce, onSettle, playBoardCycle],
  );

  const performSpin = useCallback(() => {
    if (busyRef.current || bonusModeRef.current !== 'none') return;
    const wager = featureSpins ? baseBet * 3 : baseBet;
    if (wager > balanceRef.current) {
      autoRef.current = 0;
      setAutoRemaining(0);
      return;
    }

    clearTimers();
    busyRef.current = true;
    setWinBanner(null);
    setSpinWin(0);
    setLastDelta(null);
    setStatusNote(null);
    goldenRef.current = new Set();
    setGoldenCells(new Set());
    setRevealedMap(new Map());
    playSound('spin');
    bumpNonce();

    const pool = featureSpins ? POOL_FEATURE : POOL_BASE;

    playBoardCycle(pool, false, false, 0, (res) => {
      const winAmt = Math.round(baseBet * res.spinMult);
      const delta = winAmt - wager;

      // Organic 3+ Scatter Bonus Trigger
      if (res.scatters >= 3) {
        const mode: 'luck' | 'heist' = res.scatters >= 4 ? 'heist' : 'luck';
        setStatusNote(
          `${res.scatters} Scatters — ${mode === 'heist' ? 'Grand Heist' : 'Luck of the Alley'} Triggered`,
        );
        playSound('jackpot');
        schedule(() => {
          runBonusRound(mode, baseBet, wager, winAmt, false);
        }, 560);
        return;
      }

      setSpinWin(winAmt);
      setLastDelta(delta);
      if (res.rainbowHit && res.revealMult > 0) {
        setStatusNote(
          `Rainbow reveal · ${res.revealMult.toFixed(1)}× coins${res.cascadeSteps > 0 ? ` · ${res.cascadeSteps} cascades` : ''}`,
        );
      } else if (res.cascadeSteps > 0) {
        setStatusNote(`${res.cascadeSteps} cascade${res.cascadeSteps === 1 ? '' : 's'} · ${(res.spinMult).toFixed(2)}×`);
      }

      onSettle(
        'Alley Loot',
        wager,
        delta,
        winAmt > 0
          ? `${formatMoney(winAmt)}${res.rainbowHit ? ' (Rainbow)' : res.cascadeSteps > 1 ? ` (${res.cascadeSteps}x tumble)` : ''}`
          : 'No win',
      );

      if (winAmt > 0) {
        triggerShakeAndBanner(winAmt, baseBet);
        playSound(winAmt >= baseBet * 15 ? 'jackpot' : 'cashout');
      }

      busyRef.current = false;
      setPhase('IDLE');

      if (autoRef.current > 1 && balanceRef.current + delta >= wager) {
        const nextAuto = autoRef.current - 1;
        autoRef.current = nextAuto;
        setAutoRemaining(nextAuto);
        schedule(() => performSpinRef.current(), turboRef.current ? 150 : 380);
      } else if (autoRef.current > 0) {
        autoRef.current = 0;
        setAutoRemaining(0);
      }
    });
  }, [baseBet, bumpNonce, featureSpins, onSettle, playBoardCycle, runBonusRound]);

  useEffect(() => {
    performSpinRef.current = performSpin;
  }, [performSpin]);

  const handleBonusBuy = (id: 'feature' | 'luck' | 'heist') => {
    setShowBuyModal(false);
    if (id === 'feature') {
      setFeatureSpins((v) => !v);
      playSound('chip');
      return;
    }
    const cost = baseBet * (id === 'luck' ? 100 : 250);
    if (busyRef.current || bonusModeRef.current !== 'none' || cost > balanceRef.current) return;
    runBonusRound(id, baseBet, cost, 0, true);
  };

  // Spacebar spin & Escape modal dismissal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowBuyModal(false);
        setShowPaytable(false);
        setShowFairness(false);
        return;
      }
      if (e.code !== 'Space') return;
      if (showBuyModal || showPaytable || showFairness) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'BUTTON' || t.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      if (!busyRef.current && bonusModeRef.current === 'none') performSpinRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showBuyModal, showPaytable, showFairness]);

  const effectiveBet = featureSpins ? baseBet * 3 : baseBet;
  const isBusy = phase !== 'IDLE';
  const shownBalance =
    bonusMode !== 'none'
      ? Math.max(0, balance - bonusBuyCost)
      : isBusy
        ? Math.max(0, balance - effectiveBet)
        : balance;

  const setScaledBet = (factor: number) => {
    const next = Math.max(10, Math.min(balance > 0 ? balance : 25000, Math.round(baseBet * factor)));
    setBetInput(String(next));
    playSound('chip');
  };

  const handlePrimaryAction = () => {
    if (autoRemaining > 0) {
      autoRef.current = 0;
      setAutoRemaining(0);
      return;
    }
    if (controlMode === 'auto') {
      const count = autoCountInput;
      autoRef.current = count;
      setAutoRemaining(count);
      performSpin();
      return;
    }
    performSpin();
  };

  const renderSymbol = (sym: number, r: number, c: number) => {
    const key = cellKey(r, c);
    const isGolden = goldenCells.has(key);
    const isBurst = burstingKeys.has(key);
    const isDropped = c < stoppedCols || droppingKeys.has(key);
    const revealed = revealedMap.get(key);

    // Golden Square Coin / Clover / Pot Reveal Overlay
    if (revealed) {
      if (revealed.kind === 'clover') {
        return (
          <div
            key={key}
            className="animate-coin-flip relative flex aspect-square flex-col items-center justify-center rounded-md border-2 border-[#00e701] bg-gradient-to-b from-[#134e2a] to-[#0a2a17] shadow-inner"
          >
            <Clover className="h-5 w-5 text-[#00e701] sm:h-6 sm:w-6" />
            <span className="mt-0.5 font-mono text-xs font-bold text-white sm:text-sm">
              {revealed.value}×
            </span>
          </div>
        );
      }
      if (revealed.kind === 'pot') {
        return (
          <div
            key={key}
            className="animate-coin-flip relative flex aspect-square flex-col items-center justify-center rounded-md border-2 border-amber-300 bg-gradient-to-b from-[#5d2e13] to-[#2e1508] shadow-inner"
          >
            <Sparkles className="h-4 w-4 text-amber-300 sm:h-5 sm:w-5" />
            <span className="mt-0.5 font-mono text-[11px] font-bold text-amber-200 sm:text-xs">
              {revealed.value.toFixed(1)}×
            </span>
          </div>
        );
      }
      const coinPalette =
        revealed.kind === 'gold'
          ? 'border-amber-300 bg-gradient-to-b from-[#7a5409] to-[#3f2903] text-amber-200'
          : revealed.kind === 'silver'
            ? 'border-slate-300 bg-gradient-to-b from-[#3f5062] to-[#1e2833] text-slate-100'
            : 'border-[#c47e45] bg-gradient-to-b from-[#593319] to-[#2d180a] text-[#f2be8e]';
      return (
        <div
          key={key}
          className={`animate-coin-flip relative flex aspect-square flex-col items-center justify-center rounded-md border-2 ${coinPalette} ${
            revealed.boosted ? 'ring-2 ring-[#00e701]' : ''
          }`}
        >
          <Coins className="h-4 w-4 sm:h-5 sm:w-5" />
          <span className="mt-0.5 font-mono text-[11px] font-bold tabular-nums sm:text-xs">
            {revealed.value}×
          </span>
        </div>
      );
    }

    const goldenFrame = isGolden
      ? 'border-amber-400 bg-[#3a2d0d]/85 ring-1 ring-amber-400/70'
      : 'border-[#263a49] bg-[#13232f]';

    const imgUrl = SYM_IMAGES[sym];
    if (imgUrl) {
      return (
        <div
          key={key}
          className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-md border transition-colors ${goldenFrame} ${
            isBurst ? 'animate-cluster-burst' : isDropped ? 'animate-reel-drop' : 'opacity-25'
          }`}
        >
          <img
            src={imgUrl}
            alt={SYMBOL_LABELS[sym]}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          {isGolden && (
            <div className="pointer-events-none absolute inset-0 border-2 border-amber-400/80 bg-amber-400/12" />
          )}
        </div>
      );
    }

    if (sym === SYM_WILD) {
      return (
        <div
          key={key}
          className={`relative flex aspect-square flex-col items-center justify-center rounded-md border ${
            isGolden ? 'border-amber-400 bg-[#3a2d0d]' : 'border-[#00e701]/70 bg-[#102d1d]'
          } ${isBurst ? 'animate-cluster-burst' : isDropped ? 'animate-reel-drop' : 'opacity-25'}`}
        >
          <span className="font-display text-sm font-bold tracking-wider text-[#00e701] sm:text-base">
            WILD
          </span>
        </div>
      );
    }

    if (sym === SYM_SCATTER) {
      return (
        <div
          key={key}
          className={`relative flex aspect-square flex-col items-center justify-center rounded-md border ${
            isGolden ? 'border-amber-400 bg-[#3a2d0d]' : 'border-[#1475e1] bg-[#10253d]'
          } ${isBurst ? 'animate-cluster-burst' : isDropped ? 'animate-reel-drop' : 'opacity-25'}`}
        >
          <Camera className="h-5 w-5 text-[#66b0ff] sm:h-6 sm:w-6" />
          <span className="mt-0.5 font-mono text-[10px] font-bold tracking-wider text-white sm:text-xs">
            FS
          </span>
        </div>
      );
    }

    // Crisp low-pay royals (A, K, Q, J, 10)
    const royalTone =
      sym === 4
        ? 'text-[#f26464]'
        : sym === 5
          ? 'text-[#66b0ff]'
          : sym === 6
            ? 'text-[#e5c158]'
            : sym === 7
              ? 'text-[#5cd69a]'
              : 'text-[#b1bad3]';

    return (
      <div
        key={key}
        className={`relative flex aspect-square items-center justify-center rounded-md border font-display text-xl font-bold sm:text-2xl ${goldenFrame} ${royalTone} ${
          isBurst ? 'animate-cluster-burst' : isDropped ? 'animate-reel-drop' : 'opacity-25'
        }`}
      >
        {SYMBOL_LABELS[sym]}
      </div>
    );
  };

  // Dynamic background color shift during Bonus Rounds
  const stageTint =
    bonusMode === 'heist'
      ? 'from-[#2e0c14]/75 via-[#18101c]/70 to-[#0f212e]/95'
      : bonusMode === 'luck'
        ? 'from-[#0d2e22]/75 via-[#0f212e]/70 to-[#0f212e]/95'
        : 'from-[#0f212e]/62 via-[#0f212e]/48 to-[#0f212e]/90';

  return (
    <section className="animate-panel-in">
      {/* Authentic Stake-Style 2-Column Game Shell (Left Controls Rail + Right Game Stage) */}
      <div className="overflow-hidden rounded-lg border border-[#2f4553] bg-[#0f212e] shadow-xl">
        <div className="grid lg:grid-cols-[288px_1fr]">
          {/* LEFT CONTROL PANEL (Stake Originals style) */}
          <aside className="order-2 flex flex-col gap-3.5 border-t border-[#2f4553] bg-[#213743] p-4 lg:order-1 lg:border-r lg:border-t-0">
            {/* Manual / Auto Segmented Control */}
            <div className="flex rounded-full bg-[#0f212e] p-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setControlMode('manual')}
                className={`flex-1 rounded-full py-2 text-xs font-semibold transition-colors ${
                  controlMode === 'manual' ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3] hover:text-white'
                }`}
              >
                Manual
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setControlMode('auto')}
                className={`flex-1 rounded-full py-2 text-xs font-semibold transition-colors ${
                  controlMode === 'auto' ? 'bg-[#2f4553] text-white' : 'text-[#b1bad3] hover:text-white'
                }`}
              >
                Auto
              </button>
            </div>

            {/* Bet Amount Field */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[#b1bad3]">Bet Amount</span>
                <span className="font-mono tabular-nums text-[#b1bad3]">
                  {formatMoney(shownBalance)}
                </span>
              </div>
              <div className="flex items-stretch overflow-hidden rounded bg-[#0f212e] ring-1 ring-[#2f4553] focus-within:ring-[#557086]">
                <input
                  type="number"
                  min={10}
                  max={25000}
                  step={10}
                  disabled={isBusy || bonusMode !== 'none'}
                  value={betInput}
                  onChange={(e) => setBetInput(e.target.value)}
                  aria-label="Bet amount"
                  className="w-full bg-transparent px-3 py-2 font-mono text-sm font-semibold tabular-nums text-white focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={isBusy || bonusMode !== 'none'}
                  onClick={() => setScaledBet(0.5)}
                  className="border-l border-[#2f4553] bg-[#213743] px-3 text-xs font-semibold text-[#d5dceb] hover:bg-[#2f4553] disabled:opacity-40"
                >
                  ½
                </button>
                <button
                  type="button"
                  disabled={isBusy || bonusMode !== 'none'}
                  onClick={() => setScaledBet(2)}
                  className="border-l border-[#2f4553] bg-[#213743] px-3 text-xs font-semibold text-[#d5dceb] hover:bg-[#2f4553] disabled:opacity-40"
                >
                  2×
                </button>
              </div>
              {featureSpins && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-amber-300">
                  <span>Feature Spins (3×)</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatMoney(effectiveBet)} / spin
                  </span>
                </div>
              )}
            </div>

            {/* Auto Options */}
            {controlMode === 'auto' && (
              <div className="space-y-3 rounded bg-[#1a2c38] p-3">
                <div>
                  <div className="mb-1.5 text-xs font-medium text-[#b1bad3]">Number of Spins</div>
                  <div className="grid grid-cols-3 gap-1">
                    {[10, 25, 50].map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setAutoCountInput(n)}
                        className={`rounded py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                          autoCountInput === n
                            ? 'bg-[#2f4553] text-white'
                            : 'bg-[#0f212e] text-[#b1bad3] hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex cursor-pointer items-center justify-between text-xs text-[#b1bad3]">
                  <span>Stop on Bonus</span>
                  <input
                    type="checkbox"
                    checked={stopOnBonus}
                    onChange={(e) => setStopOnBonus(e.target.checked)}
                    className="h-4 w-4 accent-[#00e701]"
                  />
                </label>
              </div>
            )}

            {/* Primary Stake Green Spin Button */}
            {balance < effectiveBet && bonusMode === 'none' && !isBusy ? (
              <button
                type="button"
                onClick={onResetBankroll}
                className="w-full rounded bg-[#00e701] py-3.5 text-sm font-bold text-[#013e01] transition-colors hover:bg-[#1fff20]"
              >
                New Life ($10,000)
              </button>
            ) : (
              <button
                type="button"
                disabled={(isBusy && autoRemaining === 0) || bonusMode !== 'none'}
                onClick={handlePrimaryAction}
                className={`flex w-full items-center justify-center gap-2 rounded py-3.5 text-sm font-bold transition-colors active:scale-[0.99] disabled:opacity-50 ${
                  autoRemaining > 0
                    ? 'bg-[#e9113c] text-white hover:bg-[#ff2b55]'
                    : 'bg-[#00e701] text-[#013e01] hover:bg-[#1fff20]'
                }`}
              >
                {autoRemaining > 0 ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop ({autoRemaining})</span>
                  </>
                ) : bonusMode !== 'none' ? (
                  <span>Bonus Active ({freeLeft})</span>
                ) : controlMode === 'auto' ? (
                  <span>Start Autobet</span>
                ) : (
                  <span>Spin</span>
                )}
              </button>
            )}

            {/* Buy Bonus CTA */}
            <button
              type="button"
              disabled={isBusy || bonusMode !== 'none'}
              onClick={() => setShowBuyModal(true)}
              className="flex w-full items-center justify-center gap-2 rounded border border-[#2f4553] bg-[#1475e1] py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#2385f0] disabled:opacity-40"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Buy Bonus</span>
            </button>

            {/* Quick Readout Box */}
            <div className="mt-auto space-y-2 rounded bg-[#0f212e] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#b1bad3]">Last Win</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    spinWin > 0 ? 'text-[#00e701]' : 'text-[#879097]'
                  }`}
                >
                  {spinWin > 0 ? formatMoney(spinWin) : '$0'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#b1bad3]">Golden Cells</span>
                <span className="font-mono font-semibold tabular-nums text-amber-300">
                  {goldenCells.size} / 30
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#b1bad3]">Net P/L</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    lastDelta === null || lastDelta === 0
                      ? 'text-[#879097]'
                      : lastDelta > 0
                        ? 'text-[#00e701]'
                        : 'text-[#ed4163]'
                  }`}
                >
                  {lastDelta === null ? '—' : formatSignedMoney(lastDelta)}
                </span>
              </div>
            </div>
          </aside>

          {/* RIGHT GAME STAGE */}
          <div className="relative order-1 flex min-h-[520px] flex-col justify-between overflow-hidden bg-[#0f212e] p-4 sm:p-6 lg:order-2">
            {/* Parisian Alley Artwork Backdrop + Bonus Hue Shift */}
            <img
              src={BACKDROP_URL}
              alt="Alley Loot midnight Parisian street backdrop"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-700"
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 bg-gradient-to-b transition-colors duration-500 ${stageTint}`}
            />

            {/* Stage Top Header */}
            <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                  Alley Loot
                </h1>
                <span className="text-xs text-[#b1bad3]">
                  6×5 Cluster · Golden Squares · Coin Collector
                </span>
              </div>

              {bonusMode !== 'none' ? (
                <div className="rounded bg-[#0f212e]/90 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-[#00e701] ring-1 ring-[#00e701]/50">
                  {bonusMode === 'heist' ? 'Grand Heist' : 'Luck of the Alley'} · {freeLeft} left ·{' '}
                  {formatMoney(bonusWinTotal)}
                </div>
              ) : anticipation ? (
                <div className="rounded bg-[#1475e1]/90 px-3 py-1 text-xs font-semibold text-white">
                  2 Scatters landed
                </div>
              ) : null}
            </div>

            {/* 6x5 Cluster Grid */}
            <div
              className={`relative z-10 mx-auto w-full max-w-[600px] rounded-lg border border-[#2f4553] bg-[#0b1923]/92 p-2 shadow-2xl sm:p-3 ${
                shaking ? 'animate-stage-shake' : ''
              }`}
            >
              <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                {Array.from({ length: ALLEY_ROWS }).map((_, r) =>
                  Array.from({ length: ALLEY_COLS }).map((__, c) => renderSymbol(grid[r][c], r, c)),
                )}
              </div>

              {/* Big / Mega / Sensational Win Overlay */}
              {winBanner && (
                <button
                  type="button"
                  onClick={() => setWinBanner(null)}
                  className="animate-win-pop absolute inset-0 z-20 flex flex-col items-center justify-center rounded-lg bg-[#0b1923]/84 text-center backdrop-blur-[2px]"
                >
                  <span className="font-display text-3xl font-bold tracking-wide text-[#00e701] sm:text-5xl">
                    {winBanner.label}
                  </span>
                  <span className="mt-2 font-mono text-3xl font-bold tabular-nums text-white sm:text-4xl">
                    {formatMoney(winBanner.amount)}
                  </span>
                  <span className="mt-1 font-mono text-sm font-semibold text-amber-300">
                    {winBanner.mult.toFixed(1)}× bet
                  </span>
                </button>
              )}
            </div>

            {/* Status Line */}
            <div className="relative z-10 mt-3 min-h-[20px] text-center text-xs font-medium text-[#d5dceb]">
              {statusNote || 'Match 5+ connected symbols to mark Golden Squares, then land a Rainbow to reveal Coins.'}
            </div>
          </div>
        </div>

        {/* Authentic Stake Bottom Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2f4553] bg-[#0f212e] px-4 py-2.5 text-xs text-[#b1bad3]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setTurbo((v) => !v);
                playSound('click');
              }}
              aria-pressed={turbo}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium transition-colors ${
                turbo ? 'bg-[#213743] text-[#00e701]' : 'hover:bg-[#1a2c38] hover:text-white'
              }`}
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>Turbo</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium hover:bg-[#1a2c38] hover:text-white"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Muted' : 'Audio'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPaytable(true)}
              className="flex items-center gap-1.5 rounded px-2.5 py-1.5 font-medium hover:bg-[#1a2c38] hover:text-white"
            >
              <Info className="h-3.5 w-3.5" />
              <span>Paytable</span>
            </button>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-[11px] sm:inline">Max Win 10,000×</span>
            <button
              type="button"
              onClick={() => setShowFairness(true)}
              className="flex items-center gap-1.5 rounded px-2.5 py-1.5 font-semibold text-white hover:bg-[#1a2c38]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#00e701]" />
              <span>Fairness</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bonus Buy Modal */}
      {showBuyModal && (
        <div
          onClick={() => setShowBuyModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071118]/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[520px] rounded-lg border border-[#2f4553] bg-[#1a2c38] p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#2f4553] pb-3">
              <div>
                <h2 className="text-base font-bold text-white">Buy Bonus</h2>
                <p className="text-xs text-[#b1bad3]">
                  Base bet {formatMoney(baseBet)} · Virtual credits only
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBuyModal(false)}
                aria-label="Close Bonus Buy"
                className="rounded p-1.5 text-[#b1bad3] hover:bg-[#213743] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {BONUS_BUY_CONFIG.map((opt) => {
                const cost = baseBet * opt.mult;
                const canAfford = opt.id === 'feature' || cost <= balance;
                return (
                  <div
                    key={opt.id}
                    className="flex flex-col justify-between gap-3 rounded border border-[#2f4553] bg-[#213743] p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{opt.name}</span>
                        <span className="text-[11px] font-medium text-[#b1bad3]">{opt.tag}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#b1bad3]">{opt.summary}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBonusBuy(opt.id)}
                      className={`shrink-0 whitespace-nowrap rounded px-4 py-2 font-mono text-xs font-bold tabular-nums transition-colors disabled:opacity-35 ${
                        opt.id === 'feature' && featureSpins
                          ? 'bg-[#e9113c] text-white'
                          : 'bg-[#00e701] text-[#013e01] hover:bg-[#1fff20]'
                      }`}
                    >
                      {opt.id === 'feature'
                        ? featureSpins
                          ? 'Turn Off'
                          : `${formatMoney(cost)} / spin`
                        : formatMoney(cost)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Paytable Modal */}
      {showPaytable && (
        <div
          onClick={() => setShowPaytable(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071118]/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-[560px] overflow-y-auto rounded-lg border border-[#2f4553] bg-[#1a2c38] p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#2f4553] pb-3">
              <h2 className="text-base font-bold text-white">Alley Loot Paytable & Rules</h2>
              <button
                type="button"
                onClick={() => setShowPaytable(false)}
                aria-label="Close Paytable"
                className="rounded p-1.5 text-[#b1bad3] hover:bg-[#213743] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 space-y-2 text-xs leading-relaxed text-[#b1bad3]">
              <p>
                <strong className="text-white">Cluster Cascades:</strong> Connect 5+ matching symbols horizontally or vertically. Winning tiles pop, new symbols drop down, and every winning cell turns into a <strong className="text-amber-300">Golden Square</strong>.
              </p>
              <p>
                <strong className="text-white">Rainbow Reveal:</strong> When a Rainbow lands, all Golden Squares reveal <strong className="text-[#f2be8e]">Bronze (0.2×–4×)</strong>, <strong className="text-slate-100">Silver (5×–20×)</strong>, or <strong className="text-amber-300">Gold Coins (25×–100×)</strong>, plus <strong className="text-[#00e701]">Clovers (2×–10×)</strong> that multiply adjacent coins and <strong className="text-amber-200">Collector Pots</strong> that absorb the board total.
              </p>
              <p>
                <strong className="text-white">Bonus Rounds:</strong> 3 Scatters award 12 <em>Luck of the Alley</em> spins (Golden Squares stay until revealed). 4+ Scatters award 12 <em>Grand Heist</em> spins (Golden Squares persist all bonus).
              </p>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#2f4553] text-[#b1bad3]">
                  <th className="pb-2 font-medium">Symbol</th>
                  <th className="pb-2 text-right font-medium">5</th>
                  <th className="pb-2 text-right font-medium">6</th>
                  <th className="pb-2 text-right font-medium">7–8</th>
                  <th className="pb-2 text-right font-medium">9–10</th>
                  <th className="pb-2 text-right font-medium">11–12</th>
                  <th className="pb-2 text-right font-medium">13+</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#213743] text-white">
                {CLUSTER_PAYS.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 font-medium">{SYMBOL_LABELS[idx]}</td>
                    {row.map((val, bIdx) => (
                      <td
                        key={bIdx}
                        className={`py-1.5 text-right font-mono tabular-nums ${
                          bIdx === row.length - 1 ? 'font-semibold text-[#00e701]' : 'text-[#d5dceb]'
                        }`}
                      >
                        {val.toFixed(2)}×
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Provably Fair Modal */}
      <ProvablyFairModal
        open={showFairness}
        state={pfState}
        onClose={() => setShowFairness(false)}
        onRotate={handleRotateSeeds}
      />
    </section>
  );
}
