import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FastForward,
  Flame,
  Info,
  Play,
  RotateCw,
  ShieldCheck,
  Square,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { fairRandomInt } from '../../lib/fairRng';
import { formatMoney, formatSignedMoney } from '../../lib/storage';
import { playSound } from '../../lib/sound';

interface AshfallSlotGameProps {
  balance: number;
  onSettle: (game: string, wager: number, delta: number, note: string) => void;
  onResetBankroll: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const BACKDROP_URL = '/src/assets/images/ashfall_backdrop_1798442819537.jpg';
const SYM_IMAGES: Record<number, string> = {
  0: '/src/assets/images/sym_revolver_1798442820036.jpg',
  1: '/src/assets/images/sym_skull_1798442822240.jpg',
  2: '/src/assets/images/sym_badge_1798442822617.jpg',
  3: '/src/assets/images/sym_lantern_1798442821771.jpg',
};

const ROWS = 4;
const COLS = 5;
const NUM_LINES = 14;

// 14 paylines across 5x4 grid (row index per column 0..4)
const PAYLINES: number[][] = [
  [0, 0, 0, 0, 0],
  [1, 1, 1, 1, 1],
  [2, 2, 2, 2, 2],
  [3, 3, 3, 3, 3],
  [0, 1, 2, 1, 0],
  [3, 2, 1, 2, 3],
  [1, 0, 1, 0, 1],
  [2, 3, 2, 3, 2],
  [0, 1, 1, 1, 0],
  [3, 2, 2, 2, 3],
  [1, 2, 3, 2, 1],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [3, 3, 2, 1, 1],
];

// 0=Revolvers, 1=Skull, 2=Badge, 3=Lantern, 4=A, 5=K, 6=Q, 7=J, 8=10, 9=VS Expanding Wild, 10=FS Scatter
const SYMBOL_NAMES = ['Revolvers', 'Outlaw Skull', 'Marshal Badge', 'Oil Lantern', 'A', 'K', 'Q', 'J', '10', 'VS Wild', 'FS Scatter'];
const PAY3 = [2.5, 2.0, 1.5, 1.2, 0.5, 0.4, 0.3, 0.25, 0.2];
const PAY4 = [8.0, 6.0, 4.5, 3.5, 1.5, 1.2, 1.0, 0.8, 0.6];
const PAY5 = [25.0, 18.0, 12.0, 9.0, 4.0, 3.0, 2.5, 2.0, 1.5];

const BASE_WEIGHTS = [4, 5, 6, 7, 10, 11, 12, 13, 14, 2, 2]; // sum = 86
const HUNT_WEIGHTS = [4, 5, 6, 7, 10, 11, 12, 13, 14, 2, 5]; // higher FS odds (3x bet)
const BONUS_WEIGHTS = [5, 5, 6, 7, 10, 10, 11, 12, 13, 4, 1]; // elevated VS odds
const VS_MULTS = [2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 8, 10, 15, 20, 25, 50];

const BET_LADDER = [20, 40, 60, 100, 150, 200, 300, 500, 1000, 2000];

const BONUS_BUY_OPTIONS = [
  {
    id: 'hunt' as const,
    title: 'Bonus Hunt',
    tag: 'Toggle Feature',
    mult: 3,
    desc: 'Every spin has 3× higher chance to trigger Free Spins.',
  },
  {
    id: 'highnoon' as const,
    title: 'High Noon',
    tag: '10 Free Spins',
    mult: 80,
    desc: 'Triggers 10 Free Spins with doubled VS Duel Wild frequency.',
  },
  {
    id: 'showdown' as const,
    title: 'Dead Man’s Showdown',
    tag: '10 Super Spins',
    mult: 160,
    desc: '10 Super Free Spins with at least 1 guaranteed expanding VS reel every spin.',
  },
];

function buildStrip(weights: number[]): number[] {
  return weights.flatMap((w, i) => Array<number>(w).fill(i));
}

const BASE_STRIP = buildStrip(BASE_WEIGHTS);
const HUNT_STRIP = buildStrip(HUNT_WEIGHTS);
const BONUS_STRIP = buildStrip(BONUS_WEIGHTS);

function sampleGrid(strip: number[], guaranteeVs: boolean): number[][] {
  const g: number[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => strip[fairRandomInt(strip.length)]),
  );
  if (guaranteeVs && !g.some((row) => row.some((v) => v === 9))) {
    const col = 1 + fairRandomInt(3); // reels 2, 3, or 4
    const row = fairRandomInt(ROWS);
    g[row][col] = 9;
  }
  return g;
}

interface SpinEvaluation {
  payoutRatio: number; // relative to baseBet
  winningCells: Set<string>;
  expandedVs: Map<number, number>; // col -> duel multiplier
  scatters: number;
  winningLineCount: number;
}

function evaluateGrid(grid: number[][]): SpinEvaluation {
  const expandedVs = new Map<number, number>();
  let scatters = 0;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] === 10) scatters++;
    }
  }

  for (let c = 0; c < COLS; c++) {
    if (grid.some((row) => row[c] === 9)) {
      expandedVs.set(c, VS_MULTS[fairRandomInt(VS_MULTS.length)]);
    }
  }

  let payoutRatio = 0;
  let winningLineCount = 0;
  const winningCells = new Set<string>();

  for (const line of PAYLINES) {
    const syms = line.map((r, c) => (expandedVs.has(c) ? 9 : grid[r][c]));
    if (syms[0] === 10) continue;

    const firstRegular = syms.find((s) => s !== 9);
    if (firstRegular === undefined) {
      // Full line of 5 VS reels
      let sum = 0;
      for (let c = 0; c < COLS; c++) sum += expandedVs.get(c) || 1;
      payoutRatio += (PAY5[0] / NUM_LINES) * Math.max(1, sum);
      winningLineCount++;
      line.forEach((r, c) => winningCells.add(`${r}-${c}`));
      continue;
    }
    if (firstRegular === 10) continue;

    let count = 0;
    let vsMultSum = 0;
    for (let c = 0; c < COLS; c++) {
      if (syms[c] === firstRegular || syms[c] === 9) {
        count++;
        if (expandedVs.has(c)) vsMultSum += expandedVs.get(c)!;
      } else break;
    }

    if (count >= 3) {
      const base = count === 5 ? PAY5[firstRegular] : count === 4 ? PAY4[firstRegular] : PAY3[firstRegular];
      payoutRatio += (base / NUM_LINES) * Math.max(1, vsMultSum);
      winningLineCount++;
      for (let c = 0; c < count; c++) winningCells.add(`${line[c]}-${c}`);
    }
  }

  return { payoutRatio, winningCells, expandedVs, scatters, winningLineCount };
}

function initialDisplayGrid(): number[][] {
  return [
    [0, 5, 1, 6, 3],
    [4, 9, 2, 7, 0],
    [1, 6, 0, 8, 2],
    [7, 3, 5, 10, 4],
  ];
}

export function AshfallSlotGame({
  balance,
  onSettle,
  onResetBankroll,
  muted,
  onToggleMute,
}: AshfallSlotGameProps) {
  const [betIdx, setBetIdx] = useState(3); // $100 default
  const baseBet = BET_LADDER[betIdx];

  const [grid, setGrid] = useState<number[][]>(() => initialDisplayGrid());
  const [stoppedCols, setStoppedCols] = useState<number>(COLS);
  const [expandedVs, setExpandedVs] = useState<Map<number, number>>(new Map());
  const [winningCells, setWinningCells] = useState<Set<string>>(new Set());
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [bonusHunt, setBonusHunt] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [lastSpinNote, setLastSpinNote] = useState<string | null>(null);
  const [winTierBanner, setWinTierBanner] = useState<{ label: string; amount: number } | null>(null);

  // Bonus Buy & Info Modals
  const [showBuyMenu, setShowBuyMenu] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showAutoMenu, setShowAutoMenu] = useState(false);

  // Free Spins State
  const [freeMode, setFreeMode] = useState<'none' | 'highnoon' | 'showdown'>('none');
  const [freeLeft, setFreeLeft] = useState(0);
  const [freeTotalWin, setFreeTotalWin] = useState(0);
  const [freeBuyCost, setFreeBuyCost] = useState(0);

  // Autoplay & live refs (immune to stale closures)
  const [autoLeft, setAutoLeft] = useState(0);
  const autoLeftRef = useRef(0);
  const spinningRef = useRef(false);
  const freeModeRef = useRef<'none' | 'highnoon' | 'showdown'>('none');
  const balanceRef = useRef(balance);
  const turboRef = useRef(turbo);
  const timersRef = useRef<number[]>([]);
  const performSpinRef = useRef<() => void>(() => {});

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);
  useEffect(() => {
    turboRef.current = turbo;
  }, [turbo]);
  useEffect(() => {
    freeModeRef.current = freeMode;
  }, [freeMode]);
  useEffect(() => {
    autoLeftRef.current = autoLeft;
  }, [autoLeft]);
  useEffect(() => {
    spinningRef.current = spinning;
  }, [spinning]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const showWinBannerIfBig = (amount: number, refBet: number) => {
    const ratio = refBet > 0 ? amount / refBet : 0;
    if (ratio >= 100) setWinTierBanner({ label: 'DUEL MAX', amount });
    else if (ratio >= 50) setWinTierBanner({ label: 'EPIC WIN', amount });
    else if (ratio >= 25) setWinTierBanner({ label: 'MEGA WIN', amount });
    else if (ratio >= 10) setWinTierBanner({ label: 'BIG WIN', amount });
    else return;

    const id = window.setTimeout(
      () => setWinTierBanner(null),
      turboRef.current ? 1100 : 1900,
    );
    timersRef.current.push(id);
  };

  const animateGridStop = useCallback(
    (targetGrid: number[][], evalRes: SpinEvaluation, onComplete: () => void) => {
      const colStep = turboRef.current ? 55 : 115;
      const expandDelay = turboRef.current ? 90 : 180;
      setStoppedCols(0);
      setExpandedVs(new Map());
      setWinningCells(new Set());
      setGrid(targetGrid);

      for (let c = 1; c <= COLS; c++) {
        const t = window.setTimeout(() => {
          setStoppedCols(c);
          playSound('click');
        }, c * colStep);
        timersRef.current.push(t);
      }

      const revealT = window.setTimeout(() => {
        if (evalRes.expandedVs.size > 0) {
          setExpandedVs(new Map(evalRes.expandedVs));
          playSound('signal');
        }
        const winT = window.setTimeout(() => {
          setWinningCells(evalRes.winningCells);
          onComplete();
        }, evalRes.expandedVs.size > 0 ? expandDelay : 30);
        timersRef.current.push(winT);
      }, COLS * colStep + 40);
      timersRef.current.push(revealT);
    },
    [],
  );

  const runFreeSpins = useCallback(
    (mode: 'highnoon' | 'showdown', spinWager: number, buyCostPaid: number, triggerWin = 0) => {
      clearTimers();
      setFreeMode(mode);
      freeModeRef.current = mode;
      setFreeBuyCost(buyCostPaid);
      setFreeTotalWin(triggerWin);
      setFreeLeft(10);
      setAutoLeft(0);
      autoLeftRef.current = 0;
      setShowAutoMenu(false);

      let cumulative = triggerWin;
      const guaranteeVs = mode === 'showdown';

      const step = (remaining: number) => {
        if (remaining <= 0) {
          spinningRef.current = false;
          setSpinning(false);
          setFreeMode('none');
          freeModeRef.current = 'none';
          setFreeLeft(0);
          const delta = cumulative - buyCostPaid;
          setLastWin(cumulative);
          setLastDelta(delta);
          setLastSpinNote(
            `${mode === 'showdown' ? 'Showdown' : 'High Noon'} complete · ${formatMoney(cumulative)}`,
          );
          onSettle(
            'Ashfall',
            buyCostPaid > 0 ? buyCostPaid : spinWager,
            delta,
            mode === 'showdown' ? 'Super Bonus (10 spins)' : 'Free Spins (10 spins)',
          );
          showWinBannerIfBig(cumulative, spinWager);
          playSound(cumulative >= spinWager * 25 ? 'jackpot' : delta > 0 ? 'cashout' : 'lose');
          return;
        }

        spinningRef.current = true;
        setSpinning(true);
        setFreeLeft(remaining);
        const g = sampleGrid(BONUS_STRIP, guaranteeVs);
        const evalRes = evaluateGrid(g);

        animateGridStop(g, evalRes, () => {
          const winAmt = Math.round(spinWager * evalRes.payoutRatio);
          cumulative += winAmt;
          setFreeTotalWin(cumulative);
          setLastWin(winAmt);
          if (winAmt > 0) {
            playSound(winAmt >= spinWager * 15 ? 'jackpot' : 'cashout');
          }
          const nextWait = turboRef.current ? 260 : 560;
          const nt = window.setTimeout(() => step(remaining - 1), nextWait);
          timersRef.current.push(nt);
        });
      };

      const kick = window.setTimeout(() => step(10), 220);
      timersRef.current.push(kick);
    },
    [animateGridStop, onSettle],
  );

  const performSpin = useCallback(() => {
    if (spinningRef.current || freeModeRef.current !== 'none') return;
    const wager = bonusHunt ? baseBet * 3 : baseBet;
    if (wager > balanceRef.current) {
      setAutoLeft(0);
      autoLeftRef.current = 0;
      return;
    }

    clearTimers();
    spinningRef.current = true;
    setSpinning(true);
    setShowAutoMenu(false);
    setWinTierBanner(null);
    setLastWin(0);
    setLastDelta(null);
    setLastSpinNote(null);
    playSound('spin');

    const strip = bonusHunt ? HUNT_STRIP : BASE_STRIP;
    const g = sampleGrid(strip, false);
    const evalRes = evaluateGrid(g);

    animateGridStop(g, evalRes, () => {
      const winAmt = Math.round(baseBet * evalRes.payoutRatio);
      const delta = winAmt - wager;
      spinningRef.current = false;
      setSpinning(false);

      // Organic 3+ Scatter Trigger
      if (evalRes.scatters >= 3) {
        const triggerMode: 'highnoon' | 'showdown' = evalRes.scatters >= 4 ? 'showdown' : 'highnoon';
        setAutoLeft(0);
        autoLeftRef.current = 0;
        setLastSpinNote(
          `${evalRes.scatters} Scatters — ${triggerMode === 'showdown' ? 'Showdown' : 'High Noon'} triggered`,
        );
        playSound('jackpot');
        const bonusStart = window.setTimeout(() => {
          runFreeSpins(triggerMode, baseBet, wager, winAmt);
        }, 520);
        timersRef.current.push(bonusStart);
        return;
      }

      setLastWin(winAmt);
      setLastDelta(delta);
      if (evalRes.winningLineCount > 0) {
        const vsInfo =
          evalRes.expandedVs.size > 0
            ? ` · ${evalRes.expandedVs.size} VS ${evalRes.expandedVs.size === 1 ? 'reel' : 'reels'}`
            : '';
        setLastSpinNote(`${evalRes.winningLineCount} line${evalRes.winningLineCount === 1 ? '' : 's'}${vsInfo}`);
      } else {
        setLastSpinNote(null);
      }

      onSettle(
        'Ashfall',
        wager,
        delta,
        winAmt > 0 ? `Won ${formatMoney(winAmt)}${evalRes.expandedVs.size > 0 ? ' (VS Duel)' : ''}` : 'No win',
      );

      if (winAmt > 0) {
        showWinBannerIfBig(winAmt, baseBet);
        playSound(winAmt >= baseBet * 15 ? 'jackpot' : 'cashout');
      }

      // Continue Autoplay if active
      if (autoLeftRef.current > 1 && balanceRef.current + delta >= wager) {
        const nextRemaining = autoLeftRef.current - 1;
        autoLeftRef.current = nextRemaining;
        setAutoLeft(nextRemaining);
        const nextDelay = turboRef.current ? 180 : 420;
        const nt = window.setTimeout(() => {
          performSpinRef.current();
        }, nextDelay);
        timersRef.current.push(nt);
      } else if (autoLeftRef.current > 0) {
        autoLeftRef.current = 0;
        setAutoLeft(0);
      }
    });
  }, [animateGridStop, baseBet, bonusHunt, onSettle, runFreeSpins]);

  useEffect(() => {
    performSpinRef.current = performSpin;
  }, [performSpin]);

  const handleBonusBuy = (id: 'hunt' | 'highnoon' | 'showdown') => {
    setShowBuyMenu(false);
    if (id === 'hunt') {
      setBonusHunt((prev) => !prev);
      playSound('chip');
      return;
    }
    const cost = baseBet * (id === 'highnoon' ? 80 : 160);
    if (spinningRef.current || freeModeRef.current !== 'none' || cost > balanceRef.current) return;
    playSound('jackpot');
    runFreeSpins(id, baseBet, cost, 0);
  };

  // Spacebar spin & Escape modal close shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setShowBuyMenu(false);
        setShowInfo(false);
        setShowAutoMenu(false);
        return;
      }
      if (e.code !== 'Space') return;
      if (showBuyMenu || showInfo) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'BUTTON' || target.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      if (!spinningRef.current && freeModeRef.current === 'none') performSpinRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showBuyMenu, showInfo]);

  const effectiveBet = bonusHunt ? baseBet * 3 : baseBet;
  const shownBalance =
    freeMode !== 'none'
      ? Math.max(0, balance - freeBuyCost)
      : spinning
        ? Math.max(0, balance - effectiveBet)
        : balance;

  const renderCell = (sym: number, r: number, c: number) => {
    const isWin = winningCells.has(`${r}-${c}`);
    const isScatter = sym === 10;
    const isVs = sym === 9;
    const isDropped = c < stoppedCols;

    if (sym <= 3) {
      return (
        <div
          key={`${r}-${c}`}
          className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-md border bg-[#0e1218] transition-colors ${
            isWin
              ? 'border-amber-400 ring-1 ring-amber-400/70'
              : 'border-[#232b38]'
          } ${isDropped ? 'animate-reel-drop' : 'opacity-35'}`}
        >
          <img
            src={SYM_IMAGES[sym]}
            alt={SYMBOL_NAMES[sym]}
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover ${sym === 0 ? 'scale-[1.18]' : 'scale-[1.04]'}`}
          />
          {isWin && <div className="pointer-events-none absolute inset-0 bg-amber-400/12" />}
        </div>
      );
    }

    if (isVs) {
      return (
        <div
          key={`${r}-${c}`}
          className={`flex aspect-square items-center justify-center rounded-md border border-amber-400/80 bg-[#1a1510] font-display text-2xl font-bold tracking-tight text-amber-300 ${
            isDropped ? 'animate-reel-drop' : 'opacity-35'
          }`}
        >
          VS
        </div>
      );
    }

    if (isScatter) {
      return (
        <div
          key={`${r}-${c}`}
          className={`flex aspect-square flex-col items-center justify-center rounded-md border border-amber-500/70 bg-gradient-to-b from-[#2b1f10] to-[#13100d] ${
            isDropped ? 'animate-reel-drop' : 'opacity-35'
          }`}
        >
          <Flame className="h-5 w-5 text-amber-400 sm:h-6 sm:w-6" />
          <span className="mt-0.5 font-display text-xs font-bold tracking-wider text-amber-200 sm:text-sm">
            FS
          </span>
        </div>
      );
    }

    // High-contrast western editorial royals (A, K, Q, J, 10)
    const royalColor =
      sym === 4
        ? 'text-[#e5d5b7]'
        : sym === 5
          ? 'text-[#d4dce8]'
          : sym === 6
            ? 'text-[#bcc6d6]'
            : sym === 7
              ? 'text-[#a3b0c4]'
              : 'text-[#8997ad]';

    return (
      <div
        key={`${r}-${c}`}
        className={`flex aspect-square items-center justify-center rounded-md border bg-[#0e1218] font-display text-2xl font-bold tracking-tight sm:text-3xl ${royalColor} ${
          isWin
            ? 'border-amber-400 bg-[#1b1812] text-amber-200 ring-1 ring-amber-400/60'
            : 'border-[#1f2734]'
        } ${isDropped ? 'animate-reel-drop' : 'opacity-35'}`}
      >
        {SYMBOL_NAMES[sym]}
      </div>
    );
  };

  return (
    <section className="animate-panel-in">
      {/* Main Full-Bleed Western Noir Cabinet Frame */}
      <div className="relative overflow-hidden rounded-xl border border-[#232b3a] bg-[#090b0f] shadow-2xl">
        {/* Atmospheric Generated Backdrop */}
        <img
          src={BACKDROP_URL}
          alt="Ashfall canyon ghost town backdrop"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#090b0f]/75 via-[#090b0f]/58 to-[#090b0f]/95"
        />

        <div className="relative z-10 p-4 sm:p-6">
          {/* Top Title Bar Inside Cabinet */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-3">
              <h1 className="font-display text-2xl font-bold tracking-wider text-[#f6f1e6] sm:text-3xl">
                ASHFALL
              </h1>
              <span className="font-mono text-xs text-amber-300/90">
                5×4 · 14 lines · VS Expanding Wilds
              </span>
            </div>

            <div className="flex items-center gap-2">
              {bonusHunt && freeMode === 'none' && (
                <span className="rounded bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                  Bonus Hunt 3× Active
                </span>
              )}
              {freeMode !== 'none' && (
                <span className="rounded bg-rose-500/20 px-2.5 py-1 font-mono text-xs font-semibold text-amber-200">
                  {freeMode === 'showdown' ? 'Showdown' : 'High Noon'} · {freeLeft} left · Won{' '}
                  {formatMoney(freeTotalWin)}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowInfo((v) => !v)}
                aria-label="Game info and paytable"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#2b3446] bg-[#0b0e14]/80 text-[#cbd5e1] hover:border-amber-500/50 hover:text-white"
              >
                <Info className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#2b3446] bg-[#0b0e14]/80 text-[#cbd5e1] hover:border-amber-500/50 hover:text-white"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* 5x4 Reel Grid with VS Expanding Vertical Reel Overlays */}
          <div className="relative mx-auto max-w-[660px] rounded-xl border border-[#2d3648] bg-[#07090d]/92 p-2.5 shadow-xl sm:p-3.5">
            <div className="relative grid grid-cols-5 gap-1.5 sm:gap-2">
              {Array.from({ length: COLS }).map((_, c) => {
                const vsMult = expandedVs.get(c);
                return (
                  <div key={c} className="relative grid grid-rows-4 gap-1.5 sm:gap-2">
                    {Array.from({ length: ROWS }).map((__, r) => renderCell(grid[r][c], r, c))}

                    {/* Expanded Full-Reel VS Duel Multiplier Overlay */}
                    {vsMult !== undefined && (
                      <div className="animate-vs-expand pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between rounded-md border-2 border-amber-400 bg-gradient-to-b from-[#2b1414] via-[#171212] to-[#2e1e0c] p-2 shadow-lg">
                        <span className="font-mono text-[10px] font-semibold tracking-wider text-amber-300/90">
                          DUEL
                        </span>
                        <div className="flex flex-col items-center">
                          <Swords className="mb-1 h-7 w-7 text-amber-300 sm:h-9 sm:w-9" />
                          <span className="font-display text-2xl font-bold text-[#f7eed8] sm:text-3xl">
                            {vsMult}×
                          </span>
                          <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-amber-400">
                            WILD
                          </span>
                        </div>
                        <span className="font-mono text-[10px] font-semibold tracking-wider text-rose-300/90">
                          VS
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Win Tier Overlay (Big / Mega / Epic / Duel Max) */}
            {winTierBanner && (
              <button
                type="button"
                onClick={() => setWinTierBanner(null)}
                className="animate-win-pop absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-[#07090d]/82 text-center backdrop-blur-[2px]"
              >
                <span className="font-display text-3xl font-bold tracking-widest text-amber-400 sm:text-5xl">
                  {winTierBanner.label}
                </span>
                <span className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#f8f3e8] sm:text-4xl">
                  {formatMoney(winTierBanner.amount)}
                </span>
                <span className="mt-2 text-xs text-[#9aa6bc]">Click to continue</span>
              </button>
            )}
          </div>

          {/* Authentic Bottom Control Dock */}
          <div className="mx-auto mt-4 flex max-w-[820px] flex-wrap items-center justify-between gap-3 rounded-xl border border-[#242c3c] bg-[#0b0e14]/94 px-4 py-3 backdrop-blur-sm">
            {/* Balance & Win Readouts */}
            <div className="flex items-center gap-5">
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-[#6e7a90]">
                  Balance
                </div>
                <div className="font-mono text-base font-semibold tabular-nums text-[#f4f6fb] sm:text-lg">
                  {formatMoney(shownBalance)}
                </div>
              </div>
              <div className="h-7 w-px bg-[#1e2636]" />
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-[#6e7a90]">
                  Win
                </div>
                <div
                  className={`font-mono text-base font-semibold tabular-nums sm:text-lg ${
                    lastWin > 0 ? 'text-emerald-400' : 'text-[#7f8ba1]'
                  }`}
                >
                  {lastWin > 0 ? formatMoney(lastWin) : '—'}
                </div>
              </div>
            </div>

            {/* Bet Stepper */}
            <div className="flex items-center gap-1.5 rounded-lg border border-[#1f2837] bg-[#090b0f] px-2 py-1">
              <button
                type="button"
                disabled={spinning || freeMode !== 'none' || betIdx === 0}
                onClick={() => {
                  setBetIdx((i) => Math.max(0, i - 1));
                  playSound('chip');
                }}
                aria-label="Decrease bet"
                className="flex h-7 w-7 items-center justify-center rounded text-[#9aa6bc] hover:bg-[#161c28] hover:text-white disabled:opacity-30"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
              <div className="min-w-[68px] text-center">
                <div className="text-[9px] uppercase tracking-wider text-[#6e7a90]">
                  {bonusHunt ? 'Hunt 3×' : 'Bet'}
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums text-amber-300">
                  {formatMoney(effectiveBet)}
                </div>
              </div>
              <button
                type="button"
                disabled={spinning || freeMode !== 'none' || betIdx >= BET_LADDER.length - 1}
                onClick={() => {
                  setBetIdx((i) => Math.min(BET_LADDER.length - 1, i + 1));
                  playSound('chip');
                }}
                aria-label="Increase bet"
                className="flex h-7 w-7 items-center justify-center rounded text-[#9aa6bc] hover:bg-[#161c28] hover:text-white disabled:opacity-30"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
            </div>

            {/* Action Buttons: Buy Bonus, Turbo, Autoplay, Spin */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={spinning || freeMode !== 'none'}
                onClick={() => setShowBuyMenu(true)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/45 bg-amber-500/12 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-35"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Buy Bonus</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTurbo((v) => !v);
                  playSound('click');
                }}
                aria-pressed={turbo}
                title="Turbo Spin"
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                  turbo
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                    : 'border-[#253042] bg-[#10151f] text-[#8e9ab0] hover:text-white'
                }`}
              >
                <FastForward className="h-4 w-4" />
              </button>

              {/* Autoplay Toggle / Stop */}
              {autoLeft > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setAutoLeft(0);
                    autoLeftRef.current = 0;
                  }}
                  className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-500/45 bg-rose-500/15 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span className="font-mono tabular-nums">{autoLeft}</span>
                </button>
              ) : (
                <div className="relative">
                  <button
                    type="button"
                    disabled={spinning || freeMode !== 'none' || balance < effectiveBet}
                    onClick={() => setShowAutoMenu((v) => !v)}
                    title="Autoplay"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#253042] bg-[#10151f] text-[#8e9ab0] hover:text-white disabled:opacity-35"
                  >
                    <Play className="h-4 w-4" />
                  </button>
                  {showAutoMenu && (
                    <div className="absolute bottom-11 right-0 z-30 flex flex-col gap-1 rounded-lg border border-[#2a3548] bg-[#0e121a] p-1.5 shadow-xl">
                      {[10, 25, 50].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => {
                            setShowAutoMenu(false);
                            setAutoLeft(count);
                            autoLeftRef.current = count;
                            performSpin();
                          }}
                          className="whitespace-nowrap rounded px-3 py-1.5 text-left font-mono text-xs text-[#dce3ef] hover:bg-[#1a2232]"
                        >
                          Auto {count}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Primary Spin Button */}
              {balance < effectiveBet && freeMode === 'none' && !spinning ? (
                <button
                  type="button"
                  onClick={onResetBankroll}
                  className="whitespace-nowrap rounded-full bg-emerald-500 px-5 py-2.5 text-xs font-bold text-[#06130e] hover:bg-emerald-400"
                >
                  New Life
                </button>
              ) : (
                <button
                  type="button"
                  disabled={spinning || freeMode !== 'none' || balance < effectiveBet}
                  onClick={performSpin}
                  aria-label="Spin"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500 text-[#090b0f] shadow-lg transition-transform hover:bg-amber-400 active:scale-95 disabled:opacity-45"
                >
                  <RotateCw className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} strokeWidth={2.4} />
                </button>
              )}
            </div>
          </div>

          {lastSpinNote && (
            <div className="mt-2.5 text-center text-xs text-[#b8c3d6]">
              {lastSpinNote}
              {lastDelta !== null && freeMode === 'none' && (
                <span
                  className={`ml-2 font-mono tabular-nums ${
                    lastDelta > 0
                      ? 'text-emerald-400'
                      : lastDelta < 0
                        ? 'text-rose-400'
                        : 'text-[#8e9ab0]'
                  }`}
                >
                  {formatSignedMoney(lastDelta)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Bonus Buy Modal */}
        {showBuyMenu && (
          <div
            onClick={() => setShowBuyMenu(false)}
            className="absolute inset-0 z-40 flex items-center justify-center bg-[#07090d]/85 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[520px] rounded-xl border border-[#2c374b] bg-[#0e1219] p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-[#1d2534] pb-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#f4f6fb]">Buy Bonus</h2>
                  <p className="text-xs text-[#7f8ba1]">
                    Prices scaled to your {formatMoney(baseBet)} base bet · Virtual credits only
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBuyMenu(false)}
                  aria-label="Close Bonus Buy"
                  className="rounded-md p-1.5 text-[#8e9ab0] hover:bg-[#1a2232] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                {BONUS_BUY_OPTIONS.map((opt) => {
                  const cost = baseBet * opt.mult;
                  const canAfford = opt.id === 'hunt' || cost <= balance;
                  return (
                    <div
                      key={opt.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#222b3b] bg-[#121722] p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-semibold text-[#f4f6fb]">{opt.title}</span>
                          <span className="text-[11px] font-medium text-amber-400">{opt.tag}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#8e9ab0]">{opt.desc}</p>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleBonusBuy(opt.id)}
                        className={`shrink-0 whitespace-nowrap rounded-md px-4 py-2 font-mono text-xs font-semibold tabular-nums transition-colors disabled:opacity-35 ${
                          opt.id === 'hunt' && bonusHunt
                            ? 'bg-emerald-500 text-[#06130e]'
                            : 'bg-amber-500 text-[#090b0f] hover:bg-amber-400'
                        }`}
                      >
                        {opt.id === 'hunt'
                          ? bonusHunt
                            ? 'Active (Off)'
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

        {/* Info & Paytable Modal */}
        {showInfo && (
          <div
            onClick={() => setShowInfo(false)}
            className="absolute inset-0 z-40 flex items-center justify-center bg-[#07090d]/88 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88%] w-full max-w-[540px] overflow-y-auto rounded-xl border border-[#2c374b] bg-[#0e1219] p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-[#1d2534] pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <h2 className="font-display text-lg font-semibold text-[#f4f6fb]">
                    Ashfall Paytable & Math
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInfo(false)}
                  aria-label="Close paytable"
                  className="rounded-md p-1.5 text-[#8e9ab0] hover:bg-[#1a2232] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mb-4 text-xs leading-relaxed text-[#9aa6bc]">
                5×4 grid with 14 fixed paylines. Landing a <strong>VS</strong> symbol expands it into
                a full-reel Wild with a duel multiplier (<span className="font-mono">2×–50×</span>).
                Multiple VS reels on a winning line add together. Land <strong>3 FS</strong> for 10
                High Noon Free Spins, or <strong>4+ FS</strong> for 10 Dead Man’s Showdown spins. All
                spins use unbiased <code className="font-mono text-emerald-300">crypto.getRandomValues</code>.
              </p>

              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1f2837] text-[#6f7b91]">
                    <th className="pb-2 font-medium">Symbol</th>
                    <th className="pb-2 text-right font-medium">3×</th>
                    <th className="pb-2 text-right font-medium">4×</th>
                    <th className="pb-2 text-right font-medium">5×</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171d29] text-[#dce3ef]">
                  {PAY3.map((_, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 font-medium">{SYMBOL_NAMES[idx]}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums">{PAY3[idx].toFixed(2)}×</td>
                      <td className="py-1.5 text-right font-mono tabular-nums">{PAY4[idx].toFixed(2)}×</td>
                      <td className="py-1.5 text-right font-mono font-semibold tabular-nums text-amber-300">
                        {PAY5[idx].toFixed(2)}×
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
