import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getTotalDuration,
  resolveProjectPalette,
  DEFAULT_SCENE_3D_CONFIG,
  type Scene3DArtStyle,
  type Scene3DConfig,
  type Scene3DWorldPreset,
  type VideoProjectConfig,
} from './videoProjectEngine';
import {
  Easing,
  interpolate,
  remotionSpring,
  sequence,
  SPRING_PRESETS,
} from './remotionMotion';
import {
  applyStylePostPass,
  buildIsometricDioramaPlinth,
  createContactShadowMesh,
  createRiggedActor,
  createStyleAwareMaterial,
  createStyleSharedResources,
  type ActorKind,
  type StyleMatOptions,
  type StyleSharedResources,
} from './scene3dStylesAndActors';
import { createSkyDomeMesh } from './scene3dRealisticMaterials';
import {
  activateBeatStage,
  createBeatStages,
  createExtrudeMesh,
  createLatheMesh,
  createRealisticProp,
  createTubeMesh,
  type RealisticPropKind,
} from './scene3dPropsAndStages';

export interface HudRulerState {
  visible: boolean;
  min: number;
  max: number;
  step: number;
  highlightFrom?: number;
  highlightTo?: number;
  unit?: string;
}

export interface Frame3DHelpers {
  fps: number;
  frame: number;
  localFrame: number;
  artStyle: Scene3DArtStyle;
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
  scene3dConfig: Scene3DConfig;
  clamp: (v: number, min: number, max: number) => number;
  lerp: (a: number, b: number, k: number) => number;
  seg: (localTime: number, start: number, dur: number) => number;
  easeOutCubic: (k: number) => number;
  easeOutQuart: (k: number) => number;
  easeInOutCubic: (k: number) => number;
  easeOutBack: (k: number) => number;
  easeOutElastic: (k: number) => number;
  interpolate: typeof interpolate;
  spring: typeof remotionSpring;
  sequence: typeof sequence;
  Easing: typeof Easing;
  SPRING_PRESETS: typeof SPRING_PRESETS;
  bounce: (t: number, freq?: number) => number;
  rand: (seed: number) => number;
  setHudRuler: (state: Partial<HudRulerState>) => void;
}

export interface CameraKeyframe {
  t: number;
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
  cut?: boolean;
  roll?: number;
}

export interface Kit3D {
  artStyle: Scene3DArtStyle;
  setWorld: (preset: Exclude<Scene3DWorldPreset, 'auto'>) => THREE.Group;
  mat: (color: string | number, opts?: StyleMatOptions) => THREE.Material;
  createTree: (scale?: number, foliageHex?: string | number) => THREE.Group;
  createSproutPlant: (opts?: {
    maxHeight?: number;
    stemColor?: string | number;
    leafColor?: string | number;
    leafPairs?: number;
  }) => THREE.Group;
  createBuilding: (
    w?: number,
    h?: number,
    d?: number,
    bodyHex?: string | number,
    accentHex?: string | number
  ) => THREE.Group;
  createDevice: (
    kind:
      | 'phone'
      | 'battery'
      | 'chip'
      | 'engine'
      | 'rocket'
      | 'coin-stack'
      | 'globe'
      | 'heart'
      | 'molecule',
    accentHex?: string | number
  ) => THREE.Group;
  createBarGroup: (
    values: number[],
    colors?: Array<string | number>,
    maxHeight?: number
  ) => THREE.Group;
  createCharacter: (shirtHex?: string | number, accentHex?: string | number) => THREE.Group;
  createActor: (
    kind: ActorKind,
    primaryHex?: string | number,
    accentHex?: string | number
  ) => THREE.Group;
  createProp: (
    kind: RealisticPropKind,
    primaryHex?: string | number,
    accentHex?: string | number
  ) => THREE.Group;
  createLathe: (
    points2D: Array<[number, number]>,
    color: string | number,
    opts?: StyleMatOptions & { segments?: number }
  ) => THREE.Mesh;
  createExtrude: (
    points2D: Array<[number, number]>,
    depth: number,
    color: string | number,
    opts?: StyleMatOptions & { bevel?: number }
  ) => THREE.Mesh;
  createTube: (
    points3D: Array<[number, number, number]>,
    radius: number,
    color: string | number,
    opts?: StyleMatOptions & { tubularSegments?: number; radialSegments?: number }
  ) => THREE.Mesh;
  createBeatStages: (count: number) => THREE.Group[];
  activateStage: (
    stages: THREE.Group[],
    beatIdx: number,
    localFrame: number,
    fps?: number
  ) => THREE.Group | null;
  createContactShadow: (radius?: number, opacity?: number) => THREE.Mesh;
  createRuler3D: (opts?: {
    min?: number;
    max?: number;
    step?: number;
    height?: number;
    color?: string;
  }) => THREE.Group;
  createArrow3D: (color?: string | number) => THREE.Group;
  createHighlightZone: (
    radius?: number,
    height?: number,
    color?: string | number
  ) => THREE.Group;
  createParticles: (
    count?: number,
    color?: string | number,
    spread?: number
  ) => THREE.InstancedMesh;
  animateCamera: (
    camera: THREE.PerspectiveCamera,
    keyframes: CameraKeyframe[],
    t: number,
    motionMode?: Scene3DConfig['cameraMotion']
  ) => void;
  applyPopIn: (
    obj: THREE.Object3D,
    progress: number,
    baseScale?: number,
    baseY?: number
  ) => void;
  applyAliveFloat: (
    obj: THREE.Object3D,
    t: number,
    opts?: { baseY?: number; ampY?: number; tilt?: number; speed?: number; phase?: number }
  ) => void;
}

type Update3DFn = (
  camera: THREE.PerspectiveCamera,
  t: number,
  totalDur: number,
  frame: Frame3DHelpers
) => void;

// Module-scoped reusable helpers (zero per-frame GC)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

let cachedIsSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  if (typeof document === 'undefined') {
    cachedIsSoftwareGl = true;
    return true;
  }
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Microsoft Basic Render/i.test(gpu);
  } catch {
    cachedIsSoftwareGl = false;
  }
  return cachedIsSoftwareGl;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

function seg(localTime: number, start: number, dur: number): number {
  return clamp((localTime - start) / Math.max(0.001, dur), 0, 1);
}

function easeOutCubic(k: number): number {
  const c = clamp(k, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutQuart(k: number): number {
  const c = clamp(k, 0, 1);
  return 1 - Math.pow(1 - c, 4);
}

function easeInOutCubic(k: number): number {
  const c = clamp(k, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(k: number): number {
  const c = clamp(k, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function easeOutElastic(k: number): number {
  const c = clamp(k, 0, 1);
  if (c === 0 || c === 1) return c;
  const c4 = (2 * Math.PI) / 3;
  return Math.pow(2, -9 * c) * Math.sin((c * 10 - 0.75) * c4) + 1;
}

function bounce(t: number, freq = 2.4): number {
  return Math.abs(Math.sin(t * Math.PI * freq));
}

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(Math.max(0, r), Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && !mesh.userData?._sharedGeometry) {
      mesh.geometry.dispose();
    }
    const disposeMat = (m: THREE.Material) => {
      if (m.userData?._sharedResource) return;
      const std = m as THREE.MeshStandardMaterial;
      if (std.map && !m.userData?._usesSharedContactMap && !m.userData?._usesSharedTexture) {
        std.map.dispose();
      }
      if (std.emissiveMap && !m.userData?._usesSharedTexture) {
        std.emissiveMap.dispose();
      }
      m.dispose();
    };
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach(disposeMat);
    } else if (mat) {
      disposeMat(mat);
    }
  });
}

function resolveAutoWorldPreset(project: VideoProjectConfig): Exclude<Scene3DWorldPreset, 'auto'> {
  const explicit = project.scene3dConfig?.worldPreset;
  if (explicit && explicit !== 'auto') return explicit;
  const text = `${project.title} ${project.sourcePrompt} ${project.visualConcept}`.toLowerCase();
  if (/(angkasa|planet|orbit|roket|bulan|matahari|gerhana|galaksi|space|cosmos|bintang)/i.test(text)) {
    return 'cosmos';
  }
  if (/(kota|gedung|bisnis|ekonomi|saham|uang|emas|properti|rumah|harga|inflasi|city|bank|mobil)/i.test(text)) {
    return 'lowpoly-city';
  }
  if (/(baterai|chip|ai|cpu|mesin|teknologi|hp|smartphone|listrik|jantung|tubuh|kimia|molekul|sains|lab|robot)/i.test(text)) {
    return 'clean-studio';
  }
  return 'nature-farm';
}

function createKit3D(
  scene: THREE.Scene,
  worldContainer: THREE.Group,
  contentRoot: THREE.Group,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  styleResources: StyleSharedResources,
  getArtStyle: () => Scene3DArtStyle
): Kit3D {
  const mat: Kit3D['mat'] = (color, opts = {}) =>
    createStyleAwareMaterial(getArtStyle(), styleResources, isSoftwareGl, color, opts);

  const createProp: Kit3D['createProp'] = (kind, primaryHex, accentHex) =>
    createRealisticProp(kind, styleResources, mat, isSoftwareGl, primaryHex, accentHex);

  const createLathe: Kit3D['createLathe'] = (points2D, color, opts) =>
    createLatheMesh(points2D, color, mat, isSoftwareGl, opts);

  const createExtrude: Kit3D['createExtrude'] = (points2D, depth, color, opts) =>
    createExtrudeMesh(points2D, depth, color, mat, isSoftwareGl, opts);

  const createTube: Kit3D['createTube'] = (points3D, radius, color, opts) =>
    createTubeMesh(points3D, radius, color, mat, isSoftwareGl, opts);

  const createBeatStagesFn: Kit3D['createBeatStages'] = (count) =>
    createBeatStages(contentRoot, count);

  const activateStageFn: Kit3D['activateStage'] = (stages, beatIdx, localFrame, fps = 30) =>
    activateBeatStage(stages, beatIdx, localFrame, fps);

  const createTree: Kit3D['createTree'] = (scale = 1, foliageHex = '#3D7A37') => {
    const g = new THREE.Group();
    const isFaceted = getArtStyle() === 'low-poly';

    // Sculpted trunk with organic root flare via LatheGeometry
    const trunkPts: Array<[number, number]> = [
      [0.34, 0.0],
      [0.27, 0.28],
      [0.21, 0.85],
      [0.16, 1.52],
      [0.12, 1.85],
    ];
    const trunk = createLathe(trunkPts, '#5C3D28', {
      roughness: 0.92,
      surface: 'bark',
      segments: isFaceted ? 7 : 18,
      flatShading: isFaceted,
    });
    g.add(trunk);

    // Forked organic upper branches
    const branchSpecs: Array<Array<[number, number, number]>> = [
      [[0, 1.25, 0], [0.35, 1.58, 0.14], [0.62, 1.85, 0.25]],
      [[0, 1.32, 0], [-0.32, 1.68, -0.14], [-0.55, 2.0, -0.22]],
      [[0, 1.4, 0], [0.08, 1.75, -0.24], [0.16, 2.1, -0.4]],
    ];
    branchSpecs.forEach((pts) => {
      const b = createTube(pts, 0.075, '#553824', {
        roughness: 0.92,
        surface: 'bark',
        tubularSegments: 10,
        radialSegments: isFaceted ? 5 : 10,
      });
      g.add(b);
    });

    // Multi-layered lush organic foliage canopy with sunlit/shaded natural variation
    const baseCol = new THREE.Color(foliageHex);
    const crownSpecs: Array<{ pos: [number, number, number]; r: number; sx: number; sy: number; lum: number; hue: number }> = [
      { pos: [0, 2.28, 0], r: 0.98, sx: 1.15, sy: 0.88, lum: 0.02, hue: 0.0 },
      { pos: [0.62, 1.96, 0.24], r: 0.72, sx: 1.12, sy: 0.85, lum: 0.06, hue: -0.02 },
      { pos: [-0.58, 2.08, -0.18], r: 0.74, sx: 1.1, sy: 0.86, lum: -0.05, hue: 0.02 },
      { pos: [0.18, 2.66, -0.12], r: 0.68, sx: 1.05, sy: 0.9, lum: 0.08, hue: -0.03 },
      { pos: [-0.22, 1.88, 0.48], r: 0.62, sx: 1.12, sy: 0.82, lum: -0.03, hue: 0.01 },
      { pos: [0.34, 2.25, -0.46], r: 0.64, sx: 1.08, sy: 0.86, lum: -0.06, hue: 0.02 },
    ];
    crownSpecs.forEach((c) => {
      const col = baseCol.clone().offsetHSL(c.hue, -0.04, c.lum);
      const geo = isFaceted
        ? new THREE.IcosahedronGeometry(c.r, 1)
        : new THREE.SphereGeometry(c.r, 18, 14);
      const mesh = new THREE.Mesh(
        geo,
        mat(col.getHex(), { roughness: 0.68, surface: 'foliage', flatShading: isFaceted })
      );
      mesh.position.set(c.pos[0], c.pos[1], c.pos[2]);
      mesh.scale.set(c.sx, c.sy, c.sx * 0.95);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      g.add(mesh);
    });
    g.scale.setScalar(scale);
    return g;
  };

  const createSproutPlant: Kit3D['createSproutPlant'] = (opts = {}) => {
    const maxHeight = opts.maxHeight ?? 5.6;
    const stemColor = opts.stemColor ?? '#5E442A';
    const leafColor = opts.leafColor ?? '#3E7D34';
    const leafPairs = opts.leafPairs ?? 5;
    const isFaceted = getArtStyle() === 'low-poly';

    const group = new THREE.Group();

    // Rich organic soil mound + scattered clods
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, isFaceted ? 8 : 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      mat('#6E492D', { roughness: 0.95, surface: 'soil', flatShading: isFaceted })
    );
    mound.scale.set(1.15, 0.42, 1.15);
    mound.receiveShadow = true;
    group.add(mound);

    // Smooth segmented stem pivoted at bottom-center
    const stemGroup = new THREE.Group();
    const stemGeo = new THREE.CylinderGeometry(0.075, 0.13, maxHeight, isFaceted ? 7 : 18);
    stemGeo.translate(0, maxHeight / 2, 0);
    const stemMesh = new THREE.Mesh(
      stemGeo,
      mat(stemColor, { roughness: 0.85, surface: 'bark', flatShading: isFaceted })
    );
    stemMesh.castShadow = !isSoftwareGl;
    stemMesh.receiveShadow = true;
    stemGroup.add(stemMesh);

    // Organic woody node rings along stem
    for (let i = 1; i <= leafPairs; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.115, 0.028, 8, isFaceted ? 7 : 18),
        mat('#47301C', { roughness: 0.9, surface: 'bark', flatShading: isFaceted })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = (i / (leafPairs + 0.6)) * maxHeight;
      stemGroup.add(ring);
    }
    group.add(stemGroup);

    // Leaf clusters along the stalk
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.28, 0.35, 0, 1.05);
    leafShape.quadraticCurveTo(-0.28, 0.35, 0, 0);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    leafGeo.translate(0, 0, -0.02);

    const leaves: Array<{ pivot: THREE.Group; threshold: number; baseZ: number; dir: number }> = [];
    for (let i = 0; i < leafPairs; i++) {
      const yRatio = (i + 0.65) / (leafPairs + 0.55);
      for (let side = 0; side < 2; side++) {
        const dir = side === 0 ? 1 : -1;
        const pivot = new THREE.Group();
        pivot.position.set(0, yRatio * maxHeight, 0);
        pivot.rotation.y = i * 1.15 + side * Math.PI * 0.88;

        const shade = new THREE.Color(leafColor).offsetHSL(0, -0.03, side === 0 ? 0.04 : -0.05);
        const leaf = new THREE.Mesh(
          leafGeo,
          mat(shade.getHex(), { roughness: 0.56, surface: 'foliage', flatShading: isFaceted })
        );
        leaf.scale.set(0.95 + (i % 2) * 0.18, 0.88 + (i % 3) * 0.16, 1);
        leaf.castShadow = !isSoftwareGl;
        pivot.add(leaf);
        group.add(pivot);

        leaves.push({
          pivot,
          threshold: clamp(yRatio - 0.18, 0.04, 0.85),
          baseZ: dir * (0.65 + (i % 2) * 0.25),
          dir,
        });
      }
    }

    // Top shoot bud
    const bud = new THREE.Mesh(
      new THREE.ConeGeometry(0.105, 0.46, isFaceted ? 6 : 16),
      mat('#5C9E3A', { roughness: 0.52, surface: 'foliage', flatShading: isFaceted })
    );
    bud.position.y = maxHeight + 0.2;
    stemGroup.add(bud);

    group.userData.setGrowth = (progress: number, timeSec = 0) => {
      const g = clamp(progress, 0.12, 1.0);
      // Subtle organic elastic squash & breeze sway on stem
      const breeze = Math.sin(timeSec * 1.9) * 0.045 + Math.sin(timeSec * 3.1) * 0.015;
      const pulse = 1 + Math.sin(timeSec * 2.6) * 0.015;
      stemGroup.scale.set(pulse, g, pulse);
      stemGroup.rotation.z = breeze;
      stemGroup.rotation.x = Math.cos(timeSec * 1.4) * 0.025;

      leaves.forEach((lf, idx) => {
        const rawP = clamp((g - lf.threshold) / 0.24, 0, 1);
        const lp = easeOutElastic(rawP);
        const safeScale = Math.max(0.001, lp);
        // Squash-and-stretch flutter as leaves unfurl in the breeze
        const flutter = Math.sin(timeSec * 3.4 + idx * 1.15) * 0.11 + Math.cos(timeSec * 5.2 + idx) * 0.03;
        lf.pivot.scale.set(safeScale, safeScale * (1 + Math.sin(timeSec * 2.8 + idx) * 0.04), safeScale);
        lf.pivot.visible = rawP > 0.02;
        lf.pivot.position.x = Math.sin(breeze) * (lf.pivot.position.y * 0.65);
        lf.pivot.rotation.z = lf.baseZ * Math.min(1.15, lp) + flutter;
        lf.pivot.rotation.x = Math.sin(timeSec * 2.2 + idx * 0.8) * 0.08;
      });
    };
    group.userData.setGrowth(1, 0);
    return group;
  };

  const createBuilding: Kit3D['createBuilding'] = (
    w = 1.6,
    h = 3.6,
    d = 1.6,
    bodyHex = '#D7DCE4',
    accentHex = '#3A6B98'
  ) => {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.1, 0.3, d * 1.1),
      mat('#4B5563', { roughness: 0.86, surface: 'stone' })
    );
    plinth.position.y = 0.15;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      mat(bodyHex, { roughness: 0.78, surface: 'stone' })
    );
    body.position.y = 0.3 + h / 2;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    g.add(body);

    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.07, 0.18, d * 1.07),
      mat('#374151', { roughness: 0.72, surface: 'stone' })
    );
    cornice.position.y = 0.3 + h + 0.09;
    g.add(cornice);

    const roofUnit = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.45, 0.36, d * 0.45),
      mat('#64748B', { roughness: 0.42, metalness: 0.55, surface: 'metal' })
    );
    roofUnit.position.set(w * 0.12, 0.3 + h + 0.36, -d * 0.1);
    g.add(roofUnit);

    // Architectural reflective glass window bands + concrete spandrel ledges
    const floors = Math.max(2, Math.min(6, Math.floor(h / 0.65)));
    const winMat = mat(accentHex, {
      roughness: 0.1,
      metalness: 0.42,
      emissive: accentHex,
      emissiveIntensity: 0.16,
      surface: 'glass',
    });
    const ledgeMat = mat('#CBD5E1', { roughness: 0.8, surface: 'stone' });
    for (let f = 0; f < floors; f++) {
      const y = 0.7 + f * ((h - 0.52) / floors);
      const winF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.24, d + 0.04), winMat);
      winF.position.y = y;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.05, d + 0.09), ledgeMat);
      ledge.position.y = y - 0.14;
      g.add(winF, ledge);
    }
    return g;
  };

  const createDevice: Kit3D['createDevice'] = (kind, accentHex = '#2E9E5B') => {
    const g = new THREE.Group();
    if (kind === 'battery') {
      g.add(createContactShadow(1.15, 0.5));
      const casing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.76, 2.55, 28),
        mat('#262E3B', { roughness: 0.3, metalness: 0.75, surface: 'metal', flatShading: false })
      );
      casing.position.y = 1.32;
      casing.castShadow = !isSoftwareGl;
      g.add(casing);

      const copperRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.78, 0.28, 28),
        mat('#B87333', { roughness: 0.26, metalness: 0.88, surface: 'metal', flatShading: false })
      );
      copperRing.position.y = 2.48;
      g.add(copperRing);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.24, 24),
        mat('#D1D5DB', { roughness: 0.2, metalness: 0.9, surface: 'metal', flatShading: false })
      );
      cap.position.y = 2.74;
      g.add(cap);

      const cells: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const cell = new THREE.Mesh(
          new THREE.CylinderGeometry(0.79, 0.79, 0.36, 28, 1, false, -0.7, 1.4),
          mat(accentHex, {
            roughness: 0.18,
            emissive: accentHex,
            emissiveIntensity: 0.55,
            surface: 'glass',
            flatShading: false,
          })
        );
        cell.position.y = 0.5 + i * 0.48;
        g.add(cell);
        cells.push(cell);
      }
      g.userData.setCharge = (pct: number) => {
        const level = clamp(pct, 0, 1);
        cells.forEach((c, idx) => {
          const threshold = idx / cells.length;
          c.visible = level > threshold;
          const localScale = easeOutBack(clamp((level - threshold) * cells.length, 0, 1));
          c.scale.set(1, Math.max(0.1, localScale), 1);
        });
      };
      g.userData.animate = (t: number, progress = 0.75) => {
        g.userData.setCharge(progress);
        g.position.y = 0.26 + Math.sin(t * 2.4) * 0.1;
        g.rotation.y = Math.sin(t * 1.1) * 0.32;
        g.rotation.z = Math.sin(t * 2.1) * 0.04;
        const glow = 0.38 + Math.sin(t * 6.0) * 0.2;
        cells.forEach((c, idx) => {
          const m = c.material as THREE.MeshStandardMaterial;
          if (m && 'emissiveIntensity' in m) {
            m.emissiveIntensity = glow + idx * 0.08;
          }
        });
      };
      return g;
    }

    if (kind === 'phone') {
      g.add(createContactShadow(1.05, 0.48));
      // Rounded-corner machined aluminum smartphone chassis
      const phoneShape = new THREE.Shape();
      const pw = 0.76;
      const ph = 1.48;
      const cr = 0.18;
      phoneShape.moveTo(-pw + cr, -ph);
      phoneShape.lineTo(pw - cr, -ph);
      phoneShape.quadraticCurveTo(pw, -ph, pw, -ph + cr);
      phoneShape.lineTo(pw, ph - cr);
      phoneShape.quadraticCurveTo(pw, ph, pw - cr, ph);
      phoneShape.lineTo(-pw + cr, ph);
      phoneShape.quadraticCurveTo(-pw, ph, -pw, ph - cr);
      phoneShape.lineTo(-pw, -ph + cr);
      phoneShape.quadraticCurveTo(-pw, -ph, -pw + cr, -ph);
      const frameGeo = new THREE.ExtrudeGeometry(phoneShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 4,
      });
      frameGeo.translate(0, 0, -0.07);
      const frame = new THREE.Mesh(
        frameGeo,
        mat('#2C333F', { roughness: 0.22, metalness: 0.85, surface: 'metal', flatShading: false })
      );
      frame.position.y = 1.56;
      frame.castShadow = !isSoftwareGl;
      g.add(frame);

      // Realistic high-res smartphone UI CanvasTexture
      const scCanvas = document.createElement('canvas');
      scCanvas.width = 256;
      scCanvas.height = 512;
      const sctx = scCanvas.getContext('2d');
      if (sctx) {
        const bg = sctx.createLinearGradient(0, 0, 0, 512);
        bg.addColorStop(0, '#0F172A');
        bg.addColorStop(0.5, '#1E293B');
        bg.addColorStop(1, '#0F172A');
        sctx.fillStyle = bg;
        sctx.fillRect(0, 0, 256, 512);
        // Top hero widget card
        sctx.fillStyle = String(accentHex);
        drawRoundedRectPath(sctx, 20, 56, 216, 132, 20);
        sctx.fill();
        sctx.fillStyle = 'rgba(255,255,255,0.92)';
        sctx.font = '700 32px sans-serif';
        sctx.fillText('09:41', 36, 108);
        sctx.fillStyle = 'rgba(255,255,255,0.75)';
        sctx.font = '500 15px sans-serif';
        sctx.fillText('Active Dashboard', 36, 140);
        // App grid widgets
        const appCols = ['#38BDF8', '#34D399', '#F59E0B', '#A78BFA', '#FB7185', '#60A5FA'];
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 3; c++) {
            sctx.fillStyle = appCols[r * 3 + c];
            drawRoundedRectPath(sctx, 24 + c * 74, 214 + r * 76, 58, 58, 14);
            sctx.fill();
          }
        }
        // Bottom glass dock
        sctx.fillStyle = 'rgba(255,255,255,0.14)';
        drawRoundedRectPath(sctx, 22, 428, 212, 58, 20);
        sctx.fill();
      }
      const scTex = new THREE.CanvasTexture(scCanvas);
      scTex.colorSpace = THREE.SRGBColorSpace;
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.36, 2.74),
        new THREE.MeshStandardMaterial({
          map: scTex,
          emissiveMap: scTex,
          emissive: new THREE.Color('#FFFFFF'),
          emissiveIntensity: 0.35,
          roughness: 0.1,
          metalness: 0.12,
        })
      );
      screen.position.set(0, 1.56, 0.105);
      g.add(screen);

      // Dynamic Island notch
      const camBar = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.24, 6, 12),
        mat('#05070B', { roughness: 0.15, flatShading: false })
      );
      camBar.rotation.z = Math.PI / 2;
      camBar.position.set(0, 2.78, 0.11);
      g.add(camBar);

      g.userData.animate = (t: number) => {
        g.position.y = 0.24 + Math.sin(t * 2.2) * 0.12;
        g.rotation.y = Math.sin(t * 1.15) * 0.36;
        g.rotation.x = Math.cos(t * 1.5) * 0.05;
      };
      return g;
    }

    if (kind === 'rocket') {
      // Smooth aerodynamic LatheGeometry rocket fuselage
      const body = createLathe(
        [
          [0.36, 0.4],
          [0.54, 0.7],
          [0.62, 1.4],
          [0.58, 2.2],
          [0.44, 2.88],
          [0.24, 3.4],
          [0.01, 3.78],
        ],
        '#EAECEF',
        { roughness: 0.26, metalness: 0.35, surface: 'metal', segments: 32 }
      );
      g.add(body);

      // Painted accent nose tip band
      const noseRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.45, 0.56, 28),
        mat(accentHex, { roughness: 0.24, metalness: 0.32, surface: 'carpaint', flatShading: false })
      );
      noseRing.position.y = 3.05;
      g.add(noseRing);

      // Metallic porthole bezel + glossy dark window glass
      const bezel = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.05, 12, 24),
        mat('#B8C0CC', { roughness: 0.2, metalness: 0.88, surface: 'metal', flatShading: false })
      );
      bezel.position.set(0, 2.02, 0.56);
      const portGlass = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 18, 14),
        mat('#1D4ED8', { roughness: 0.06, metalness: 0.3, emissive: '#0EA5E9', emissiveIntensity: 0.35, surface: 'glass', flatShading: false })
      );
      portGlass.scale.set(1, 1, 0.45);
      portGlass.position.set(0, 2.02, 0.52);
      g.add(bezel, portGlass);

      // 3 Sculpted swept aerodynamic fins
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3;
        const fin = createExtrude(
          [[0, 0], [0.58, -0.35], [0.58, -0.78], [0.08, -0.62], [0, -0.2]],
          0.07,
          accentHex,
          { roughness: 0.24, metalness: 0.35, surface: 'carpaint', bevel: 0.015 }
        );
        const finWrap = new THREE.Group();
        finWrap.rotation.y = ang;
        fin.position.set(0.46, 1.15, 0);
        finWrap.add(fin);
        g.add(finWrap);
      }

      // Engine thruster bell nozzle
      const nozzle = createLathe(
        [[0.24, 0.42], [0.34, 0.15], [0.38, 0.02]],
        '#374151',
        { roughness: 0.32, metalness: 0.85, surface: 'metal', segments: 24 }
      );
      g.add(nozzle);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 1.05, 18),
        mat('#F97316', { emissive: '#F97316', emissiveIntensity: 0.9, roughness: 0.25, flatShading: false })
      );
      flame.rotation.x = Math.PI;
      flame.position.y = -0.45;
      g.add(flame);

      const flameCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 0.65, 16),
        mat('#FEF08A', { emissive: '#FDE047', emissiveIntensity: 1.0, roughness: 0.2, flatShading: false })
      );
      flameCore.rotation.x = Math.PI;
      flameCore.position.y = -0.3;
      g.add(flameCore);

      // Volumetric exhaust clouds
      const puffs: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 16, 12),
          mat('#E5E7EB', { roughness: 0.95, transparent: true, opacity: 0.62, flatShading: false })
        );
        g.add(p);
        puffs.push(p);
      }

      g.userData.flame = flame;
      g.userData.animate = (t: number) => {
        const rumble = Math.sin(t * 28) * 0.02;
        g.position.y = 0.45 + Math.sin(t * 2.5) * 0.22;
        g.rotation.z = Math.sin(t * 1.4) * 0.08 + rumble;
        g.rotation.y = t * 0.65;
        flame.scale.set(0.9 + Math.sin(t * 22) * 0.14, 0.8 + Math.sin(t * 26) * 0.3, 0.9 + Math.cos(t * 22) * 0.14);
        flameCore.scale.set(1, 0.85 + Math.cos(t * 30) * 0.24, 1);
        puffs.forEach((p, idx) => {
          const cycle = (t * 1.6 + idx * 0.25) % 1;
          p.position.set(Math.sin(idx * 2.4 + t * 3) * cycle * 0.42, -0.58 - cycle * 1.3, Math.cos(idx * 2.4) * cycle * 0.42);
          const sc = (0.35 + cycle * 1.15) * (1 - cycle * 0.58);
          p.scale.setScalar(Math.max(0.01, sc));
        });
      };
      return g;
    }

    if (kind === 'coin-stack') {
      const coins: THREE.Group[] = [];
      const coinMat = mat('#D4AF37', {
        surface: 'metal',
        roughness: 0.2,
        metalness: 0.9,
        flatShading: false,
      });
      const rimMat = mat('#DFC15A', {
        surface: 'metal',
        roughness: 0.18,
        metalness: 0.92,
        flatShading: false,
      });
      for (let i = 0; i < 8; i++) {
        const coinGroup = new THREE.Group();
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.19, 32), coinMat);
        const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.035, 10, 32), rimMat);
        topRim.rotation.x = Math.PI / 2;
        topRim.position.y = 0.095;
        disc.castShadow = !isSoftwareGl;
        coinGroup.add(disc, topRim);
        coinGroup.position.set(Math.sin(i * 1.4) * 0.045, 0.1 + i * 0.23, Math.cos(i * 1.4) * 0.045);
        g.add(coinGroup);
        coins.push(coinGroup);
      }
      g.userData.setCount = (ratio: number) => {
        const f = clamp(ratio, 0, 1) * coins.length;
        coins.forEach((c, idx) => {
          const local = clamp(f - idx, 0, 1);
          c.visible = local > 0.02;
          const drop = easeOutBack(local);
          const targetY = 0.1 + idx * 0.23;
          c.position.y = lerp(targetY + 1.35, targetY, Math.min(1, drop));
          const squash = local < 0.85 ? 1 + (1 - local) * 0.15 : 1;
          c.scale.set(squash, 1 / squash, squash);
        });
      };
      g.userData.animate = (t: number, progress = 1) => {
        g.userData.setCount(progress);
        g.rotation.y = Math.sin(t * 1.15) * 0.4;
      };
      return g;
    }

    if (kind === 'globe') {
      // Reuse smooth textured Earth prop + sleek brushed-gold orbital meridian ring
      const earthProp = createRealisticProp('earth', styleResources, mat, isSoftwareGl);
      g.add(earthProp);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.78, 0.036, 12, 48),
        mat('#C8A44B', { surface: 'metal', roughness: 0.24, metalness: 0.86, flatShading: false })
      );
      ring.position.y = 1.9;
      ring.rotation.x = Math.PI * 0.36;
      g.add(ring);

      g.userData.animate = (t: number) => {
        if (earthProp.userData.animate) earthProp.userData.animate(t);
        ring.position.y = 1.9 + Math.sin(t * 1.6) * 0.12;
        ring.rotation.z = t * 0.45;
      };
      return g;
    }

    if (kind === 'heart') {
      const heartCore = new THREE.Group();
      heartCore.position.y = 1.75;

      // Sculpted smooth beveled heart curve (never raw icosahedrons + 6-sided cone!)
      const hs = new THREE.Shape();
      hs.moveTo(0, -0.98);
      hs.bezierCurveTo(-0.15, -0.78, -0.98, -0.3, -0.98, 0.3);
      hs.bezierCurveTo(-0.98, 0.8, -0.44, 0.96, 0, 0.5);
      hs.bezierCurveTo(0.44, 0.96, 0.98, 0.8, 0.98, 0.3);
      hs.bezierCurveTo(0.98, -0.3, 0.15, -0.78, 0, -0.98);

      const heartGeo = new THREE.ExtrudeGeometry(hs, {
        depth: 0.36,
        bevelEnabled: true,
        bevelThickness: 0.24,
        bevelSize: 0.18,
        bevelSegments: 8,
        curveSegments: 24,
      });
      heartGeo.translate(0, 0, -0.18);

      const heartMesh = new THREE.Mesh(
        heartGeo,
        mat('#9E222A', {
          surface: 'ceramic',
          roughness: 0.26,
          metalness: 0.06,
          emissive: '#591015',
          emissiveIntensity: 0.16,
          flatShading: false,
        })
      );
      heartMesh.castShadow = !isSoftwareGl;
      heartCore.add(heartMesh);

      // Subtle anatomical aortic vessel arch at crown
      const aorta = createTubeMesh(
        [[-0.08, 0.55, 0], [-0.14, 1.02, 0.04], [0.22, 1.08, -0.06], [0.34, 0.72, -0.1]],
        0.11,
        '#851B22',
        mat,
        isSoftwareGl,
        { surface: 'ceramic', roughness: 0.3 }
      );
      heartCore.add(aorta);
      g.add(heartCore);

      // Real double-beat lub-dub pulse animation
      g.userData.animate = (t: number) => {
        const beatCycle = (t * 1.35) % 1;
        const lub = Math.exp(-Math.pow((beatCycle - 0.12) / 0.06, 2)) * 0.15;
        const dub = Math.exp(-Math.pow((beatCycle - 0.28) / 0.055, 2)) * 0.1;
        const s = 1 + lub + dub;
        heartCore.scale.set(s, s * 0.97 + (lub + dub) * 0.35, s);
        heartCore.position.y = 1.75 + Math.sin(t * 2.0) * 0.09;
        heartCore.rotation.y = Math.sin(t * 1.0) * 0.32;
      };
      return g;
    }

    if (kind === 'molecule') {
      const molGroup = new THREE.Group();
      molGroup.position.y = 1.8;
      // Scientific CPK palette: charcoal carbon core, oxygen crimson, nitrogen cobalt, hydrogen pearl
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.52, 28, 22),
        mat('#2D333C', { surface: 'ceramic', roughness: 0.22, metalness: 0.12, flatShading: false })
      );
      core.castShadow = !isSoftwareGl;
      molGroup.add(core);

      const cpkColors = ['#B5302C', '#2B5C88', '#EAECEF', '#2F7A5A'];
      const bondMat = mat('#BCC4CE', { surface: 'metal', roughness: 0.26, metalness: 0.8, flatShading: false });
      const atoms: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI * 2) / 4 + 0.3;
        const dy = i % 2 === 0 ? 0.65 : -0.65;
        const target = new THREE.Vector3(Math.cos(ang) * 1.12, dy, Math.sin(ang) * 1.12);
        const len = target.length();
        const bond = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 14), bondMat);
        bond.position.copy(target).multiplyScalar(0.5);
        bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), target.clone().normalize());
        molGroup.add(bond);

        const atom = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 24, 18),
          mat(cpkColors[i % cpkColors.length], {
            surface: 'ceramic',
            roughness: 0.2,
            metalness: 0.08,
            flatShading: false,
          })
        );
        atom.position.copy(target);
        atom.castShadow = !isSoftwareGl;
        molGroup.add(atom);
        atoms.push(atom);
      }
      g.add(molGroup);
      g.userData.animate = (t: number) => {
        molGroup.rotation.y = t * 0.95;
        molGroup.rotation.x = Math.sin(t * 1.3) * 0.32;
        molGroup.position.y = 1.8 + Math.sin(t * 2.2) * 0.14;
        atoms.forEach((a, idx) => {
          const p = 1 + Math.sin(t * 4.2 + idx * 1.5) * 0.09;
          a.scale.setScalar(p);
        });
      };
      return g;
    }

    // Default chip / silicon processor: dark fiberglass PCB + brushed nickel IHS + copper/gold SMD pins
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 0.18, 2.02),
      mat('#1E3B30', { surface: 'matte', roughness: 0.62, metalness: 0.12, flatShading: false })
    );
    pcb.position.y = 0.46;
    pcb.castShadow = !isSoftwareGl;
    g.add(pcb);

    const ihs = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.2, 1.32),
      mat('#BFC7D1', { surface: 'metal', roughness: 0.24, metalness: 0.85, flatShading: false })
    );
    ihs.position.y = 0.64;
    ihs.castShadow = !isSoftwareGl;
    g.add(ihs);

    const coreDie = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.05, 0.76),
      mat('#253040', {
        surface: 'glass',
        roughness: 0.12,
        metalness: 0.55,
        emissive: '#2B7BA0',
        emissiveIntensity: 0.32,
        flatShading: false,
      })
    );
    coreDie.position.y = 0.76;
    g.add(coreDie);

    const dataRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.032, 12, 40),
      mat('#3C8DAB', { surface: 'metal', emissive: '#2B7A98', emissiveIntensity: 0.42, roughness: 0.22, flatShading: false })
    );
    dataRing.rotation.x = Math.PI / 2;
    dataRing.position.y = 0.92;
    g.add(dataRing);

    const pinMat = mat('#C8A248', { surface: 'metal', roughness: 0.22, metalness: 0.9, flatShading: false });
    for (let i = -2; i <= 2; i++) {
      const pinZ = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 2.38), pinMat);
      pinZ.position.set(i * 0.34, 0.4, 0);
      const pinX = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.09, 0.1), pinMat);
      pinX.position.set(0, 0.4, i * 0.34);
      g.add(pinZ, pinX);
    }

    g.userData.animate = (t: number) => {
      g.position.y = 0.28 + Math.sin(t * 2.1) * 0.12;
      g.rotation.y = Math.sin(t * 0.85) * 0.48;
      coreDie.scale.setScalar(1 + Math.sin(t * 4.6) * 0.045);
      dataRing.rotation.z = t * 1.25;
      dataRing.position.y = 0.92 + Math.sin(t * 3.0) * 0.12;
    };
    return g;
  };

  const createBarGroup: Kit3D['createBarGroup'] = (
    values = [35, 65, 95, 120],
    colors = ['#38BDF8', '#22C55E', '#FACC15', '#F97316'],
    maxHeight = 4.2
  ) => {
    const g = new THREE.Group();
    const safeVals = values.length > 0 ? values : [40, 75, 110];
    const maxVal = Math.max(1, ...safeVals);
    const totalW = safeVals.length * 0.95;

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 0.6, 0.22, 1.3),
      mat('#334155', { roughness: 0.8 })
    );
    plinth.position.y = 0.11;
    plinth.receiveShadow = true;
    g.add(plinth);

    const bars: Array<{ mesh: THREE.Mesh; targetH: number }> = [];
    safeVals.forEach((v, idx) => {
      const targetH = Math.max(0.3, (v / maxVal) * maxHeight);
      const geo = new THREE.BoxGeometry(0.62, targetH, 0.62);
      geo.translate(0, targetH / 2, 0);
      const mesh = new THREE.Mesh(
        geo,
        mat(colors[idx % colors.length], { roughness: 0.42, metalness: 0.12 })
      );
      mesh.position.set(-totalW / 2 + 0.48 + idx * 0.95, 0.22, 0);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      g.add(mesh);
      bars.push({ mesh, targetH });
    });

    g.userData.setProgress = (p: number, timeSec = 0) => {
      bars.forEach((b, idx) => {
        const raw = clamp((p - idx * 0.11) / 0.52, 0, 1);
        const elastic = easeOutElastic(raw);
        const breathe = raw >= 0.95 ? Math.sin(timeSec * 3.0 + idx * 0.9) * 0.035 : 0;
        const sy = Math.max(0.02, elastic + breathe);
        const sx = raw < 0.95 ? 1 + (1 - Math.min(1, elastic)) * 0.14 : 1;
        b.mesh.scale.set(sx, sy, sx);
      });
    };
    g.userData.setProgress(1, 0);
    return g;
  };

  const createActor: Kit3D['createActor'] = (kind, primaryHex, accentHex) =>
    createRiggedActor(
      kind,
      getArtStyle(),
      styleResources,
      mat,
      isSoftwareGl,
      primaryHex,
      accentHex
    );

  const createContactShadow: Kit3D['createContactShadow'] = (radius = 1.0, opacity = 0.6) =>
    createContactShadowMesh(styleResources, radius, opacity);

  const createCharacter: Kit3D['createCharacter'] = (shirtHex = '#2563EB', accentHex = '#FACC15') =>
    createActor('human', shirtHex, accentHex);

  // Rulers and pointer arrows are globally disabled per user preference so every 3D scene stays clean & cinematic.
  // Keep lightweight invisible no-op stubs so any previously saved scripts calling them never throw.
  const createRuler3D: Kit3D['createRuler3D'] = () => {
    const g = new THREE.Group();
    g.visible = false;
    g.userData._isVisualAid = true;
    g.userData.setHighlight = () => {};
    return g;
  };

  const createArrow3D: Kit3D['createArrow3D'] = () => {
    const g = new THREE.Group();
    g.visible = false;
    g.userData._isVisualAid = true;
    g.userData.pointAt = () => {};
    return g;
  };

  const createHighlightZone: Kit3D['createHighlightZone'] = (
    radius = 0.95,
    height = 1.8,
    color = '#4ADE80'
  ) => {
    const g = new THREE.Group();
    g.userData._isVisualAid = true;
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, height, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    cyl.position.y = height / 2;

    const ringBot = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.038, 6, 24),
      mat(color, { emissive: color, emissiveIntensity: 0.7, roughness: 0.2 })
    );
    ringBot.rotation.x = Math.PI / 2;

    const ringTop = ringBot.clone();
    ringTop.position.y = height;
    g.add(cyl, ringBot, ringTop);

    g.userData.setActive = (p: number, timeSec = 0) => {
      const k = clamp(p, 0, 1);
      g.visible = k > 0.02;
      const pulse = 1 + Math.sin(timeSec * 3.8) * 0.04;
      g.scale.set((0.85 + k * 0.15) * pulse, Math.max(0.05, k), (0.85 + k * 0.15) * pulse);
      cyl.rotation.y = timeSec * 0.9;
    };
    return g;
  };

  const createParticles: Kit3D['createParticles'] = (
    count = 36,
    color = '#FACC15',
    spread = 4.5
  ) => {
    const safeCount = clamp(Math.round(count), 8, 120);
    const geo = new THREE.OctahedronGeometry(0.08, 0);
    const m = mat(color, { emissive: color, emissiveIntensity: 0.55, roughness: 0.25 });
    const inst = new THREE.InstancedMesh(geo, m, safeCount);
    inst.frustumCulled = false;

    const seeds = Array.from({ length: safeCount }, (_, i) => ({
      x: (deterministicRand(i * 11 + 1) - 0.5) * spread,
      y: deterministicRand(i * 11 + 2) * spread * 0.9 + 0.3,
      z: (deterministicRand(i * 11 + 3) - 0.5) * spread,
      speed: 0.4 + deterministicRand(i * 11 + 4) * 0.9,
      scale: 0.65 + deterministicRand(i * 11 + 5) * 0.85,
      phase: deterministicRand(i * 11 + 6) * Math.PI * 2,
    }));

    inst.userData.animate = (timeSec: number, mode: 'rise' | 'orbit' | 'float' = 'rise') => {
      for (let i = 0; i < safeCount; i++) {
        const s = seeds[i];
        if (mode === 'orbit') {
          const ang = s.phase + timeSec * s.speed;
          const r = Math.max(0.8, Math.hypot(s.x, s.z));
          _dummy.position.set(Math.cos(ang) * r, s.y + Math.sin(timeSec * 2 + s.phase) * 0.2, Math.sin(ang) * r);
        } else if (mode === 'float') {
          _dummy.position.set(
            s.x + Math.sin(timeSec * s.speed + s.phase) * 0.3,
            s.y + Math.cos(timeSec * s.speed + s.phase) * 0.28,
            s.z
          );
        } else {
          const yMod = ((s.y + timeSec * s.speed) % (spread + 1.2)) + 0.2;
          _dummy.position.set(s.x + Math.sin(timeSec + s.phase) * 0.18, yMod, s.z);
        }
        _dummy.rotation.set(timeSec * s.speed, timeSec * 0.8 + s.phase, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        inst.setMatrixAt(i, _dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    };
    inst.userData.animate(0, 'float');
    return inst;
  };

  const setWorld: Kit3D['setWorld'] = (preset) => {
    while (worldContainer.children.length > 0) {
      const child = worldContainer.children[0];
      disposeObject3D(child);
      worldContainer.remove(child);
    }

    const artStyle = getArtStyle();
    const envGroup = new THREE.Group();

    // Dedicated Isometric Diorama cutaway miniature stage (clean elevated floating slab!)
    if (artStyle === 'isometric-diorama') {
      const bgHex =
        preset === 'cosmos'
          ? '#0C1224'
          : preset === 'nature-farm'
            ? '#E6F0FA'
            : '#E9EEF4';
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.Fog(bgHex, 24, 64);

      const plinth = buildIsometricDioramaPlinth(preset, mat);
      envGroup.add(plinth);

      // Miniature perimeter props anchored cleanly on the cutaway slab
      const cornerProps: THREE.Object3D[] = [];
      if (preset === 'nature-farm') {
        const t1 = createTree(0.75, '#469C3B');
        t1.position.set(-2.5, 0, -2.3);
        const t2 = createTree(0.62, '#5BB049');
        t2.position.set(2.4, 0, -2.5);
        const t3 = createTree(0.55, '#3E8A35');
        t3.position.set(-2.6, 0, 1.8);
        envGroup.add(t1, t2, t3);
        cornerProps.push(t1, t2, t3);
      } else if (preset === 'lowpoly-city') {
        const b1 = createBuilding(1.1, 2.5, 1.1, '#E2E8F0', '#38BDF8');
        b1.position.set(-2.4, 0, -2.4);
        const b2 = createBuilding(1.0, 1.9, 1.0, '#CBD5E1', '#F59E0B');
        b2.position.set(2.5, 0, -2.4);
        envGroup.add(b1, b2);
      } else if (preset === 'cosmos') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(4.6, 0.055, 6, 36),
          mat('#38BDF8', { emissive: '#38BDF8', emissiveIntensity: 0.65 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.04;
        envGroup.add(ring);
        cornerProps.push(ring);
      }

      envGroup.userData.animateWorld = (t: number) => {
        cornerProps.forEach((p, idx) => {
          if (preset === 'cosmos') {
            p.rotation.z = t * 0.4;
          } else {
            p.rotation.z = Math.sin(t * 1.6 + idx * 1.4) * 0.04;
          }
        });
      };

      worldContainer.add(envGroup);
      return envGroup;
    }

    const isFacetedWorld = artStyle === 'low-poly';

    if (preset === 'nature-farm') {
      const skyHex =
        artStyle === 'claymation'
          ? '#F6ECE0'
          : artStyle === 'puffy-cute'
            ? '#FCEEF6'
            : artStyle === 'cel-shaded'
              ? '#D4EBFF'
              : '#DCEAF8';
      scene.background = new THREE.Color(skyHex);
      scene.fog = new THREE.Fog(skyHex, 20, 56);

      // Rich atmospheric sunlit sky dome (no flat single-color template backdrop)
      if (artStyle === 'realistic') {
        envGroup.add(createSkyDomeMesh('#2B6CB0', '#7AB4E0', '#E8F2FA', 'rgba(255,248,220,0.92)'));
      }

      // Organic textured foreground earth terrain
      const soil = new THREE.Mesh(
        new THREE.PlaneGeometry(58, 26),
        mat('#8D6242', { roughness: 0.94, surface: 'soil', flatShading: isFacetedWorld })
      );
      soil.rotation.x = -Math.PI / 2;
      soil.position.set(0, 0, 2.5);
      soil.receiveShadow = true;
      envGroup.add(soil);

      // Gently undulating sunlit green meadow hills in midground
      const meadowGeo = new THREE.PlaneGeometry(78, 34, 28, 16);
      const posAttr = meadowGeo.attributes.position;
      for (let v = 0; v < posAttr.count; v++) {
        const vx = posAttr.getX(v);
        const vy = posAttr.getY(v);
        const hill =
          Math.max(0, (vy + 14) / 28) *
          (Math.sin(vx * 0.16) * 0.75 + Math.cos(vx * 0.31 + vy * 0.12) * 0.45 + 0.55);
        posAttr.setZ(v, hill);
      }
      meadowGeo.computeVertexNormals();
      const meadow = new THREE.Mesh(
        meadowGeo,
        mat('#4D8441', { roughness: 0.88, surface: 'grass', flatShading: isFacetedWorld })
      );
      meadow.rotation.x = -Math.PI / 2;
      meadow.position.set(0, 0.02, -16);
      meadow.receiveShadow = true;
      envGroup.add(meadow);

      // Distant atmospheric layered mountain range (sculpted multi-peak ridges, not 5-sided cones)
      const mountainColors = ['#4B6E8E', '#5A7D9C', '#3F607E'];
      const mountainSpecs: Array<[number, number, number, number]> = [
        [-12, -25, 10.5, 5.4],
        [-3.5, -28, 12.2, 6.8],
        [4.8, -26, 11.0, 5.9],
        [13, -24, 9.8, 5.0],
      ];
      mountainSpecs.forEach(([x, z, r, h], idx) => {
        const mtnGeo = new THREE.ConeGeometry(r, h, isFacetedWorld ? 6 : 22, 4);
        const mp = mtnGeo.attributes.position;
        for (let k = 0; k < mp.count; k++) {
          const py = mp.getY(k);
          if (py > -h * 0.45 && py < h * 0.45) {
            const ang = Math.atan2(mp.getZ(k), mp.getX(k));
            const ridge = 1 + Math.sin(ang * 3 + idx * 1.4) * 0.18 + Math.cos(ang * 5) * 0.08;
            mp.setX(k, mp.getX(k) * ridge);
            mp.setZ(k, mp.getZ(k) * ridge);
          }
        }
        mtnGeo.computeVertexNormals();
        const mtn = new THREE.Mesh(
          mtnGeo,
          mat(mountainColors[idx % mountainColors.length], {
            roughness: 0.9,
            surface: 'stone',
            flatShading: isFacetedWorld,
          })
        );
        mtn.position.set(x, h / 2 - 0.3, z);
        mtn.rotation.y = idx * 0.7;
        envGroup.add(mtn);
      });

      // Background natural trees framing left & right
      const treeSpots: Array<[number, number, number, string]> = [
        [-3.8, -8.0, 1.5, '#3E7A38'],
        [3.1, -9.4, 1.35, '#4A893E'],
        [-6.9, -11.8, 1.8, '#356E32'],
        [6.6, -10.8, 1.65, '#427F38'],
        [0.4, -14.0, 1.45, '#3A7435'],
      ];
      const animatedTrees: Array<{ group: THREE.Group; phase: number }> = [];
      treeSpots.forEach(([x, z, s, col], idx) => {
        const tree = createTree(s, col);
        tree.position.set(x, 0, z);
        envGroup.add(tree);
        animatedTrees.push({ group: tree, phase: idx * 1.3 });
      });

      // Soft volumetric drifting clouds
      const clouds: Array<{ group: THREE.Group; baseX: number; speed: number; baseY: number }> = [];
      const cloudSpecs: Array<[number, number, number, number, number]> = [
        [-6.5, 7.8, -16, 1.25, 0.42],
        [3.2, 9.0, -19, 1.5, 0.34],
        [9.5, 7.2, -15, 1.05, 0.48],
      ];
      cloudSpecs.forEach(([cx, cy, cz, sc, sp]) => {
        const cg = new THREE.Group();
        const puffOffsets: Array<[number, number, number, number]> = [
          [0, 0, 0, 1.0],
          [0.9, -0.1, 0.1, 0.78],
          [-0.85, -0.14, -0.05, 0.74],
          [0.25, 0.42, -0.1, 0.68],
          [-0.35, 0.32, 0.12, 0.56],
        ];
        puffOffsets.forEach(([px, py, pz, r]) => {
          const puff = new THREE.Mesh(
            isFacetedWorld ? new THREE.IcosahedronGeometry(r, 1) : new THREE.SphereGeometry(r, 16, 12),
            mat('#FAFBFD', {
              roughness: 0.95,
              emissive: '#F1F5F9',
              emissiveIntensity: 0.14,
              flatShading: isFacetedWorld,
            })
          );
          puff.scale.set(1.18, 0.78, 0.95);
          puff.position.set(px, py, pz);
          cg.add(puff);
        });
        cg.position.set(cx, cy, cz);
        cg.scale.setScalar(sc);
        envGroup.add(cg);
        clouds.push({ group: cg, baseX: cx, speed: sp, baseY: cy });
      });

      // Natural organic grass tufts across foreground soil
      const bladeCount = 60;
      const bladeGeo = new THREE.ConeGeometry(0.055, 0.78, 6);
      bladeGeo.translate(0, 0.39, 0);
      const bladeMat = mat('#477C3A', { roughness: 0.76, surface: 'foliage', flatShading: isFacetedWorld });
      const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
      for (let i = 0; i < bladeCount; i++) {
        const gx = (deterministicRand(i * 7 + 1) - 0.5) * 11.5;
        const gz = (deterministicRand(i * 7 + 2) - 0.5) * 9.5 - 1.2;
        if (Math.hypot(gx, gz) < 1.1) continue;
        _dummy.position.set(gx, 0, gz);
        _dummy.rotation.set(
          (deterministicRand(i * 7 + 3) - 0.5) * 0.28,
          deterministicRand(i * 7 + 4) * Math.PI,
          (deterministicRand(i * 7 + 5) - 0.5) * 0.28
        );
        _dummy.scale.set(1, 0.52 + deterministicRand(i * 7 + 6) * 0.92, 1);
        _dummy.updateMatrix();
        blades.setMatrixAt(i, _dummy.matrix);
        _color.set('#477C3A').offsetHSL((deterministicRand(i * 5) - 0.5) * 0.04, 0, (deterministicRand(i * 13) - 0.5) * 0.1);
        blades.setColorAt(i, _color);
      }
      blades.instanceMatrix.needsUpdate = true;
      if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
      blades.computeBoundingSphere();
      envGroup.add(blades);

      // Textured rounded river pebbles on soil
      const rockCount = 24;
      const rockGeo = isFacetedWorld ? new THREE.DodecahedronGeometry(0.18, 0) : new THREE.IcosahedronGeometry(0.17, 2);
      const rockMat = mat('#7E8288', { roughness: 0.9, surface: 'stone', flatShading: isFacetedWorld });
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
      for (let i = 0; i < rockCount; i++) {
        const rx = (deterministicRand(i * 17 + 1) - 0.5) * 10;
        const rz = (deterministicRand(i * 17 + 2) - 0.5) * 8.5 - 0.5;
        _dummy.position.set(rx, 0.07, rz);
        _dummy.rotation.set(i, i * 0.6, 0);
        const sc = 0.65 + deterministicRand(i * 17 + 3) * 0.95;
        _dummy.scale.set(sc * 1.2, sc * 0.58, sc);
        _dummy.updateMatrix();
        rocks.setMatrixAt(i, _dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
      rocks.computeBoundingSphere();
      envGroup.add(rocks);

      envGroup.userData.animateWorld = (t: number) => {
        animatedTrees.forEach((tr) => {
          tr.group.rotation.z = Math.sin(t * 1.45 + tr.phase) * 0.038;
          tr.group.rotation.x = Math.cos(t * 1.05 + tr.phase) * 0.02;
        });
        clouds.forEach((c, idx) => {
          const span = 26;
          c.group.position.x = ((c.baseX + t * c.speed + span / 2) % span) - span / 2;
          c.group.position.y = c.baseY + Math.sin(t * 0.9 + idx) * 0.16;
        });
        blades.rotation.z = Math.sin(t * 2.2) * 0.025;
      };
    } else if (preset === 'lowpoly-city') {
      scene.background = new THREE.Color('#CFE0F2');
      scene.fog = new THREE.Fog('#CFE0F2', 20, 52);
      if (artStyle === 'realistic') {
        envGroup.add(createSkyDomeMesh('#2B5E9E', '#74A9DC', '#E6EFF8', 'rgba(255,248,225,0.85)'));
      }

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(64, 64),
        mat('#555E6B', { roughness: 0.92, surface: 'asphalt', flatShading: isFacetedWorld })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      envGroup.add(ground);

      const plaza = new THREE.Mesh(
        new THREE.CylinderGeometry(4.6, 4.9, 0.14, 32),
        mat('#C8CED6', { roughness: 0.84, surface: 'stone', flatShading: isFacetedWorld })
      );
      plinthOffset(plaza, 0.07);
      envGroup.add(plaza);

      // Textured asphalt avenue + crisp dashed center lane markings
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(46, 2.5),
        mat('#2D333D', { roughness: 0.9, surface: 'asphalt', flatShading: isFacetedWorld })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.03, -5.0);
      envGroup.add(road);

      for (let d = -18; d <= 18; d += 2.6) {
        const dash = new THREE.Mesh(
          new THREE.PlaneGeometry(1.1, 0.1),
          mat('#E5E7EB', { roughness: 0.7 })
        );
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(d, 0.04, -5.0);
        envGroup.add(dash);
      }

      // Sculpted moving background cars (using real rigged car model!)
      const carA = createActor('car', '#B83A28', '#1E293B');
      carA.scale.setScalar(0.55);
      const carB = createActor('car', '#2B6CA3', '#1E293B');
      carB.scale.setScalar(0.55);
      carB.rotation.y = Math.PI;
      envGroup.add(carA, carB);

      const bSpecs: Array<[number, number, number, number, string, string]> = [
        [-4.9, -8.4, 2.0, 5.2, '#D7DCE3', '#3A6B98'],
        [-2.2, -10.4, 2.2, 6.8, '#C8D0DA', '#4B7AA6'],
        [2.4, -9.8, 2.1, 5.8, '#DFD9CE', '#A66F38'],
        [5.3, -8.0, 1.9, 4.6, '#CFD6DE', '#38766A'],
      ];
      bSpecs.forEach(([x, z, w, h, col, acc]) => {
        const b = createBuilding(w, h, w, col, acc);
        b.position.set(x, 0, z);
        envGroup.add(b);
      });

      const tL = createTree(0.95, '#3C7A40');
      tL.position.set(-3.5, 0, -3.2);
      const tR = createTree(0.9, '#356E38');
      tR.position.set(3.6, 0, -3.5);
      envGroup.add(tL, tR);

      const cityCloud = new THREE.Group();
      [
        [0, 0, 0, 1.0],
        [0.85, -0.1, 0, 0.72],
        [-0.8, -0.12, 0, 0.68],
      ].forEach(([px, py, pz, r]) => {
        const p = new THREE.Mesh(
          isFacetedWorld ? new THREE.IcosahedronGeometry(r, 1) : new THREE.SphereGeometry(r, 16, 12),
          mat('#FAFBFD', { roughness: 0.94, flatShading: isFacetedWorld })
        );
        p.scale.set(1.2, 0.78, 0.95);
        p.position.set(px, py, pz);
        cityCloud.add(p);
      });
      cityCloud.position.set(-5, 8.2, -16);
      envGroup.add(cityCloud);

      envGroup.userData.animateWorld = (t: number) => {
        carA.position.set(((t * 3.4 + 12) % 24) - 12, 0.04, -4.45);
        carB.position.set(12 - ((t * 2.8 + 6) % 24), 0.04, -5.55);
        if (carA.userData.animate) carA.userData.animate(t, 'drive');
        if (carB.userData.animate) carB.userData.animate(t, 'drive');
        tL.rotation.z = Math.sin(t * 1.6) * 0.035;
        tR.rotation.z = Math.cos(t * 1.45) * 0.035;
        cityCloud.position.x = ((t * 0.45 + 10) % 22) - 11;
      };
    } else if (preset === 'cosmos') {
      scene.background = new THREE.Color('#070B18');
      scene.fog = new THREE.FogExp2('#070B18', 0.022);
      envGroup.add(createSkyDomeMesh('#030612', '#0A132A', '#152344'));

      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(3.4, 3.8, 0.24, 32),
        mat('#253042', { roughness: 0.35, metalness: 0.78, surface: 'metal', flatShading: isFacetedWorld })
      );
      platform.position.y = -0.12;
      platform.receiveShadow = true;
      envGroup.add(platform);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(3.55, 0.05, 10, 48),
        mat('#38BDF8', { emissive: '#38BDF8', emissiveIntensity: 0.75, roughness: 0.2 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.02;
      envGroup.add(rim);

      // Smooth distant ringed gas planet
      const bgPlanet = new THREE.Group();
      const pBody = new THREE.Mesh(
        isFacetedWorld ? new THREE.IcosahedronGeometry(1.15, 1) : new THREE.SphereGeometry(1.18, 28, 20),
        mat('#6D5299', { roughness: 0.65, surface: 'stone', flatShading: isFacetedWorld })
      );
      const pRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.85, 0.12, 10, 40),
        mat('#C89B54', { roughness: 0.55, emissive: '#B47B2B', emissiveIntensity: 0.22 })
      );
      pRing.scale.set(1, 1, 0.16);
      pRing.rotation.x = Math.PI * 0.38;
      bgPlanet.add(pBody, pRing);
      bgPlanet.position.set(-5.2, 6.4, -14);
      envGroup.add(bgPlanet);

      // Distant starfield via InstancedMesh
      const starCount = 100;
      const starGeo = new THREE.SphereGeometry(0.065, 8, 8);
      const starMat = mat('#FFFFFF', { emissive: '#E0F2FE', emissiveIntensity: 0.95, roughness: 0.2 });
      const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
      for (let i = 0; i < starCount; i++) {
        _dummy.position.set(
          (deterministicRand(i * 19 + 1) - 0.5) * 34,
          deterministicRand(i * 19 + 2) * 16 - 2,
          -8 - deterministicRand(i * 19 + 3) * 18
        );
        _dummy.scale.setScalar(0.5 + deterministicRand(i * 19 + 4) * 1.2);
        _dummy.updateMatrix();
        stars.setMatrixAt(i, _dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
      stars.computeBoundingSphere();
      envGroup.add(stars);

      envGroup.userData.animateWorld = (t: number) => {
        bgPlanet.rotation.y = t * 0.32;
        bgPlanet.position.y = 6.4 + Math.sin(t * 0.8) * 0.28;
        stars.rotation.y = Math.sin(t * 0.08) * 0.08;
        rim.rotation.z = t * 0.4;
      };
    } else {
      // clean-studio: photography cyclorama dome + warm architectural stone floor + satin pedestal
      scene.background = new THREE.Color('#E3E8EF');
      scene.fog = new THREE.Fog('#E3E8EF', 18, 48);
      if (artStyle === 'realistic') {
        envGroup.add(createSkyDomeMesh('#BAC6D6', '#DCE3EC', '#F4F6F9', 'rgba(255,252,245,0.6)'));
      }

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(62, 62),
        mat('#D5DCE4', { roughness: 0.86, surface: 'stone', flatShading: isFacetedWorld })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      envGroup.add(floor);

      const stage = new THREE.Mesh(
        new THREE.CylinderGeometry(3.6, 3.85, 0.26, 40),
        mat('#F3F4F6', { roughness: 0.24, metalness: 0.04, surface: 'ceramic', flatShading: isFacetedWorld })
      );
      stage.position.y = 0.13;
      stage.receiveShadow = true;
      envGroup.add(stage);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.72, 0.04, 10, 48),
        mat('#C89B4B', { roughness: 0.25, metalness: 0.82, surface: 'metal' })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.26;
      envGroup.add(ring);

      envGroup.userData.animateWorld = (t: number) => {
        ring.rotation.z = t * 0.18;
      };
    }

    worldContainer.add(envGroup);
    return envGroup;
  };

  const applyPopIn: Kit3D['applyPopIn'] = (obj, progress, baseScale = 1, baseY = 0) => {
    const p = clamp(progress, 0, 1);
    if (p <= 0.01) {
      obj.visible = false;
      obj.scale.setScalar(0.001);
      return;
    }
    obj.visible = true;
    const puffyBoost = getArtStyle() === 'puffy-cute' ? 1.24 : 1.0;
    const s = easeOutElastic(p) * baseScale;
    const squash = p < 0.72 ? 1 + (1 - p) * 0.24 * puffyBoost : 1;
    obj.scale.set(
      Math.max(0.001, s * squash),
      Math.max(0.001, s / squash),
      Math.max(0.001, s * squash)
    );
    const hop = Math.sin(Math.min(1, p * 1.35) * Math.PI) * 0.34 * puffyBoost;
    obj.position.y = baseY + hop;
  };

  const applyAliveFloat: Kit3D['applyAliveFloat'] = (obj, t, opts = {}) => {
    const baseY = opts.baseY ?? obj.position.y;
    const ampY = opts.ampY ?? 0.12;
    const tilt = opts.tilt ?? 0.06;
    const speed = opts.speed ?? 2.2;
    const phase = opts.phase ?? 0;
    obj.position.y = baseY + Math.sin(t * speed + phase) * ampY;
    obj.rotation.z = Math.sin(t * speed * 0.7 + phase) * tilt;
    obj.rotation.x = Math.cos(t * speed * 0.55 + phase) * tilt * 0.65;
  };

  const animateCamera: Kit3D['animateCamera'] = (
    camera,
    keyframes,
    t,
    motionMode = 'dynamic'
  ) => {
    if (!keyframes || keyframes.length === 0) return;
    const sorted = [...keyframes].sort((a, b) => a.t - b.t);
    let a = sorted[0];
    let b = sorted[sorted.length - 1];
    for (let i = 0; i < sorted.length - 1; i++) {
      if (t >= sorted[i].t && t <= sorted[i + 1].t) {
        a = sorted[i];
        b = sorted[i + 1];
        break;
      }
    }
    if (t <= sorted[0].t) {
      a = sorted[0];
      b = sorted[0];
    } else if (t >= sorted[sorted.length - 1].t) {
      a = sorted[sorted.length - 1];
      b = sorted[sorted.length - 1];
    }

    const isIso = getArtStyle() === 'isometric-diorama';

    if (motionMode === 'static') {
      const first = sorted[0];
      if (isIso) {
        camera.position.set(9.8, 9.2, 9.8);
        camera.lookAt(first.lookAt[0], first.lookAt[1] * 0.85, first.lookAt[2]);
        if (Math.abs(camera.fov - 26) > 0.1) {
          camera.fov = 26;
          camera.updateProjectionMatrix();
        }
      } else {
        camera.position.set(first.pos[0], first.pos[1], first.pos[2]);
        camera.lookAt(first.lookAt[0], first.lookAt[1], first.lookAt[2]);
      }
      return;
    }

    const span = Math.max(0.001, b.t - a.t);
    const rawK = a === b ? 0 : clamp((t - a.t) / span, 0, 1);
    const k = b.cut ? (rawK < 0.96 ? 0 : 1) : easeInOutCubic(rawK);

    const amp = motionMode === 'gentle' ? 0.4 : 1.0;

    if (isIso) {
      // Crisp miniature telephoto isometric 3/4 framing with gentle turntable orbit
      const baseAngle = Math.PI * 0.25 + Math.sin(t * 0.28) * 0.28 * amp;
      const dist = 14.5 + Math.sin(t * 0.42) * 1.1 * amp;
      const targetLookY = lerp(a.lookAt[1], b.lookAt[1], k) * 0.78;
      _vecA.set(Math.sin(baseAngle) * dist, 9.4 + Math.cos(t * 0.35) * 0.65 * amp, Math.cos(baseAngle) * dist);
      _vecB.set(
        lerp(a.lookAt[0], b.lookAt[0], k) * 0.45,
        Math.max(1.2, targetLookY),
        lerp(a.lookAt[2], b.lookAt[2], k) * 0.45
      );
      camera.position.copy(_vecA);
      camera.lookAt(_vecB);
      if (Math.abs(camera.fov - 26) > 0.1) {
        camera.fov = 26;
        camera.updateProjectionMatrix();
      }
      return;
    }

    // Organic handheld breathing + subtle orbital push so camera never feels dead
    const swayX = (Math.sin(t * 0.95) * 0.22 + Math.sin(t * 2.1) * 0.05) * amp;
    const swayY = (Math.cos(t * 0.72) * 0.11 + Math.sin(t * 1.7) * 0.03) * amp;
    const swayZ = Math.sin(t * 0.55) * 0.14 * amp;

    _vecA.set(
      lerp(a.pos[0], b.pos[0], k) + swayX,
      lerp(a.pos[1], b.pos[1], k) + swayY,
      lerp(a.pos[2], b.pos[2], k) + swayZ
    );
    _vecB.set(
      lerp(a.lookAt[0], b.lookAt[0], k),
      lerp(a.lookAt[1], b.lookAt[1], k),
      lerp(a.lookAt[2], b.lookAt[2], k)
    );
    camera.position.copy(_vecA);
    camera.lookAt(_vecB);

    const velX = (b.pos[0] - a.pos[0]) / Math.max(0.5, span);
    const targetRoll = (b.roll ?? 0) + clamp(-velX * 0.012 * amp, -0.055, 0.055);
    camera.rotation.z += targetRoll;

    const nextFov = a.fov || b.fov ? lerp(a.fov ?? 46, b.fov ?? 46, k) : 46;
    if (Math.abs(camera.fov - nextFov) > 0.05) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  };

  return {
    get artStyle() {
      return getArtStyle();
    },
    setWorld,
    mat,
    createTree,
    createSproutPlant,
    createBuilding,
    createDevice,
    createBarGroup,
    createCharacter,
    createActor,
    createProp,
    createLathe,
    createExtrude,
    createTube,
    createBeatStages: createBeatStagesFn,
    activateStage: activateStageFn,
    createContactShadow,
    createRuler3D,
    createArrow3D,
    createHighlightZone,
    createParticles,
    animateCamera,
    applyPopIn,
    applyAliveFloat,
  };
}

function plinthOffset(mesh: THREE.Mesh, y: number) {
  mesh.position.y = y;
  mesh.receiveShadow = true;
}

// =========================================================================
// 2D HUD COMPOSITOR OVERLAYS (STEP BADGE, CRISP RULER, SHORTS SUBTITLE)
// =========================================================================

function drawStepBadgeHud(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  stepIndex: number,
  totalSteps: number,
  language: 'id' | 'en'
) {
  const minDim = Math.min(W, H);
  const padX = Math.round(W * 0.048);
  const padY = Math.round(H * 0.042);
  const badgeH = Math.round(minDim * 0.072);
  const circleR = Math.round(badgeH * 0.36);
  const fontSize = Math.round(minDim * 0.031);

  const label = language === 'en' ? `STEP ${stepIndex}/${totalSteps}` : `LANGKAH ${stepIndex}/${totalSteps}`;

  ctx.save();
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
  const textW = ctx.measureText(label).width;
  const badgeW = Math.round(circleR * 2 + textW + badgeH * 0.85);

  // Drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  // Dark pill container with yellow border (matches reference top-left badge)
  ctx.fillStyle = '#1B202B';
  drawRoundedRectPath(ctx, padX, padY, badgeW, badgeH, badgeH / 2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = Math.max(2.5, Math.round(minDim * 0.005));
  ctx.strokeStyle = '#FACC15';
  drawRoundedRectPath(ctx, padX, padY, badgeW, badgeH, badgeH / 2);
  ctx.stroke();

  // Yellow numbered circle
  const cx = padX + Math.round(badgeH * 0.52);
  const cy = padY + Math.round(badgeH / 2);
  ctx.beginPath();
  ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
  ctx.fillStyle = '#FACC15';
  ctx.fill();

  ctx.fillStyle = '#11131A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(fontSize * 0.95)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(String(stepIndex), cx, cy + 1);

  // Bold uppercase LANGKAH X/Y text
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(label, cx + circleR + Math.round(badgeH * 0.24), cy + 1);

  ctx.restore();
}

function drawShortsBoldSubtitle(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  caption: string,
  localProgress: number
) {
  const words = String(caption || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return;

  // Chunk into snappy 3-5 word viral Shorts phrases synced to beat progress
  const chunkSize = words.length <= 5 ? words.length : 4;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' ').toUpperCase());
  }
  const chunkIdx = Math.min(chunks.length - 1, Math.floor(clamp(localProgress, 0, 0.999) * chunks.length));
  const phrase = chunks[chunkIdx];

  const minDim = Math.min(W, H);
  const fontSize = Math.round(minDim * 0.068);
  const maxWidth = W * 0.84;

  ctx.save();
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", "Bricolage Grotesque", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // Wrap into at most 2 crisp lines
  const pWords = phrase.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of pWords) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeight = Math.round(fontSize * 1.16);
  const centerY = Math.round(H * 0.77);
  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

  // Pop-in micro-scale per chunk
  const chunkProg = (clamp(localProgress, 0, 0.999) * chunks.length) % 1;
  const pop = 0.92 + easeOutBack(clamp(chunkProg / 0.18, 0, 1)) * 0.08;

  ctx.translate(W / 2, centerY);
  ctx.scale(pop, pop);
  ctx.translate(-W / 2, -centerY);

  lines.forEach((line, i) => {
    const y = startY + i * lineHeight;
    // Soft outer shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    // Thick black outline
    ctx.lineWidth = Math.max(8, Math.round(fontSize * 0.24));
    ctx.strokeStyle = '#0B0D12';
    ctx.strokeText(line, W / 2, y);

    // Pure white crisp fill
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(line, W / 2, y);
  });

  ctx.restore();
}

function drawEditorialCaptionBar(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  text: string,
  accent: string
) {
  if (!text) return;
  const padX = Math.round(W * 0.065);
  const padY = Math.round(H * 0.055);
  const boxW = W - padX * 2 - 14;
  const fs = Math.round(Math.min(W, H) * 0.032);
  ctx.save();
  ctx.font = `600 ${fs}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'top';
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > boxW - 36 && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= 2) break;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  const lh = Math.round(fs * 1.35);
  const boxH = lines.length * lh + 26;
  const boxY = H - padY - boxH;
  ctx.fillStyle = 'rgba(9, 10, 14, 0.84)';
  ctx.strokeStyle = `${accent}66`;
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, padX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F5F7FA';
  lines.forEach((l, idx) => ctx.fillText(l, padX + 18, boxY + 13 + idx * lh));
  ctx.restore();
}

// =========================================================================
// BUILT-IN DEFAULT / FALLBACK 3D SCENE DIRECTOR
// =========================================================================

function buildFallback3DScene(
  project: VideoProjectConfig,
  root: THREE.Group,
  kit3d: Kit3D
): Update3DFn {
  const worldPreset = resolveAutoWorldPreset(project);
  kit3d.setWorld(worldPreset);

  const palette = resolveProjectPalette(project);
  void palette;
  const motionMode = project.scene3dConfig?.cameraMotion ?? 'dynamic';
  const text = `${project.title} ${project.sourcePrompt}`.toLowerCase();

  // Build 4 genuinely distinct 3D stages so multi-beat videos NEVER show just 1 static object
  const stageCount = Math.max(4, Math.min(8, project.beats.length || 4));
  const stages = kit3d.createBeatStages(stageCount);
  const animTargets: Array<Array<{ obj: THREE.Group; role: string }>> = stages.map(() => []);

  const isCosmos = worldPreset === 'cosmos';
  const isCity = worldPreset === 'lowpoly-city';
  const isTech = worldPreset === 'clean-studio';

  for (let i = 0; i < stageCount; i++) {
    const st = stages[i];
    const slot = i % 4;

    if (isCosmos) {
      if (slot === 0) {
        const earth = kit3d.createProp('earth');
        earth.position.set(0, 1.9, 0);
        st.add(earth);
        animTargets[i].push({ obj: earth, role: 'prop' });
      } else if (slot === 1) {
        const rocket = kit3d.createDevice('rocket', '#B83A2A');
        rocket.position.set(0, 0.35, 0);
        st.add(rocket);
        animTargets[i].push({ obj: rocket, role: 'device' });
      } else if (slot === 2) {
        const solar = kit3d.createProp('solar-panel');
        solar.position.set(-0.2, 0.15, 0);
        st.add(solar);
        const robot = kit3d.createActor('robot', '#D4DBE2', '#2E79B0');
        robot.position.set(1.65, 0.15, 0.65);
        robot.rotation.y = -0.5;
        st.add(robot);
        animTargets[i].push({ obj: solar, role: 'prop' }, { obj: robot, role: 'actor-talk' });
      } else {
        const airplane = kit3d.createProp('airplane', '#EDF0F4', '#1E3C64');
        airplane.position.set(0, 2.0, 0);
        st.add(airplane);
        animTargets[i].push({ obj: airplane, role: 'prop' });
      }
    } else if (isCity) {
      if (slot === 0) {
        const house = kit3d.createProp('house', '#EFE8DC', '#9B4730');
        house.position.set(-0.35, 0.12, -0.2);
        st.add(house);
        const car = kit3d.createActor('car', '#1F3A56', '#C8D0D8');
        car.position.set(1.5, 0.12, 1.15);
        car.rotation.y = -0.6;
        st.add(car);
        animTargets[i].push({ obj: house, role: 'prop' }, { obj: car, role: 'actor-drive' });
      } else if (slot === 1) {
        const gold = kit3d.createProp('gold-bars');
        gold.position.set(0, 0.14, 0);
        st.add(gold);
        animTargets[i].push({ obj: gold, role: 'prop' });
      } else if (slot === 2) {
        const laptop = kit3d.createProp('laptop', '#BAC2CC', '#2B6CB0');
        laptop.position.set(-0.4, 0.15, 0);
        st.add(laptop);
        const coffee = kit3d.createProp('coffee-cup', '#F3EFE6');
        coffee.position.set(1.5, 0.15, 0.6);
        coffee.scale.setScalar(0.8);
        st.add(coffee);
        animTargets[i].push({ obj: laptop, role: 'prop' }, { obj: coffee, role: 'prop' });
      } else {
        const bars = kit3d.createBarGroup([45, 74, 105, 138], ['#35678F', '#3E7A56', '#C6973E', '#9E4C36'], 4.0);
        bars.position.set(0.35, 0.14, 0);
        st.add(bars);
        const human = kit3d.createActor('human', '#344E63', '#E6E0D4');
        human.position.set(-1.95, 0.14, 0.85);
        human.rotation.y = 0.45;
        st.add(human);
        animTargets[i].push({ obj: bars, role: 'bars' }, { obj: human, role: 'actor-celebrate' });
      }
    } else if (isTech) {
      if (slot === 0) {
        const kind = /(jantung|darah|sehat|medis)/i.test(text)
          ? 'lab-flask'
          : /(buku|belajar|edukasi)/i.test(text)
          ? 'books'
          : 'laptop';
        const prop = kit3d.createProp(
          kind,
          kind === 'books' ? '#6E242B' : '#BAC2CC',
          kind === 'books' ? '#234938' : '#2A8C68'
        );
        prop.position.set(0, 0.2, 0);
        st.add(prop);
        animTargets[i].push({ obj: prop, role: 'prop' });
      } else if (slot === 1) {
        const devKind = /(baterai|battery)/i.test(text)
          ? 'battery'
          : /(jantung|darah|sehat)/i.test(text)
          ? 'heart'
          : /(kimia|molekul|atom)/i.test(text)
          ? 'molecule'
          : 'chip';
        const device = kit3d.createDevice(devKind, '#2B7BA0');
        device.position.set(0, 0.25, 0);
        st.add(device);
        animTargets[i].push({ obj: device, role: 'device' });
      } else if (slot === 2) {
        const robot = kit3d.createActor('robot', '#D4DBE2', '#2E79B0');
        robot.position.set(-0.95, 0.2, 0.35);
        robot.rotation.y = 0.35;
        st.add(robot);
        const phone = kit3d.createDevice('phone', '#2B6CB0');
        phone.position.set(1.1, 0.35, -0.2);
        st.add(phone);
        animTargets[i].push({ obj: robot, role: 'actor-talk' }, { obj: phone, role: 'device' });
      } else {
        const lab = kit3d.createProp('lab-flask', '#DCECF7', '#2A8C68');
        lab.position.set(-0.6, 0.2, 0.1);
        st.add(lab);
        const books = kit3d.createProp('books', '#6E242B', '#234938');
        books.position.set(1.2, 0.2, -0.15);
        st.add(books);
        animTargets[i].push({ obj: lab, role: 'prop' }, { obj: books, role: 'prop' });
      }
    } else {
      // Nature / Lifestyle / Everyday story: distinct scenes across beats with authentic natural colors
      if (slot === 0) {
        const plant = kit3d.createSproutPlant({ maxHeight: 4.8, leafPairs: 5 });
        plant.position.set(-0.1, 0, 0);
        st.add(plant);
        const cat = kit3d.createActor('cat', '#A87D54', '#EAE0D0');
        cat.position.set(1.45, 0, 0.85);
        cat.rotation.y = -0.55;
        st.add(cat);
        animTargets[i].push({ obj: plant, role: 'plant' }, { obj: cat, role: 'actor-jump' });
      } else if (slot === 1) {
        const rain = kit3d.createProp('cloud-rain');
        rain.position.set(0, 2.35, 0);
        st.add(rain);
        const treeL = kit3d.createTree(0.85, '#3A6633');
        treeL.position.set(-1.35, 0, -0.6);
        st.add(treeL);
        const treeR = kit3d.createTree(0.75, '#4A763E');
        treeR.position.set(1.45, 0, -0.4);
        st.add(treeR);
        animTargets[i].push({ obj: rain, role: 'prop' });
      } else if (slot === 2) {
        const solar = kit3d.createProp('solar-panel');
        solar.position.set(-0.55, 0.05, 0);
        st.add(solar);
        const house = kit3d.createProp('house', '#EFE8DC', '#9B4730');
        house.position.set(1.35, 0.05, -0.75);
        house.scale.setScalar(0.78);
        st.add(house);
        animTargets[i].push({ obj: solar, role: 'prop' }, { obj: house, role: 'prop' });
      } else {
        const bowl = kit3d.createProp('food-bowl', '#323A42');
        bowl.position.set(0.45, 0.08, 0.25);
        st.add(bowl);
        const human = kit3d.createActor('human', '#344E63', '#E6E0D4');
        human.position.set(-1.45, 0.08, 0.45);
        human.rotation.y = 0.5;
        st.add(human);
        animTargets[i].push({ obj: bowl, role: 'prop' }, { obj: human, role: 'actor-celebrate' });
      }
    }
  }

  const particles = kit3d.createParticles(24, '#DCE6D5', 4.6);
  root.add(particles);

  return (camera, t, totalDur, frame) => {
    const beatIdx = frame.activeBeat.beatIdx;
    const localProg = frame.activeBeat.localProgress;
    const activeStageIdx = beatIdx % stages.length;

    kit3d.activateStage(stages, activeStageIdx, frame.localFrame, frame.fps);

    for (const item of animTargets[activeStageIdx] || []) {
      const { obj, role } = item;
      if (role === 'plant' && obj.userData.setGrowth) {
        obj.userData.setGrowth(0.28 + easeOutCubic(localProg) * 0.72, t);
        obj.rotation.y = Math.sin(t * 0.65) * 0.16;
      } else if (role === 'bars' && obj.userData.setProgress) {
        obj.userData.setProgress(0.2 + easeOutCubic(localProg) * 0.8, t);
      } else if (role === 'actor-celebrate' && obj.userData.animate) {
        obj.userData.animate(t, 'celebrate');
      } else if (role === 'actor-talk' && obj.userData.animate) {
        obj.userData.animate(t, 'talk');
      } else if (role === 'actor-jump' && obj.userData.animate) {
        obj.userData.animate(t, 'jump');
      } else if (role === 'actor-drive' && obj.userData.animate) {
        obj.userData.animate(t, 'drive');
      } else if (obj.userData.animate) {
        obj.userData.animate(t, localProg);
      }
    }

    particles.userData.animate(t, worldPreset === 'cosmos' ? 'orbit' : 'rise');

    const shots: Array<{ pos: [number, number, number]; lookAt: [number, number, number]; fov: number }> = [
      { pos: [0.6, 2.7, 6.8], lookAt: [0, 1.8, 0], fov: 46 },
      { pos: [-2.4, 3.1, 5.4], lookAt: [0, 1.9, 0], fov: 42 },
      { pos: [2.5, 2.5, 5.2], lookAt: [0.1, 1.7, 0], fov: 43 },
      { pos: [-1.1, 3.6, 6.1], lookAt: [0, 1.9, 0], fov: 45 },
    ];
    const keyframes: CameraKeyframe[] = frame.beats.map((b, idx) => {
      const shot = shots[idx % shots.length];
      return {
        t: b.start,
        pos: shot.pos,
        lookAt: shot.lookAt,
        fov: shot.fov,
        cut: idx > 0,
      };
    });
    keyframes.push({
      t: totalDur,
      pos: [0.3, 2.9, 6.4],
      lookAt: [0, 1.9, 0],
      fov: 45,
    });
    kit3d.animateCamera(camera, keyframes, t, motionMode);
  };
}

// =========================================================================
// MAIN 3D LOW-POLY SCENE RUNNER (POOLED SINGLETON TO PREVENT WEBGL LEAKS)
// =========================================================================

export class LowPoly3DSceneRunner {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldContainer: THREE.Group;
  private contentRoot: THREE.Group;
  private hemiLight: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private styleResources: StyleSharedResources | null = null;
  private activeArtStyle: Scene3DArtStyle = 'realistic';
  private kit3d: Kit3D | null = null;
  private updateFn: Update3DFn | null = null;
  private envTexture: THREE.Texture | null = null;
  private isSoftwareGl: boolean;
  private contextLost = false;
  private currentKey = '';
  private width = 0;
  private height = 0;
  private lastRuntimeError: string | null = null;

  constructor() {
    this.isSoftwareGl = detectSoftwareGl();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#EEF4FA');
    this.camera = new THREE.PerspectiveCamera(46, 9 / 16, 0.1, 140);
    this.camera.position.set(0.3, 2.7, 7.2);

    this.worldContainer = new THREE.Group();
    this.contentRoot = new THREE.Group();
    this.scene.add(this.worldContainer);
    this.scene.add(this.contentRoot);

    this.initLighting();
  }

  private initLighting() {
    const hemi = new THREE.HemisphereLight(0xbbe0ff, 0x8a5a3b, 0.92);
    hemi.position.set(0, 20, 0);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight(0xfff6e0, 1.55);
    sun.position.set(8, 14, 10);
    sun.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isSoftwareGl ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 42;
    const d = 12;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    this.sunLight = sun;

    const rim = new THREE.DirectionalLight(0xc2e2ff, 0.45);
    rim.position.set(-8, 7, -10);
    this.scene.add(rim);
    this.rimLight = rim;
  }

  private applyStyleLighting(artStyle: Scene3DArtStyle) {
    if (!this.hemiLight || !this.sunLight || !this.rimLight) return;

    if (artStyle === 'realistic') {
      // Natural cinema-grade 3-point sunlit studio lighting with warm key & cool sky bounce
      this.hemiLight.color.setHex(0xb8dcff);
      this.hemiLight.groundColor.setHex(0x6e523c);
      this.hemiLight.intensity = 0.98;
      this.sunLight.color.setHex(0xfff4df);
      this.sunLight.intensity = 1.85;
      this.sunLight.position.set(9, 15, 10);
      this.rimLight.color.setHex(0xd6ebff);
      this.rimLight.intensity = 0.58;
      if (this.renderer) this.renderer.toneMappingExposure = 1.08;
    } else if (artStyle === 'claymation') {
      // Cozy warm handmade stop-motion studio lighting
      this.hemiLight.color.setHex(0xfff4e0);
      this.hemiLight.groundColor.setHex(0xa87654);
      this.hemiLight.intensity = 1.05;
      this.sunLight.color.setHex(0xffedd2);
      this.sunLight.intensity = 1.38;
      this.sunLight.position.set(7, 13, 9);
      this.rimLight.color.setHex(0xffd8b0);
      this.rimLight.intensity = 0.48;
      if (this.renderer) this.renderer.toneMappingExposure = 1.04;
    } else if (artStyle === 'cel-shaded') {
      // Crisp directional toon key light so 3-band shading reads boldly
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x64748b);
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 1.95;
      this.sunLight.position.set(9, 14, 11);
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.35;
      if (this.renderer) this.renderer.toneMappingExposure = 1.1;
    } else if (artStyle === 'puffy-cute') {
      // Soft dreamy pastel studio lighting with gentle rosy rim
      this.hemiLight.color.setHex(0xfff0fa);
      this.hemiLight.groundColor.setHex(0xc4b5fd);
      this.hemiLight.intensity = 1.12;
      this.sunLight.color.setHex(0xfff9f0);
      this.sunLight.intensity = 1.42;
      this.sunLight.position.set(6, 15, 11);
      this.rimLight.color.setHex(0xfbcfe8);
      this.rimLight.intensity = 0.65;
      if (this.renderer) this.renderer.toneMappingExposure = 1.08;
    } else if (artStyle === 'isometric-diorama') {
      // Crisp 3/4 architectural diorama lighting
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0x64748b);
      this.hemiLight.intensity = 0.96;
      this.sunLight.color.setHex(0xfffaf0);
      this.sunLight.intensity = 1.65;
      this.sunLight.position.set(11, 16, 8);
      this.rimLight.color.setHex(0xbae6fd);
      this.rimLight.intensity = 0.5;
      if (this.renderer) this.renderer.toneMappingExposure = 1.06;
    } else {
      // 'low-poly': bright vivid Shorts daylight
      this.hemiLight.color.setHex(0xbbe0ff);
      this.hemiLight.groundColor.setHex(0x8a5a3b);
      this.hemiLight.intensity = 0.92;
      this.sunLight.color.setHex(0xfff6e0);
      this.sunLight.intensity = 1.55;
      this.sunLight.position.set(8, 14, 10);
      this.rimLight.color.setHex(0xc2e2ff);
      this.rimLight.intensity = 0.45;
      if (this.renderer) this.renderer.toneMappingExposure = 1.06;
    }
  }

  private ensureRenderer(width: number, height: number): boolean {
    if (this.contextLost) return false;
    if (!this.renderer) {
      try {
        const webglCanvas = document.createElement('canvas');
        webglCanvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          this.contextLost = true;
        });
        webglCanvas.addEventListener('webglcontextrestored', () => {
          this.contextLost = false;
          this.currentKey = '';
        });

        this.renderer = new THREE.WebGLRenderer({
          canvas: webglCanvas,
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;
        this.renderer.shadowMap.enabled = !this.isSoftwareGl;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environment = this.envTexture;
        pmrem.dispose();

        const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this.styleResources = createStyleSharedResources(maxAniso);
        this.styleResources.clayBumpMap.anisotropy = maxAniso;
        this.styleResources.contactShadowMap.anisotropy = maxAniso;

        this.kit3d = createKit3D(
          this.scene,
          this.worldContainer,
          this.contentRoot,
          this.renderer,
          this.isSoftwareGl,
          this.styleResources,
          () => this.activeArtStyle
        );
      } catch (err) {
        this.lastRuntimeError = err instanceof Error ? err.message : 'WebGL tidak tersedia.';
        return false;
      }
    }

    // Crisp supersampled pixel ratio on GPU (always verify actual backing buffer size so it can NEVER stay at 300x150)
    const pixelArea = Math.max(1, width * height);
    const maxBufferPixels = 4_500_000;
    const safeCap = Math.sqrt(maxBufferPixels / pixelArea);
    const screenDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1.25 : 1.25;
    const desiredDpr = this.isSoftwareGl
      ? 1
      : Math.max(1, Math.min(Math.max(screenDpr, 1.25), 1.5, safeCap));
    const expectedBufW = Math.floor(width * desiredDpr);
    const expectedBufH = Math.floor(height * desiredDpr);

    if (
      this.width !== width ||
      this.height !== height ||
      Math.abs(this.renderer.domElement.width - expectedBufW) > 1 ||
      Math.abs(this.renderer.domElement.height - expectedBufH) > 1 ||
      Math.abs(this.renderer.getPixelRatio() - desiredDpr) > 0.05
    ) {
      this.width = width;
      this.height = height;
      this.renderer.setPixelRatio(desiredDpr);
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / Math.max(1, height);
      this.camera.updateProjectionMatrix();
    }
    return true;
  }

  private rebuildSceneIfNeeded(project: VideoProjectConfig, initialFrame: Frame3DHelpers) {
    if (!this.kit3d || !this.styleResources) return;
    const cfg: Scene3DConfig = {
      ...DEFAULT_SCENE_3D_CONFIG,
      ...(project.scene3dConfig ?? {}),
    };
    const artStyle: Scene3DArtStyle = cfg.artStyle ?? 'low-poly';
    const nextKey = JSON.stringify({
      script: project.renderScript || '',
      world: cfg.worldPreset,
      artStyle,
      aids: cfg.showVisualAids,
      cam: cfg.cameraMotion,
      title: project.title,
      palette: initialFrame.palette,
    });
    if (nextKey === this.currentKey && this.updateFn) return;
    this.currentKey = nextKey;
    this.activeArtStyle = artStyle;
    this.lastRuntimeError = null;
    this.applyStyleLighting(artStyle);

    while (this.contentRoot.children.length > 0) {
      const child = this.contentRoot.children[0];
      disposeObject3D(child);
      this.contentRoot.remove(child);
    }

    if (project.renderScript && project.renderScript.trim().length > 20) {
      try {
        const factory = new Function(
          'THREE',
          'root',
          'kit3d',
          'helpers',
          project.renderScript
        ) as (
          three: typeof THREE,
          root: THREE.Group,
          kit: Kit3D,
          helpers: Frame3DHelpers
        ) => unknown;

        if (cfg.worldPreset && cfg.worldPreset !== 'auto') {
          this.kit3d.setWorld(cfg.worldPreset);
        }

        const maybeUpdate = factory(THREE, this.contentRoot, this.kit3d, initialFrame);
        if (cfg.worldPreset && cfg.worldPreset !== 'auto') {
          this.kit3d.setWorld(cfg.worldPreset);
        }

        if (typeof maybeUpdate === 'function') {
          applyStylePostPass(this.contentRoot, artStyle, this.styleResources);
          this.updateFn = maybeUpdate as Update3DFn;
          return;
        }
      } catch (err) {
        this.lastRuntimeError =
          err instanceof Error ? err.message : 'Kesalahan saat membangun adegan 3D.';
        console.warn('[LowPoly3D] Script setup fallback:', this.lastRuntimeError);
      }
    }

    // Guaranteed rich procedural 3D fallback
    this.updateFn = buildFallback3DScene(project, this.contentRoot, this.kit3d);
    applyStylePostPass(this.contentRoot, artStyle, this.styleResources);
  }

  public getLastError(): string | null {
    return this.lastRuntimeError;
  }

  public renderFrame(
    destCtx: CanvasRenderingContext2D,
    project: VideoProjectConfig,
    timeSec: number,
    width: number,
    height: number
  ) {
    const totalDur = Math.max(0.1, getTotalDuration(project.beats));
    const safeT = clamp(timeSec, 0, totalDur);
    const palette = resolveProjectPalette(project);
    const scene3dConfig: Scene3DConfig = {
      ...DEFAULT_SCENE_3D_CONFIG,
      ...(project.scene3dConfig ?? {}),
    };
    const artStyle: Scene3DArtStyle = scene3dConfig.artStyle ?? 'low-poly';
    const fps = project.fps || 30;

    // Authentic subtle stop-motion 15fps stepping for Claymation charm!
    const animT = artStyle === 'claymation' ? Math.floor(safeT * 15) / 15 : safeT;
    const frameNum = Math.round(animT * fps);

    let acc = 0;
    const timelineBeats = project.beats.map((b) => {
      const start = acc;
      const end = acc + Math.max(1.5, b.durationSec);
      acc = end;
      return {
        index: b.index,
        headline: b.headline,
        caption: b.caption,
        callout: b.callout,
        start,
        end,
        durationSec: Math.max(1.5, b.durationSec),
      };
    });

    let beatIdx = 0;
    for (let i = 0; i < timelineBeats.length; i++) {
      if (safeT < timelineBeats[i].end || i === timelineBeats.length - 1) {
        beatIdx = i;
        break;
      }
    }
    const active = timelineBeats[beatIdx] || timelineBeats[0];
    const localTime = clamp(animT - active.start, 0, active.durationSec);
    const localFrame = Math.round(localTime * fps);
    const localProgress = localTime / Math.max(0.001, active.durationSec);

    const frameHelpers: Frame3DHelpers = {
      fps,
      frame: frameNum,
      localFrame,
      artStyle,
      palette,
      beats: timelineBeats,
      activeBeat: {
        beat: active,
        beatIdx,
        localTime,
        localFrame,
        localProgress,
      },
      scene3dConfig: {
        ...scene3dConfig,
        showVisualAids: false,
      },
      clamp,
      lerp,
      seg,
      easeOutCubic,
      easeOutQuart,
      easeInOutCubic,
      easeOutBack,
      easeOutElastic,
      interpolate,
      spring: remotionSpring,
      sequence,
      Easing,
      SPRING_PRESETS,
      bounce,
      rand: deterministicRand,
      setHudRuler: () => {
        // Measuring rulers are globally disabled so videos stay clean and uncluttered
      },
    };

    const ready = this.ensureRenderer(width, height);
    if (ready && this.renderer && this.kit3d) {
      this.rebuildSceneIfNeeded(project, frameHelpers);
      try {
        this.worldContainer.children.forEach((env) => {
          if (typeof env.userData?.animateWorld === 'function') {
            env.userData.animateWorld(animT);
          }
        });
        if (this.updateFn) {
          this.updateFn(this.camera, animT, totalDur, frameHelpers);
        }
        this.contentRoot.traverse((child) => {
          if (child.userData?._isVisualAid) {
            child.visible = false;
          }
        });
        this.renderer.render(this.scene, this.camera);
        destCtx.save();
        destCtx.imageSmoothingEnabled = true;
        destCtx.imageSmoothingQuality = 'high';
        destCtx.drawImage(this.renderer.domElement, 0, 0, width, height);
        destCtx.restore();
      } catch (err) {
        this.lastRuntimeError =
          err instanceof Error ? err.message : 'Kesalahan render frame 3D.';
        this.updateFn = buildFallback3DScene(project, this.contentRoot, this.kit3d);
        if (this.styleResources) {
          applyStylePostPass(this.contentRoot, artStyle, this.styleResources);
        }
        this.updateFn(this.camera, animT, totalDur, frameHelpers);
        this.renderer.render(this.scene, this.camera);
        destCtx.save();
        destCtx.imageSmoothingEnabled = true;
        destCtx.imageSmoothingQuality = 'high';
        destCtx.drawImage(this.renderer.domElement, 0, 0, width, height);
        destCtx.restore();
      }
    } else {
      const grad = destCtx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#3B82D6');
      grad.addColorStop(0.55, '#4E9D3B');
      grad.addColorStop(1, '#A8683C');
      destCtx.fillStyle = grad;
      destCtx.fillRect(0, 0, width, height);
    }

    if (scene3dConfig.showStepBadge) {
      drawStepBadgeHud(
        destCtx,
        width,
        height,
        beatIdx + 1,
        Math.max(1, timelineBeats.length),
        project.language
      );
    }

    if (scene3dConfig.subtitleStyle === 'shorts-bold') {
      drawShortsBoldSubtitle(destCtx, width, height, active.caption, localProgress);
    } else {
      drawEditorialCaptionBar(destCtx, width, height, active.caption, palette[2]);
    }

    const railX = width - Math.round(width * 0.024);
    const railTop = Math.round(height * 0.055);
    const railH = height - railTop * 2;
    destCtx.save();
    destCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    destCtx.fillRect(railX, railTop, 3, railH);
    destCtx.fillStyle = '#FACC15';
    destCtx.fillRect(railX, railTop, 3, railH * clamp(safeT / totalDur, 0, 1));
    destCtx.restore();

    if (project.watermarkText && project.watermarkText.trim()) {
      destCtx.save();
      destCtx.globalAlpha = 0.52;
      destCtx.fillStyle = '#FFFFFF';
      destCtx.font = `600 ${Math.round(Math.min(width, height) * 0.02)}px "JetBrains Mono", monospace`;
      const tw = destCtx.measureText(project.watermarkText).width;
      destCtx.fillText(
        project.watermarkText,
        width - Math.round(width * 0.06) - tw,
        height - Math.round(height * 0.032)
      );
      destCtx.restore();
    }
  }

  public dispose() {
    while (this.worldContainer.children.length > 0) {
      const c = this.worldContainer.children[0];
      disposeObject3D(c);
      this.worldContainer.remove(c);
    }
    while (this.contentRoot.children.length > 0) {
      const c = this.contentRoot.children[0];
      disposeObject3D(c);
      this.contentRoot.remove(c);
    }
    if (this.styleResources) {
      this.styleResources.dispose();
      this.styleResources = null;
    }
    if (this.envTexture) {
      this.envTexture.dispose();
      this.envTexture = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.kit3d = null;
    this.updateFn = null;
    this.currentKey = '';
  }
}

let shared3DRunner: LowPoly3DSceneRunner | null = null;

export function getShared3DRunner(): LowPoly3DSceneRunner {
  if (!shared3DRunner) {
    shared3DRunner = new LowPoly3DSceneRunner();
  }
  return shared3DRunner;
}

export function compile3DRenderScript(script: string | null): { valid: boolean; error: string | null } {
  if (!script || !script.trim()) return { valid: true, error: null };
  try {
    new Function('THREE', 'root', 'kit3d', 'helpers', script);
    return { valid: true, error: null };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Galat sintaks pada skrip 3D.',
    };
  }
}
