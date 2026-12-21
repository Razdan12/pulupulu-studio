/**
 * Deterministic Remotion-compatible motion primitives (inspired by remotion-dev/skills).
 * Pure frame-driven math with zero mutable state, safe for real-time 60fps preview,
 * headless seeking, and deterministic WebM/MP4 video export.
 */

export type ExtrapolateMode = 'extend' | 'clamp' | 'identity';

export interface InterpolateOptions {
  extrapolateLeft?: ExtrapolateMode;
  extrapolateRight?: ExtrapolateMode;
  easing?: (t: number) => number;
}

export interface RemotionSpringConfig {
  damping?: number;
  stiffness?: number;
  mass?: number;
  overshootClamping?: boolean;
}

export interface RemotionSpringArgs {
  frame: number;
  fps?: number;
  config?: RemotionSpringConfig;
  delay?: number;
  durationInFrames?: number;
  from?: number;
  to?: number;
}

export interface SequenceWindow {
  active: boolean;
  localFrame: number;
  progress: number;
  durationInFrames: number;
}

export const SPRING_PRESETS: Record<string, Required<RemotionSpringConfig>> = {
  smooth: { damping: 200, stiffness: 100, mass: 1, overshootClamping: false },
  snappy: { damping: 20, stiffness: 200, mass: 1, overshootClamping: false },
  bouncy: { damping: 8, stiffness: 150, mass: 1, overshootClamping: false },
  heavy: { damping: 15, stiffness: 80, mass: 2, overshootClamping: false },
  gentle: { damping: 24, stiffness: 120, mass: 1, overshootClamping: false },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export const Easing = {
  linear: (t: number): number => t,
  quad: (t: number): number => t * t,
  cubic: (t: number): number => t * t * t,
  quart: (t: number): number => t * t * t * t,
  sin: (t: number): number => 1 - Math.cos((t * Math.PI) / 2),
  exp: (t: number): number => (t <= 0 ? 0 : Math.pow(2, 10 * (t - 1))),
  circle: (t: number): number => 1 - Math.sqrt(Math.max(0, 1 - t * t)),
  back:
    (s = 1.70158) =>
    (t: number): number =>
      t * t * ((s + 1) * t - s),
  elastic:
    (bounciness = 1) =>
    (t: number): number => {
      const p = bounciness * Math.PI;
      return 1 - Math.pow(Math.cos((t * Math.PI) / 2), 3) * Math.cos(t * p);
    },
  bounce: (t: number): number => {
    const n1 = 7.5625;
    const d1 = 2.75;
    let x = clamp01(t);
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) {
      x -= 1.5 / d1;
      return n1 * x * x + 0.75;
    }
    if (x < 2.5 / d1) {
      x -= 2.25 / d1;
      return n1 * x * x + 0.9375;
    }
    x -= 2.625 / d1;
    return n1 * x * x + 0.984375;
  },
  in:
    (fn: (t: number) => number) =>
    (t: number): number =>
      fn(t),
  out:
    (fn: (t: number) => number) =>
    (t: number): number =>
      1 - fn(1 - t),
  inOut:
    (fn: (t: number) => number) =>
    (t: number): number =>
      t < 0.5 ? fn(t * 2) / 2 : 1 - fn((1 - t) * 2) / 2,
};

/**
 * Remotion-compatible multi-stop interpolate().
 * Maps `input` from `inputRange` onto `outputRange` with optional easing & clamping.
 */
export function interpolate(
  input: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
  options: InterpolateOptions = {}
): number {
  const len = Math.min(inputRange.length, outputRange.length);
  if (len === 0) return input;
  if (len === 1) return outputRange[0];

  const extrapolateLeft = options.extrapolateLeft ?? 'extend';
  const extrapolateRight = options.extrapolateRight ?? 'extend';
  const easing = options.easing ?? Easing.linear;

  if (input <= inputRange[0]) {
    if (extrapolateLeft === 'clamp') return outputRange[0];
    if (extrapolateLeft === 'identity') return input;
  }
  if (input >= inputRange[len - 1]) {
    if (extrapolateRight === 'clamp') return outputRange[len - 1];
    if (extrapolateRight === 'identity') return input;
  }

  let segIdx = 0;
  for (let i = 0; i < len - 1; i++) {
    if (input >= inputRange[i] && input <= inputRange[i + 1]) {
      segIdx = i;
      break;
    }
    if (i === len - 2 && input > inputRange[len - 1]) {
      segIdx = len - 2;
    }
  }

  const inMin = inputRange[segIdx];
  const inMax = inputRange[segIdx + 1];
  const outMin = outputRange[segIdx];
  const outMax = outputRange[segIdx + 1];
  const span = inMax - inMin;
  if (Math.abs(span) < 1e-9) return outMax;

  let progress = (input - inMin) / span;
  if (progress >= 0 && progress <= 1) {
    progress = easing(progress);
  } else if (progress < 0 && extrapolateLeft === 'clamp') {
    progress = 0;
  } else if (progress > 1 && extrapolateRight === 'clamp') {
    progress = 1;
  }

  return outMin + (outMax - outMin) * progress;
}

/**
 * Analytical second-order damped harmonic oscillator (exact Remotion spring physics).
 */
function solveSpringPhysics(
  elapsedSec: number,
  damping: number,
  stiffness: number,
  mass: number,
  overshootClamping: boolean
): number {
  if (elapsedSec <= 0) return 0;

  const m = Math.max(0.01, mass);
  const k = Math.max(0.01, stiffness);
  const c = Math.max(0.01, damping);

  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));

  let value: number;
  if (zeta < 1) {
    // Underdamped (natural bouncy overshoot)
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * w0 * elapsedSec);
    value =
      1 - envelope * (Math.cos(wd * elapsedSec) + (zeta * w0 / wd) * Math.sin(wd * elapsedSec));
  } else if (Math.abs(zeta - 1) < 1e-5) {
    // Critically damped
    const envelope = Math.exp(-w0 * elapsedSec);
    value = 1 - envelope * (1 + w0 * elapsedSec);
  } else {
    // Overdamped (smooth non-overshooting settle)
    const sq = Math.sqrt(zeta * zeta - 1);
    const r1 = -w0 * (zeta - sq);
    const r2 = -w0 * (zeta + sq);
    const c2 = -r1 / (r2 - r1);
    const c1 = 1 - c2;
    value = 1 - (c1 * Math.exp(r1 * elapsedSec) + c2 * Math.exp(r2 * elapsedSec));
  }

  if (overshootClamping) {
    return clamp01(value);
  }
  return value;
}

/**
 * Dual-signature spring helper:
 * 1) Remotion standard: spring({ frame, fps: 30, config: { damping: 12, stiffness: 160, mass: 1 }, delay: 6 })
 * 2) Legacy shorthand:  spring(progress0to1, damping)
 */
export function remotionSpring(
  argsOrProgress: RemotionSpringArgs | number,
  legacyDamping = 6.5
): number {
  if (typeof argsOrProgress === 'number') {
    const p = clamp01(argsOrProgress);
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    return 1 - Math.exp(-legacyDamping * p) * Math.cos(p * Math.PI * 2.5);
  }

  const fps = Math.max(1, argsOrProgress.fps ?? 30);
  const delay = argsOrProgress.delay ?? 0;
  const localFrame = argsOrProgress.frame - delay;
  const from = argsOrProgress.from ?? 0;
  const to = argsOrProgress.to ?? 1;

  if (localFrame <= 0) return from;

  const cfg = argsOrProgress.config ?? {};
  const damping = cfg.damping ?? 10;
  const stiffness = cfg.stiffness ?? 100;
  const mass = cfg.mass ?? 1;
  const overshootClamping = cfg.overshootClamping ?? false;

  let elapsedSec = localFrame / fps;
  if (argsOrProgress.durationInFrames && argsOrProgress.durationInFrames > 0) {
    // Scale elapsed time so spring settles smoothly within requested durationInFrames
    const targetSec = argsOrProgress.durationInFrames / fps;
    const normProgress = clamp01(localFrame / argsOrProgress.durationInFrames);
    elapsedSec = normProgress * Math.max(targetSec, 1.2);
  }

  const val = solveSpringPhysics(elapsedSec, damping, stiffness, mass, overshootClamping);
  return from + (to - from) * val;
}

/**
 * Remotion-style <Sequence> window helper for frame-accurate sub-beat choreography.
 */
export function sequence(
  frame: number,
  fromFrame: number,
  durationInFrames: number
): SequenceWindow {
  const safeDur = Math.max(1, durationInFrames);
  const localFrame = frame - fromFrame;
  const active = localFrame >= 0 && localFrame <= safeDur;
  const progress = clamp01(localFrame / safeDur);
  return {
    active,
    localFrame: Math.max(0, localFrame),
    progress,
    durationInFrames: safeDur,
  };
}
