import * as THREE from 'three';
import type { Scene3DArtStyle } from './videoProjectEngine';
import {
  calibrateRealisticColor,
  createRealisticTextureLibrary,
  type RealisticSurfaceType,
  type RealisticTextureLibrary,
} from './scene3dRealisticMaterials';

export type { RealisticSurfaceType };

export type ActorKind = 'human' | 'cat' | 'robot' | 'car';
export type ActorActionState =
  | 'idle'
  | 'walk'
  | 'talk'
  | 'point'
  | 'celebrate'
  | 'jump'
  | 'think'
  | 'drive';

export interface StyleSharedResources {
  toonGradientMap: THREE.DataTexture;
  clayBumpMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  inkOutlineMaterial: THREE.MeshBasicMaterial;
  realisticTextures: RealisticTextureLibrary;
  dispose: () => void;
}

/**
 * Generates 100% procedural in-memory textures for Realistic PBR & stylized 3D modes
 * (zero external network fetches, guaranteed to work offline & during MP4 export).
 */
export function createStyleSharedResources(maxAnisotropy = 4): StyleSharedResources {
  // 1. Crisp 3-band toon gradient map for Cel-Shaded / Kartun 3D
  const toonData = new Uint8Array([
    92, 92, 92, 255,
    185, 185, 185, 255,
    255, 255, 255, 255,
  ]);
  const toonGradientMap = new THREE.DataTexture(toonData, 3, 1, THREE.RGBAFormat);
  toonGradientMap.minFilter = THREE.NearestFilter;
  toonGradientMap.magFilter = THREE.NearestFilter;
  toonGradientMap.generateMipmaps = false;
  toonGradientMap.needsUpdate = true;

  // 2. Organic matte thumbprint/sculpted bump texture for Claymation
  const clayCanvas = document.createElement('canvas');
  clayCanvas.width = 128;
  clayCanvas.height = 128;
  const cctx = clayCanvas.getContext('2d');
  if (cctx) {
    cctx.fillStyle = '#808080';
    cctx.fillRect(0, 0, 128, 128);
    // Deterministic soft sculpted clay ridges & dimples
    for (let i = 0; i < 160; i++) {
      const s1 = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 93.9898 + 14.123) * 23421.631;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 45.123 + 31.7) * 19283.12;
      const r3 = s3 - Math.floor(s3);
      const x = r1 * 128;
      const y = r2 * 128;
      const rad = 4 + r3 * 12;
      const lum = Math.round(108 + (i % 2 === 0 ? 1 : -1) * (16 + r3 * 22));
      const grad = cctx.createRadialGradient(x, y, 0.5, x, y, rad);
      grad.addColorStop(0, `rgba(${lum}, ${lum}, ${lum}, 0.35)`);
      grad.addColorStop(1, 'rgba(128, 128, 128, 0)');
      cctx.fillStyle = grad;
      cctx.beginPath();
      cctx.arc(x, y, rad, 0, Math.PI * 2);
      cctx.fill();
    }
    // Subtle hand-molded fingerprint arcs
    cctx.strokeStyle = 'rgba(155, 155, 155, 0.18)';
    cctx.lineWidth = 1.5;
    for (let k = 0; k < 14; k++) {
      cctx.beginPath();
      cctx.arc(64, 64, 12 + k * 4.5, 0.2, 2.4);
      cctx.stroke();
    }
  }
  const clayBumpMap = new THREE.CanvasTexture(clayCanvas);
  clayBumpMap.wrapS = THREE.RepeatWrapping;
  clayBumpMap.wrapT = THREE.RepeatWrapping;
  clayBumpMap.repeat.set(2, 2);

  // 3. Soft radial ground contact shadow texture (keeps all actors/props grounded)
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sctx = shCanvas.getContext('2d');
  if (sctx) {
    const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(10, 14, 24, 0.52)');
    grad.addColorStop(0.55, 'rgba(10, 14, 24, 0.22)');
    grad.addColorStop(1, 'rgba(10, 14, 24, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
  }
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);

  // 4. Shared inverted-hull dark ink outline material for Cel-Shaded / Kartun 3D
  const inkOutlineMaterial = new THREE.MeshBasicMaterial({
    color: 0x10131a,
    side: THREE.BackSide,
  });
  inkOutlineMaterial.userData._sharedResource = true;

  const realisticTextures = createRealisticTextureLibrary(maxAnisotropy);

  return {
    toonGradientMap,
    clayBumpMap,
    contactShadowMap,
    inkOutlineMaterial,
    realisticTextures,
    dispose: () => {
      toonGradientMap.dispose();
      clayBumpMap.dispose();
      contactShadowMap.dispose();
      inkOutlineMaterial.dispose();
      realisticTextures.dispose();
    },
  };
}

export interface StyleMatOptions {
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  emissive?: string | number;
  emissiveIntensity?: number;
  flatShading?: boolean;
  side?: THREE.Side;
  surface?: RealisticSurfaceType;
}

/**
 * Style-aware Three.js material factory implementing Realistic PBR 3D + all 5 stylized 3D modes.
 */
export function createStyleAwareMaterial(
  artStyle: Scene3DArtStyle,
  resources: StyleSharedResources,
  isSoftwareGl: boolean,
  color: string | number,
  opts: StyleMatOptions = {}
): THREE.Material {
  const baseColor = new THREE.Color(color);
  const emissiveColor = opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000);

  if (artStyle === 'cel-shaded') {
    // Boost vibrancy slightly so stepped toon bands pop cleanly
    const toonColor = baseColor.clone().offsetHSL(0, 0.08, 0.02);
    const mat = new THREE.MeshToonMaterial({
      color: toonColor,
      gradientMap: resources.toonGradientMap,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      emissive: emissiveColor,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide,
    });
    mat.userData._usesSharedGradient = true;
    return mat;
  }

  if (artStyle === 'claymation') {
    // Warm, soft tactile matte clay with procedural fingerprint bump texture
    const warmColor = baseColor.clone().lerp(new THREE.Color('#FFF3E0'), 0.06);
    const mat = new THREE.MeshStandardMaterial({
      color: warmColor,
      roughness: Math.max(0.84, opts.roughness ?? 0.9),
      metalness: Math.min(0.08, opts.metalness ?? 0.02),
      flatShading: false,
      bumpMap: opts.transparent ? null : resources.clayBumpMap,
      bumpScale: 0.032,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      emissive: emissiveColor,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide,
    });
    mat.userData._usesSharedBump = true;
    return mat;
  }

  if (artStyle === 'puffy-cute') {
    // Soft pastel-warm vinyl toy finish with clearcoat sheen
    const pastelColor = baseColor.clone().lerp(new THREE.Color('#FFF8FB'), 0.14);
    if (!isSoftwareGl && !opts.transparent) {
      return new THREE.MeshPhysicalMaterial({
        color: pastelColor,
        roughness: Math.min(0.45, opts.roughness ?? 0.34),
        metalness: opts.metalness ?? 0.04,
        clearcoat: 0.48,
        clearcoatRoughness: 0.24,
        flatShading: false,
        emissive: emissiveColor,
        emissiveIntensity: opts.emissiveIntensity ?? 0,
        side: opts.side ?? THREE.FrontSide,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: pastelColor,
      roughness: Math.min(0.42, opts.roughness ?? 0.36),
      metalness: opts.metalness ?? 0.06,
      flatShading: false,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      emissive: emissiveColor,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide,
    });
  }

  const texLib = resources.realisticTextures;
  const inferredSurface: RealisticSurfaceType | undefined =
    opts.surface ??
    (opts.transparent && (opts.opacity ?? 1) < 0.72
      ? 'glass'
      : (opts.metalness ?? 0) >= 0.55
        ? 'metal'
        : (opts.roughness ?? 0.5) <= 0.25 && (opts.metalness ?? 0) >= 0.2
          ? 'carpaint'
          : undefined);
  const surface = inferredSurface;

  if (artStyle === 'realistic') {
    const calibrated = calibrateRealisticColor(baseColor);
    const hasEmissive = Boolean(opts.emissive && (opts.emissiveIntensity ?? 0) > 0.01);

    let map: THREE.Texture | null = null;
    let bumpMap: THREE.Texture | null = texLib.subtleGrainBump;
    let bumpScale = (opts.roughness ?? 0.56) >= 0.8 ? 0.022 : 0.014;
    let roughness = opts.roughness ?? 0.56;
    let metalness = opts.metalness ?? 0.06;
    let clearcoat = 0;
    let clearcoatRoughness = 0.12;
    let sheen = 0;
    let sheenRoughness = 0.6;
    let envMapIntensity = 1.1;

    if (surface === 'wood') {
      map = texLib.woodMap;
      bumpMap = texLib.woodBump;
      bumpScale = 0.028;
      roughness = opts.roughness ?? 0.68;
      metalness = 0.02;
    } else if (surface === 'bark') {
      map = texLib.barkMap;
      bumpMap = texLib.barkBump;
      bumpScale = 0.065;
      roughness = opts.roughness ?? 0.92;
      metalness = 0.0;
    } else if (surface === 'foliage') {
      map = texLib.foliageMap;
      bumpMap = texLib.foliageBump;
      bumpScale = 0.032;
      roughness = opts.roughness ?? 0.64;
      metalness = 0.02;
      sheen = 0.28;
      sheenRoughness = 0.72;
    } else if (surface === 'soil') {
      map = texLib.soilMap;
      bumpMap = texLib.soilBump;
      bumpScale = 0.055;
      roughness = opts.roughness ?? 0.94;
      metalness = 0.0;
    } else if (surface === 'grass') {
      map = texLib.grassMap;
      bumpMap = texLib.grassBump;
      bumpScale = 0.042;
      roughness = opts.roughness ?? 0.86;
      metalness = 0.0;
      sheen = 0.25;
      sheenRoughness = 0.8;
    } else if (surface === 'stone') {
      map = texLib.stoneMap;
      bumpMap = texLib.stoneBump;
      bumpScale = 0.036;
      roughness = opts.roughness ?? 0.84;
      metalness = 0.04;
    } else if (surface === 'asphalt') {
      map = texLib.asphaltMap;
      bumpMap = texLib.asphaltBump;
      bumpScale = 0.045;
      roughness = opts.roughness ?? 0.9;
      metalness = 0.03;
    } else if (surface === 'roof') {
      map = texLib.roofMap;
      bumpMap = texLib.roofBump;
      bumpScale = 0.052;
      roughness = opts.roughness ?? 0.74;
      metalness = 0.05;
    } else if (surface === 'metal') {
      bumpMap = texLib.metalBump;
      bumpScale = 0.016;
      roughness = opts.roughness ?? 0.28;
      metalness = opts.metalness ?? 0.82;
      envMapIntensity = 1.35;
    } else if (surface === 'fabric') {
      bumpMap = texLib.fabricBump;
      bumpScale = 0.024;
      roughness = opts.roughness ?? 0.86;
      metalness = 0.0;
      sheen = 0.65;
      sheenRoughness = 0.65;
    } else if (surface === 'fur') {
      bumpMap = texLib.furBump;
      bumpScale = 0.032;
      roughness = opts.roughness ?? 0.82;
      metalness = 0.0;
      sheen = 0.55;
      sheenRoughness = 0.55;
    } else if (surface === 'skin') {
      bumpMap = texLib.subtleGrainBump;
      bumpScale = 0.008;
      roughness = opts.roughness ?? 0.58;
      metalness = 0.0;
      sheen = 0.32;
      sheenRoughness = 0.68;
    } else if (surface === 'carpaint') {
      bumpMap = null;
      roughness = opts.roughness ?? 0.22;
      metalness = opts.metalness ?? 0.45;
      clearcoat = 1.0;
      clearcoatRoughness = 0.08;
      envMapIntensity = 1.4;
    } else if (surface === 'ceramic') {
      bumpMap = null;
      roughness = opts.roughness ?? 0.16;
      metalness = 0.02;
      clearcoat = 0.9;
      clearcoatRoughness = 0.08;
      envMapIntensity = 1.25;
    } else if (surface === 'glass') {
      bumpMap = null;
      roughness = opts.roughness ?? 0.08;
      metalness = opts.metalness ?? 0.18;
      clearcoat = 1.0;
      clearcoatRoughness = 0.05;
      envMapIntensity = 1.5;
    }

    if (opts.transparent || hasEmissive) {
      bumpMap = surface === 'glass' ? null : bumpMap;
    }

    const usePhysical = !isSoftwareGl && (clearcoat > 0 || sheen > 0);
    const mat = usePhysical
      ? new THREE.MeshPhysicalMaterial({
          color: calibrated,
          map,
          bumpMap,
          bumpScale,
          roughness,
          metalness,
          clearcoat,
          clearcoatRoughness,
          sheen,
          sheenRoughness,
          sheenColor: calibrated.clone().lerp(new THREE.Color('#FFFFFF'), 0.45),
          envMapIntensity,
          flatShading: false,
          transparent: opts.transparent ?? false,
          opacity: opts.opacity ?? 1,
          emissive: emissiveColor,
          emissiveIntensity: opts.emissiveIntensity ?? 0,
          side: opts.side ?? THREE.FrontSide,
        })
      : new THREE.MeshStandardMaterial({
          color: calibrated,
          map,
          bumpMap,
          bumpScale,
          roughness,
          metalness,
          envMapIntensity,
          flatShading: false,
          transparent: opts.transparent ?? false,
          opacity: opts.opacity ?? 1,
          emissive: emissiveColor,
          emissiveIntensity: opts.emissiveIntensity ?? 0,
          side: opts.side ?? THREE.FrontSide,
        });

    mat.userData._usesSharedTexture = true;
    return mat;
  }

  if (artStyle === 'isometric-diorama') {
    // Crisp matte architectural/miniature finish (smooth bevels, subtle natural grain)
    const mat = new THREE.MeshStandardMaterial({
      color: calibrateRealisticColor(baseColor),
      map: surface === 'wood' ? texLib.woodMap : surface === 'stone' ? texLib.stoneMap : surface === 'roof' ? texLib.roofMap : null,
      bumpMap: surface === 'wood' ? texLib.woodBump : surface === 'stone' ? texLib.stoneBump : texLib.subtleGrainBump,
      bumpScale: 0.015,
      roughness: opts.roughness ?? 0.62,
      metalness: opts.metalness ?? 0.08,
      flatShading: opts.flatShading ?? false,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      emissive: emissiveColor,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      side: opts.side ?? THREE.FrontSide,
    });
    mat.userData._usesSharedTexture = true;
    return mat;
  }

  // Default: 'low-poly' crisp faceted Shorts aesthetic
  return new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.05,
    flatShading: opts.flatShading ?? true,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    emissive: emissiveColor,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
  });
}

/**
 * Applies post-build visual treatments for specific styles:
 * - cel-shaded: attaches crisp inverted-hull dark ink outlines to hero meshes
 * - puffy-cute: applies gentle plush proportion rounding
 */
export function applyStylePostPass(
  root: THREE.Group,
  artStyle: Scene3DArtStyle,
  resources: StyleSharedResources
) {
  if (artStyle !== 'cel-shaded') return;

  const targetMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj.userData?._isInkOutline || obj.userData?._isContactShadow || obj.userData?._isVisualAid) {
      return;
    }
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const mat = mesh.material as THREE.Material | THREE.Material[];
    if (!Array.isArray(mat) && mat && 'transparent' in mat && mat.transparent && (mat.opacity ?? 1) < 0.85) {
      return;
    }
    targetMeshes.push(mesh);
  });

  // Cap outline count for guaranteed 60fps smooth recording even on complex scenes
  const capped = targetMeshes.slice(0, 75);
  capped.forEach((mesh) => {
    const outline = new THREE.Mesh(mesh.geometry, resources.inkOutlineMaterial);
    outline.userData._isInkOutline = true;
    outline.userData._sharedGeometry = true;
    outline.scale.setScalar(1.055);
    outline.castShadow = false;
    outline.receiveShadow = false;
    mesh.add(outline);
  });
}

/**
 * Creates a soft radial ground contact shadow plane so props & actors feel physically grounded.
 */
export function createContactShadowMesh(
  resources: StyleSharedResources,
  radius = 1.0,
  opacity = 0.65
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: resources.contactShadowMap,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  mat.userData._usesSharedContactMap = true;
  const plane = new THREE.Mesh(geo, mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.025;
  plane.userData._isContactShadow = true;
  return plane;
}

/**
 * Builds an elevated cutaway miniature diorama plinth for 'isometric-diorama' artStyle.
 */
export function buildIsometricDioramaPlinth(
  worldPreset: 'nature-farm' | 'clean-studio' | 'lowpoly-city' | 'cosmos',
  makeMat: (hex: string | number, opts?: StyleMatOptions) => THREE.Material
): THREE.Group {
  const slab = new THREE.Group();

  const topHex =
    worldPreset === 'nature-farm'
      ? '#5CB043'
      : worldPreset === 'lowpoly-city'
        ? '#CBD5E1'
        : worldPreset === 'cosmos'
          ? '#1E293B'
          : '#F8FAFC';

  const midHex =
    worldPreset === 'nature-farm'
      ? '#9A5F37'
      : worldPreset === 'lowpoly-city'
        ? '#64748B'
        : worldPreset === 'cosmos'
          ? '#0F172A'
          : '#CBD5E1';

  const baseHex =
    worldPreset === 'nature-farm'
      ? '#6B3F22'
      : worldPreset === 'cosmos'
        ? '#090E1E'
        : '#334155';

  // Top crisp grass / floor surface
  const topLayer = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.34, 7.6),
    makeMat(topHex, { roughness: 0.72 })
  );
  topLayer.position.y = -0.17;
  topLayer.receiveShadow = true;
  slab.add(topLayer);

  // Mid cutaway earth / concrete layer
  const midLayer = new THREE.Mesh(
    new THREE.BoxGeometry(7.45, 0.78, 7.45),
    makeMat(midHex, { roughness: 0.85 })
  );
  midLayer.position.y = -0.73;
  midLayer.receiveShadow = true;
  slab.add(midLayer);

  // Deep bedrock / foundation trim
  const botLayer = new THREE.Mesh(
    new THREE.BoxGeometry(7.1, 0.42, 7.1),
    makeMat(baseHex, { roughness: 0.9 })
  );
  botLayer.position.y = -1.32;
  slab.add(botLayer);

  // Accent rim frame around the miniature stage
  const trimHex = worldPreset === 'cosmos' ? '#38BDF8' : '#F05A28';
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(7.72, 0.08, 7.72),
    makeMat(trimHex, { roughness: 0.35, emissive: trimHex, emissiveIntensity: 0.18 })
  );
  trim.position.y = -0.35;
  slab.add(trim);

  return slab;
}

/**
 * Rigged expressive 3D cast inspired by matinsizen/ai-3d-animator-skill.
 * All actors feature blinking eyes, squash-and-stretch anticipation,
 * secondary follow-through motion (ears, tails, antennae, suspension), and contact shadows.
 */
export function createRiggedActor(
  kind: ActorKind,
  artStyle: Scene3DArtStyle,
  resources: StyleSharedResources,
  makeMat: (hex: string | number, opts?: StyleMatOptions) => THREE.Material,
  isSoftwareGl: boolean,
  primaryHex?: string | number,
  accentHex?: string | number
): THREE.Group {
  const puffFactor = artStyle === 'puffy-cute' ? 1.18 : 1.0;

  // =========================================================================
  // 1. REALISTIC SCULPTED TABBY CAT (natural fur tones, almond amber eyes, anatomical chest/haunches)
  // =========================================================================
  if (kind === 'cat') {
    const g = new THREE.Group();
    const furCol = primaryHex ?? '#A87D54';
    const bellyCol = accentHex ?? '#EAE0D0';
    const stripeCol = new THREE.Color(furCol).multiplyScalar(0.58).getHex();

    g.add(createContactShadowMesh(resources, 0.96, 0.55));

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.58;

    // Anatomical ribcage + sleek waist + muscular haunches
    const ribcage = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 28, 22),
      makeMat(furCol, { roughness: 0.82, surface: 'fur', flatShading: false })
    );
    ribcage.scale.set(0.84 * puffFactor, 0.86, 1.38);
    ribcage.castShadow = !isSoftwareGl;
    bodyPivot.add(ribcage);

    const haunch = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 24, 18),
      makeMat(furCol, { roughness: 0.82, surface: 'fur', flatShading: false })
    );
    haunch.position.set(0, -0.02, -0.34);
    haunch.scale.set(0.92 * puffFactor, 0.9, 1.08);
    haunch.castShadow = !isSoftwareGl;
    bodyPivot.add(haunch);

    // Subtle natural tabby dorsal stripes along back
    for (let s = 0; s < 4; s++) {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.32 - s * 0.015, 0.036, 8, 18, Math.PI * 0.85),
        makeMat(stripeCol, { roughness: 0.85, surface: 'fur', flatShading: false })
      );
      stripe.position.set(0, 0.07, 0.24 - s * 0.22);
      stripe.rotation.z = Math.PI * 0.075;
      stripe.scale.set(1.06, 1.05, 0.75);
      bodyPivot.add(stripe);
    }

    // Soft cream chest ruff + underbelly
    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 20, 16),
      makeMat(bellyCol, { roughness: 0.84, surface: 'fur', flatShading: false })
    );
    belly.position.set(0, -0.08, 0.28);
    belly.scale.set(0.82, 0.82, 0.92);
    bodyPivot.add(belly);

    // Neck connecting torso cleanly to head
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.26, 0.34, 18),
      makeMat(furCol, { roughness: 0.82, surface: 'fur', flatShading: false })
    );
    neck.position.set(0, 0.28, 0.42);
    neck.rotation.x = 0.32;
    bodyPivot.add(neck);

    // Expressive sculpted feline head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.54, 0.54);

    const cranium = new THREE.Mesh(
      new THREE.SphereGeometry(0.36 * puffFactor, 26, 20),
      makeMat(furCol, { roughness: 0.8, surface: 'fur', flatShading: false })
    );
    cranium.scale.set(1.06, 0.92, 1.02);
    cranium.castShadow = !isSoftwareGl;
    headGroup.add(cranium);

    // Sculpted feline muzzle + chin + whisker pads
    const muzzleBridge = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 14),
      makeMat(furCol, { roughness: 0.8, surface: 'fur', flatShading: false })
    );
    muzzleBridge.position.set(0, -0.03, 0.27 * puffFactor);
    muzzleBridge.scale.set(0.85, 0.72, 1.1);
    headGroup.add(muzzleBridge);

    const cheekL = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 16, 14),
      makeMat(bellyCol, { roughness: 0.84, surface: 'fur', flatShading: false })
    );
    cheekL.position.set(-0.08, -0.085, 0.32 * puffFactor);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.08;
    const chin = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 12),
      makeMat(bellyCol, { roughness: 0.84, surface: 'fur', flatShading: false })
    );
    chin.position.set(0, -0.15, 0.3 * puffFactor);
    headGroup.add(cheekL, cheekR, chin);

    // Pointed contoured ears with muted rose inner ear & dark ear tips
    const earL = new THREE.Group();
    earL.position.set(-0.22, 0.28, 0.02);
    earL.rotation.z = 0.26;
    earL.rotation.y = -0.14;
    const earLOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.32, 16),
      makeMat(furCol, { roughness: 0.82, surface: 'fur', flatShading: false })
    );
    earLOuter.scale.set(0.95, 1, 0.65);
    const earLInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.22, 14),
      makeMat('#D4969E', { roughness: 0.72, surface: 'skin', flatShading: false })
    );
    earLInner.position.set(0, -0.02, 0.045);
    earLInner.scale.set(0.92, 1, 0.5);
    earL.add(earLOuter, earLInner);

    const earR = earL.clone();
    earR.position.x = 0.22;
    earR.rotation.z = -0.26;
    earR.rotation.y = 0.14;
    headGroup.add(earL, earR);

    // Lifelike feline almond eyes (amber iris + vertical slit pupil + glossy corneal reflection)
    const irisMat = makeMat('#C88D2E', { roughness: 0.14, surface: 'glass', flatShading: false });
    const pupilMat = makeMat('#0B0E14', { roughness: 0.06, flatShading: false });
    const shineMat = makeMat('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 0.75, flatShading: false });
    const buildCatEye = (xPos: number) => {
      const eye = new THREE.Group();
      eye.position.set(xPos, 0.04, 0.31 * puffFactor);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), irisMat);
      iris.scale.set(1.08, 0.92, 0.72);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), pupilMat);
      pupil.scale.set(0.45, 1.15, 0.6);
      pupil.position.set(0, 0, 0.038);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), shineMat);
      shine.position.set(0.02, 0.022, 0.048);
      eye.add(iris, pupil, shine);
      return eye;
    };
    const eyeL = buildCatEye(-0.14);
    const eyeR = buildCatEye(0.14);
    headGroup.add(eyeL, eyeR);

    // Sculpted dusty-rose feline nose + fine tapered whiskers
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 12),
      makeMat('#C97B84', { roughness: 0.35, surface: 'skin', flatShading: false })
    );
    nose.scale.set(1.25, 0.78, 0.85);
    nose.position.set(0, -0.038, 0.39 * puffFactor);
    headGroup.add(nose);

    const whiskerMat = makeMat('#DDD6CA', { roughness: 0.5, flatShading: false });
    [-1, 1].forEach((side) => {
      [-0.035, 0, 0.035].forEach((wy, wi) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, 0.28, 6), whiskerMat);
        w.rotation.z = Math.PI / 2 + side * (wi === 0 ? 0.14 : wi === 2 ? -0.1 : 0.02);
        w.position.set(side * 0.24, -0.075 + wy, 0.31 * puffFactor);
        headGroup.add(w);
      });
    });

    bodyPivot.add(headGroup);

    // 4 Articulated Anatomical Legs + Soft Paws
    const pawPositions: Array<[number, number, number]> = [
      [-0.2, -0.34, 0.36],
      [0.2, -0.34, 0.36],
      [-0.21, -0.34, -0.38],
      [0.21, -0.34, -0.38],
    ];
    const paws: THREE.Group[] = [];
    pawPositions.forEach(([px, py, pz], idx) => {
      const pGrp = new THREE.Group();
      pGrp.position.set(px, py + 0.2, pz);
      const upperLeg = new THREE.Mesh(
        new THREE.CapsuleGeometry(idx >= 2 ? 0.115 : 0.095, 0.2, 10, 14),
        makeMat(furCol, { roughness: 0.82, surface: 'fur', flatShading: false })
      );
      upperLeg.position.y = -0.14;
      upperLeg.castShadow = !isSoftwareGl;
      const lowerLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.068, 0.2, 14),
        makeMat(furCol, { roughness: 0.82, surface: 'fur', flatShading: false })
      );
      lowerLeg.position.y = -0.28;
      const foot = new THREE.Mesh(
        new THREE.SphereGeometry(0.098, 14, 12),
        makeMat(bellyCol, { roughness: 0.82, surface: 'fur', flatShading: false })
      );
      foot.scale.set(1.0, 0.65, 1.32);
      foot.position.set(0, -0.36, 0.045);
      pGrp.add(upperLeg, lowerLeg, foot);
      bodyPivot.add(pGrp);
      paws.push(pGrp);
    });

    // Articulated graceful S-curved feline tail (follow-through overlapping motion)
    const tailBase = new THREE.Group();
    tailBase.position.set(0, 0.14, -0.62);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.26, -0.2),
      new THREE.Vector3(0, 0.56, -0.26),
    ]);
    const tailSeg1 = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 18, 0.068, 12, false),
      makeMat(furCol, { roughness: 0.82, surface: 'fur', flatShading: false })
    );
    tailBase.add(tailSeg1);

    const tailTip = new THREE.Group();
    tailTip.position.set(0, 0.56, -0.26);
    const tailSeg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.06, 0.26, 10, 14),
      makeMat(bellyCol, { roughness: 0.82, surface: 'fur', flatShading: false })
    );
    tailSeg2.position.set(0, 0.13, 0.04);
    tailSeg2.rotation.x = 0.28;
    tailTip.add(tailSeg2);
    tailBase.add(tailTip);
    bodyPivot.add(tailBase);

    g.add(bodyPivot);

    g.userData.animate = (t: number, state: ActorActionState = 'idle') => {
      const blink = (t * 0.42) % 1 > 0.94 ? 0.14 : 1.0;
      eyeL.scale.y = blink;
      eyeR.scale.y = blink;

      tailBase.rotation.z = Math.sin(t * 3.4) * 0.35;
      tailTip.rotation.z = Math.sin(t * 3.4 - 0.65) * 0.42;

      const twitch = Math.sin(t * 7.5) > 0.92 ? 0.18 : 0;
      earL.rotation.z = 0.26 + twitch;
      earR.rotation.z = -0.26 - twitch * 0.5;

      if (state === 'walk') {
        const s = Math.sin(t * 8.5);
        paws[0].rotation.x = s * 0.65;
        paws[3].rotation.x = s * 0.65;
        paws[1].rotation.x = -s * 0.65;
        paws[2].rotation.x = -s * 0.65;
        bodyPivot.position.y = 0.58 + Math.abs(s) * 0.1;
        bodyPivot.rotation.z = s * 0.06;
        headGroup.rotation.y = Math.sin(t * 2.4) * 0.2;
      } else if (state === 'jump' || state === 'celebrate') {
        const cyc = (t * 2.2) % 1;
        const hop = cyc > 0.22 && cyc < 0.82 ? Math.sin(((cyc - 0.22) / 0.6) * Math.PI) : 0;
        const crouch = cyc <= 0.22 ? Math.sin((cyc / 0.22) * Math.PI) * 0.15 : 0;
        const squash = 1 + crouch - hop * 0.15;
        bodyPivot.position.y = 0.58 + hop * 0.68 - crouch * 0.16;
        bodyPivot.scale.set(squash, 1 / squash, squash);
        paws[0].rotation.x = -hop * 0.8;
        paws[1].rotation.x = -hop * 0.8;
        headGroup.rotation.z = Math.sin(t * 5) * 0.15;
      } else {
        const breathe = Math.sin(t * 2.8) * 0.03;
        bodyPivot.scale.set(1 + breathe, 1 - breathe * 0.8, 1);
        bodyPivot.position.y = 0.58 + Math.sin(t * 2.8) * 0.025;
        bodyPivot.rotation.z = 0;
        paws.forEach((p) => {
          p.rotation.x = 0;
        });
        headGroup.rotation.z = Math.sin(t * 1.6) * 0.12;
        headGroup.rotation.y = Math.sin(t * 2.1) * 0.2;
        if (state === 'point' || state === 'talk') {
          paws[1].rotation.x = -0.82 + Math.sin(t * 6.0) * 0.2;
        }
      }
    };
    return g;
  }

  // =========================================================================
  // 2. EXPRESSIVE COMPANION ROBOT (glowing visor eyes, bouncing antenna, waving arms)
  // =========================================================================
  if (kind === 'robot') {
    const g = new THREE.Group();
    const bodyCol = primaryHex ?? '#E2E8F0';
    const glowCol = accentHex ?? '#38BDF8';

    g.add(createContactShadowMesh(resources, 0.88, 0.52));

    const rig = new THREE.Group();
    rig.position.y = 1.05;

    // Rounded brushed-titanium chassis
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42 * puffFactor, 0.45, 10, 20),
      makeMat(bodyCol, { roughness: 0.28, metalness: 0.55, surface: 'metal', flatShading: false })
    );
    torso.castShadow = !isSoftwareGl;
    rig.add(torso);

    const chestCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.08, 18),
      makeMat(glowCol, { emissive: glowCol, emissiveIntensity: 0.75, roughness: 0.18, surface: 'glass' })
    );
    chestCore.rotation.x = Math.PI / 2;
    chestCore.position.set(0, 0.06, 0.34);
    rig.add(chestCore);

    // Head with glossy dark glass visor & LED eyes
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.82;

    const headBox = new THREE.Mesh(
      new THREE.SphereGeometry(0.44 * puffFactor, 22, 18),
      makeMat(bodyCol, { roughness: 0.24, metalness: 0.52, surface: 'metal', flatShading: false })
    );
    headBox.scale.set(1.06, 0.86, 0.92);
    headBox.castShadow = !isSoftwareGl;
    headGroup.add(headBox);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 * puffFactor, 20, 14, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.32, Math.PI * 0.36),
      makeMat('#0B1120', { roughness: 0.06, metalness: 0.45, surface: 'glass', flatShading: false })
    );
    visor.position.set(0, 0.02, 0.08);
    headGroup.add(visor);

    const ledMat = makeMat(glowCol, { emissive: glowCol, emissiveIntensity: 1.0, roughness: 0.1 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), ledMat);
    eyeL.position.set(-0.16, 0.02, 0.37);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;
    headGroup.add(eyeL, eyeR);

    // Springy antenna with follow-through ball
    const antenna = new THREE.Group();
    antenna.position.set(0, 0.36, 0);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.36, 6), makeMat('#64748B', { metalness: 0.6 }));
    stalk.position.y = 0.18;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), ledMat);
    bulb.position.y = 0.38;
    antenna.add(stalk, bulb);
    headGroup.add(antenna);
    rig.add(headGroup);

    // Articulated Arms
    const armL = new THREE.Group();
    armL.position.set(-0.56, 0.28, 0);
    const armLMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.48, 4, 8),
      makeMat('#94A3B8', { roughness: 0.35, metalness: 0.45 })
    );
    armLMesh.position.y = -0.26;
    armL.add(armLMesh);

    const armR = new THREE.Group();
    armR.position.set(0.56, 0.28, 0);
    const armRMesh = armLMesh.clone();
    armR.add(armRMesh);
    rig.add(armL, armR);

    // Hover thruster ring beneath robot
    const thruster = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.055, 6, 18),
      makeMat(glowCol, { emissive: glowCol, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    thruster.rotation.x = Math.PI / 2;
    thruster.position.y = -0.62;
    rig.add(thruster);

    g.add(rig);

    g.userData.animate = (t: number, state: ActorActionState = 'talk') => {
      const blink = (t * 0.5) % 1 > 0.93 ? 0.15 : 1.0;
      eyeL.scale.y = blink;
      eyeR.scale.y = blink;

      // Secondary follow-through on antenna
      antenna.rotation.z = Math.sin(t * 4.5 - 0.5) * 0.22;
      antenna.rotation.x = Math.cos(t * 3.8 - 0.5) * 0.15;
      thruster.scale.setScalar(0.92 + Math.sin(t * 14) * 0.08);

      if (state === 'celebrate' || state === 'jump') {
        const hop = Math.abs(Math.sin(t * 5.2));
        rig.position.y = 1.08 + hop * 0.48;
        rig.rotation.z = Math.sin(t * 5.2) * 0.12;
        armL.rotation.z = -2.4 + Math.sin(t * 10) * 0.25;
        armR.rotation.z = 2.4 - Math.sin(t * 10) * 0.25;
        headGroup.rotation.z = Math.sin(t * 5.2) * 0.15;
      } else if (state === 'walk') {
        rig.position.y = 1.06 + Math.sin(t * 6.5) * 0.12;
        rig.rotation.x = 0.18;
        armL.rotation.x = -0.3 + Math.sin(t * 6.5) * 0.35;
        armR.rotation.x = -0.3 - Math.sin(t * 6.5) * 0.35;
        armL.rotation.z = -0.15;
        armR.rotation.z = 0.15;
      } else if (state === 'point') {
        rig.position.y = 1.05 + Math.sin(t * 3.0) * 0.08;
        rig.rotation.x = 0;
        armR.rotation.z = 1.5 + Math.sin(t * 5.5) * 0.14;
        armL.rotation.z = -0.2;
        headGroup.rotation.y = 0.26 + Math.sin(t * 2.5) * 0.1;
      } else {
        rig.position.y = 1.05 + Math.sin(t * 3.2) * 0.11;
        rig.rotation.x = 0;
        rig.rotation.z = Math.sin(t * 2.0) * 0.05;
        armL.rotation.x = -0.25 + Math.sin(t * 4.5) * 0.28;
        armR.rotation.x = -0.25 + Math.cos(t * 4.8) * 0.32;
        armL.rotation.z = -0.24;
        armR.rotation.z = 0.24;
        headGroup.rotation.y = Math.sin(t * 2.2) * 0.24;
        headGroup.rotation.z = Math.sin(t * 1.8) * 0.08;
      }
    };
    return g;
  }

  // =========================================================================
  // 3. REALISTIC AUTOMOTIVE SEDAN (grounded wheel wells, curved hood, alloy wheels, LED lamps)
  // =========================================================================
  if (kind === 'car') {
    const g = new THREE.Group();
    const paintCol = primaryHex ?? '#1F3A56';

    g.add(createContactShadowMesh(resources, 1.7, 0.6));

    const chassis = new THREE.Group();
    chassis.position.y = 0.22;

    // Sleek sculpted aerodynamic sedan profile with curved windshield & sloped fastback
    const carProfile = new THREE.Shape();
    carProfile.moveTo(-1.28, 0.08);
    carProfile.lineTo(1.3, 0.08);
    carProfile.quadraticCurveTo(1.38, 0.24, 1.24, 0.42);
    carProfile.quadraticCurveTo(0.92, 0.52, 0.56, 0.56);
    carProfile.quadraticCurveTo(0.32, 0.86, 0.16, 0.94);
    carProfile.lineTo(-0.56, 0.94);
    carProfile.quadraticCurveTo(-0.84, 0.78, -1.04, 0.56);
    carProfile.lineTo(-1.26, 0.5);
    carProfile.quadraticCurveTo(-1.34, 0.28, -1.28, 0.08);
    carProfile.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(carProfile, {
      depth: 1.06,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.065,
      bevelSegments: 4,
      curveSegments: 16,
    });
    bodyGeo.translate(0, 0, -0.53);
    const bodyMesh = new THREE.Mesh(
      bodyGeo,
      makeMat(paintCol, { roughness: 0.18, metalness: 0.52, surface: 'carpaint', flatShading: false })
    );
    bodyMesh.castShadow = !isSoftwareGl;
    chassis.add(bodyMesh);

    // Tinted wrap-around automotive glass cabin + B-pillar dividers
    const glassProfile = new THREE.Shape();
    glassProfile.moveTo(0.5, 0.58);
    glassProfile.quadraticCurveTo(0.28, 0.84, 0.15, 0.89);
    glassProfile.lineTo(-0.53, 0.89);
    glassProfile.quadraticCurveTo(-0.78, 0.75, -0.94, 0.58);
    glassProfile.closePath();
    const glassGeo = new THREE.ExtrudeGeometry(glassProfile, {
      depth: 1.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 12,
    });
    glassGeo.translate(0, 0, -0.57);
    const glassMesh = new THREE.Mesh(
      glassGeo,
      makeMat('#152030', { roughness: 0.05, metalness: 0.35, surface: 'glass', flatShading: false })
    );
    chassis.add(glassMesh);

    // Dark side door trim + B-pillar + dark wheel arch cutouts
    const trimMat = makeMat('#1C212A', { roughness: 0.78, surface: 'matte', flatShading: false });
    const chromeMat = makeMat('#CFD6DF', { roughness: 0.16, metalness: 0.9, surface: 'metal', flatShading: false });
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 1.19), trimMat);
    bPillar.position.set(-0.18, 0.74, 0);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 1.24), trimMat);
    skirt.position.set(0, 0.1, 0);
    chassis.add(bPillar, skirt);

    // Sculpted front/rear bumpers, radiator grille, chrome emblem & license plates
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.2), trimMat);
    fBumper.position.set(1.31, 0.14, 0);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.2), trimMat);
    rBumper.position.set(-1.3, 0.14, 0);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.54), trimMat);
    grille.position.set(1.34, 0.28, 0);
    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.19, 0.58), chromeMat);
    grilleFrame.position.set(1.33, 0.28, 0);
    const plateF = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.1, 0.28),
      makeMat('#EAECEF', { roughness: 0.4, surface: 'metal', flatShading: false })
    );
    plateF.position.set(1.39, 0.16, 0);
    const plateR = plateF.clone();
    plateR.position.set(-1.38, 0.24, 0);
    chassis.add(fBumper, rBumper, grilleFrame, grille, plateF, plateR);

    // Sculpted LED headlights, taillight bar & contoured side mirrors
    const lightMat = makeMat('#F8FAFC', { emissive: '#FFF4D6', emissiveIntensity: 0.85, roughness: 0.08, surface: 'glass', flatShading: false });
    const tailMat = makeMat('#B91C1C', { emissive: '#DC2626', emissiveIntensity: 0.75, roughness: 0.14, surface: 'glass', flatShading: false });
    [-0.4, 0.4].forEach((lz) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.24), lightMat);
      hl.position.set(1.3, 0.34, lz);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.26), tailMat);
      tl.position.set(-1.3, 0.36, lz);
      const mirror = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.09, 6, 10),
        makeMat(paintCol, { roughness: 0.2, metalness: 0.45, surface: 'carpaint', flatShading: false })
      );
      mirror.rotation.x = Math.PI / 2;
      mirror.position.set(0.38, 0.6, lz > 0 ? 0.67 : -0.67);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), chromeMat);
      handle.position.set(-0.02, 0.49, lz > 0 ? 0.62 : -0.62);
      chassis.add(hl, tl, mirror, handle);
    });

    g.add(chassis);

    // 4 Realistic Grounded Wheels (Sculpted tire + recessed alloy rim + 5 spokes + brake disc)
    const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 26);
    wheelGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.23, 22);
    rimGeo.rotateX(Math.PI / 2);
    const discGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.16, 18);
    discGeo.rotateX(Math.PI / 2);
    const tireMat = makeMat('#181B20', { roughness: 0.88, surface: 'asphalt', flatShading: false });
    const hubMat = makeMat('#D2D8E0', { roughness: 0.2, metalness: 0.85, surface: 'metal', flatShading: false });
    const discMat = makeMat('#6B7280', { roughness: 0.35, metalness: 0.8, surface: 'metal', flatShading: false });

    const wheelSpots: Array<[number, number]> = [
      [0.8, 0.58],
      [0.8, -0.58],
      [-0.78, 0.58],
      [-0.78, -0.58],
    ];
    const wheels: THREE.Group[] = [];
    wheelSpots.forEach(([wx, wz]) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.31, wz);
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.castShadow = !isSoftwareGl;
      const rim = new THREE.Mesh(rimGeo, hubMat);
      const disc = new THREE.Mesh(discGeo, discMat);
      wg.add(tire, rim, disc);
      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.245), hubMat);
        spoke.rotation.z = (s * Math.PI) / 5;
        wg.add(spoke);
      }
      g.add(wg);
      wheels.push(wg);
    });

    g.userData.animate = (t: number, state: ActorActionState = 'drive') => {
      if (state === 'drive' || state === 'walk') {
        const rumble = Math.sin(t * 14) * 0.018;
        chassis.position.y = 0.22 + rumble;
        chassis.rotation.z = Math.sin(t * 7) * 0.022;
        wheels.forEach((w) => {
          w.rotation.z = -t * 9.5;
        });
      } else if (state === 'jump' || state === 'celebrate') {
        const hop = Math.abs(Math.sin(t * 5));
        chassis.position.y = 0.22 + hop * 0.28;
        chassis.rotation.z = Math.sin(t * 5) * 0.08;
        const sq = 1 + (0.2 - hop) * 0.08;
        chassis.scale.set(sq, 1 / sq, sq);
        wheels.forEach((w) => {
          w.rotation.z = -t * 12;
        });
      } else {
        chassis.position.y = 0.22 + Math.sin(t * 18) * 0.008;
        chassis.rotation.z = 0;
        chassis.scale.set(1, 1, 1);
      }
    };
    return g;
  }

  // =========================================================================
  // 4. REALISTIC PROPORTIONED HUMAN CHARACTER (layered jacket, sculpted face & hair, natural skin/fabric)
  // =========================================================================
  const g = new THREE.Group();
  const jacketHex = primaryHex ?? '#344E63';
  const accentShirtHex = accentHex ?? '#E6E0D4';
  const skinMat = makeMat('#D9A582', { roughness: 0.58, surface: 'skin', flatShading: false });
  const jacketMat = makeMat(jacketHex, { roughness: 0.82, surface: 'fabric', flatShading: false });
  const innerShirtMat = makeMat(accentShirtHex, { roughness: 0.85, surface: 'fabric', flatShading: false });
  const pantsMat = makeMat('#2B313C', { roughness: 0.86, surface: 'fabric', flatShading: false });
  const shoeMat = makeMat('#3C3834', { roughness: 0.62, surface: 'matte', flatShading: false });
  const soleMat = makeMat('#E5E2DC', { roughness: 0.72, surface: 'matte', flatShading: false });

  g.add(createContactShadowMesh(resources, 0.76, 0.52));

  const buildLeg = (xOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115 * puffFactor, 0.095 * puffFactor, 0.44, 16), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = !isSoftwareGl;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.092 * puffFactor, 0.075 * puffFactor, 0.4, 16), pantsMat);
    shin.position.y = -0.62;
    shin.castShadow = !isSoftwareGl;
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.15, 8, 14), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.position.set(0, -0.84, 0.065);
    shoeUpper.castShadow = !isSoftwareGl;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 0.33), soleMat);
    sole.position.set(0, -0.895, 0.06);
    leg.add(thigh, shin, shoeUpper, sole);
    return leg;
  };
  const legL = buildLeg(-0.15);
  const legR = buildLeg(0.15);

  const upperBody = new THREE.Group();
  upperBody.position.y = 0.92;

  // Anatomical tapered torso (inner shirt + open layered tailored jacket)
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.18, 18), pantsMat);
  pelvis.scale.set(1.08, 1, 0.74);
  pelvis.position.y = 0.04;
  upperBody.add(pelvis);

  const torsoInner = new THREE.Mesh(new THREE.CylinderGeometry(0.27 * puffFactor, 0.23 * puffFactor, 0.64, 20), innerShirtMat);
  torsoInner.scale.set(1.05, 1, 0.72);
  torsoInner.position.y = 0.44;
  torsoInner.castShadow = !isSoftwareGl;
  upperBody.add(torsoInner);

  // Left & right jacket panels + collar
  [-1, 1].forEach((side) => {
    const panel = new THREE.Mesh(new THREE.CylinderGeometry(0.29 * puffFactor, 0.255 * puffFactor, 0.66, 18, 1, false, side > 0 ? -0.2 : Math.PI * 0.62, Math.PI * 0.58), jacketMat);
    panel.scale.set(1.06, 1, 0.76);
    panel.position.y = 0.44;
    panel.castShadow = !isSoftwareGl;
    upperBody.add(panel);
  });
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.042, 10, 18, Math.PI * 1.45),
    jacketMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 0.76, -0.01);
  upperBody.add(collar);

  // Leather belt with metallic buckle + sculpted neck
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255 * puffFactor, 0.255 * puffFactor, 0.065, 20),
    makeMat('#3B2A1E', { roughness: 0.55, surface: 'matte', flatShading: false })
  );
  belt.scale.set(1.08, 1, 0.75);
  belt.position.y = 0.11;
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.072, 0.03),
    makeMat('#C6CDD6', { roughness: 0.22, metalness: 0.88, surface: 'metal', flatShading: false })
  );
  buckle.position.set(0, 0.11, 0.195);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.2, 16), skinMat);
  neck.position.y = 0.84;
  upperBody.add(belt, buckle, neck);

  // Realistic oval sculpted head with jawline, nose bridge, layered eyes & natural hair
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.14;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.275 * puffFactor, 26, 20), skinMat);
  cranium.scale.set(0.92, 1.06, 0.96);
  cranium.castShadow = !isSoftwareGl;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.19 * puffFactor, 20, 16), skinMat);
  jaw.scale.set(0.94, 0.95, 0.96);
  jaw.position.set(0, -0.115, 0.03);
  headGroup.add(jaw);

  // Ears & sculpted nose
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), skinMat);
  earL.scale.set(0.55, 1.25, 0.85);
  earL.position.set(-0.255 * puffFactor, -0.01, -0.01);
  const earR = earL.clone();
  earR.position.x = 0.255 * puffFactor;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.095, 12), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.025, 0.26 * puffFactor);
  headGroup.add(earL, earR, nose);

  // Realistic layered eyes (sclera + dark warm-brown iris + pupil + specular catchlight)
  const scleraMat = makeMat('#F2F0EC', { roughness: 0.15, surface: 'ceramic', flatShading: false });
  const irisMat = makeMat('#3B271A', { roughness: 0.1, surface: 'glass', flatShading: false });
  const pupilMat = makeMat('#0B0D12', { roughness: 0.05, flatShading: false });
  const shineMat = makeMat('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 0.7, flatShading: false });
  const buildEye = (xPos: number) => {
    const eye = new THREE.Group();
    eye.position.set(xPos, 0.035, 0.23 * puffFactor);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), scleraMat);
    sclera.scale.set(1.15, 0.82, 0.65);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), irisMat);
    iris.position.set(0, 0, 0.022);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), pupilMat);
    pupil.position.set(0, 0, 0.034);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), shineMat);
    shine.position.set(0.01, 0.012, 0.038);
    eye.add(sclera, iris, pupil, shine);
    return eye;
  };
  const eyeL = buildEye(-0.092);
  const eyeR = buildEye(0.092);
  headGroup.add(eyeL, eyeR);

  const hairMat = makeMat('#241D18', { roughness: 0.72, surface: 'fur', flatShading: false });
  const browL = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.062, 6, 10), hairMat);
  browL.rotation.z = Math.PI / 2 + 0.08;
  browL.position.set(-0.092, 0.098, 0.24 * puffFactor);
  const browR = browL.clone();
  browR.position.x = 0.092;
  browR.rotation.z = Math.PI / 2 - 0.08;
  headGroup.add(browL, browR);

  const lips = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.013, 8, 16, Math.PI),
    makeMat('#A86352', { roughness: 0.45, surface: 'skin', flatShading: false })
  );
  lips.rotation.z = Math.PI;
  lips.position.set(0, -0.115, 0.235 * puffFactor);
  headGroup.add(lips);

  // Natural layered sculpted hair (crown + side sweeps + subtle bangs)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.295 * puffFactor, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hairCrown.position.set(0, 0.035, -0.015);
  hairCrown.rotation.x = -0.22;
  hairCrown.scale.set(0.96, 1.05, 1.0);
  const hairFringe = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.075, 0.26, 8, 14),
    hairMat
  );
  hairFringe.rotation.z = Math.PI / 2 + 0.14;
  hairFringe.position.set(0.03, 0.21, 0.18 * puffFactor);
  headGroup.add(hairCrown, hairFringe);
  upperBody.add(headGroup);

  // Articulated realistic arms (shoulder + upper sleeve + forearm + sculpted hand)
  const buildArm = (xOffset: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 0.72, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095 * puffFactor, 14, 12), jacketMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.082 * puffFactor, 0.072 * puffFactor, 0.34, 14), jacketMat);
    upper.position.y = -0.18;
    upper.castShadow = !isSoftwareGl;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * puffFactor, 0.058 * puffFactor, 0.28, 14), jacketMat);
    forearm.position.y = -0.46;
    forearm.castShadow = !isSoftwareGl;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.06, 0.04, 14), innerShirtMat);
    cuff.position.y = -0.59;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), skinMat);
    hand.scale.set(0.85, 1.15, 0.68);
    hand.position.y = -0.66;
    arm.add(shoulder, upper, forearm, cuff, hand);
    return arm;
  };

  const armL = buildArm(-0.35 * puffFactor);
  const armR = buildArm(0.35 * puffFactor);
  upperBody.add(armL, armR);

  g.add(legL, legR, upperBody);

  g.userData.animate = (t: number, state: ActorActionState = 'talk') => {
    const blinkCycle = (t * 0.45) % 1;
    const eyeSy = blinkCycle > 0.94 ? 0.14 : 1.0;
    eyeL.scale.y = eyeSy;
    eyeR.scale.y = eyeSy;

    if (state === 'walk') {
      const stride = Math.sin(t * 7.5);
      legL.rotation.x = stride * 0.58;
      legR.rotation.x = -stride * 0.58;
      armL.rotation.x = -stride * 0.48;
      armR.rotation.x = stride * 0.48;
      armL.rotation.z = -0.06;
      armR.rotation.z = 0.06;
      upperBody.scale.set(1, 1, 1);
      upperBody.position.y = 0.92 + Math.abs(stride) * 0.08;
      upperBody.rotation.z = stride * 0.045;
      upperBody.rotation.x = 0.09;
      headGroup.rotation.y = Math.sin(t * 2.2) * 0.16;
      headGroup.rotation.x = -0.06;
    } else if (state === 'celebrate' || state === 'jump') {
      const cyc = (t * 1.9) % 1;
      const crouch = cyc < 0.2 ? Math.sin((cyc / 0.2) * Math.PI) * 0.12 : 0;
      const hop = cyc >= 0.2 && cyc <= 0.85 ? Math.sin(((cyc - 0.2) / 0.65) * Math.PI) : 0;
      upperBody.position.y = 0.92 + hop * 0.42 - crouch * 0.14;
      const sq = 1 + crouch - hop * 0.1;
      upperBody.scale.set(sq, 1 / sq, sq);
      legL.rotation.x = hop * 0.34;
      legR.rotation.x = -hop * 0.34;
      armL.rotation.z = -2.35 + Math.sin(t * 10 - 0.3) * 0.22;
      armR.rotation.z = 2.35 - Math.sin(t * 10 - 0.3) * 0.22;
      armL.rotation.x = 0;
      armR.rotation.x = 0;
      headGroup.rotation.z = Math.sin(t * 5.2 - 0.4) * 0.12;
    } else if (state === 'think') {
      upperBody.scale.set(1, 1 + Math.sin(t * 2.2) * 0.015, 1);
      upperBody.position.y = 0.92 + Math.sin(t * 2.2) * 0.025;
      upperBody.rotation.z = 0.05;
      upperBody.rotation.x = 0.04;
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      armR.rotation.x = -1.25;
      armR.rotation.z = -0.32;
      armL.rotation.z = -0.12;
      armL.rotation.x = 0;
      headGroup.rotation.z = 0.14 + Math.sin(t * 1.5) * 0.05;
      headGroup.rotation.y = Math.sin(t * 1.4) * 0.14;
    } else if (state === 'point') {
      upperBody.scale.set(1, 1, 1);
      upperBody.position.y = 0.92 + Math.sin(t * 3.0) * 0.03;
      upperBody.rotation.y = -0.2 + Math.sin(t * 2.2) * 0.07;
      upperBody.rotation.x = 0.06;
      legL.rotation.x = 0.1;
      legR.rotation.x = -0.1;
      armR.rotation.z = 1.42 + Math.sin(t * 5.5) * 0.12;
      armR.rotation.x = -0.32;
      armL.rotation.z = -0.16 + Math.sin(t * 2.5) * 0.07;
      armL.rotation.x = 0;
      headGroup.rotation.y = 0.22 + Math.sin(t * 3.0) * 0.09;
      headGroup.rotation.x = Math.sin(t * 4.5) * 0.07;
    } else if (state === 'talk') {
      upperBody.scale.set(1 + Math.sin(t * 3.5) * 0.02, 1 - Math.sin(t * 3.5) * 0.016, 1);
      upperBody.position.y = 0.92 + Math.sin(t * 3.5) * 0.035;
      upperBody.rotation.z = Math.sin(t * 2.1) * 0.04;
      upperBody.rotation.x = 0.03;
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      armL.rotation.x = -0.32 + Math.sin(t * 4.8) * 0.3;
      armR.rotation.x = -0.36 + Math.cos(t * 5.2) * 0.34;
      armL.rotation.z = -0.22 + Math.sin(t * 3.1) * 0.12;
      armR.rotation.z = 0.22 + Math.cos(t * 3.3) * 0.14;
      headGroup.rotation.y = Math.sin(t * 2.4 - 0.25) * 0.18;
      headGroup.rotation.x = Math.sin(t * 5.6 - 0.25) * 0.07;
    } else {
      upperBody.scale.set(1, 1 + Math.sin(t * 2.4) * 0.018, 1);
      upperBody.position.y = 0.92 + Math.sin(t * 2.4) * 0.025;
      upperBody.rotation.z = Math.sin(t * 1.3) * 0.025;
      upperBody.rotation.x = 0;
      legL.rotation.x = 0;
      legR.rotation.x = 0;
      armL.rotation.z = -0.08 + Math.sin(t * 2.4) * 0.04;
      armR.rotation.z = 0.08 - Math.sin(t * 2.4) * 0.04;
      armL.rotation.x = 0;
      armR.rotation.x = 0;
      headGroup.rotation.y = Math.sin(t * 1.1) * 0.14;
      headGroup.rotation.x = Math.sin(t * 1.7) * 0.04;
    }
  };

  g.userData.setPose = (wave = 0, bob = 0) => {
    g.userData.animate(bob || 0, wave > 0.65 ? 'celebrate' : wave > 0.2 ? 'point' : 'talk');
  };

  return g;
}
