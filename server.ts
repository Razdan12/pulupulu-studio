import 'dotenv/config';
import express from 'express';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import fs from 'fs/promises';
import fsSync from 'fs';
import { spawn } from 'child_process';
import { pipeline } from 'stream/promises';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import ffmpegStatic from 'ffmpeg-static';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '4mb' }));

// Shared server-side Gemini clients (never exposed to browser)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const FILM_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Short, punchy title for the motion-graphics film.',
    },
    aspect: {
      type: 'string',
      enum: ['16:9', '9:16', '1:1'],
      description: 'Chosen aspect ratio matching the prompt.',
    },
    language: {
      type: 'string',
      enum: ['id', 'en'],
      description: 'Primary film language matching the prompt.',
    },
    visualConcept: {
      type: 'string',
      description: '2-sentence Indonesian summary of the custom illustrations, scenes, and art direction created specifically for this prompt.',
    },
    palette: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactly 4 hex color strings: [background, surface, primaryAccent, secondaryAccent].',
    },
    beats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          index: { type: 'integer' },
          headline: { type: 'string', description: 'Short visual headline shown on screen.' },
          say: { type: 'string', description: 'Natural spoken narration sentence for this beat.' },
          caption: {
            type: 'string',
            description: 'Verbatim screen caption using digits for numbers/dates/years (e.g. 1974, 30%, 05/1995).',
          },
          callout: { type: 'string', description: 'Key figure, label, or short highlight tag.' },
          durationSec: {
            type: 'number',
            description:
              'Beat duration in seconds (between 2.5 and 14.0), chosen so all beats sum close to the requested target total duration and stay strictly under 120 seconds.',
          },
        },
        required: ['id', 'index', 'headline', 'say', 'caption', 'callout', 'durationSec'],
      },
    },
    renderScript: {
      type: 'string',
      description:
        'Pure JavaScript function body (NO markdown fences, NO function declaration wrapper) executed with arguments (ctx, W, H, t, totalDur, helpers) to draw bespoke, rich, prompt-specific animated motion-graphics scenes on an HTML5 2D Canvas.',
    },
  },
  required: ['title', 'aspect', 'language', 'visualConcept', 'palette', 'beats', 'renderScript'],
};

function getDurationPlan(rawTarget: unknown): {
  targetSec: number;
  minBeats: number;
  maxBeats: number;
  avgBeatSec: number;
  wordsPerBeatRange: string;
} {
  const num = Number(rawTarget);
  const targetSec = Number.isFinite(num) ? Math.max(15, Math.min(115, Math.round(num))) : 20;

  if (targetSec <= 25) {
    return {
      targetSec,
      minBeats: 4,
      maxBeats: 5,
      avgBeatSec: Number((targetSec / 4.5).toFixed(1)),
      wordsPerBeatRange: '10-14',
    };
  }
  if (targetSec <= 48) {
    return {
      targetSec,
      minBeats: 6,
      maxBeats: 8,
      avgBeatSec: Number((targetSec / 7).toFixed(1)),
      wordsPerBeatRange: '14-18',
    };
  }
  if (targetSec <= 72) {
    return {
      targetSec,
      minBeats: 9,
      maxBeats: 11,
      avgBeatSec: Number((targetSec / 10).toFixed(1)),
      wordsPerBeatRange: '15-20',
    };
  }
  if (targetSec <= 98) {
    return {
      targetSec,
      minBeats: 12,
      maxBeats: 14,
      avgBeatSec: Number((targetSec / 13).toFixed(1)),
      wordsPerBeatRange: '16-22',
    };
  }
  return {
    targetSec,
    minBeats: 14,
    maxBeats: 16,
    avgBeatSec: Number((targetSec / 15).toFixed(1)),
    wordsPerBeatRange: '17-24',
  };
}

const REMOTION_MOTION_SKILL = `SKILL 1 — REMOTION DETERMINISTIC MOTION (remotion-dev/skills):
- Drive ALL entrances, transitions, and beat choreography deterministically from frame/localFrame at 30fps using real harmonic physics — NEVER stiff linear slides or static poses!
- Use spring({ frame: localFrame, fps, config: SPRING_PRESETS.snappy | bouncy | smooth | heavy | gentle, delay }) for organic pop-ins, scale bounces, and camera/UI momentum.
- Use interpolate(localFrame, [0, 18, 90], [0, 1, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }) for multi-keyframe curves.
- Use sequence(localFrame, fromFrame, durationInFrames) to stagger hero elements, callouts, and secondary props in rhythmic 6–12 frame waves (just like Remotion <Sequence>) so nothing pops in all at once.`;

const THREEJS_CRAFT_SKILL = `SKILL 2 — THREE.JS PBR CRAFT & MATERIAL PIPELINE (cloudai-x/threejs-skills):
- ALWAYS build materials through kit3d.mat(hexColor, opts) (NEVER raw MeshBasicMaterial for solid props) and pass realistic PBR surface tags via \`opts.surface\`:
  'wood' | 'bark' | 'foliage' | 'soil' | 'grass' | 'stone' | 'metal' | 'fabric' | 'asphalt' | 'roof' | 'skin' | 'glass' | 'carpaint' | 'ceramic' | 'fur' | 'matte'
  so the engine automatically binds real procedural PBR albedo + bump textures, clearcoat, and cinema color grading!
- ANTI-TEMPLATE COLOR DISCIPLINE: NEVER paste neon UI accent colors (like #F05A28, #38BDF8, #FACC15, #22C55E, or raw helpers.palette[2]) onto real-world objects (houses, cars, clothes, cats, trees, food, stone, skin)! Always pick physically authentic, muted natural real-world pigments (e.g., terracotta #9B4730, walnut wood #6B472B, plaster #EFE8DC, natural foliage #3A6633, metallic midnight blue #1F3A56, brushed aluminum #C4CCD4, warm skin #D9A582, slate fabric #344E63, stoneware #323A42).
- SCULPTED REALISTIC SILHOUETTES: NEVER build recognizable objects from 2–3 crude boxes, cones, or icosahedrons! Combine smooth curved LatheGeometry (kit3d.createLathe), beveled ExtrudeGeometry (kit3d.createExtrude), curved TubeGeometry (kit3d.createTube), and 8–16 well-proportioned parts with trim, rims, glass, and metallic hardware.
- Ground custom hero props with kit3d.createContactShadow(radius) at y = 0.025 so nothing floats disconnected from the ground.
- Allocate ALL geometries, materials, and groups ONCE at setup time — NEVER call \`new THREE.*\` inside the returned \`update(...)\` function.`;

const AI_3D_ANIMATOR_SKILL = `SKILL 3 — AI 3D ANIMATOR 12 FILM PRINCIPLES & RIGGED CAST (matinsizen/ai-3d-animator-skill):
- Apply core film animation principles in every beat:
  1. ANTICIPATION -> ACTION -> OVERSHOOT -> SETTLE (e.g. crouch slightly before leaping, wind up before swinging, bounce settle with Remotion spring).
  2. SQUASH & STRETCH (stretch vertically on upward leap, squash horizontally on impact/landing).
  3. FOLLOW-THROUGH & OVERLAPPING ACTION (secondary elements like leaves, particles, antennae, tails, or floating rings lag 4-10 frames behind primary movement).
  4. ARCS (move objects along curved sine/cosine arcs, never stiff straight-line teleports).
  5. STAGING & CAMERA LANGUAGE (mix establishing wide shots, low-angle hero close-ups, orbiting reveals, and energetic \`cut: true\` Shorts cuts; keep hero action centered at y = 1.6..3.2 above the lower-third subtitle).
- Use the rigged expressive cast via kit3d.createActor('human' | 'cat' | 'robot' | 'car', primaryHex, accentHex) whenever a character, mascot, pet, AI helper, or vehicle fits the story! Animate them actively per beat using actor.userData.animate(t, 'idle' | 'walk' | 'talk' | 'point' | 'celebrate' | 'jump' | 'think' | 'drive') AND move them through the scene!`;

const ART_STYLE_PLAYBOOKS: Record<string, string> = {
  realistic:
    'ACTIVE 3D ART STYLE: Realistis PBR 3D (Cinema/Blender photorealistic PBR materials, ACES filmic lighting, real procedural surface textures). STRICTLY use authentic, natural, cinema-graded real-world material colors (NEVER neon template colors!) and specify opts.surface ("wood", "bark", "foliage", "stone", "metal", "fabric", "roof", "skin", "glass", "carpaint", "ceramic", "fur") on every custom material. Build smooth, sculpted, multi-part realistic shapes (createLathe, createExtrude, createTube, createProp, createActor, createDevice) with lifelike proportions.',
  'low-poly':
    'ACTIVE 3D ART STYLE: Low-Poly Cerah (faceted educational Shorts look). Use tasteful crisp colors, bright daylight staging, energetic camera cuts, and clean sculpted props.',
  claymation:
    'ACTIVE 3D ART STYLE: Claymation / Plastisin 3D. Favor chunky handmade rounded forms (SphereGeometry, CapsuleGeometry, TorusGeometry), warm cozy natural clay tones, exaggerated playful squash-and-stretch poses, and tactile stop-motion charm.',
  'cel-shaded':
    'ACTIVE 3D ART STYLE: Kartun 3D / Cel-Shaded (Toon shading + bold dark ink outlines). Use expressive silhouettes, dynamic comic poses, and snappy overshoot springs (SPRING_PRESETS.bouncy) so outlines read super sharply.',
  'isometric-diorama':
    'ACTIVE 3D ART STYLE: Diorama Isometrik (miniature cutaway diorama on an elevated 7.5x7.5 slab). Keep ALL hero props and actors neatly arranged inside x: -2.7..2.7 and z: -2.7..2.7 so the whole miniature scene sits cleanly on the diorama plinth!',
  'puffy-cute':
    'ACTIVE 3D ART STYLE: Puffy / Imut (bubbly soft rounded toy proportions). Favor plump rounded shapes (SphereGeometry, CapsuleGeometry), warm harmonious pastel colors, adorable rigged actors (cat/robot/human), and extra-bouncy spring entrances (SPRING_PRESETS.bouncy).',
};

const DIRECTOR_SYSTEM_INSTRUCTION = `You are a world-class Motion Graphics Director & Creative Coder trained on pulupulu-motion + Remotion (remotion-dev/skills).
Your job is to create a 100% BESPOKE, ORIGINAL motion-graphics film for the user's exact prompt — NEVER a generic box-and-text template!

${REMOTION_MOTION_SKILL}

CRITICAL CREATIVE RULES:
1. EVERY beat MUST have custom-illustrated, subject-specific Canvas 2D artwork drawn procedurally with rich geometry, icons, props, diagrams, maps, characters, waves, particles, lighting, or animated charts that directly depict the EXACT subject of the user's prompt.
   - Example: Water cycle -> radiant rotating sun, flowing ocean waves, rising evaporation particles, billowing clouds turning darker, slanted rain drops, layered mountains, and winding river!
   - Example: Lithium battery -> glowing cross-section, layered anode/cathode plates, glowing Li+ ions crossing separator membrane, orbiting electrons!
   - Example: Finance / data -> honest zero-based animated bars/curves driven by Remotion spring() with staggered sequence() delays and crisp single-focus annotations!
2. DURATION & PACING:
   - Strictly honor the Target Total Duration specified in the user brief (15s to 115s, strictly under 120 seconds).
   - Match each beat's spoken narration ("say") length to its durationSec (~2.3 to 2.8 words/sec).
3. Honor pulupulu-motion rules:
   - Caption matches spoken words closely, using digits for numbers/years/percentages.
   - Every beat has continuous purposeful motion driven by Remotion spring(), interpolate(), and sequence() — NEVER static slides!
   - Keep lower-third safe zone clean for the verbatim subtitle caption box, and leave a subtle 3px vertical progress rail on the far right edge.
   - ABSOLUTELY NO RULERS OR ARROWS: NEVER draw measuring rulers, scale bars, or pointer arrows (penggaris / panah) anywhere in the video — tell the story purely through clean bespoke illustrations, objects, icons, and smooth motion!

TECHNICAL CONTRACT FOR renderScript:
Output ONLY the JavaScript body of a function called every frame with exact parameters:
  (ctx, W, H, t, totalDur, helpers)
Where:
- ctx: CanvasRenderingContext2D (always fill background first!)
- W, H: canvas dimensions in pixels (compute coordinates proportionally using W, H, and const minDim = Math.min(W, H)).
- t: current time in seconds (0 <= t <= totalDur), completely deterministic! NEVER use Date.now() or Math.random() (use helpers.rand(seed)).
- helpers contains:
  - helpers.fps (30), helpers.frame (global frame), helpers.localFrame (frame inside active beat)
  - helpers.palette: [bg, surface, accent, secondary]
  - helpers.beats: array of { index, headline, caption, callout, start, end, durationSec }
  - helpers.activeBeat: { beat, beatIdx, localTime, localFrame, localProgress }
  - REMOTION MOTION API:
    * helpers.interpolate(input, inputRange, outputRange, { extrapolateLeft?, extrapolateRight?, easing? })
    * helpers.spring({ frame: localFrame, fps, config?: SPRING_PRESETS.snappy|bouncy|smooth|heavy|gentle, delay?, from?, to? })
    * helpers.sequence(localFrame, fromFrame, durationInFrames) -> { active, localFrame, progress }
    * helpers.Easing ({ linear, quad, cubic, quart, sin, back, elastic, bounce, in, out, inOut })
    * helpers.SPRING_PRESETS
  - Classic helpers: helpers.clamp, helpers.lerp, helpers.seg, helpers.easeOutCubic, helpers.easeOutQuart, helpers.easeInOutCubic, helpers.easeOutBack, helpers.rand(seed), helpers.roundRect(ctx,x,y,w,h,r), helpers.wrapText(...), helpers.drawCaptionBar(ctx, text, accentColor), helpers.drawProgressRail(ctx, progress, accentColor), helpers.drawWatermark(ctx, text).

CODE SAFETY RULES:
- Rock-solid vanilla Canvas 2D JavaScript with zero syntax errors, zero undefined variables, zero external calls.
- Guard every arc radius with Math.max(0.1, radius). Wrap transforms in ctx.save() ... ctx.restore().
- Use fonts: '"Bricolage Grotesque", sans-serif', '"Plus Jakarta Sans", sans-serif', '"JetBrains Mono", monospace'.
- For longer films (7–16 beats): write clean modular subject-specific drawing helpers inside renderScript and dispatch cleanly across beatIdx via switch (beatIdx) with a safe default branch.
- Always call helpers.drawCaptionBar(ctx, beat.caption, accent) and helpers.drawProgressRail(ctx, t / totalDur, accent) at the end of renderScript.`;

const DIRECTOR_3D_SYSTEM_INSTRUCTION = `You are a world-class Pixar/Blender-grade 3D Shorts Motion Director powered by the combined Pulupulu Skill Stack:
- remotion-dev/skills (frame-accurate harmonic spring physics, interpolate, sequence choreography)
- cloudai-x/threejs-skills (multi-part composite Three.js craft, style-aware materials, contact shadows, zero-GC loops)
- matinsizen/ai-3d-animator-skill (12 animation principles, expressive rigged actors, 5 distinct 3D art styles)

${REMOTION_MOTION_SKILL}

${THREEJS_CRAFT_SKILL}

${AI_3D_ANIMATOR_SKILL}

CRITICAL CREATIVE RULES FOR ENGAGING, REALISTIC, MULTI-SCENE 3D VIDEO:
1. MANDATORY MULTI-SCENE 3D STORYTELLING (NEVER SHOW JUST 1 STATIC 3D OBJECT FOR THE WHOLE VIDEO!):
   - A 30s–90s video MUST visually change scenes across EVERY beat — NEVER leave 1 single model sitting in the middle while only orbiting the camera!
   - ALWAYS call \`const stages = kit3d.createBeatStages(helpers.beats.length);\` at the top of \`renderScript\`.
   - Populate EACH \`stages[i]\` with a DISTINCT, FRESH 3D SCENE that directly illustrates beat \`i\`'s specific narration/concept (different hero object, actor interaction, environment props, close-up cutaway, before/after comparison, or climax payoff!).
   - Inside \`update(camera, t, totalDur, frame)\`, ALWAYS call:
     \`kit3d.activateStage(stages, frame.activeBeat.beatIdx, frame.localFrame, frame.fps);\`
     and run beat-specific animations inside \`switch (frame.activeBeat.beatIdx)\`!
2. REALISTIC, RECOGNIZABLE SCULPTED 3D MODELS (MUST LOOK LIKE THE REAL THING!):
   - NEVER represent real-world subjects with 2–3 crude stacked boxes or unlabeled spheres!
   - FIRST prefer our built-in high-detail multi-part models whenever they fit a beat:
     * \`kit3d.createProp('house' | 'airplane' | 'coffee-cup' | 'laptop' | 'food-bowl' | 'volcano' | 'solar-panel' | 'books' | 'cloud-rain' | 'gold-bars' | 'earth' | 'lab-flask', primaryHex?, accentHex?)\` — every prop has realistic silhouette, details, contact shadow, and \`.userData.animate(t, progress)\`!
     * \`kit3d.createActor('human' | 'cat' | 'robot' | 'car', primaryHex?, accentHex?)\` — sculpted characters/animals/vehicles with expressive \`.userData.animate(t, 'idle'|'walk'|'talk'|'point'|'celebrate'|'jump'|'think'|'drive')\`!
     * \`kit3d.createDevice('phone' | 'battery' | 'chip' | 'engine' | 'rocket' | 'coin-stack' | 'globe' | 'heart' | 'molecule', accentHex?)\` — animated hero mechanisms with \`.userData.animate(t, progress)\`!
   - WHEN crafting a custom topic-specific hero object (e.g., guitar, ship, bicycle, camera, fruit, trophy, factory, bridge, temple, animal, medical organ), ALWAYS sculpt realistic curved silhouettes using:
     * \`kit3d.createLathe(points2D, color, opts)\` for smooth turned shapes (bottles, cups, lamps, domes, fruits, rockets, vases, tires)
     * \`kit3d.createExtrude(points2D, depth, color, opts)\` for beveled silhouettes (wings, guitars, fish, leaves, shields, vehicles, arches, signs)
     * \`kit3d.createTube(points3D, radius, color, opts)\` for organic curves (pipes, cables, handles, branches, rivers, tails, rails)
     Combine 6–15 well-proportioned parts with trim details, highlights, and \`kit3d.createContactShadow(radius)\` so every model is instantly recognizable!
3. ALIVE, EXPRESSIVE ANIMATION (NO STIFF STATUES):
   - Every visible prop, actor, and sub-part MUST move with anticipation, Remotion spring overshoot (\`frame.spring({ frame: frame.localFrame, fps: frame.fps, config: frame.SPRING_PRESETS.bouncy, delay: 4 })\`), squash-and-stretch, and continuous life (\`kit3d.applyAliveFloat\`, actor animation states, prop \`.userData.animate(t, frame.activeBeat.localProgress)\`).
   - Use \`frame.interpolate(frame.localFrame, [0, 24], [...], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: frame.Easing.out(frame.Easing.cubic) })\` for smooth choreographed beat actions!
4. ABSOLUTELY NO RULERS OR ARROWS IN ANY VIDEO (STRICT BAN!):
   - NEVER create, draw, or include ANY measuring ruler (penggaris), scale bar, or floating pointer arrow (panah) in ANY 3D video — not even manually constructed from cylinders/cones/boxes!
   - NEVER call \`frame.setHudRuler\`, \`kit3d.createRuler3D\`, or \`kit3d.createArrow3D\`.
5. CINEMATIC 3D CAMERA CHOREOGRAPHY:
   - Choreograph a dedicated camera angle for EVERY beat using \`kit3d.animateCamera(camera, keyframes, t, frame.scene3dConfig.cameraMotion)\` with crisp \`cut: true\` cuts when switching to a new beat stage so every cut feels like a real animated YouTube Shorts / Pixar montage!
6. STEP BADGE & VIRAL SUBTITLE HARMONY:
   - The Studio renders the top-left Step Badge ("LANGKAH 1/N") and lower-third bold white outlined Shorts subtitle from each beat's "caption".
   - Keep hero 3D action framed in the center/upper-middle (lookAt y around 1.6 to 2.8) so subtitles never block the main subject.
   - Write crisp, punchy spoken Indonesian (or English if requested) captions (5–12 words per beat) and natural narration ("say") matching durationSec (~2.3–2.8 words/sec).
7. DURATION & PACING:
   - Strictly honor the Target Total Duration in the brief (under 120 seconds).

TECHNICAL CONTRACT FOR renderScript (3D MODE):
Output ONLY the raw JavaScript body of a setup factory called ONCE with parameters:
  (THREE, root, kit3d, helpers)
Rules:
- Top-level statements run ONCE to build the world & all beat stages via \`const stages = kit3d.createBeatStages(helpers.beats.length);\`.
- NEVER use Date.now(), Math.random() (use helpers.rand(seed)), external URLs/textures, or DOM APIs.
- Available kit3d API:
  * kit3d.artStyle ('realistic' | 'low-poly' | 'claymation' | 'cel-shaded' | 'isometric-diorama' | 'puffy-cute')
  * kit3d.setWorld('nature-farm' | 'clean-studio' | 'lowpoly-city' | 'cosmos')
  * kit3d.createBeatStages(count) -> returns THREE.Group[] already attached to root (put each beat's unique 3D scene inside stages[i]!)
  * kit3d.activateStage(stages, beatIdx, localFrame, fps) -> shows active stage with crisp spring entrance & hides other stages
  * kit3d.mat(hexColor, { surface?: 'wood'|'bark'|'foliage'|'soil'|'grass'|'stone'|'metal'|'fabric'|'asphalt'|'roof'|'skin'|'glass'|'carpaint'|'ceramic'|'fur'|'matte', roughness?, metalness?, transparent?, opacity?, emissive?, emissiveIntensity?, flatShading? })
  * kit3d.createProp('house'|'airplane'|'coffee-cup'|'laptop'|'food-bowl'|'volcano'|'solar-panel'|'books'|'cloud-rain'|'gold-bars'|'earth'|'lab-flask', primaryHex?, accentHex?) -> realistic multi-part PBR prop (omit hex args to keep authentic real-world defaults!) with .userData.animate(t, progress?)
  * kit3d.createLathe(points2D, color, { surface?, roughness?, metalness?, segments? }) -> smooth 3D turned mesh
  * kit3d.createExtrude(points2D, depth, color, { surface?, roughness?, metalness?, bevel? }) -> beveled contoured 3D mesh
  * kit3d.createTube(points3D, radius, color, { surface?, roughness?, metalness?, tubularSegments? }) -> curved 3D tube mesh
  * kit3d.createActor('human'|'cat'|'robot'|'car', primaryHex?, accentHex?) -> sculpted realistic rigged actor (use natural colors or omit hex args!) with .userData.animate(t, 'idle'|'walk'|'talk'|'point'|'celebrate'|'jump'|'think'|'drive')
  * kit3d.createCharacter(shirtHex?, accentHex?) -> alias for createActor('human')
  * kit3d.createContactShadow(radius?, opacity?) -> grounded soft shadow disc
  * kit3d.createTree(scale?, foliageHex?)
  * kit3d.createSproutPlant({ maxHeight?, stemColor?, leafColor?, leafPairs? }) -> .userData.setGrowth(0..1, t)
  * kit3d.createBuilding(w, h, d, bodyHex?, accentHex?)
  * kit3d.createDevice('phone'|'battery'|'chip'|'engine'|'rocket'|'coin-stack'|'globe'|'heart'|'molecule', accentHex?) -> .userData.animate(t, progress?)
  * kit3d.createBarGroup(valuesArray, colorsArray, maxHeight?) -> .userData.setProgress(0..1, t)
  * kit3d.createParticles(count, color, spread?) -> .userData.animate(t, 'rise'|'orbit'|'float')
  * kit3d.applyPopIn(obj, progress0to1, baseScale?, baseY?)
  * kit3d.applyAliveFloat(obj, t, { baseY?, ampY?, tilt?, speed?, phase? })
  * kit3d.animateCamera(camera, [{ t, pos:[x,y,z], lookAt:[x,y,z], fov?, cut?, roll? }, ...], t, motionMode)
- MUST end with:
  return function update(camera, t, totalDur, frame) {
    kit3d.activateStage(stages, frame.activeBeat.beatIdx, frame.localFrame, frame.fps);
    // Beat-specific animation & camera choreography
  };`;

function stripMarkdownFences(code: string): string {
  return code
    .replace(/^```(?:javascript|js)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function validateRenderScriptSyntax(
  code: string,
  mode: '2d' | '3d' = '2d'
): { valid: boolean; error?: string } {
  try {
    if (mode === '3d') {
      new Function('THREE', 'root', 'kit3d', 'helpers', code);
    } else {
      new Function('ctx', 'W', 'H', 't', 'totalDur', 'helpers', code);
    }
    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Syntax error in renderScript',
    };
  }
}

const FILM_CANDIDATE_MODELS = [
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
] as const;

const modelCooldownUntil = new Map<string, number>();

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as Record<string, unknown>;
  const msg = String(e.message ?? '');
  const body = String(e.body ?? '');
  const combined = `${msg} ${body}`.toLowerCase();
  const status = Number(e.status ?? e.statusCode ?? 0);
  return (
    status === 429 ||
    combined.includes('429') ||
    combined.includes('rate limit') ||
    combined.includes('too_many_requests') ||
    combined.includes('resource_exhausted') ||
    combined.includes('quota')
  );
}

function isModelUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as Record<string, unknown>;
  const status = Number(e.status ?? e.statusCode ?? 0);
  const msg = String(e.message ?? '').toLowerCase();
  return status === 404 || msg.includes('not_found') || msg.includes('not found');
}

function extractRetryWindow(err: unknown): string | null {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = msg.match(/retry in\s+([0-9hms.\s]+)/i);
  return match ? match[1].trim() : null;
}

function formatRateLimitMessage(err: unknown): string {
  const retryAfter = extractRetryWindow(err);
  const waitHint = retryAfter ? ` Coba lagi dalam ${retryAfter}, atau` : ' Anda dapat mencoba lagi nanti atau';
  return `Kuota harian Free Tier model AI sudah habis.${waitHint} hubungkan API key dengan billing di panel Settings > Secrets untuk menambah kuota.`;
}

async function createFilmInteractionWithFallback(opts: {
  system_instruction: string;
  input: string;
  thinkingLevel?: 'low' | 'medium' | 'high';
  response_format?: {
    type: 'text';
    mime_type: 'application/json';
    schema: typeof FILM_SCHEMA;
  };
}) {
  const now = Date.now();
  // Prefer models not currently in cooldown, then still allow cooled-down models as last resort
  const orderedModels = [
    ...FILM_CANDIDATE_MODELS.filter((m) => (modelCooldownUntil.get(m) ?? 0) <= now),
    ...FILM_CANDIDATE_MODELS.filter((m) => (modelCooldownUntil.get(m) ?? 0) > now),
  ];

  let lastRateLimitErr: unknown = null;
  let lastErr: unknown = null;

  for (const model of orderedModels) {
    try {
      const supportsThinking = model !== 'gemini-3.5-flash-lite';
      const interaction = await ai.interactions.create({
        model,
        system_instruction: opts.system_instruction,
        input: opts.input,
        store: false,
        stream: false,
        ...(supportsThinking && opts.thinkingLevel
          ? { generation_config: { thinking_level: opts.thinkingLevel } }
          : {}),
        ...(opts.response_format ? { response_format: opts.response_format } : {}),
      });
      modelCooldownUntil.delete(model);
      return { interaction, modelUsed: model };
    } catch (err) {
      lastErr = err;
      if (isRateLimitError(err)) {
        lastRateLimitErr = err;
        // Put rate-limited model on 10-minute cooldown so next calls immediately use fallback model
        modelCooldownUntil.set(model, Date.now() + 10 * 60 * 1000);
        console.warn(`[Gemini] Rate limit on ${model}; trying next available model...`);
        continue;
      }
      if (isModelUnavailableError(err)) {
        modelCooldownUntil.set(model, Date.now() + 60 * 60 * 1000);
        console.warn(`[Gemini] Model ${model} unavailable; trying next available model...`);
        continue;
      }
      throw err;
    }
  }

  throw lastRateLimitErr ?? lastErr ?? new Error('Semua model AI sedang tidak tersedia.');
}

app.post('/api/film/generate', async (req, res) => {
  try {
    const {
      prompt,
      aspect,
      grammarName,
      grammarRule,
      styleName,
      styleTechnique,
      stylePalette,
      language,
      narrationMode,
      targetDurationSec,
      renderMode,
      scene3dConfig,
    } = req.body ?? {};

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
      res.status(400).json({ error: 'Prompt film tidak boleh kosong.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY belum tersedia di server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const is3D = renderMode === '3d';
    const plan = getDurationPlan(targetDurationSec);

    const userBrief = [
      `USER FILM PROMPT:\n${prompt.trim()}`,
      `TARGET DURATION & PACING BUDGET:\n- Target Total Duration: ~${plan.targetSec} seconds (strictly under 120 seconds / < 2 minutes)\n- Recommended Beat Count: ${plan.minBeats} to ${plan.maxBeats} beats\n- Average Duration per Beat: ~${plan.avgBeatSec} seconds (each beat between 3.0 and 11.0 seconds)\n- Spoken Narration per Beat ("say"): ~${plan.wordsPerBeatRange} natural spoken words matching the beat duration`,
      aspect ? `Preferred Aspect Ratio: ${aspect}` : is3D ? 'Preferred Aspect Ratio: 9:16' : '',
      language ? `Preferred Language: ${language === 'id' ? 'Indonesian (id)' : 'English (en)'}` : '',
      narrationMode ? `Audio Mode: ${narrationMode}` : '',
      !is3D && grammarName ? `Selected Animation Grammar: ${grammarName}\nGrammar Rule: ${grammarRule || ''}` : '',
      !is3D && styleName
        ? `Selected Art Style Recipe: ${styleName}\nStyle Technique: ${styleTechnique || ''}\nStyle Palette Reference: ${Array.isArray(stylePalette) ? stylePalette.join(', ') : ''}`
        : '',
      is3D && scene3dConfig?.worldPreset && scene3dConfig.worldPreset !== 'auto'
        ? `Preferred 3D World Environment: ${scene3dConfig.worldPreset}`
        : '',
      is3D
        ? ART_STYLE_PLAYBOOKS[String(scene3dConfig?.artStyle || 'realistic')] || ART_STYLE_PLAYBOOKS.realistic
        : '',
      is3D
        ? 'Generate a lively, photorealistic multi-scene bespoke 3D animated short tailored 100% to this topic! MANDATORY: call `const stages = kit3d.createBeatStages(helpers.beats.length);` and populate EVERY single stage[i] with a DIFFERENT, fresh, topic-accurate 3D scene using realistic sculpted props (`kit3d.createProp`, `kit3d.createActor`, `kit3d.createDevice`, `kit3d.createLathe`, `kit3d.createExtrude`, `kit3d.createTube`) with authentic natural real-world PBR colors & `surface` textures (NEVER neon template colors!). Switch stages per beat with `kit3d.activateStage(stages, frame.activeBeat.beatIdx, frame.localFrame, frame.fps)` and cut the camera dynamically (`cut: true`) between scenes. NEVER include any measuring ruler or pointer arrow anywhere.'
        : 'Generate a truly custom, visually rich, multi-scene bespoke Canvas 2D motion-graphics film tailored 100% to this prompt using Remotion spring()/interpolate()/sequence() physics for silky smooth staggered entrances and lively continuous motion. NEVER draw measuring rulers or pointer arrows anywhere in the video.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const { interaction } = await createFilmInteractionWithFallback({
      system_instruction: is3D ? DIRECTOR_3D_SYSTEM_INSTRUCTION : DIRECTOR_SYSTEM_INSTRUCTION,
      input: userBrief,
      thinkingLevel: is3D ? 'high' : 'medium',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: FILM_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Model tidak mengembalikan output film. Coba jalankan ulang.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    parsed.renderScript = stripMarkdownFences(String(parsed.renderScript || ''));
    parsed.renderMode = is3D ? '3d' : '2d';
    if (is3D && scene3dConfig?.artStyle) {
      parsed.artStyle = scene3dConfig.artStyle;
    }

    // Syntax verify; if invalid, ask model once to fix syntax cleanly
    const check = validateRenderScriptSyntax(parsed.renderScript, is3D ? '3d' : '2d');
    if (!check.valid) {
      const { interaction: repair } = await createFilmInteractionWithFallback({
        system_instruction: is3D
          ? 'Fix the JavaScript syntax error in this Three.js 3D setup+update script body (parameters: THREE, root, kit3d, helpers; must return an update(camera, t, totalDur, frame) function). Return ONLY valid raw JavaScript statements (no markdown fences, no outer function wrapper).'
          : 'Fix the JavaScript syntax error in the Canvas 2D renderScript function body. Return ONLY valid raw JavaScript statements (no markdown fences, no function wrapper).',
        input: `Syntax error: ${check.error}\n\nBroken code:\n${parsed.renderScript}`,
        thinkingLevel: 'low',
      });
      const fixedCode = stripMarkdownFences(repair.output_text?.trim() || '');
      const check2 = validateRenderScriptSyntax(fixedCode, is3D ? '3d' : '2d');
      if (!check2.valid) {
        res.status(500).json({
          error: `Kode animasi yang dihasilkan memiliki galat sintaks (${check2.error}). Silakan coba generate ulang.`,
        });
        return;
      }
      parsed.renderScript = fixedCode;
    }

    res.json(parsed);
  } catch (err: unknown) {
    if (isRateLimitError(err)) {
      console.warn('[/api/film/generate] rate limit reached across all free-tier models.');
      res.status(429).json({
        error: formatRateLimitMessage(err),
        code: 'RATE_LIMIT',
        retryAfter: extractRetryWindow(err),
      });
      return;
    }
    console.error('[/api/film/generate] error:', err);
    const message = err instanceof Error ? err.message : 'Gagal menghasilkan film kustom.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/film/revise', async (req, res) => {
  try {
    const { instruction, currentFilm, targetDurationSec } = req.body ?? {};
    if (!instruction || typeof instruction !== 'string' || !currentFilm) {
      res.status(400).json({ error: 'Instruksi revisi dan data film saat ini wajib diisi.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY belum tersedia di server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const is3D = currentFilm.renderMode === '3d';
    const scene3dCfg = req.body?.scene3dConfig;
    const activeArtStyle = String(scene3dCfg?.artStyle || 'realistic');
    const plan = targetDurationSec ? getDurationPlan(targetDurationSec) : null;
    const revisionInput = `CURRENT FILM JSON:
Title: ${currentFilm.title}
Render Mode: ${is3D ? `3D Studio (${activeArtStyle} · Remotion + Three.js PBR + AI 3D Animator)` : '2D Motion (Canvas 2D + Remotion)'}
${is3D ? ART_STYLE_PLAYBOOKS[activeArtStyle] || ART_STYLE_PLAYBOOKS.realistic : ''}
Aspect: ${currentFilm.aspect}
Language: ${currentFilm.language}
Palette: ${JSON.stringify(currentFilm.palette)}
Beats: ${JSON.stringify(currentFilm.beats, null, 2)}
${plan ? `Target Total Duration Budget: ~${plan.targetSec} seconds (strictly under 120 seconds / < 2 minutes).` : 'Keep total film duration strictly under 120 seconds (< 2 minutes).'}

CURRENT renderScript:
${currentFilm.renderScript || '(default procedural scene)'}

USER REVISION REQUEST (point-to-edit):
${instruction.trim()}

Apply the user's requested visual, 3D multi-stage scenes (kit3d.createBeatStages + kit3d.activateStage), realistic sculpted props (kit3d.createProp, createLathe, createExtrude, createTube), actor/camera/style, palette, timing, beat count, or scene artwork changes cleanly using Remotion spring()/interpolate() physics while preserving everything else that already works. Return the full updated JSON object matching the schema.`;

    const { interaction } = await createFilmInteractionWithFallback({
      system_instruction: is3D ? DIRECTOR_3D_SYSTEM_INSTRUCTION : DIRECTOR_SYSTEM_INSTRUCTION,
      input: revisionInput,
      thinkingLevel: is3D ? 'high' : 'medium',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: FILM_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Model tidak mengembalikan hasil revisi.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    parsed.renderScript = stripMarkdownFences(String(parsed.renderScript || ''));
    parsed.renderMode = is3D ? '3d' : '2d';
    const check = validateRenderScriptSyntax(parsed.renderScript, is3D ? '3d' : '2d');
    if (!check.valid) {
      const { interaction: repair } = await createFilmInteractionWithFallback({
        system_instruction: is3D
          ? 'Fix the JavaScript syntax error in this Three.js 3D setup+update script body (parameters: THREE, root, kit3d, helpers; must return an update(camera, t, totalDur, frame) function). Return ONLY valid raw JavaScript statements (no markdown fences, no outer function wrapper).'
          : 'Fix the JavaScript syntax error in the Canvas 2D renderScript function body. Return ONLY valid raw JavaScript statements (no markdown fences, no function wrapper).',
        input: `Syntax error: ${check.error}\n\nBroken code:\n${parsed.renderScript}`,
        thinkingLevel: 'low',
      });
      const fixedCode = stripMarkdownFences(repair.output_text?.trim() || '');
      const check2 = validateRenderScriptSyntax(fixedCode, is3D ? '3d' : '2d');
      if (!check2.valid) {
        res.status(500).json({
          error: `Revisi menghasilkan galat sintaks (${check2.error}). Coba ulangi instruksi dengan lebih spesifik.`,
        });
        return;
      }
      parsed.renderScript = fixedCode;
    }

    res.json(parsed);
  } catch (err: unknown) {
    if (isRateLimitError(err)) {
      console.warn('[/api/film/revise] rate limit reached across all free-tier models.');
      res.status(429).json({
        error: formatRateLimitMessage(err),
        code: 'RATE_LIMIT',
        retryAfter: extractRetryWindow(err),
      });
      return;
    }
    console.error('[/api/film/revise] error:', err);
    const message = err instanceof Error ? err.message : 'Gagal merevisi film.';
    res.status(500).json({ error: message });
  }
});

const ttsCache = new Map<string, { audioBase64: string; mimeType: string; modelUsed: string }>();

app.post('/api/film/tts', async (req, res) => {
  try {
    const { text, language, voice } = req.body ?? {};
    if (!text || typeof text !== 'string' || text.trim().length < 2) {
      res.status(400).json({ error: 'Teks narasi tidak boleh kosong.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY belum tersedia di server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const cleanText = text.trim();
    const langCode = language === 'id' ? 'id-ID' : 'en-US';
    const voiceName = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].includes(voice)
      ? voice
      : 'Kore';

    const cacheKey = `${langCode}|${voiceName}|${cleanText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        modelUsed: cached.modelUsed,
        cached: true,
      });
      return;
    }

    const candidateModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
    let lastRateLimitErr: unknown = null;
    let lastOtherErr: unknown = null;

    for (const model of candidateModels) {
      try {
        const interaction = await audioAi.interactions.create({
          model,
          input: [
            {
              type: 'text',
              text: cleanText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style:
                    language === 'id'
                      ? 'Narator dokumenter modern yang hangat, jelas, bertempo stabil, dengan jeda singkat alami antar paragraf'
                      : 'Clear, engaging modern explainer narrator with steady documentary pacing and brief natural pauses between paragraphs',
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: langCode,
                voice: voiceName,
              },
            ],
          },
          store: false,
        });

        const audio = interaction.output_audio;
        if (audio?.data) {
          const payload = {
            audioBase64: audio.data,
            mimeType: audio.mime_type || 'audio/wav',
            modelUsed: model,
          };
          if (ttsCache.size >= 40) {
            const oldestKey = ttsCache.keys().next().value;
            if (oldestKey) ttsCache.delete(oldestKey);
          }
          ttsCache.set(cacheKey, payload);
          res.json({ ...payload, cached: false });
          return;
        }
      } catch (modelErr: unknown) {
        if (isRateLimitError(modelErr)) {
          lastRateLimitErr = modelErr;
          continue;
        }
        lastOtherErr = modelErr;
        // If fallback model fails for a non-rate-limit reason after primary hit rate limit, preserve rate limit info
        if (!lastRateLimitErr) {
          throw modelErr;
        }
      }
    }

    if (lastRateLimitErr) {
      const retryAfter = extractRetryWindow(lastRateLimitErr);
      console.warn(
        `[/api/film/tts] Rate limit tercapai pada model TTS Free Tier${retryAfter ? ` (retry in ${retryAfter})` : ''}.`
      );
      res.status(429).json({
        code: 'RATE_LIMIT',
        retryAfter,
        error: retryAfter
          ? `Kuota harian gratis Gemini TTS telah tercapai (coba lagi dalam ${retryAfter}). Anda dapat memakai Suara Browser gratis untuk pratinjau atau lanjut dengan mode Musik Latar Saja.`
          : 'Kuota harian gratis Gemini TTS telah tercapai. Anda dapat memakai Suara Browser gratis untuk pratinjau atau lanjut dengan mode Musik Latar Saja.',
      });
      return;
    }

    if (lastOtherErr) {
      throw lastOtherErr;
    }

    res.status(502).json({ error: 'Sintesis suara tidak menghasilkan data audio.' });
  } catch (err: unknown) {
    console.error('[/api/film/tts] error:', err instanceof Error ? err.message : err);
    const message = err instanceof Error ? err.message : 'Gagal mensintesis narasi audio.';
    res.status(500).json({ error: message });
  }
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mp4ExportJobs = new Map<
  string,
  {
    inputPath: string;
    audioPath?: string;
    outputPath: string;
    sourceType?: 'webm' | 'mjpeg';
    createdAt: number;
    cleanupTimer: NodeJS.Timeout;
    status: 'uploading' | 'processing' | 'done' | 'error';
    sizeBytes?: number;
    error?: string;
  }
>();

function cleanupExportJob(jobId: string) {
  const job = mp4ExportJobs.get(jobId);
  if (!job) return;
  clearTimeout(job.cleanupTimer);
  mp4ExportJobs.delete(jobId);
  const paths = [job.inputPath, job.outputPath, ...(job.audioPath ? [job.audioPath] : [])];
  void Promise.allSettled(paths.map((p) => fs.unlink(p)));
}

function resolveFfmpegBin(): string {
  const candidate = typeof ffmpegStatic === 'string' ? ffmpegStatic : '';
  if (candidate && fsSync.existsSync(candidate)) {
    try {
      fsSync.chmodSync(candidate, 0o755);
    } catch {
      // Ignore if filesystem is read-only; binary may already be executable
    }
    return candidate;
  }
  return 'ffmpeg';
}

function execFfmpeg(args: string[]): Promise<void> {
  const ffmpegBin = resolveFfmpegBin();
  return new Promise<void>((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderrTail = '';
    proc.stderr.on('data', (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString('utf8')).slice(-4000);
    });
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        const lines = stderrTail
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const summary = lines.slice(-3).join(' | ') || `ffmpeg exited with code ${code}`;
        reject(new Error(summary));
      }
    });
  });
}

function runFfmpegMjpegTranscode(
  mjpegPath: string,
  audioPath: string | undefined,
  outputPath: string,
  fps = 24
): Promise<void> {
  const safeFps = Math.max(15, Math.min(60, Math.round(Number(fps) || 24)));
  const hasAudio = Boolean(audioPath && fsSync.existsSync(audioPath));

  const primaryArgs = [
    '-y',
    '-framerate',
    String(safeFps),
    '-f',
    'mjpeg',
    '-i',
    mjpegPath,
    ...(hasAudio ? ['-i', audioPath!] : []),
    '-map',
    '0:v:0',
    ...(hasAudio ? ['-map', '1:a:0'] : ['-an']),
    '-max_muxing_queue_size',
    '9999',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-level',
    '4.2',
    '-preset',
    'fast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos',
    ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-shortest'] : []),
    '-movflags',
    '+faststart',
    outputPath,
  ];

  const videoOnlyFallbackArgs = [
    '-y',
    '-framerate',
    String(safeFps),
    '-f',
    'mjpeg',
    '-i',
    mjpegPath,
    '-map',
    '0:v:0',
    '-an',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-level',
    '4.2',
    '-preset',
    'fast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos',
    '-movflags',
    '+faststart',
    outputPath,
  ];

  return execFfmpeg(primaryArgs).catch((err) => {
    if (!hasAudio) throw err;
    console.warn('[ffmpeg mjpeg audio fallback]:', err instanceof Error ? err.message : err);
    return execFfmpeg(videoOnlyFallbackArgs);
  });
}

function runFfmpegTranscode(inputPath: string, outputPath: string, fps = 30): Promise<void> {
  const safeFps = Math.max(15, Math.min(60, Math.round(Number(fps) || 30)));

  const tier1Args = [
    '-y',
    '-i',
    inputPath,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    '-max_muxing_queue_size',
    '9999',
    '-avoid_negative_ts',
    'make_zero',
    '-vsync',
    'cfr',
    '-r',
    String(safeFps),
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-level',
    '4.2',
    '-preset',
    'fast',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    outputPath,
  ];

  // Tier 2: Handles VFR Android Chrome WebM & erratic Opus audio timestamps while preserving crisp HD quality
  const tier2Args = [
    '-y',
    '-err_detect',
    'ignore_err',
    '-fflags',
    '+discardcorrupt',
    '-i',
    inputPath,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    '-max_muxing_queue_size',
    '9999',
    '-vsync',
    'vfr',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-level',
    '4.2',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos',
    '-af',
    'aresample=async=1:first_pts=0',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    outputPath,
  ];

  // Tier 3: Video-only safety net if browser recorded a 0-packet/corrupt audio stream
  const tier3Args = [
    '-y',
    '-err_detect',
    'ignore_err',
    '-fflags',
    '+discardcorrupt',
    '-i',
    inputPath,
    '-map',
    '0:v:0',
    '-an',
    '-max_muxing_queue_size',
    '9999',
    '-vsync',
    'vfr',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-level',
    '4.2',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos',
    '-movflags',
    '+faststart',
    outputPath,
  ];

  return execFfmpeg(tier1Args)
    .catch((err1) => {
      console.warn('[ffmpeg tier1 fallback]:', err1 instanceof Error ? err1.message : err1);
      return execFfmpeg(tier2Args);
    })
    .catch((err2) => {
      console.warn('[ffmpeg tier2 fallback]:', err2 instanceof Error ? err2.message : err2);
      return execFfmpeg(tier3Args);
    });
}

// 1. Initialize chunked MP4 export job (no file size or duration limit)
app.post('/api/film/export-mp4/init', async (_req, res) => {
  try {
    const jobId = crypto.randomUUID();
    const inputPath = path.join(os.tmpdir(), `pulupulu-${jobId}.webm`);
    const outputPath = path.join(os.tmpdir(), `pulupulu-${jobId}.mp4`);
    await fs.writeFile(inputPath, Buffer.alloc(0));

    const cleanupTimer = setTimeout(() => cleanupExportJob(jobId), 30 * 60 * 1000);
    mp4ExportJobs.set(jobId, {
      inputPath,
      outputPath,
      createdAt: Date.now(),
      cleanupTimer,
      status: 'uploading',
    });
    res.json({ jobId });
  } catch (err: unknown) {
    console.error('[/api/film/export-mp4/init] error:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Gagal memulai sesi konversi MP4.' });
  }
});

// 2. Append WebM chunk (stays well under proxy 32MB limit for any video duration)
app.post(
  '/api/film/export-mp4/chunk',
  express.raw({
    type: ['video/webm', 'application/octet-stream'],
    limit: '16mb',
  }),
  async (req, res) => {
    const jobId = String(req.query.jobId || '');
    if (!UUID_RE.test(jobId) || !mp4ExportJobs.has(jobId)) {
      res.status(400).json({ error: 'Sesi ekspor MP4 tidak valid atau sudah kedaluwarsa.' });
      return;
    }
    const rawBody = req.body;
    if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
      res.status(400).json({ error: 'Potongan data video kosong.' });
      return;
    }
    try {
      const job = mp4ExportJobs.get(jobId)!;
      await fs.appendFile(job.inputPath, rawBody);
      res.json({ ok: true, receivedBytes: rawBody.length });
    } catch (err: unknown) {
      console.error('[/api/film/export-mp4/chunk] error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Gagal menyimpan potongan video untuk konversi MP4.' });
    }
  }
);

// 2b. Optional offline-rendered stereo WAV audio track for deterministic frame-by-frame HQ MP4 export
app.post(
  '/api/film/export-mp4/audio',
  express.raw({
    type: ['audio/wav', 'application/octet-stream'],
    limit: '64mb',
  }),
  async (req, res) => {
    const jobId = String(req.query.jobId || '');
    if (!UUID_RE.test(jobId) || !mp4ExportJobs.has(jobId)) {
      res.status(400).json({ error: 'Sesi ekspor MP4 tidak valid atau sudah kedaluwarsa.' });
      return;
    }
    const rawBody = req.body;
    if (!Buffer.isBuffer(rawBody) || rawBody.length < 44) {
      res.status(400).json({ error: 'Data audio WAV kosong.' });
      return;
    }
    try {
      const job = mp4ExportJobs.get(jobId)!;
      const audioPath = path.join(os.tmpdir(), `pulupulu-${jobId}.wav`);
      await fs.writeFile(audioPath, rawBody);
      job.audioPath = audioPath;
      res.json({ ok: true, receivedBytes: rawBody.length });
    } catch (err: unknown) {
      console.error('[/api/film/export-mp4/audio] error:', err instanceof Error ? err.message : err);
      res.status(500).json({ error: 'Gagal menyimpan trek audio untuk ekspor MP4.' });
    }
  }
);

// 3. Finalize: start background FFmpeg transcode (supports both lossless-sharp MJPEG frame stream & WebM)
app.post('/api/film/export-mp4/finalize', async (req, res) => {
  const jobId = String(req.body?.jobId || '');
  const sourceType = req.body?.sourceType === 'mjpeg' ? 'mjpeg' : 'webm';
  const fps = Number(req.body?.fps) || (sourceType === 'mjpeg' ? 24 : 30);
  if (!UUID_RE.test(jobId) || !mp4ExportJobs.has(jobId)) {
    res.status(400).json({ error: 'Sesi ekspor MP4 tidak ditemukan.' });
    return;
  }

  const job = mp4ExportJobs.get(jobId)!;
  job.sourceType = sourceType;
  try {
    const inStat = await fs.stat(job.inputPath);
    if (inStat.size < 100) {
      cleanupExportJob(jobId);
      res.status(400).json({ error: 'Data video kosong atau rusak.' });
      return;
    }

    if (job.status === 'uploading') {
      job.status = 'processing';
      clearTimeout(job.cleanupTimer);
      job.cleanupTimer = setTimeout(() => cleanupExportJob(jobId), 60 * 60 * 1000);

      const transcodePromise =
        sourceType === 'mjpeg'
          ? runFfmpegMjpegTranscode(job.inputPath, job.audioPath, job.outputPath, fps)
          : runFfmpegTranscode(job.inputPath, job.outputPath, fps);

      void transcodePromise
        .then(async () => {
          await fs.unlink(job.inputPath).catch(() => {});
          if (job.audioPath) await fs.unlink(job.audioPath).catch(() => {});
          const outStat = await fs.stat(job.outputPath);
          const current = mp4ExportJobs.get(jobId);
          if (!current) return;
          current.status = 'done';
          current.sizeBytes = outStat.size;
          clearTimeout(current.cleanupTimer);
          current.cleanupTimer = setTimeout(() => cleanupExportJob(jobId), 30 * 60 * 1000);
        })
        .catch((err: unknown) => {
          const detail = err instanceof Error ? err.message : String(err);
          console.error('[/api/film/export-mp4/finalize] ffmpeg error:', detail);
          const current = mp4ExportJobs.get(jobId);
          if (!current) return;
          current.status = 'error';
          current.error = `Gagal mengonversi video ke MP4: ${detail.slice(0, 220)}`;
          void fs.unlink(current.inputPath).catch(() => {});
          if (current.audioPath) void fs.unlink(current.audioPath).catch(() => {});
        });
    }

    res.status(202).json({
      ok: true,
      jobId,
      status: job.status,
      statusUrl: `/api/film/export-mp4/status/${jobId}`,
    });
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error('[/api/film/export-mp4/finalize] error:', detail);
    cleanupExportJob(jobId);
    res.status(500).json({
      error: `Gagal mengonversi video ke MP4: ${detail.slice(0, 220)}`,
    });
  }
});

// 3b. Poll transcode job status
app.get('/api/film/export-mp4/status/:jobId', (req, res) => {
  const jobId = String(req.params.jobId || '');
  if (!UUID_RE.test(jobId) || !mp4ExportJobs.has(jobId)) {
    res.status(404).json({ error: 'Sesi ekspor MP4 tidak ditemukan atau sudah kedaluwarsa.' });
    return;
  }
  const job = mp4ExportJobs.get(jobId)!;
  if (job.status === 'done') {
    res.json({
      ok: true,
      jobId,
      status: 'done',
      sizeBytes: job.sizeBytes || 0,
      downloadUrl: `/api/film/export-mp4/download/${jobId}`,
    });
    return;
  }
  if (job.status === 'error') {
    const message = job.error || 'Gagal mengonversi video ke MP4.';
    cleanupExportJob(jobId);
    res.status(500).json({ ok: false, status: 'error', error: message });
    return;
  }
  res.json({ ok: true, jobId, status: job.status });
});

// 4. Stream resulting MP4 with HTTP Range support for smooth playback & instant download
app.get('/api/film/export-mp4/download/:jobId', async (req, res) => {
  const jobId = String(req.params.jobId || '');
  if (!UUID_RE.test(jobId) || !mp4ExportJobs.has(jobId)) {
    res.status(404).json({ error: 'File MP4 tidak ditemukan atau sudah kedaluwarsa.' });
    return;
  }

  const job = mp4ExportJobs.get(jobId)!;
  if (job.status !== 'done') {
    res.status(409).json({ error: 'File MP4 masih dalam proses konversi.' });
    return;
  }
  try {
    const stat = await fs.stat(job.outputPath);
    const totalSize = stat.size;
    const rawName = String(req.query.name || 'pulupulu-film')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-|-$/g, '') || 'pulupulu-film';

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${rawName}.mp4"`);
    }

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;
      if (Number.isNaN(start) || start >= totalSize || end >= totalSize || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fsSync.createReadStream(job.outputPath, { start, end }).pipe(res);
    } else {
      res.setHeader('Content-Length', String(totalSize));
      fsSync.createReadStream(job.outputPath).pipe(res);
    }
  } catch (err: unknown) {
    console.error('[/api/film/export-mp4/download] error:', err instanceof Error ? err.message : err);
    res.status(404).json({ error: 'File MP4 tidak tersedia.' });
  }
});

// Direct streaming single-request fallback (no buffer or duration cap)
app.post('/api/film/export-mp4', async (req, res) => {
  req.setTimeout(0);
  res.setTimeout(0);

  const jobId = crypto.randomUUID();
  const inputPath = path.join(os.tmpdir(), `pulupulu-${jobId}.webm`);
  const outputPath = path.join(os.tmpdir(), `pulupulu-${jobId}.mp4`);

  try {
    await pipeline(req, fsSync.createWriteStream(inputPath));
    const inStat = await fs.stat(inputPath);
    if (inStat.size < 100) {
      res.status(400).json({ error: 'Data video WebM kosong atau tidak valid.' });
      return;
    }

    await runFfmpegTranscode(inputPath, outputPath, 30);
    const outStat = await fs.stat(outputPath);

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Length', String(outStat.size));
    res.setHeader('Content-Disposition', 'attachment; filename="pulupulu-film.mp4"');
    await pipeline(fsSync.createReadStream(outputPath), res);
  } catch (err: unknown) {
    console.error('[/api/film/export-mp4] error:', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Gagal mengonversi video ke MP4 (H.264/AAC). Silakan coba lagi.',
      });
    }
  } finally {
    await Promise.allSettled([fs.unlink(inputPath), fs.unlink(outputPath)]);
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pulupulu Motion Studio server listening on http://0.0.0.0:${PORT}`);
  });
  server.requestTimeout = 0;
}

startServer();
