import {
  audioBufferToWavBlob,
  decodeAudioBlobToTrack,
} from './canvasMotionRenderer';
import type { BeatAudioTrack } from './videoProjectEngine';

const DB_NAME = 'pulupulu_film_audio_v1';
const DB_VERSION = 1;
const STORE_NAME = 'film_audio_bundles';

interface StoredTrackEntry {
  beatId: string;
  mimeType: string;
  measuredDurationSec: number;
  blob: Blob;
}

interface StoredFilmAudioBundle {
  filmId: string;
  updatedAtMs: number;
  tracks: StoredTrackEntry[];
}

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'filmId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveFilmAudioTracks(
  filmId: string,
  beatAudioMap: Record<string, BeatAudioTrack>
): Promise<void> {
  if (!filmId) return;
  const entries = Object.values(beatAudioMap);
  if (entries.length === 0) return;

  const db = await openAudioDb();
  if (!db) return;

  const tracks: StoredTrackEntry[] = entries.map((track) => ({
    beatId: track.beatId,
    mimeType: 'audio/wav',
    measuredDurationSec: track.measuredDurationSec,
    blob: audioBufferToWavBlob(track.audioBuffer),
  }));

  const bundle: StoredFilmAudioBundle = {
    filmId,
    updatedAtMs: Date.now(),
    tracks,
  };

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(bundle);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadFilmAudioTracks(
  filmId: string
): Promise<Record<string, BeatAudioTrack>> {
  if (!filmId) return {};
  const db = await openAudioDb();
  if (!db) return {};

  const bundle = await new Promise<StoredFilmAudioBundle | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(filmId);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredFilmAudioBundle | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });

  if (!bundle || !Array.isArray(bundle.tracks) || bundle.tracks.length === 0) {
    return {};
  }

  if (typeof AudioContext === 'undefined') return {};
  const sharedCtx = new AudioContext();
  const restored: Record<string, BeatAudioTrack> = {};
  try {
    for (const item of bundle.tracks) {
      if (!item?.beatId || !(item.blob instanceof Blob)) continue;
      try {
        restored[item.beatId] = await decodeAudioBlobToTrack(item.beatId, item.blob, sharedCtx);
      } catch {
        // Skip any corrupt single clip without failing the rest
      }
    }
    return restored;
  } finally {
    sharedCtx.close().catch(() => {});
  }
}

export async function deleteFilmAudioTracks(filmId: string): Promise<void> {
  if (!filmId) return;
  const db = await openAudioDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(filmId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
