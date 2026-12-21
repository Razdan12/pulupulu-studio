/**
 * Phase 0 Security TDD Test Matrix for /films/{filmId}
 * Verifies all 12 Dirty Dozen adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

const VALID_BASE_PAYLOAD = {
  ownerId: 'user_alice',
  title: 'Siklus Air Kustom',
  sourcePrompt: 'Explain the water cycle in 45 seconds',
  visualConcept: 'Custom animated sun, ocean waves, evaporation particles, and rain.',
  aspect: '16:9',
  language: 'id',
  grammarId: 'y1_kurzgesagt',
  styleId: '',
  palette: ['#090A0E', '#11131A', '#F05A28', '#ECEEF2'],
  narrationMode: 'narrated',
  voiceName: 'Kore',
  targetDurationSec: 45,
  totalDurationSec: 44.2,
  beatCount: 1,
  watermarkText: 'by pulupulu-studio',
  isAiGenerated: true,
  renderScript: 'ctx.fillStyle = helpers.palette[0]; ctx.fillRect(0, 0, W, H);',
  beats: [
    {
      id: 'beat-1',
      index: 1,
      headline: 'Siklus Air',
      say: 'Air menguap dari laut menuju awan.',
      caption: 'Air menguap dari laut menuju awan.',
      callout: '01',
      visualType: 'kinetic-opener',
      durationSec: 4.5,
    },
  ],
  createdAt: '__REQUEST_TIME__',
  updatedAt: '__REQUEST_TIME__',
};

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated get',
    operation: 'get',
    path: '/films/film_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user get',
    operation: 'get',
    path: '/films/film_alice',
    auth: { uid: 'user_bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unscoped list query',
    operation: 'list',
    path: '/films',
    auth: { uid: 'user_bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email create',
    operation: 'create',
    path: '/films/film_unverified',
    auth: { uid: 'user_alice', email_verified: false },
    payload: { ...VALID_BASE_PAYLOAD },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing create',
    operation: 'create',
    path: '/films/film_spoof',
    auth: { uid: 'user_bob', email_verified: true },
    payload: { ...VALID_BASE_PAYLOAD, ownerId: 'user_alice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow ghost field injection',
    operation: 'create',
    path: '/films/film_ghost',
    auth: { uid: 'user_alice', email_verified: true },
    payload: { ...VALID_BASE_PAYLOAD, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client timestamp forgery',
    operation: 'create',
    path: '/films/film_forged_time',
    auth: { uid: 'user_alice', email_verified: true },
    payload: { ...VALID_BASE_PAYLOAD, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID poisoning',
    operation: 'create',
    path: '/films/bad$id with spaces',
    auth: { uid: 'user_alice', email_verified: true },
    payload: { ...VALID_BASE_PAYLOAD },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized title string (>140)',
    operation: 'create',
    path: '/films/film_long_title',
    auth: { uid: 'user_alice', email_verified: true },
    payload: { ...VALID_BASE_PAYLOAD, title: 'A'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Array bomb (>24 beats)',
    operation: 'create',
    path: '/films/film_array_bomb',
    auth: { uid: 'user_alice', email_verified: true },
    payload: {
      ...VALID_BASE_PAYLOAD,
      beats: Array.from({ length: 25 }, (_, i) => ({ id: `b-${i}` })),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable ownerId modification on update',
    operation: 'update',
    path: '/films/film_alice',
    auth: { uid: 'user_alice', email_verified: true },
    payload: { ...VALID_BASE_PAYLOAD, ownerId: 'user_bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value poisoning on whitelisted aspect field',
    operation: 'update',
    path: '/films/film_alice',
    auth: { uid: 'user_alice', email_verified: true },
    payload: { ...VALID_BASE_PAYLOAD, aspect: '4:3' },
    expected: 'PERMISSION_DENIED',
  },
];
