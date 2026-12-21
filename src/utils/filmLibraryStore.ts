import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_SCENE_3D_CONFIG,
  getTotalDuration,
  resolveProjectPalette,
  type FilmBeat,
  type RenderMode,
  type Scene3DArtStyle,
  type Scene3DConfig,
  type Scene3DWorldPreset,
  type TtsVoiceName,
  type VideoAspect,
  type VideoProjectConfig,
} from './videoProjectEngine';

export interface SavedFilmRecord {
  id: string;
  ownerId: string;
  title: string;
  sourcePrompt: string;
  visualConcept: string;
  aspect: VideoAspect;
  language: 'id' | 'en';
  grammarId: string;
  styleId: string;
  palette: [string, string, string, string];
  narrationMode: 'narrated' | 'music-only';
  voiceName: TtsVoiceName;
  enableSynthAudio: boolean;
  hasNarrationAudio: boolean;
  targetDurationSec: number;
  totalDurationSec: number;
  beatCount: number;
  watermarkText: string;
  isAiGenerated: boolean;
  renderMode?: RenderMode;
  scene3dConfig?: Scene3DConfig;
  renderScript: string;
  beats: FilmBeat[];
  createdAtMs: number;
  updatedAtMs: number;
  storageSource: 'cloud' | 'local';
}

const LOCAL_STORAGE_KEY = 'pulupulu_generated_films_v1';
const ALLOWED_ASPECTS: VideoAspect[] = ['16:9', '9:16', '1:1'];
const ALLOWED_VOICES: TtsVoiceName[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
const ALLOWED_WORLD_PRESETS: Scene3DWorldPreset[] = [
  'auto',
  'nature-farm',
  'clean-studio',
  'lowpoly-city',
  'cosmos',
];
const ALLOWED_ART_STYLES: Scene3DArtStyle[] = [
  'low-poly',
  'claymation',
  'cel-shaded',
  'isometric-diorama',
  'puffy-cute',
];

function sanitizeScene3dConfig(raw?: Partial<Scene3DConfig> | null): Scene3DConfig {
  const worldPreset: Scene3DWorldPreset =
    raw?.worldPreset && ALLOWED_WORLD_PRESETS.includes(raw.worldPreset)
      ? raw.worldPreset
      : DEFAULT_SCENE_3D_CONFIG.worldPreset;
  const artStyle: Scene3DArtStyle =
    raw?.artStyle && ALLOWED_ART_STYLES.includes(raw.artStyle)
      ? raw.artStyle
      : DEFAULT_SCENE_3D_CONFIG.artStyle;
  const subtitleStyle: Scene3DConfig['subtitleStyle'] =
    raw?.subtitleStyle === 'editorial-bar' ? 'editorial-bar' : 'shorts-bold';
  const cameraMotion: Scene3DConfig['cameraMotion'] =
    raw?.cameraMotion === 'gentle' || raw?.cameraMotion === 'static'
      ? raw.cameraMotion
      : 'dynamic';
  return {
    worldPreset,
    artStyle,
    showStepBadge: raw?.showStepBadge !== false,
    subtitleStyle,
    showVisualAids: false,
    cameraMotion,
  };
}

function clampStr(v: unknown, maxLen: number, fallback = ''): string {
  const s = typeof v === 'string' ? v.trim() : fallback;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function sanitizeFilmId(raw?: string): string {
  if (raw && /^[a-zA-Z0-9_-]{1,128}$/.test(raw)) return raw;
  const rand = Math.random().toString(36).slice(2, 10);
  return `film_${Date.now()}_${rand}`;
}

function sanitizePalette(project: VideoProjectConfig): [string, string, string, string] {
  const resolved = resolveProjectPalette(project);
  return [
    clampStr(resolved[0], 16, '#090A0E'),
    clampStr(resolved[1], 16, '#11131A'),
    clampStr(resolved[2], 16, '#F05A28'),
    clampStr(resolved[3], 16, '#ECEEF2'),
  ];
}

function sanitizeBeats(beats: FilmBeat[]): FilmBeat[] {
  return beats.slice(0, 24).map((b, i) => ({
    id: clampStr(b.id, 40, `beat-${i + 1}`),
    index: i + 1,
    headline: clampStr(b.headline, 180, `Beat ${i + 1}`),
    say: clampStr(b.say, 600, ''),
    caption: clampStr(b.caption, 400, ''),
    callout: clampStr(b.callout, 80, `0${i + 1}`),
    visualType: b.visualType || 'kinetic-opener',
    durationSec: Math.max(1.5, Math.min(15.0, Number(b.durationSec) || 3.5)),
  }));
}

function buildValidatedFilmFields(
  ownerId: string,
  project: VideoProjectConfig,
  hasNarrationAudio = false
) {
  const beats = sanitizeBeats(project.beats);
  const totalDur = Math.max(1, Math.min(180, Number(getTotalDuration(beats).toFixed(2))));
  const aspect: VideoAspect = ALLOWED_ASPECTS.includes(project.aspect) ? project.aspect : '16:9';
  const language: 'id' | 'en' = project.language === 'en' ? 'en' : 'id';
  const narrationMode: 'narrated' | 'music-only' =
    project.narrationMode === 'music-only' ? 'music-only' : 'narrated';
  const voiceName: TtsVoiceName = ALLOWED_VOICES.includes(project.voiceName)
    ? project.voiceName
    : 'Kore';

  const renderMode: RenderMode = project.renderMode === '3d' ? '3d' : '2d';
  const scene3dConfig = sanitizeScene3dConfig(project.scene3dConfig);

  return {
    ownerId: clampStr(ownerId, 128, 'local'),
    title: clampStr(project.title, 140, 'Film Motion Graphics') || 'Film Motion Graphics',
    sourcePrompt: clampStr(project.sourcePrompt, 3000, project.title || 'Prompt film') || 'Prompt film',
    visualConcept: clampStr(project.visualConcept, 1000, ''),
    aspect,
    language,
    grammarId: clampStr(project.grammarId, 64, 'y5_kinetic_type'),
    styleId: clampStr(project.styleId ?? '', 64, ''),
    palette: sanitizePalette(project),
    narrationMode,
    voiceName,
    enableSynthAudio: project.enableSynthAudio !== false,
    hasNarrationAudio: Boolean(hasNarrationAudio),
    targetDurationSec: Math.max(15, Math.min(115, Math.round(project.targetDurationSec || 20))),
    totalDurationSec: totalDur,
    beatCount: Math.max(1, Math.min(24, beats.length)),
    watermarkText: clampStr(project.watermarkText, 64, ''),
    isAiGenerated: Boolean(project.isAiGenerated),
    renderMode,
    ...(renderMode === '3d' ? { scene3dConfig } : {}),
    renderScript: clampStr(project.renderScript ?? '', 60000, ''),
    beats,
  };
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    if (Number.isFinite(secs)) return secs * 1000;
  }
  return Date.now();
}

export function subscribeUserFilms(
  uid: string,
  onData: (films: SavedFilmRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'films';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedFilmRecord[] = snapshot.docs.map((d) => {
        const raw = d.data();
        const pal = Array.isArray(raw.palette) && raw.palette.length === 4
          ? [String(raw.palette[0]), String(raw.palette[1]), String(raw.palette[2]), String(raw.palette[3])] as [string, string, string, string]
          : (['#090A0E', '#11131A', '#F05A28', '#ECEEF2'] as [string, string, string, string]);
        return {
          id: d.id,
          ownerId: String(raw.ownerId || uid),
          title: String(raw.title || 'Tanpa Judul'),
          sourcePrompt: String(raw.sourcePrompt || ''),
          visualConcept: String(raw.visualConcept || ''),
          aspect: ALLOWED_ASPECTS.includes(raw.aspect) ? raw.aspect : '16:9',
          language: raw.language === 'en' ? 'en' : 'id',
          grammarId: String(raw.grammarId || 'y5_kinetic_type'),
          styleId: String(raw.styleId || ''),
          palette: pal,
          narrationMode: raw.narrationMode === 'music-only' ? 'music-only' : 'narrated',
          voiceName: ALLOWED_VOICES.includes(raw.voiceName) ? raw.voiceName : 'Kore',
          enableSynthAudio: raw.enableSynthAudio !== false,
          hasNarrationAudio: Boolean(raw.hasNarrationAudio),
          targetDurationSec: Number(raw.targetDurationSec) || 20,
          totalDurationSec: Number(raw.totalDurationSec) || 15,
          beatCount: Number(raw.beatCount) || (Array.isArray(raw.beats) ? raw.beats.length : 1),
          watermarkText: String(raw.watermarkText || ''),
          isAiGenerated: Boolean(raw.isAiGenerated),
          renderMode: raw.renderMode === '3d' ? '3d' : '2d',
          scene3dConfig:
            raw.renderMode === '3d'
              ? sanitizeScene3dConfig(raw.scene3dConfig as Partial<Scene3DConfig> | undefined)
              : undefined,
          renderScript: String(raw.renderScript || ''),
          beats: Array.isArray(raw.beats) ? (raw.beats as FilmBeat[]) : [],
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
          storageSource: 'cloud',
        };
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveFilmToFirestore(
  uid: string,
  project: VideoProjectConfig,
  existingFilmId?: string | null,
  hasNarrationAudio = false
): Promise<string> {
  const fields = buildValidatedFilmFields(uid, project, hasNarrationAudio);

  if (existingFilmId && /^[a-zA-Z0-9_-]{1,128}$/.test(existingFilmId)) {
    const docPath = `films/${existingFilmId}`;
    try {
      const { ownerId: _ignoredOwner, ...updatableFields } = fields;
      void _ignoredOwner;
      await updateDoc(doc(db, 'films', existingFilmId), {
        ...updatableFields,
        updatedAt: serverTimestamp(),
      });
      return existingFilmId;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  }

  const filmId = sanitizeFilmId();
  const docPath = `films/${filmId}`;
  try {
    await setDoc(doc(db, 'films', filmId), {
      ...fields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return filmId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function deleteFilmFromFirestore(filmId: string): Promise<void> {
  const docPath = `films/${filmId}`;
  try {
    await deleteDoc(doc(db, 'films', filmId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// Local session cache when user has not signed in to Google yet
export function loadLocalFilms(): SavedFilmRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as SavedFilmRecord[]).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch {
    return [];
  }
}

export function saveLocalFilm(
  project: VideoProjectConfig,
  existingFilmId?: string | null,
  hasNarrationAudio = false
): SavedFilmRecord[] {
  const list = loadLocalFilms();
  const now = Date.now();
  const id = existingFilmId || sanitizeFilmId();
  const existing = list.find((item) => item.id === id);
  const fields = buildValidatedFilmFields(
    'local',
    project,
    hasNarrationAudio || Boolean(existing?.hasNarrationAudio)
  );

  const record: SavedFilmRecord = {
    id,
    ...fields,
    createdAtMs: existing?.createdAtMs ?? now,
    updatedAtMs: now,
    storageSource: 'local',
  };

  const next = [record, ...list.filter((item) => item.id !== id)].slice(0, 30);
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore localStorage quota overflow
  }
  return next;
}

export function deleteLocalFilm(filmId: string): SavedFilmRecord[] {
  const next = loadLocalFilms().filter((item) => item.id !== filmId);
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function savedFilmToProjectConfig(record: SavedFilmRecord): VideoProjectConfig {
  const renderMode: RenderMode = record.renderMode === '3d' ? '3d' : '2d';
  return {
    title: record.title,
    sourcePrompt: record.sourcePrompt,
    visualConcept: record.visualConcept,
    aspect: record.aspect,
    fps: 30,
    language: record.language,
    grammarId: record.grammarId || 'y5_kinetic_type',
    styleId: record.styleId ? record.styleId : null,
    customPalette: record.palette,
    narrationMode: record.narrationMode,
    voiceName: record.voiceName,
    enableSynthAudio: record.enableSynthAudio !== false,
    watermarkText: record.watermarkText,
    signatureOff: true,
    isAiGenerated: record.isAiGenerated,
    renderMode,
    scene3dConfig:
      renderMode === '3d' ? sanitizeScene3dConfig(record.scene3dConfig) : undefined,
    renderScript: record.renderScript || null,
    targetDurationSec: record.targetDurationSec,
    beats: record.beats.length > 0 ? record.beats : [],
  };
}
