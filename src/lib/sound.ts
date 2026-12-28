type SoundEffect =
  | 'click'
  | 'reveal'
  | 'flag'
  | 'unflag'
  | 'chord'
  | 'win'
  | 'lose'
  | 'move'
  | 'merge'
  | 'match'
  | 'mismatch'
  | 'signal'
  | 'early'
  | 'card'
  | 'chip'
  | 'spin'
  | 'cashout'
  | 'jackpot'
  | 'simon0'
  | 'simon1'
  | 'simon2'
  | 'simon3';

let audioCtx: AudioContext | null = null;
let isMuted = false;

export function setSoundMuted(muted: boolean) {
  isMuted = muted;
}

function getContext(): AudioContext | null {
  if (isMuted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  startOffset = 0,
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export function playSound(effect: SoundEffect) {
  const ctx = getContext();
  if (!ctx) return;

  switch (effect) {
    case 'click':
      tone(ctx, 420, 320, 0.045, 'triangle', 0.06);
      break;
    case 'reveal':
      tone(ctx, 500, 620, 0.055, 'sine', 0.045);
      break;
    case 'flag':
      tone(ctx, 640, 780, 0.065, 'triangle', 0.055);
      break;
    case 'unflag':
      tone(ctx, 520, 360, 0.06, 'triangle', 0.05);
      break;
    case 'chord':
      tone(ctx, 420, 560, 0.06, 'sine', 0.05);
      tone(ctx, 640, 760, 0.07, 'sine', 0.04, 0.03);
      break;
    case 'move':
      tone(ctx, 260, 220, 0.04, 'triangle', 0.04);
      break;
    case 'merge':
      tone(ctx, 380, 580, 0.09, 'sine', 0.06);
      break;
    case 'match':
      tone(ctx, 523.25, 659.25, 0.09, 'sine', 0.055);
      tone(ctx, 659.25, 783.99, 0.12, 'sine', 0.045, 0.06);
      break;
    case 'mismatch':
      tone(ctx, 260, 200, 0.11, 'triangle', 0.05);
      break;
    case 'signal':
      tone(ctx, 880, 880, 0.09, 'sine', 0.05);
      break;
    case 'early':
      tone(ctx, 210, 140, 0.16, 'sawtooth', 0.05);
      break;
    case 'card':
      tone(ctx, 760, 290, 0.04, 'triangle', 0.045);
      break;
    case 'chip':
      tone(ctx, 1180, 920, 0.04, 'sine', 0.04);
      break;
    case 'spin':
      tone(ctx, 300, 520, 0.12, 'triangle', 0.045);
      break;
    case 'cashout':
      tone(ctx, 587.33, 587.33, 0.09, 'triangle', 0.06, 0);
      tone(ctx, 880, 880, 0.18, 'triangle', 0.065, 0.07);
      break;
    case 'jackpot':
      tone(ctx, 523.25, 523.25, 0.09, 'triangle', 0.065, 0);
      tone(ctx, 659.25, 659.25, 0.09, 'triangle', 0.065, 0.07);
      tone(ctx, 783.99, 783.99, 0.09, 'triangle', 0.065, 0.14);
      tone(ctx, 1046.5, 1046.5, 0.25, 'triangle', 0.075, 0.21);
      tone(ctx, 1318.5, 1318.5, 0.3, 'triangle', 0.06, 0.3);
      break;
    case 'simon0':
      tone(ctx, 329.63, 329.63, 0.24, 'sine', 0.07);
      break;
    case 'simon1':
      tone(ctx, 440, 440, 0.24, 'sine', 0.07);
      break;
    case 'simon2':
      tone(ctx, 554.37, 554.37, 0.24, 'sine', 0.07);
      break;
    case 'simon3':
      tone(ctx, 659.25, 659.25, 0.24, 'sine', 0.07);
      break;
    case 'win':
      tone(ctx, 523.25, 523.25, 0.11, 'triangle', 0.06, 0);
      tone(ctx, 659.25, 659.25, 0.11, 'triangle', 0.06, 0.08);
      tone(ctx, 783.99, 783.99, 0.14, 'triangle', 0.06, 0.16);
      tone(ctx, 1046.5, 1046.5, 0.24, 'triangle', 0.065, 0.24);
      break;
    case 'lose':
      tone(ctx, 180, 56, 0.28, 'sawtooth', 0.08, 0);
      tone(ctx, 110, 42, 0.34, 'triangle', 0.09, 0.04);
      break;
  }
}
