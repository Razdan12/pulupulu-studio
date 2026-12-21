import {
  getProjectDimensions,
  getTotalDuration,
  resolveProjectPalette,
  type BeatAudioTrack,
  type FilmBeat,
  type RenderMode,
  type VideoProjectConfig,
} from './videoProjectEngine';
import { compile3DRenderScript, getShared3DRunner } from './lowPoly3dEngine';
import {
  Easing,
  interpolate,
  remotionSpring,
  sequence,
  SPRING_PRESETS,
} from './remotionMotion';

export interface RenderScriptHelpers {
  fps: number;
  frame: number;
  localFrame: number;
  palette: [string, string, string, string];
  beats: Array<{
    index: number;
    headline: string;
    caption: string;
    callout: string;
    start: number;
    end: number;
    durationSec: number;
  }>;
  activeBeat: {
    beat: {
      index: number;
      headline: string;
      caption: string;
      callout: string;
      start: number;
      end: number;
      durationSec: number;
    };
    beatIdx: number;
    localTime: number;
    localFrame: number;
    localProgress: number;
  };
  clamp: (v: number, min: number, max: number) => number;
  lerp: (a: number, b: number, k: number) => number;
  seg: (localTime: number, start: number, dur: number) => number;
  easeOutCubic: (k: number) => number;
  easeOutQuart: (k: number) => number;
  easeInOutCubic: (k: number) => number;
  easeOutBack: (k: number) => number;
  interpolate: typeof interpolate;
  spring: typeof remotionSpring;
  sequence: typeof sequence;
  Easing: typeof Easing;
  SPRING_PRESETS: typeof SPRING_PRESETS;
  rand: (seed: number) => number;
  roundRect: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => void;
  wrapText: (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    align?: CanvasTextAlign,
    maxLines?: number
  ) => number;
  drawArrow: (
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    headSize?: number
  ) => void;
  drawCaptionBar: (ctx: CanvasRenderingContext2D, text: string, accentColor?: string) => void;
  drawProgressRail: (ctx: CanvasRenderingContext2D, progress: number, accentColor?: string) => void;
  drawWatermark: (ctx: CanvasRenderingContext2D, text: string) => void;
}

export type CustomRenderFn = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  totalDur: number,
  helpers: RenderScriptHelpers
) => void;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

function seg(localTime: number, start: number, dur: number): number {
  return clamp((localTime - start) / Math.max(0.001, dur), 0, 1);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutQuart(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 4);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const absW = Math.abs(w);
  const absH = Math.abs(h);
  const radius = Math.min(Math.max(0, r), absW / 2, absH / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function compileRenderScript(
  script: string | null,
  mode: RenderMode = '2d'
): {
  fn: CustomRenderFn | null;
  error: string | null;
} {
  if (!script || !script.trim()) return { fn: null, error: null };
  if (mode === '3d') {
    const check = compile3DRenderScript(script);
    return { fn: null, error: check.error };
  }
  try {
    const fn = new Function('ctx', 'W', 'H', 't', 'totalDur', 'helpers', script) as CustomRenderFn;
    return { fn, error: null };
  } catch (err) {
    return {
      fn: null,
      error: err instanceof Error ? err.message : 'Galat sintaks pada renderScript.',
    };
  }
}

export function locateBeatAtTime(
  beats: FilmBeat[],
  timeSec: number
): { beat: FilmBeat; beatIdx: number; localTime: number; localProgress: number } {
  let acc = 0;
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i];
    const dur = Math.max(1.5, b.durationSec);
    if (timeSec < acc + dur || i === beats.length - 1) {
      const localTime = clamp(timeSec - acc, 0, dur);
      return { beat: b, beatIdx: i, localTime, localProgress: localTime / dur };
    }
    acc += dur;
  }
  return {
    beat: beats[0],
    beatIdx: 0,
    localTime: 0,
    localProgress: 0,
  };
}

function buildHelpers(
  width: number,
  height: number,
  project: VideoProjectConfig,
  timeSec: number
): RenderScriptHelpers {
  const palette = resolveProjectPalette(project);
  let cursor = 0;
  const timedBeats = project.beats.map((b) => {
    const dur = Math.max(1.5, b.durationSec);
    const start = cursor;
    cursor += dur;
    return {
      index: b.index,
      headline: b.headline,
      caption: b.caption,
      callout: b.callout,
      start,
      end: cursor,
      durationSec: dur,
    };
  });

  let beatIdx = 0;
  for (let i = 0; i < timedBeats.length; i++) {
    if (timeSec < timedBeats[i].end || i === timedBeats.length - 1) {
      beatIdx = i;
      break;
    }
  }
  const active = timedBeats[beatIdx];
  const fps = project.fps || 30;
  const frame = Math.round(timeSec * fps);
  const localTime = clamp(timeSec - active.start, 0, active.durationSec);
  const localFrame = Math.round(localTime * fps);

  return {
    fps,
    frame,
    localFrame,
    palette,
    beats: timedBeats,
    activeBeat: {
      beat: active,
      beatIdx,
      localTime,
      localFrame,
      localProgress: localTime / Math.max(0.001, active.durationSec),
    },
    clamp,
    lerp,
    seg,
    easeOutCubic,
    easeOutQuart,
    easeInOutCubic,
    easeOutBack,
    interpolate,
    spring: remotionSpring,
    sequence,
    Easing,
    SPRING_PRESETS,
    rand: deterministicRand,
    roundRect: drawRoundedRect,
    wrapText: (
      ctx,
      text,
      x,
      y,
      maxWidth,
      lineHeight,
      align = 'left',
      maxLines = 3
    ) => {
      const lines = wrapTextLines(ctx, text, maxWidth, maxLines);
      ctx.save();
      ctx.textAlign = align;
      lines.forEach((line, i) => {
        ctx.fillText(line, x, y + i * lineHeight);
      });
      ctx.restore();
      return lines.length * lineHeight;
    },
    drawArrow: () => {
      // Arrows are globally disabled per user preference so generated videos stay clean
    },
    drawCaptionBar: (ctx, text, accentColor) => {
      if (!text || !String(text).trim()) return;
      const isPortrait = height > width;
      const padX = Math.round(width * 0.075);
      const padY = Math.round(height * 0.065);
      const boxW = width - padX * 2 - 20;
      const capSize = Math.round(Math.min(width, height) * (isPortrait ? 0.032 : 0.028));

      ctx.save();
      ctx.globalAlpha = 1;
      ctx.font = `500 ${capSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapTextLines(ctx, String(text), boxW - 36, 2);
      const lineH = Math.round(capSize * 1.38);
      const boxH = lines.length * lineH + 26;
      const boxY = height - padY - boxH;

      ctx.fillStyle = 'rgba(9, 10, 14, 0.82)';
      ctx.strokeStyle = accentColor ? `${accentColor}55` : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, padX, boxY, boxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F3F4F6';
      lines.forEach((line, i) => {
        ctx.fillText(line, padX + 18, boxY + 13 + i * lineH);
      });
      ctx.restore();
    },
    drawProgressRail: (ctx, progress, accentColor) => {
      const railX = width - Math.round(width * 0.032);
      const railTop = Math.round(height * 0.065);
      const railH = height - railTop * 2;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(railX, railTop, 3, railH);
      ctx.fillStyle = accentColor || palette[2];
      ctx.fillRect(railX, railTop, 3, railH * clamp(progress, 0, 1));
      ctx.restore();
    },
    drawWatermark: (ctx, text) => {
      if (!text || !text.trim()) return;
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `500 ${Math.round(Math.min(width, height) * 0.018)}px "JetBrains Mono", monospace`;
      const wmW = ctx.measureText(text).width;
      ctx.fillText(text, width - Math.round(width * 0.075) - wmW, height - Math.round(height * 0.042));
      ctx.restore();
    },
  };
}

function drawFallbackDraftFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: VideoProjectConfig,
  timeSec: number
) {
  const totalSec = Math.max(1, getTotalDuration(project.beats));
  const helpers = buildHelpers(width, height, project, timeSec);
  const [bg, , accent] = helpers.palette;
  const { beat, localTime } = helpers.activeBeat;
  const padX = Math.round(width * 0.08);
  const padY = Math.round(height * 0.08);
  const isPortrait = height > width;

  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = (timeSec * 8) % step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const enterT = easeOutQuart(localTime / 0.5);
  ctx.fillStyle = accent;
  ctx.font = `600 ${Math.round(Math.min(width, height) * 0.025)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'top';
  ctx.fillText(
    `DRAF CEPAT · BEAT ${String(beat.index).padStart(2, '0')} / ${String(project.beats.length).padStart(2, '0')} · ${beat.callout}`,
    padX,
    padY + (1 - enterT) * 16
  );

  const titleSize = Math.round(isPortrait ? width * 0.082 : Math.min(width * 0.056, height * 0.095));
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${titleSize}px "Bricolage Grotesque", sans-serif`;
  helpers.wrapText(
    ctx,
    beat.headline,
    padX,
    padY + Math.round(height * 0.16) + (1 - enterT) * 28,
    width - padX * 2 - 24,
    Math.round(titleSize * 1.15),
    'left',
    3
  );

  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.font = `400 ${Math.round(Math.min(width, height) * 0.024)}px "Plus Jakarta Sans", sans-serif`;
  helpers.wrapText(
    ctx,
    'Klik "Generate Film Kustom AI" untuk membuat ilustrasi adegan dan kode animasi Canvas 2D khusus sesuai subjek prompt.',
    padX,
    height * 0.62,
    width - padX * 2 - 24,
    Math.round(Math.min(width, height) * 0.036),
    'left',
    2
  );

  helpers.drawCaptionBar(ctx, beat.caption, accent);
  helpers.drawProgressRail(ctx, timeSec / totalSec, accent);
  if (project.watermarkText) helpers.drawWatermark(ctx, project.watermarkText);
  ctx.restore();
}

export function drawFilmFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: VideoProjectConfig,
  timeSec: number,
  compiledFn?: CustomRenderFn | null,
  onRuntimeError?: (errMsg: string | null) => void
): void {
  const totalSec = Math.max(1, getTotalDuration(project.beats));
  const safeTime = clamp(timeSec, 0, totalSec);

  if (project.renderMode === '3d') {
    const runner = getShared3DRunner();
    runner.renderFrame(ctx, project, safeTime, width, height);
    if (onRuntimeError) onRuntimeError(runner.getLastError());
    return;
  }

  if (compiledFn) {
    const helpers = buildHelpers(width, height, project, safeTime);
    ctx.save();
    try {
      ctx.clearRect(0, 0, width, height);
      compiledFn(ctx, width, height, safeTime, totalSec, helpers);
      if (project.watermarkText.trim()) {
        helpers.drawWatermark(ctx, project.watermarkText);
      }
      if (onRuntimeError) onRuntimeError(null);
    } catch (err) {
      ctx.restore();
      const msg = err instanceof Error ? err.message : 'Galat runtime saat menggambar frame.';
      if (onRuntimeError) onRuntimeError(msg);

      // Graceful diagnostic screen inside canvas so playback never crashes
      ctx.save();
      ctx.fillStyle = '#120C0E';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#EF4444';
      ctx.font = `600 ${Math.round(Math.min(width, height) * 0.03)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'top';
      ctx.fillText('GALAT RUNTIME RENDER SCRIPT', Math.round(width * 0.08), Math.round(height * 0.2));
      ctx.fillStyle = '#F3F4F6';
      ctx.font = `400 ${Math.round(Math.min(width, height) * 0.025)}px "Plus Jakarta Sans", sans-serif`;
      helpers.wrapText(
        ctx,
        `${msg} — Buka tab "Kode Animasi" lalu klik "Perbaiki Otomatis via AI".`,
        Math.round(width * 0.08),
        Math.round(height * 0.28),
        width * 0.84,
        Math.round(Math.min(width, height) * 0.04),
        'left',
        4
      );
      ctx.restore();
      return;
    }
    ctx.restore();
    return;
  }

  drawFallbackDraftFrame(ctx, width, height, project, safeTime);
}

export function captureBeatStills(
  project: VideoProjectConfig,
  compiledFn?: CustomRenderFn | null
): Array<{ beatId: string; index: number; headline: string; timeSec: number; dataUrl: string }> {
  const { width, height } = getProjectDimensions(project.aspect);
  const scale = 0.65;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  let acc = 0;
  return project.beats.map((beat) => {
    const sampleTime = Number((acc + beat.durationSec * 0.56).toFixed(2));
    acc += beat.durationSec;
    ctx.save();
    ctx.scale(scale, scale);
    drawFilmFrame(ctx, width, height, project, sampleTime, compiledFn);
    ctx.restore();
    return {
      beatId: beat.id,
      index: beat.index,
      headline: beat.headline,
      timeSec: sampleTime,
      dataUrl: canvas.toDataURL('image/png'),
    };
  });
}

export async function decodeBase64AudioToTrack(
  beatId: string,
  audioBase64: string,
  mimeType = 'audio/wav'
): Promise<BeatAudioTrack> {
  const binaryStr = atob(audioBase64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);

  const audioCtx = new AudioContext();
  try {
    const audioBuffer = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
    return {
      beatId,
      audioBase64,
      mimeType,
      blobUrl,
      measuredDurationSec: Number(audioBuffer.duration.toFixed(2)),
      audioBuffer,
    };
  } finally {
    audioCtx.close().catch(() => {});
  }
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const sampleRate = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const ch1 = numChannels > 1 ? buffer.getChannelData(1) : ch0;
  const frameCount = ch0.length;
  const byteLength = frameCount * numChannels * 2;
  const arrayBuf = new ArrayBuffer(44 + byteLength);
  const view = new DataView(arrayBuf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + byteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, byteLength, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    const s0 = Math.max(-1, Math.min(1, ch0[i]));
    view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7fff, true);
    offset += 2;
    if (numChannels > 1) {
      const s1 = Math.max(-1, Math.min(1, ch1[i]));
      view.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuf], { type: 'audio/wav' });
}

function audioBufferToWavBlobUrl(buffer: AudioBuffer): string {
  return URL.createObjectURL(audioBufferToWavBlob(buffer));
}

export async function decodeAudioBlobToTrack(
  beatId: string,
  blob: Blob,
  sharedCtx?: AudioContext
): Promise<BeatAudioTrack> {
  const arrayBuf = await blob.arrayBuffer();
  const ownCtx = !sharedCtx;
  const audioCtx = sharedCtx ?? new AudioContext();
  try {
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuf.slice(0));
    const blobUrl = URL.createObjectURL(blob);
    return {
      beatId,
      audioBase64: '',
      mimeType: blob.type || 'audio/wav',
      blobUrl,
      measuredDurationSec: Number(audioBuffer.duration.toFixed(2)),
      audioBuffer,
    };
  } finally {
    if (ownCtx) {
      audioCtx.close().catch(() => {});
    }
  }
}

export async function splitMasterAudioIntoBeats(
  audioBase64: string,
  mimeType: string,
  beats: FilmBeat[]
): Promise<Record<string, BeatAudioTrack>> {
  if (beats.length === 0) return {};
  if (beats.length === 1) {
    const single = await decodeBase64AudioToTrack(beats[0].id, audioBase64, mimeType);
    return { [beats[0].id]: single };
  }

  const binaryStr = atob(audioBase64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  const audioCtx = new AudioContext();
  try {
    const fullBuffer = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
    const sampleRate = fullBuffer.sampleRate;
    const totalSamples = fullBuffer.length;
    const channelData = fullBuffer.getChannelData(0);

    // Compute proportional expected split positions weighted by spoken word count
    const weights = beats.map((b) => {
      const words = (b.say || b.caption || '').trim().split(/\s+/).filter(Boolean).length;
      return Math.max(4, words);
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    const boundaries: number[] = [0];
    let accWeight = 0;
    const windowSamples = Math.max(256, Math.round(sampleRate * 0.08)); // 80ms RMS window
    const stepSamples = Math.max(128, Math.round(sampleRate * 0.02)); // 20ms stride

    for (let i = 0; i < beats.length - 1; i++) {
      accWeight += weights[i];
      const expectedSample = Math.round((accWeight / totalWeight) * totalSamples);
      const searchRadius = Math.round(sampleRate * 1.6);
      const minBound = Math.max(
        boundaries[i] + Math.round(sampleRate * 0.8),
        expectedSample - searchRadius
      );
      const maxBound = Math.min(
        totalSamples - Math.round(sampleRate * 0.8) * (beats.length - 1 - i),
        expectedSample + searchRadius
      );

      if (minBound >= maxBound) {
        boundaries.push(Math.min(totalSamples - 1, Math.max(boundaries[i] + 1, expectedSample)));
        continue;
      }

      // Find quietest natural pause near expected split point
      let bestSample = expectedSample;
      let lowestScore = Infinity;

      for (let pos = minBound; pos <= maxBound - windowSamples; pos += stepSamples) {
        let sumSq = 0;
        for (let k = 0; k < windowSamples; k += 4) {
          const v = channelData[pos + k];
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / (windowSamples / 4));
        // Slight preference for staying close to expected proportion when equally quiet
        const distPenalty = Math.abs(pos - expectedSample) / Math.max(1, searchRadius) * 0.015;
        const score = rms + distPenalty;
        if (score < lowestScore) {
          lowestScore = score;
          bestSample = pos + Math.round(windowSamples / 2);
        }
      }
      boundaries.push(bestSample);
    }
    boundaries.push(totalSamples);

    const result: Record<string, BeatAudioTrack> = {};
    for (let i = 0; i < beats.length; i++) {
      const start = boundaries[i];
      const end = Math.max(start + Math.round(sampleRate * 0.25), boundaries[i + 1]);
      const length = Math.min(totalSamples - start, end - start);
      const sliceBuffer = audioCtx.createBuffer(1, Math.max(1, length), sampleRate);
      const dest = sliceBuffer.getChannelData(0);
      for (let s = 0; s < length; s++) {
        dest[s] = channelData[start + s] || 0;
      }
      // Subtle 15ms edge fade-in/out to prevent clicks at beat splice
      const fadeSamples = Math.min(Math.round(sampleRate * 0.015), Math.floor(length / 4));
      for (let f = 0; f < fadeSamples; f++) {
        const k = f / Math.max(1, fadeSamples);
        dest[f] *= k;
        dest[length - 1 - f] *= k;
      }

      const blobUrl = audioBufferToWavBlobUrl(sliceBuffer);
      result[beats[i].id] = {
        beatId: beats[i].id,
        audioBase64: '',
        mimeType: 'audio/wav',
        blobUrl,
        measuredDurationSec: Number(sliceBuffer.duration.toFixed(2)),
        audioBuffer: sliceBuffer,
      };
    }

    return result;
  } finally {
    audioCtx.close().catch(() => {});
  }
}

export function scheduleMixedAudioGraph(
  audioCtx: BaseAudioContext,
  destination: AudioNode,
  project: VideoProjectConfig,
  beatAudioMap: Record<string, BeatAudioTrack>,
  offsetSec = 0
): () => void {
  const totalSec = getTotalDuration(project.beats);
  const now = audioCtx.currentTime;
  const activeNodes: AudioScheduledSourceNode[] = [];

  // 1. Schedule real AI TTS narration clips with exact timeline offsets
  const speechSpans: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  project.beats.forEach((b) => {
    const beatStart = cursor;
    const beatEnd = cursor + b.durationSec;
    cursor = beatEnd;

    const track = beatAudioMap[b.id];
    if (!track || project.narrationMode === 'music-only') return;

    const clipEnd = beatStart + track.audioBuffer.duration;
    if (clipEnd <= offsetSec) return;

    const src = audioCtx.createBufferSource();
    src.buffer = track.audioBuffer;
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.value = 1.0;
    src.connect(voiceGain);
    voiceGain.connect(destination);

    if (beatStart >= offsetSec) {
      const startAt = now + (beatStart - offsetSec);
      src.start(startAt, 0);
      speechSpans.push({ start: startAt, end: startAt + track.audioBuffer.duration });
    } else {
      const skip = offsetSec - beatStart;
      src.start(now, skip);
      speechSpans.push({ start: now, end: now + Math.max(0.05, track.audioBuffer.duration - skip) });
    }
    activeNodes.push(src);
  });

  // 2. Optional ambient score + beat chimes with automatic -12 dB ducking under speech
  if (project.enableSynthAudio && totalSec > offsetSec) {
    const remaining = totalSec - offsetSec;
    const musicBus = audioCtx.createGain();
    const baseLevel = 0.22;
    const duckedLevel = 0.055; // ~ -12 dB ducking when narrator speaks

    musicBus.gain.setValueAtTime(baseLevel, now);
    speechSpans.forEach((span) => {
      const s = Math.max(now, span.start - 0.08);
      const e = span.end + 0.12;
      musicBus.gain.linearRampToValueAtTime(duckedLevel, s + 0.1);
      musicBus.gain.setValueAtTime(duckedLevel, e);
      musicBus.gain.linearRampToValueAtTime(baseLevel, e + 0.22);
    });
    musicBus.connect(destination);

    [130.81, 196.0, 246.94].forEach((freq) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + Math.min(0.5, remaining * 0.3));
      g.gain.setValueAtTime(0.16, now + Math.max(0.4, remaining - 0.6));
      g.gain.linearRampToValueAtTime(0.001, now + remaining);
      osc.connect(g);
      g.connect(musicBus);
      osc.start(now);
      osc.stop(now + remaining + 0.08);
      activeNodes.push(osc);
    });

    // Subtle beat transition chimes
    let beatAcc = 0;
    project.beats.forEach((b, i) => {
      if (beatAcc >= offsetSec) {
        const t = now + (beatAcc - offsetSec);
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(i === 0 ? 523.25 : 392.0, t);
        osc.frequency.exponentialRampToValueAtTime(220, t + 0.14);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g);
        g.connect(musicBus);
        osc.start(t);
        osc.stop(t + 0.18);
        activeNodes.push(osc);
      }
      beatAcc += b.durationSec;
    });
  }

  return () => {
    activeNodes.forEach((n) => {
      try {
        n.stop();
      } catch {
        // already stopped
      }
    });
  };
}

export async function renderProjectToWebM(
  project: VideoProjectConfig,
  beatAudioMap: Record<string, BeatAudioTrack>,
  compiledFn: CustomRenderFn | null,
  onProgress: (info: { progress: number; frame: number; totalFrames: number; sec: number }) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; blobUrl: string; sizeBytes: number; mimeType: string }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Browser ini belum mendukung perekaman video MediaRecorder.');
  }

  const { width, height } = getProjectDimensions(project.aspect);
  const totalSec = getTotalDuration(project.beats);
  const fps = project.fps || 30;
  const totalFrames = Math.ceil(totalSec * fps);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Gagal menginisialisasi konteks kanvas 2D.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const videoStream = canvas.captureStream(fps);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  let audioCtx: AudioContext | null = null;
  let stopAudio: (() => void) | null = null;
  const hasVoiceTracks = Object.keys(beatAudioMap).length > 0 && project.narrationMode === 'narrated';

  if ((project.enableSynthAudio || hasVoiceTracks) && typeof AudioContext !== 'undefined') {
    try {
      audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      const dest = audioCtx.createMediaStreamDestination();
      stopAudio = scheduleMixedAudioGraph(audioCtx, dest, project, beatAudioMap, 0);
      tracks.push(...dest.stream.getAudioTracks());
    } catch {
      audioCtx = null;
    }
  }

  const combinedStream = new MediaStream(tracks);
  // Prefer VP9 / H.264 before VP8 for dramatically sharper 1080p frames and crisp subtitles
  const candidateMimes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=h264,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType = candidateMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 14_000_000,
    audioBitsPerSecond: 192_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let aborted = false;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      if (stopAudio) stopAudio();
      tracks.forEach((t) => t.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          aborted = true;
          if (recorder.state !== 'inactive') recorder.stop();
          cleanup();
          reject(new Error('Render dibatalkan oleh pengguna.'));
        },
        { once: true }
      );
    }

    recorder.onerror = () => {
      cleanup();
      reject(new Error('Gagal merekam stream video dari kanvas.'));
    };

    recorder.onstop = () => {
      cleanup();
      if (aborted) return;
      const blob = new Blob(chunks, { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);
      resolve({ blob, blobUrl, sizeBytes: blob.size, mimeType });
    };

    recorder.start(120);
    const startTs = performance.now();

    const step = (nowTs: number) => {
      if (aborted) return;
      const elapsedSec = (nowTs - startTs) / 1000;
      const clampedSec = Math.min(totalSec, elapsedSec);
      drawFilmFrame(ctx, width, height, project, clampedSec, compiledFn);

      const frame = Math.min(totalFrames, Math.round(clampedSec * fps));
      onProgress({
        progress: Math.min(1, clampedSec / totalSec),
        frame,
        totalFrames,
        sec: clampedSec,
      });

      if (elapsedSec < totalSec) {
        rafId = requestAnimationFrame(step);
      } else {
        drawFilmFrame(ctx, width, height, project, totalSec, compiledFn);
        recorder.stop();
      }
    };

    rafId = requestAnimationFrame(step);
  });
}

async function renderOfflineMixedAudioWav(
  project: VideoProjectConfig,
  beatAudioMap: Record<string, BeatAudioTrack>
): Promise<Blob | null> {
  const hasVoiceTracks = Object.keys(beatAudioMap).length > 0 && project.narrationMode === 'narrated';
  if (!project.enableSynthAudio && !hasVoiceTracks) return null;
  if (typeof OfflineAudioContext === 'undefined') return null;

  const totalSec = Math.max(0.5, getTotalDuration(project.beats));
  const sampleRate = 48000;
  const totalSamples = Math.max(1, Math.ceil((totalSec + 0.08) * sampleRate));
  const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);
  scheduleMixedAudioGraph(offlineCtx, offlineCtx.destination, project, beatAudioMap, 0);
  const rendered = await offlineCtx.startRendering();
  return audioBufferToWavBlob(rendered);
}

function canvasToJpegUint8(canvas: HTMLCanvasElement, quality = 0.94): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengambil frame gambar Full HD dari kanvas.'));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(reject);
      },
      'image/jpeg',
      quality
    );
  });
}

function concatUint8Arrays(parts: Uint8Array[], totalLength: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(totalLength));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * Deterministic Offline Full HD 1080p Frame-by-Frame MP4 Renderer.
 * Completely bypasses lossy real-time MediaRecorder compression so exported MP4 videos
 * stay razor-sharp with zero dropped frames and zero blockiness on both desktop and Android.
 */
export async function renderProjectToHqMp4(
  project: VideoProjectConfig,
  beatAudioMap: Record<string, BeatAudioTrack>,
  compiledFn: CustomRenderFn | null,
  onProgress: (info: { progress: number; frame: number; totalFrames: number; sec: number }) => void,
  onStage?: (stage: string) => void,
  signal?: AbortSignal
): Promise<{ blobUrl: string; sizeBytes: number }> {
  const checkAborted = () => {
    if (signal?.aborted) {
      throw new Error('Render dibatalkan oleh pengguna.');
    }
  };

  const { width, height } = getProjectDimensions(project.aspect);
  const totalSec = Math.max(0.5, getTotalDuration(project.beats));
  const fps = 24;
  const totalFrames = Math.max(1, Math.ceil(totalSec * fps));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Gagal menginisialisasi konteks kanvas Full HD.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  checkAborted();
  onStage?.('Menyiapkan sesi ekspor MP4 Full HD jernih...');
  const initResp = await fetch('/api/film/export-mp4/init', {
    method: 'POST',
    signal,
  });
  const initData = await initResp.json().catch(() => ({}));
  if (!initResp.ok || !initData?.jobId) {
    throw new Error(initData?.error || 'Gagal memulai sesi ekspor MP4 Full HD.');
  }
  const jobId = String(initData.jobId);

  // 1. Offline-render crystal-clear 48kHz stereo WAV audio track (narration + ducked music)
  checkAborted();
  onStage?.('Memproses audio narasi & musik jernih...');
  try {
    const wavBlob = await renderOfflineMixedAudioWav(project, beatAudioMap);
    if (wavBlob && wavBlob.size > 44) {
      const audioResp = await fetch(
        `/api/film/export-mp4/audio?jobId=${encodeURIComponent(jobId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'audio/wav' },
          body: wavBlob,
          signal,
        }
      );
      if (!audioResp.ok) {
        const audioErr = await audioResp.json().catch(() => ({}));
        throw new Error(audioErr?.error || 'Gagal mengunggah trek audio untuk MP4.');
      }
    }
  } catch (err) {
    if (signal?.aborted) throw new Error('Render dibatalkan oleh pengguna.');
    console.warn('[renderProjectToHqMp4] Audio mix skipped:', err);
  }

  // 2. Render every single frame deterministically at Full HD 1080p JPEG@94% & stream in 4.5MB batches
  const FLUSH_BYTES = 4.5 * 1024 * 1024;
  let batchParts: Uint8Array[] = [];
  let batchLen = 0;

  const flushBatch = async () => {
    if (batchLen === 0) return;
    const payload = concatUint8Arrays(batchParts, batchLen);
    batchParts = [];
    batchLen = 0;

    const chunkResp = await fetch(
      `/api/film/export-mp4/chunk?jobId=${encodeURIComponent(jobId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: payload,
        signal,
      }
    );
    if (!chunkResp.ok) {
      const chunkErr = await chunkResp.json().catch(() => ({}));
      throw new Error(chunkErr?.error || `Gagal mengirim frame video (${chunkResp.status}).`);
    }
  };

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    checkAborted();
    const sec = Math.min(totalSec, frameIdx / fps);
    drawFilmFrame(ctx, width, height, project, sec, compiledFn);

    const jpgBytes = await canvasToJpegUint8(canvas, 0.94);
    batchParts.push(jpgBytes);
    batchLen += jpgBytes.length;

    const pct = Math.round(((frameIdx + 1) / totalFrames) * 100);
    onStage?.(`Merender frame Full HD 1080p (${frameIdx + 1}/${totalFrames} · ${pct}%)...`);
    onProgress({
      progress: (frameIdx + 1) / totalFrames,
      frame: frameIdx + 1,
      totalFrames,
      sec,
    });

    if (batchLen >= FLUSH_BYTES) {
      await flushBatch();
    } else if (frameIdx % 2 === 1) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  checkAborted();
  onStage?.('Mengirim sisa frame Full HD ke encoder...');
  await flushBatch();

  // 3. Finalize with FFmpeg CRF 16 High-Profile H.264 + AAC 192k
  checkAborted();
  onStage?.('Menyusun video MP4 Full HD jernih (H.264 CRF 16)...');
  const finResp = await fetch('/api/film/export-mp4/finalize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId, fps, sourceType: 'mjpeg' }),
    signal,
  });
  const finData = await finResp.json().catch(() => ({}));
  if (!finResp.ok) {
    throw new Error(finData?.error || `Gagal memulai penyusunan MP4 (${finResp.status}).`);
  }
  if (finData?.downloadUrl) {
    return {
      blobUrl: String(finData.downloadUrl),
      sizeBytes: Number(finData.sizeBytes) || 0,
    };
  }

  const statusUrl = String(finData?.statusUrl || `/api/film/export-mp4/status/${jobId}`);
  const startedAt = Date.now();
  while (true) {
    checkAborted();
    await new Promise((r) => setTimeout(r, 1000));
    checkAborted();
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    onStage?.(`Menyusun video MP4 Full HD jernih (H.264 CRF 16)... (${elapsedSec} dtk)`);

    const stResp = await fetch(statusUrl, { cache: 'no-store', signal });
    const stData = await stResp.json().catch(() => ({}));
    if (!stResp.ok || stData?.status === 'error') {
      throw new Error(stData?.error || `Gagal menyusun video MP4 (kode ${stResp.status}).`);
    }
    if (stData?.status === 'done' && stData?.downloadUrl) {
      return {
        blobUrl: String(stData.downloadUrl),
        sizeBytes: Number(stData.sizeBytes) || 0,
      };
    }
  }
}
