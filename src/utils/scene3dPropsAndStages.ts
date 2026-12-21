import * as THREE from 'three';
import { remotionSpring, SPRING_PRESETS } from './remotionMotion';
import {
  createContactShadowMesh,
  type StyleMatOptions,
  type StyleSharedResources,
} from './scene3dStylesAndActors';

export type RealisticPropKind =
  | 'house'
  | 'airplane'
  | 'coffee-cup'
  | 'laptop'
  | 'food-bowl'
  | 'volcano'
  | 'solar-panel'
  | 'books'
  | 'cloud-rain'
  | 'gold-bars'
  | 'earth'
  | 'lab-flask';

type MakeMatFn = (hex: string | number, opts?: StyleMatOptions) => THREE.Material;

/**
 * 1-line smooth LatheGeometry builder for cups, bottles, bowls, vases, apples, rockets, lamps, etc.
 */
export function createLatheMesh(
  points2D: Array<[number, number]>,
  color: string | number,
  makeMat: MakeMatFn,
  isSoftwareGl: boolean,
  opts: StyleMatOptions & { segments?: number } = {}
): THREE.Mesh {
  const pts = points2D.map(([x, y]) => new THREE.Vector2(Math.max(0.001, x), y));
  const geo = new THREE.LatheGeometry(pts, opts.segments ?? 28);
  const mesh = new THREE.Mesh(
    geo,
    makeMat(color, { flatShading: false, ...opts })
  );
  mesh.castShadow = !isSoftwareGl;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 1-line beveled ExtrudeGeometry builder for contoured cars, wings, leaves, guitars, fish, crowns, shields, etc.
 */
export function createExtrudeMesh(
  points2D: Array<[number, number]>,
  depth: number,
  color: string | number,
  makeMat: MakeMatFn,
  isSoftwareGl: boolean,
  opts: StyleMatOptions & { bevel?: number } = {}
): THREE.Mesh {
  const shape = new THREE.Shape();
  if (points2D.length > 0) {
    shape.moveTo(points2D[0][0], points2D[0][1]);
    for (let i = 1; i < points2D.length; i++) {
      shape.lineTo(points2D[i][0], points2D[i][1]);
    }
    shape.closePath();
  }
  const bevelSize = opts.bevel ?? Math.min(0.06, depth * 0.14);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, depth),
    bevelEnabled: bevelSize > 0.001,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(
    geo,
    makeMat(color, { flatShading: false, ...opts })
  );
  mesh.castShadow = !isSoftwareGl;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 1-line curved TubeGeometry builder for branches, pipes, handles, tails, rivers, cables, rainbows, etc.
 */
export function createTubeMesh(
  points3D: Array<[number, number, number]>,
  radius: number,
  color: string | number,
  makeMat: MakeMatFn,
  isSoftwareGl: boolean,
  opts: StyleMatOptions & { tubularSegments?: number; radialSegments?: number } = {}
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(
    points3D.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  );
  const geo = new THREE.TubeGeometry(
    curve,
    opts.tubularSegments ?? 24,
    Math.max(0.01, radius),
    opts.radialSegments ?? 12,
    false
  );
  const mesh = new THREE.Mesh(
    geo,
    makeMat(color, { flatShading: false, ...opts })
  );
  mesh.castShadow = !isSoftwareGl;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Multi-stage beat container factory: ensures EVERY beat in a 1-minute video has its own fresh,
 * distinct 3D scene instead of orbiting a single static object.
 */
export function createBeatStages(root: THREE.Group, count: number): THREE.Group[] {
  const safeCount = Math.max(1, Math.min(24, Math.round(count) || 1));
  const stages: THREE.Group[] = [];
  for (let i = 0; i < safeCount; i++) {
    const stage = new THREE.Group();
    stage.name = `beat-stage-${i}`;
    stage.visible = i === 0;
    root.add(stage);
    stages.push(stage);
  }
  return stages;
}

/**
 * Activates the current beat's 3D stage with a crisp Remotion spring entrance and hides other stages.
 */
export function activateBeatStage(
  stages: THREE.Group[],
  beatIdx: number,
  localFrame: number,
  fps = 30
): THREE.Group | null {
  if (!Array.isArray(stages) || stages.length === 0) return null;
  const activeIdx = Math.max(0, Math.min(stages.length - 1, beatIdx % stages.length));
  const enter = remotionSpring({
    frame: localFrame,
    fps,
    config: SPRING_PRESETS.snappy,
    from: 0,
    to: 1,
  });
  const scale = 0.86 + enter * 0.14;
  const liftY = (1 - enter) * -0.35;

  for (let i = 0; i < stages.length; i++) {
    const st = stages[i];
    if (i === activeIdx) {
      st.visible = true;
      st.scale.setScalar(scale);
      st.position.y = liftY;
    } else {
      st.visible = false;
    }
  }
  return stages[activeIdx];
}

function makeEarthTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep rich ocean gradient
    const ocean = ctx.createLinearGradient(0, 0, 0, 256);
    ocean.addColorStop(0, '#E2F1FF');
    ocean.addColorStop(0.11, '#1E78C8');
    ocean.addColorStop(0.5, '#0E5EA8');
    ocean.addColorStop(0.89, '#1B6EB8');
    ocean.addColorStop(1, '#E2F1FF');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, 512, 256);

    // Sculpted stylized continents (Americas, Eurasia, Africa, Indonesia/Australia)
    const landShapes: Array<Array<[number, number]>> = [
      // North America
      [[60, 48], [135, 38], [152, 78], [125, 118], [95, 126], [70, 96]],
      // South America
      [[124, 134], [158, 146], [166, 185], [140, 224], [122, 198], [116, 158]],
      // Europe & Asia
      [[235, 42], [355, 36], [428, 66], [412, 118], [355, 136], [308, 124], [272, 102], [238, 86]],
      // Africa
      [[242, 104], [295, 108], [312, 148], [288, 204], [260, 192], [236, 146]],
      // Nusantara / Indonesia archipelago & Australia
      [[370, 142], [408, 146], [416, 156], [374, 154]],
      [[396, 168], [448, 174], [454, 212], [412, 218], [390, 194]],
    ];
    landShapes.forEach((poly, idx) => {
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath();
      ctx.fillStyle = idx % 2 === 0 ? '#4CAF50' : '#3E9A46';
      ctx.fill();
      ctx.strokeStyle = '#7ED957';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Subtle wispy white clouds
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 18; i++) {
      const cx = ((i * 79) % 480) + 16;
      const cy = 38 + ((i * 53) % 180);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 26 + (i % 3) * 10, 7 + (i % 2) * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLaptopScreenTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, 512, 320);
    // Top bar
    ctx.fillStyle = '#162033';
    ctx.fillRect(0, 0, 512, 36);
    ['#EF4444', '#F59E0B', '#22C55E'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(22 + i * 18, 18, 5, 0, Math.PI * 2);
      ctx.fill();
    });
    // Dashboard cards & crisp glowing chart bars
    ctx.fillStyle = '#131D30';
    ctx.fillRect(24, 56, 210, 110);
    ctx.fillRect(254, 56, 234, 240);
    ctx.fillRect(24, 184, 210, 112);

    const bars = [58, 92, 134, 110, 168, 195];
    bars.forEach((h, i) => {
      ctx.fillStyle = i === bars.length - 1 ? accentHex : '#38BDF8';
      ctx.fillRect(276 + i * 32, 276 - h, 20, h);
    });
    // Left code/metric lines
    ctx.fillStyle = accentHex;
    ctx.fillRect(42, 78, 96, 14);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(42, 106, 155, 8);
    ctx.fillRect(42, 124, 130, 8);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(42, 208, 120, 16);
    ctx.fillStyle = '#64748B';
    ctx.fillRect(42, 238, 165, 8);
    ctx.fillRect(42, 256, 140, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSolarGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F2B6B';
    ctx.fillRect(0, 0, 512, 384);
    // Individual silicon cells
    const cols = 6;
    const rows = 4;
    const cw = 512 / cols;
    const ch = 384 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#163B8A' : '#123378';
        ctx.fillRect(c * cw + 4, r * ch + 4, cw - 8, ch - 8);
      }
    }
    // Silver busbars
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    for (let c = 1; c < cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, 384);
      ctx.stroke();
    }
    for (let r = 1; r < rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * ch);
      ctx.lineTo(512, r * ch);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 12 Instantly Recognizable, Multi-Part Sculpted 3D Real-World Props.
 * Built with LatheGeometry, ExtrudeGeometry, TubeGeometry, and procedural textures
 * so subjects genuinely resemble their real-world counterparts.
 */
export function createRealisticProp(
  kind: RealisticPropKind,
  resources: StyleSharedResources,
  makeMat: MakeMatFn,
  isSoftwareGl: boolean,
  primaryHex?: string | number,
  accentHex?: string | number
): THREE.Group {
  const g = new THREE.Group();
  const naturalPrimary = primaryHex ?? '#EAE2D6';
  const naturalAccent = accentHex ?? '#9B4730';

  if (kind === 'house') {
    g.add(createContactShadowMesh(resources, 2.55, 0.54));

    const wallCol = primaryHex ?? '#EFE8DC';
    const roofCol = accentHex ?? '#9B4730';
    const woodMat = makeMat('#6B472B', { surface: 'wood', roughness: 0.78, flatShading: false });
    const trimMat = makeMat('#E6DFD3', { surface: 'stone', roughness: 0.62, flatShading: false });
    const stoneMat = makeMat('#6E7073', { surface: 'stone', roughness: 0.9, flatShading: false });
    const brickMat = makeMat('#8B3E2F', { surface: 'stone', roughness: 0.88, flatShading: false });

    // Textured stone foundation + plinth rim
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.3, 2.34), stoneMat);
    base.position.y = 0.15;
    base.receiveShadow = true;
    g.add(base);

    // Warm plaster walls
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.68, 2.08),
      makeMat(wallCol, { surface: 'stone', roughness: 0.84, flatShading: false })
    );
    walls.position.y = 1.14;
    walls.castShadow = !isSoftwareGl;
    walls.receiveShadow = true;
    g.add(walls);

    // Architectural corner pilasters for depth
    [[-1.29, -1.03], [1.29, -1.03], [-1.29, 1.03], [1.29, 1.03]].forEach(([px, pz]) => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.14), trimMat);
      pilaster.position.set(px, 1.14, pz);
      g.add(pilaster);
    });

    // Gable triangular infill
    const gable = createExtrudeMesh(
      [[-1.29, 0], [0, 0.96], [1.29, 0]],
      2.06,
      wallCol,
      makeMat,
      isSoftwareGl,
      { surface: 'stone', roughness: 0.84, bevel: 0 }
    );
    gable.position.set(0, 1.97, 0);
    g.add(gable);

    // Pitched terracotta shingle roof with eaves overhang
    const roof = createExtrudeMesh(
      [[-1.66, -0.02], [0, 1.2], [1.66, -0.02], [1.48, -0.15], [0, 0.96], [-1.48, -0.15]],
      2.48,
      roofCol,
      makeMat,
      isSoftwareGl,
      { surface: 'roof', roughness: 0.78, bevel: 0.03 }
    );
    roof.position.set(0, 1.98, 0);
    g.add(roof);

    // Roof ridge cap beam
    const ridgeCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 2.54, 12),
      makeMat(roofCol, { surface: 'roof', roughness: 0.74, flatShading: false })
    );
    ridgeCap.rotation.x = Math.PI / 2;
    ridgeCap.position.set(0, 3.16, 0);
    g.add(ridgeCap);

    // Brick chimney + stone cap + subtle chimney flue
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.98, 0.42), brickMat);
    chimney.position.set(0.76, 2.68, -0.38);
    chimney.castShadow = !isSoftwareGl;
    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), stoneMat);
    chimneyCap.position.set(0.76, 3.19, -0.38);
    g.add(chimney, chimneyCap);

    const smokes: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.15 + i * 0.035, 14, 12),
        makeMat('#E6E9EE', { surface: 'matte', transparent: true, opacity: 0.45, roughness: 0.96, flatShading: false })
      );
      puff.position.set(0.76, 3.3 + i * 0.32, -0.38);
      g.add(puff);
      smokes.push(puff);
    }

    // Covered timber front porch canopy + columns + oak paneled door
    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 0.08, 0.56),
      makeMat(roofCol, { surface: 'roof', roughness: 0.78, flatShading: false })
    );
    porchRoof.position.set(-0.5, 1.54, 1.28);
    porchRoof.rotation.x = 0.22;
    porchRoof.castShadow = !isSoftwareGl;
    g.add(porchRoof);

    [-0.92, -0.08].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.24, 12), woodMat);
      post.position.set(px, 0.9, 1.48);
      post.castShadow = !isSoftwareGl;
      g.add(post);
    });

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.18, 0.1), trimMat);
    doorFrame.position.set(-0.5, 0.89, 1.04);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.1, 0.12), woodMat);
    door.position.set(-0.5, 0.85, 1.05);
    const doorPanelTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.36, 0.03),
      makeMat('#563720', { surface: 'wood', roughness: 0.75, flatShading: false })
    );
    doorPanelTop.position.set(-0.5, 1.12, 1.11);
    const doorPanelBot = doorPanelTop.clone();
    doorPanelBot.position.y = 0.62;
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 12, 10),
      makeMat('#C8A44B', { surface: 'metal', metalness: 0.86, roughness: 0.22, flatShading: false })
    );
    knob.position.set(-0.3, 0.84, 1.13);
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.54), stoneMat);
    step1.position.set(-0.5, 0.22, 1.3);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.34), stoneMat);
    step2.position.set(-0.5, 0.06, 1.66);
    g.add(doorFrame, door, doorPanelTop, doorPanelBot, knob, step1, step2);

    // Helper for realistic recessed multi-pane window with wooden shutters & flower box
    const buildWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.09), trimMat);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.54, 0.07),
        makeMat('#B8D0DF', {
          surface: 'glass',
          emissive: '#E5B974',
          emissiveIntensity: 0.22,
          roughness: 0.12,
          metalness: 0.18,
          flatShading: false,
        })
      );
      glass.position.z = 0.02;
      const barH = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.04, 0.1), trimMat);
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.1), trimMat);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 0.16), stoneMat);
      sill.position.y = -0.35;
      // Dark timber shutters
      const shutterMat = makeMat('#42514A', { surface: 'wood', roughness: 0.74, flatShading: false });
      [-0.47, 0.47].forEach((sx) => {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.04), shutterMat);
        sh.position.set(sx, 0, 0.03);
        wg.add(sh);
      });
      // Timber planter box under window
      const planter = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.16), woodMat);
      planter.position.set(0, -0.45, 0.09);
      const greenery = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 10),
        makeMat('#3E6B35', { surface: 'foliage', roughness: 0.86, flatShading: false })
      );
      greenery.scale.set(2.2, 0.65, 0.75);
      greenery.position.set(0, -0.36, 0.1);
      wg.add(frame, glass, barH, barV, sill, planter, greenery);
      return wg;
    };

    g.add(buildWindow(0.6, 1.18, 1.05, 0));
    g.add(buildWindow(1.31, 1.18, 0, Math.PI / 2));

    // Clustered organic shrubs beside the house
    [
      [-1.52, 0.28, 0.88, 0.32],
      [-1.32, 0.2, 1.14, 0.22],
      [1.52, 0.3, 0.82, 0.34],
      [1.34, 0.2, 1.12, 0.24],
    ].forEach(([bx, by, bz, r], idx) => {
      const bush = new THREE.Mesh(
        new THREE.SphereGeometry(r, 16, 12),
        makeMat(idx % 2 === 0 ? '#3A6633' : '#4A763E', {
          surface: 'foliage',
          roughness: 0.88,
          flatShading: false,
        })
      );
      bush.position.set(bx, by, bz);
      bush.scale.set(1.12, 0.84, 0.94);
      bush.castShadow = !isSoftwareGl;
      g.add(bush);
    });

    g.userData.animate = (t: number) => {
      smokes.forEach((p, i) => {
        const cyc = (t * 0.5 + i * 0.25) % 1;
        p.position.set(0.76 + Math.sin(t * 1.6 + i) * 0.16 + cyc * 0.32, 3.24 + cyc * 1.35, -0.38);
        p.scale.setScalar(0.55 + cyc * 1.1);
      });
    };
    return g;
  }

  if (kind === 'airplane') {
    const plane = new THREE.Group();
    plane.position.y = 1.9;

    const liveryHex = accentHex ?? '#1E3C64';
    const bodyHex = primaryHex ?? '#EDF0F4';

    // Smooth tapered aerodynamic fuselage
    const fuselage = createLatheMesh(
      [
        [0.01, -2.2], [0.14, -1.82], [0.27, -1.12], [0.36, -0.25],
        [0.37, 1.0], [0.33, 1.58], [0.21, 1.94], [0.01, 2.18],
      ],
      bodyHex,
      makeMat,
      isSoftwareGl,
      { surface: 'carpaint', roughness: 0.24, metalness: 0.28, segments: 32 }
    );
    fuselage.rotation.x = Math.PI / 2;
    plane.add(fuselage);

    // Metallic lower belly fairing
    const belly = new THREE.Mesh(
      new THREE.CylinderGeometry(0.365, 0.365, 2.15, 28, 1, false, Math.PI * 0.15, Math.PI * 0.7),
      makeMat('#C9D1DA', { surface: 'metal', roughness: 0.32, metalness: 0.55, flatShading: false })
    );
    belly.rotation.x = Math.PI / 2;
    belly.rotation.z = Math.PI;
    belly.position.set(0, -0.02, 0.1);
    plane.add(belly);

    // Airline livery stripe
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.376, 0.376, 2.2, 28, 1, true),
      makeMat(liveryHex, { surface: 'carpaint', roughness: 0.28, metalness: 0.22, flatShading: false })
    );
    stripe.rotation.x = Math.PI / 2;
    stripe.scale.set(1, 1, 0.12);
    stripe.position.set(0, -0.03, 0.14);
    plane.add(stripe);

    // Passenger window porthole strips along left & right fuselage
    const winMat = makeMat('#1D2838', { surface: 'glass', roughness: 0.1, metalness: 0.55, flatShading: false });
    for (let i = 0; i < 9; i++) {
      const wz = -0.65 + i * 0.22;
      [-0.355, 0.355].forEach((wx) => {
        const w = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.02, 4, 8), winMat);
        w.position.set(wx, 0.08, wz);
        w.rotation.z = wx > 0 ? -0.18 : 0.18;
        plane.add(w);
      });
    }

    // Wrap-around dark optical cockpit windshield
    const cockpit = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 22, 16, 0, Math.PI, 0, Math.PI * 0.44),
      makeMat('#15202E', { surface: 'glass', roughness: 0.08, metalness: 0.5, flatShading: false })
    );
    cockpit.position.set(0, 0.13, 1.48);
    cockpit.rotation.x = 0.28;
    plane.add(cockpit);

    // Swept aluminum main wings + upturned winglets
    const wingShape: Array<[number, number]> = [
      [0, 0.56], [2.48, -0.42], [2.48, -0.76], [0, -0.28],
      [-2.48, -0.76], [-2.48, -0.42],
    ];
    const wings = createExtrudeMesh(wingShape, 0.075, '#DCE2EA', makeMat, isSoftwareGl, {
      surface: 'metal',
      roughness: 0.28,
      metalness: 0.48,
      bevel: 0.018,
    });
    wings.rotation.x = Math.PI / 2;
    wings.position.set(0, -0.05, 0.15);
    plane.add(wings);

    [-2.46, 2.46].forEach((wx) => {
      const winglet = createExtrudeMesh(
        [[0, 0], [0, 0.34], [-0.16, 0.34], [-0.34, 0]],
        0.04,
        liveryHex,
        makeMat,
        isSoftwareGl,
        { surface: 'carpaint', roughness: 0.26, bevel: 0.01 }
      );
      winglet.rotation.y = Math.PI / 2;
      winglet.rotation.z = wx > 0 ? -0.18 : 0.18;
      winglet.position.set(wx, -0.04, -0.45);
      plane.add(winglet);
    });

    // Vertical tail fin
    const fin = createExtrudeMesh(
      [[0, 0], [0, 1.08], [-0.46, 1.08], [-0.98, 0]],
      0.068,
      liveryHex,
      makeMat,
      isSoftwareGl,
      { surface: 'carpaint', roughness: 0.26, bevel: 0.018 }
    );
    fin.rotation.y = Math.PI / 2;
    fin.position.set(0, 0.18, -1.26);
    plane.add(fin);

    // Horizontal tail stabilizers
    const hTail = createExtrudeMesh(
      [[0, 0.22], [0.96, -0.22], [0.96, -0.44], [0, -0.15], [-0.96, -0.44], [-0.96, -0.22]],
      0.048,
      '#DCE2EA',
      makeMat,
      isSoftwareGl,
      { surface: 'metal', roughness: 0.3, metalness: 0.45, bevel: 0.014 }
    );
    hTail.rotation.x = Math.PI / 2;
    hTail.position.set(0, 0.08, -1.64);
    plane.add(hTail);

    // Twin turbofan engines with intake silver lip rings, spinning blades, and exhaust cones
    const fans: THREE.Mesh[] = [];
    const intakeMat = makeMat('#D2D8E0', { surface: 'metal', roughness: 0.2, metalness: 0.8, flatShading: false });
    [-0.95, 0.95].forEach((ex) => {
      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.175, 0.145, 0.72, 24),
        makeMat('#C8D0DA', { surface: 'metal', roughness: 0.28, metalness: 0.55, flatShading: false })
      );
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(ex, -0.24, 0.32);

      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 10, 24), intakeMat);
      lip.position.set(ex, -0.24, 0.67);

      const fan = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12),
        makeMat('#20262E', { surface: 'metal', roughness: 0.35, metalness: 0.75, flatShading: false })
      );
      fan.rotation.x = Math.PI / 2;
      fan.position.set(ex, -0.24, 0.64);

      const exhaust = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.24, 16),
        makeMat('#474E58', { surface: 'metal', roughness: 0.42, metalness: 0.72, flatShading: false })
      );
      exhaust.rotation.x = -Math.PI / 2;
      exhaust.position.set(ex, -0.24, -0.14);

      plane.add(nacelle, lip, fan, exhaust);
      fans.push(fan);
    });

    g.add(plane);
    g.add(createContactShadowMesh(resources, 1.55, 0.28));

    g.userData.animate = (t: number) => {
      plane.position.y = 1.9 + Math.sin(t * 2.0) * 0.2;
      plane.rotation.z = Math.sin(t * 1.3) * 0.14;
      plane.rotation.x = Math.cos(t * 1.5) * 0.06;
      fans.forEach((f) => {
        f.rotation.y = t * 18;
      });
    };
    return g;
  }

  if (kind === 'coffee-cup') {
    g.add(createContactShadowMesh(resources, 1.35, 0.48));
    const porcelainHex = primaryHex ?? '#F3EFE6';

    // Glazed porcelain saucer with recessed well
    const saucer = createLatheMesh(
      [[0.01, 0], [0.85, 0], [1.24, 0.12], [1.3, 0.18], [1.2, 0.21], [0.78, 0.08], [0.01, 0.08]],
      porcelainHex,
      makeMat,
      isSoftwareGl,
      { surface: 'ceramic', roughness: 0.18, metalness: 0.04, segments: 32 }
    );
    g.add(saucer);

    // Smooth glazed ceramic mug body
    const mug = createLatheMesh(
      [
        [0.01, 0.08], [0.6, 0.08], [0.75, 0.28], [0.86, 1.15],
        [0.88, 1.52], [0.82, 1.56], [0.76, 1.52], [0.72, 1.15], [0.58, 0.22], [0.01, 0.22],
      ],
      porcelainHex,
      makeMat,
      isSoftwareGl,
      { surface: 'ceramic', roughness: 0.2, metalness: 0.04, segments: 32 }
    );
    g.add(mug);

    // Ergonomic curved mug handle
    const handle = createTubeMesh(
      [[0.78, 1.32, 0], [1.22, 1.28, 0], [1.26, 0.82, 0], [0.74, 0.56, 0]],
      0.082,
      porcelainHex,
      makeMat,
      isSoftwareGl,
      { surface: 'ceramic', roughness: 0.2 }
    );
    g.add(handle);

    // Rich dark roast espresso + warm golden-brown crema foam
    const coffee = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.74, 0.08, 32),
      makeMat('#3A1A0A', { surface: 'glass', roughness: 0.14, metalness: 0.08, flatShading: false })
    );
    coffee.position.y = 1.38;
    const crema = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.052, 12, 28),
      makeMat('#C89A64', { surface: 'matte', roughness: 0.62, flatShading: false })
    );
    crema.rotation.x = Math.PI / 2;
    crema.position.y = 1.43;
    const latteDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 10),
      makeMat('#E5D5BC', { surface: 'matte', roughness: 0.68, flatShading: false })
    );
    latteDot.scale.set(1.2, 0.25, 1.2);
    latteDot.position.y = 1.43;
    g.add(coffee, crema, latteDot);

    // Rising wispy steam ribbons
    const steams: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const s = createTubeMesh(
        [
          [(i - 1) * 0.24, 0, 0],
          [(i - 1) * 0.24 + 0.11, 0.35, 0.05],
          [(i - 1) * 0.24 - 0.09, 0.72, -0.05],
          [(i - 1) * 0.24 + 0.07, 1.08, 0],
        ],
        0.036,
        '#EEF1F5',
        makeMat,
        isSoftwareGl,
        { surface: 'matte', transparent: true, opacity: 0.34, roughness: 0.96 }
      );
      s.position.y = 1.55;
      g.add(s);
      steams.push(s);
    }

    g.userData.animate = (t: number) => {
      steams.forEach((s, i) => {
        const cyc = (t * 0.6 + i * 0.33) % 1;
        s.position.y = 1.48 + cyc * 0.72;
        s.rotation.y = t * 1.0 + i * 2;
        s.scale.set(0.8 + cyc * 0.45, 0.7 + Math.sin(cyc * Math.PI) * 0.45, 0.8 + cyc * 0.45);
      });
      g.rotation.y = Math.sin(t * 0.75) * 0.22;
    };
    return g;
  }

  if (kind === 'laptop') {
    g.add(createContactShadowMesh(resources, 1.75, 0.48));
    const chassisHex = primaryHex ?? '#BAC2CC';

    // Anodized machined aluminum unibody base
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.52, 0.1, 1.74),
      makeMat(chassisHex, { surface: 'metal', roughness: 0.28, metalness: 0.76, flatShading: false })
    );
    base.position.y = 0.055;
    base.castShadow = !isSoftwareGl;
    g.add(base);

    // Dark recessed keyboard well + subtle key rows + glass trackpad
    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(2.16, 0.02, 0.84),
      makeMat('#1C2129', { surface: 'matte', roughness: 0.62, flatShading: false })
    );
    kb.position.set(0, 0.11, -0.18);
    g.add(kb);
    const keyRowMat = makeMat('#2B323D', { surface: 'matte', roughness: 0.55, flatShading: false });
    for (let r = 0; r < 4; r++) {
      const row = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.014, 0.14), keyRowMat);
      row.position.set(0, 0.122, -0.48 + r * 0.2);
      g.add(row);
    }

    const trackpad = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.014, 0.48),
      makeMat('#A3ACB8', { surface: 'metal', roughness: 0.24, metalness: 0.52, flatShading: false })
    );
    trackpad.position.set(0, 0.112, 0.52);
    g.add(trackpad);

    // Hinged aluminum lid with realistic thin dark bezel & glowing display
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.105, -0.83);

    const hinge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 1.68, 14),
      makeMat('#2B313B', { surface: 'metal', roughness: 0.35, metalness: 0.65, flatShading: false })
    );
    hinge.rotation.z = Math.PI / 2;
    lidPivot.add(hinge);

    const lidBack = new THREE.Mesh(
      new THREE.BoxGeometry(2.52, 1.62, 0.065),
      makeMat(chassisHex, { surface: 'metal', roughness: 0.26, metalness: 0.78, flatShading: false })
    );
    lidBack.position.set(0, 0.82, -0.02);
    lidBack.castShadow = !isSoftwareGl;

    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 1.54, 0.02),
      makeMat('#12161E', { surface: 'glass', roughness: 0.14, flatShading: false })
    );
    bezel.position.set(0, 0.82, 0.022);

    const screenTex = makeLaptopScreenTexture(String(accentHex ?? '#2B6CB0'));
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.28, 1.38),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: new THREE.Color('#FFFFFF'),
        emissiveIntensity: 0.55,
        roughness: 0.14,
      })
    );
    screen.position.set(0, 0.82, 0.038);

    lidPivot.add(lidBack, bezel, screen);
    lidPivot.rotation.x = -0.2;
    g.add(lidPivot);

    g.userData.animate = (t: number, progress = 1) => {
      const openAngle = -0.2 - (1 - Math.min(1, progress)) * 1.05;
      lidPivot.rotation.x = openAngle + Math.sin(t * 1.4) * 0.025;
      g.rotation.y = Math.sin(t * 0.68) * 0.22;
    };
    return g;
  }

  if (kind === 'earth') {
    const earthGroup = new THREE.Group();
    earthGroup.position.y = 1.9;

    const earthTex = makeEarthTexture();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 40, 32),
      new THREE.MeshStandardMaterial({
        map: earthTex,
        roughness: 0.46,
        metalness: 0.08,
      })
    );
    sphere.castShadow = !isSoftwareGl;
    earthGroup.add(sphere);

    // Subtle realistic atmospheric scatter rim
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(1.46, 36, 26),
      makeMat('#7DB3DF', {
        surface: 'glass',
        transparent: true,
        opacity: 0.16,
        emissive: '#4D8EC4',
        emissiveIntensity: 0.35,
        flatShading: false,
      })
    );
    earthGroup.add(atmo);

    // Orbiting textured rocky Moon
    const moonPivot = new THREE.Group();
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 24, 18),
      makeMat('#B8BDC4', { surface: 'stone', roughness: 0.92, flatShading: false })
    );
    moon.position.set(2.25, 0.35, 0);
    moonPivot.add(moon);
    earthGroup.add(moonPivot);

    g.add(earthGroup);
    g.add(createContactShadowMesh(resources, 1.35, 0.3));

    g.userData.animate = (t: number) => {
      sphere.rotation.y = t * 0.42;
      moonPivot.rotation.y = t * 0.85;
      earthGroup.position.y = 1.9 + Math.sin(t * 1.6) * 0.12;
    };
    return g;
  }

  if (kind === 'volcano') {
    g.add(createContactShadowMesh(resources, 2.45, 0.56));
    // Sculpted craggy basalt mountain cone with procedural ridge displacement (never a smooth lampshade!)
    const cone = createLatheMesh(
      [[0.01, 2.15], [0.56, 2.15], [0.78, 2.48], [1.26, 1.65], [1.72, 0.95], [2.15, 0.32], [2.42, 0], [0.01, 0]],
      '#4A4541',
      makeMat,
      isSoftwareGl,
      { surface: 'stone', roughness: 0.94, segments: 32 }
    );
    const posAttr = cone.geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.25 && vy > 0.04) {
        const ang = Math.atan2(vz, vx);
        const ridge =
          Math.sin(ang * 7 + vy * 1.8) * 0.11 +
          Math.cos(ang * 13 - vy * 2.4) * 0.055 +
          Math.sin(ang * 4 + 0.9) * 0.08;
        const factor = (r + ridge * Math.min(1, r / 1.1)) / r;
        posAttr.setXYZ(i, vx * factor, vy + (vy > 2.3 ? Math.sin(ang * 5) * 0.08 : 0), vz * factor);
      }
    }
    posAttr.needsUpdate = true;
    cone.geometry.computeVertexNormals();
    g.add(cone);

    // Molten magma pool inside caldera
    const lava = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.52, 0.16, 24),
      makeMat('#D94B1A', { surface: 'stone', emissive: '#D93814', emissiveIntensity: 1.05, roughness: 0.32, flatShading: false })
    );
    lava.position.y = 2.26;
    g.add(lava);

    // Glowing lava rivers carving down volcanic ridges
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + 0.4;
      const stream = createTubeMesh(
        [
          [Math.cos(ang) * 0.68, 2.38, Math.sin(ang) * 0.68],
          [Math.cos(ang + 0.12) * 1.14, 1.64, Math.sin(ang + 0.12) * 1.14],
          [Math.cos(ang - 0.08) * 1.7, 0.72, Math.sin(ang - 0.08) * 1.7],
          [Math.cos(ang) * 2.22, 0.12, Math.sin(ang) * 2.22],
        ],
        0.095,
        '#D94B1A',
        makeMat,
        isSoftwareGl,
        { surface: 'stone', emissive: '#C93812', emissiveIntensity: 0.92 }
      );
      g.add(stream);
    }

    // Erupting ash cloud puffs & incandescent embers
    const embers: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const isEmber = i % 2 === 0;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(isEmber ? 0.1 : 0.28, 12, 10),
        makeMat(isEmber ? '#E8922A' : '#4E4B48', {
          surface: 'stone',
          emissive: isEmber ? '#D95414' : '#000000',
          emissiveIntensity: isEmber ? 0.95 : 0,
          roughness: 0.92,
          flatShading: false,
        })
      );
      g.add(m);
      embers.push(m);
    }

    g.userData.animate = (t: number) => {
      lava.scale.setScalar(0.96 + Math.sin(t * 4.8) * 0.045);
      embers.forEach((e, i) => {
        const cyc = (t * 0.8 + i * 0.13) % 1;
        const a = i * 1.9 + t * 0.75;
        const spread = cyc * 1.02;
        e.position.set(
          Math.cos(a) * spread * 0.58,
          2.35 + Math.sin(cyc * Math.PI * 0.85) * 2.05,
          Math.sin(a) * spread * 0.58
        );
        e.scale.setScalar(0.5 + Math.sin(cyc * Math.PI) * 0.85);
      });
    };
    return g;
  }

  if (kind === 'solar-panel') {
    g.add(createContactShadowMesh(resources, 1.75, 0.45));
    // Galvanized steel stand post & bolted base flange
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.13, 1.25, 18),
      makeMat('#6D7682', { surface: 'metal', metalness: 0.72, roughness: 0.34, flatShading: false })
    );
    post.position.y = 0.62;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.64, 0.11, 24),
      makeMat('#525B66', { surface: 'metal', metalness: 0.65, roughness: 0.42, flatShading: false })
    );
    base.position.y = 0.055;
    g.add(post, base);

    // Tilted anodized aluminum frame + glass-laminated photovoltaic cells
    const panelPivot = new THREE.Group();
    panelPivot.position.set(0, 1.28, 0);
    panelPivot.rotation.x = 0.46;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(2.68, 0.095, 1.92),
      makeMat('#CFD6DE', { surface: 'metal', metalness: 0.82, roughness: 0.26, flatShading: false })
    );
    frame.castShadow = !isSoftwareGl;

    const gridTex = makeSolarGridTexture();
    const cells = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.74),
      new THREE.MeshStandardMaterial({
        map: gridTex,
        roughness: 0.14,
        metalness: 0.32,
      })
    );
    cells.rotation.x = -Math.PI / 2;
    cells.position.y = 0.052;
    panelPivot.add(frame, cells);
    g.add(panelPivot);

    // Warm sunlit orb above
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 24, 18),
      makeMat('#F0BE52', { emissive: '#D88D22', emissiveIntensity: 0.85, roughness: 0.25, flatShading: false })
    );
    sun.position.set(1.25, 3.05, -0.5);
    g.add(sun);

    g.userData.animate = (t: number) => {
      sun.position.y = 3.05 + Math.sin(t * 2.0) * 0.12;
      sun.scale.setScalar(0.96 + Math.sin(t * 3.8) * 0.045);
      panelPivot.rotation.y = Math.sin(t * 0.85) * 0.18;
    };
    return g;
  }

  if (kind === 'lab-flask') {
    g.add(createContactShadowMesh(resources, 1.15, 0.45));
    const liquidHex = accentHex ?? '#2A8C68';

    // Optical borosilicate Erlenmeyer flask glass shell
    const glass = createLatheMesh(
      [
        [0.01, 0], [0.95, 0], [1.02, 0.16], [0.36, 1.65],
        [0.36, 2.38], [0.46, 2.48], [0.42, 2.54], [0.3, 2.42],
      ],
      '#DCECF7',
      makeMat,
      isSoftwareGl,
      { surface: 'glass', transparent: true, opacity: 0.34, roughness: 0.06, metalness: 0.1, segments: 32 }
    );
    // Translucent reagent liquid inside
    const liquid = createLatheMesh(
      [[0.01, 0.06], [0.88, 0.06], [0.92, 0.2], [0.62, 1.0], [0.01, 1.0]],
      liquidHex,
      makeMat,
      isSoftwareGl,
      { surface: 'glass', emissive: liquidHex, emissiveIntensity: 0.35, roughness: 0.14, transparent: true, opacity: 0.86, segments: 28 }
    );
    // Cork / rubber collar ring on neck
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.37, 0.032, 10, 24),
      makeMat('#7D5C3E', { surface: 'wood', roughness: 0.82, flatShading: false })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.06;
    g.add(liquid, glass, collar);

    const bubbles: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.07 + (i % 3) * 0.025, 12, 10),
        makeMat('#EEF7FA', { surface: 'glass', emissive: liquidHex, emissiveIntensity: 0.45, roughness: 0.12, flatShading: false })
      );
      g.add(b);
      bubbles.push(b);
    }

    g.userData.animate = (t: number) => {
      bubbles.forEach((b, i) => {
        const cyc = (t * 0.85 + i * 0.17) % 1;
        b.position.set(Math.sin(t * 1.9 + i * 2) * 0.22, 0.2 + cyc * 2.05, Math.cos(t * 1.9 + i) * 0.2);
        b.scale.setScalar(0.58 + Math.sin(cyc * Math.PI) * 0.62);
      });
      g.rotation.y = Math.sin(t * 0.75) * 0.22;
    };
    return g;
  }

  if (kind === 'gold-bars') {
    g.add(createContactShadowMesh(resources, 1.7, 0.5));
    const barProfile: Array<[number, number]> = [[-0.45, 0], [0.45, 0], [0.34, 0.34], [-0.34, 0.34]];
    const barSpots: Array<[number, number, number]> = [
      [-0.5, 0.02, 0],
      [0.5, 0.02, 0],
      [0, 0.38, 0],
    ];
    const bars: THREE.Mesh[] = [];
    barSpots.forEach(([bx, by, bz]) => {
      const bar = createExtrudeMesh(barProfile, 1.38, '#D4AF37', makeMat, isSoftwareGl, {
        surface: 'metal',
        metalness: 0.9,
        roughness: 0.18,
        emissive: '#8A6212',
        emissiveIntensity: 0.12,
        bevel: 0.036,
      });
      bar.position.set(bx, by, bz);
      g.add(bar);
      bars.push(bar);
    });
    // Milled 24K bullion coins around base
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.065, 28),
        makeMat('#DFBD4A', { surface: 'metal', metalness: 0.88, roughness: 0.2, flatShading: false })
      );
      coin.position.set(Math.cos(ang) * 1.15, 0.045 + (i % 2) * 0.06, Math.sin(ang) * 0.95);
      g.add(coin);
    }

    g.userData.animate = (t: number) => {
      g.rotation.y = Math.sin(t * 0.72) * 0.3;
      bars[2].position.y = 0.38 + Math.sin(t * 2.2) * 0.035;
    };
    return g;
  }

  if (kind === 'food-bowl') {
    g.add(createContactShadowMesh(resources, 1.38, 0.48));
    // Artisanal glazed stoneware ramen/rice bowl
    const bowl = createLatheMesh(
      [[0.01, 0], [0.58, 0], [0.64, 0.16], [1.18, 0.65], [1.24, 1.02], [1.14, 1.06], [1.06, 0.98], [0.56, 0.22], [0.01, 0.22]],
      primaryHex ?? '#323A42',
      makeMat,
      isSoftwareGl,
      { surface: 'ceramic', roughness: 0.26, segments: 32 }
    );
    g.add(bowl);

    // Warm steamed rice / noodle mound
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(1.04, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
      makeMat('#F1E8D2', { surface: 'matte', roughness: 0.82, flatShading: false })
    );
    mound.position.y = 0.72;
    mound.scale.set(1, 0.65, 1);
    g.add(mound);

    // Glazed ajitama egg half (natural ivory white + rich amber yolk)
    const eggWhite = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 18, 14),
      makeMat('#F5EFE4', { surface: 'ceramic', roughness: 0.32, flatShading: false })
    );
    eggWhite.scale.set(1.2, 0.45, 0.9);
    eggWhite.position.set(-0.36, 1.18, 0.25);
    const yolk = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 12),
      makeMat('#C97A1E', { surface: 'ceramic', roughness: 0.24, flatShading: false })
    );
    yolk.position.set(-0.36, 1.26, 0.25);
    g.add(eggWhite, yolk);

    // Seared savory slices + dark roasted nori sheet
    [-0.1, 0.18].forEach((sz, idx) => {
      const slice = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.06, 18),
        makeMat('#8A4F32', { surface: 'matte', roughness: 0.68, flatShading: false })
      );
      slice.position.set(0.32, 1.14 + idx * 0.04, sz - 0.18);
      slice.rotation.z = -0.22;
      g.add(slice);
    });
    const nori = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.56, 0.025),
      makeMat('#1F2B22', { surface: 'matte', roughness: 0.86, flatShading: false })
    );
    nori.position.set(-0.62, 1.18, -0.45);
    nori.rotation.set(0.25, 0.5, 0.18);
    g.add(nori);

    // Fresh sliced scallion rings
    for (let i = 0; i < 4; i++) {
      const green = new THREE.Mesh(
        new THREE.TorusGeometry(0.1, 0.036, 8, 16),
        makeMat('#3D7A36', { surface: 'foliage', roughness: 0.64, flatShading: false })
      );
      green.rotation.x = Math.PI / 2 + 0.2;
      green.position.set(0.12 + (i % 2) * 0.26, 1.22 + (i > 1 ? 0.05 : 0), 0.1 + Math.floor(i / 2) * 0.28);
      g.add(green);
    }

    // Tapered natural bamboo chopsticks resting across rim
    [-0.08, 0.08].forEach((offset, idx) => {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.042, 2.42, 12),
        makeMat('#8C5D34', { surface: 'wood', roughness: 0.68, flatShading: false })
      );
      stick.rotation.z = Math.PI / 2 - 0.14;
      stick.rotation.y = idx === 0 ? 0.06 : -0.06;
      stick.position.set(0.32, 1.16, 0.52 + offset);
      g.add(stick);
    });

    g.userData.animate = (t: number) => {
      g.rotation.y = Math.sin(t * 0.72) * 0.26;
    };
    return g;
  }

  if (kind === 'cloud-rain') {
    const cloud = new THREE.Group();
    cloud.position.y = 2.65;
    const puffs: Array<[number, number, number, number, string]> = [
      [0, 0.2, 0, 0.78, '#EFF3F7'],
      [-0.78, -0.06, 0.08, 0.58, '#D5DDE6'],
      [0.82, -0.03, -0.06, 0.62, '#D8E0E8'],
      [-0.36, 0.42, -0.15, 0.54, '#F5F7FA'],
      [0.42, 0.38, 0.14, 0.52, '#F3F6F9'],
      [0, -0.16, 0.02, 0.64, '#C4CFD9'],
    ];
    puffs.forEach(([px, py, pz, r, col]) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(r, 22, 18),
        makeMat(col, { surface: 'matte', roughness: 0.94, flatShading: false })
      );
      m.position.set(px, py, pz);
      m.castShadow = !isSoftwareGl;
      cloud.add(m);
    });
    g.add(cloud);

    // Translucent glossy water raindrops
    const drops: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const drop = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.04, 0.19, 6, 12),
        makeMat('#7BB5DA', {
          surface: 'glass',
          transparent: true,
          opacity: 0.78,
          roughness: 0.08,
          metalness: 0.1,
          flatShading: false,
        })
      );
      g.add(drop);
      drops.push(drop);
    }

    g.userData.animate = (t: number) => {
      cloud.position.y = 2.65 + Math.sin(t * 2.0) * 0.11;
      drops.forEach((d, i) => {
        const cyc = (t * 1.42 + i * 0.17) % 1;
        const x = -0.9 + (i / 9) * 1.8;
        const z = ((i % 3) - 1) * 0.28;
        d.position.set(x, 2.15 - cyc * 2.0, z);
        d.scale.setScalar(0.8 + Math.sin(cyc * Math.PI) * 0.32);
      });
    };
    return g;
  }

  // Default / 'books': leather-bound hardcover library stack with spine ribs & gold foil bands
  g.add(createContactShadowMesh(resources, 1.5, 0.48));
  const bookSpecs: Array<[string, number, number]> = [
    [String(primaryHex ?? '#6E242B'), 0.18, 0.08],
    [String(accentHex ?? '#234938'), 0.54, -0.18],
    ['#223854', 0.9, 0.22],
  ];
  const goldFoilMat = makeMat('#C8A44B', { surface: 'metal', metalness: 0.86, roughness: 0.24, flatShading: false });
  const pageMat = makeMat('#EFE7D6', { surface: 'matte', roughness: 0.88, flatShading: false });
  bookSpecs.forEach(([col, by, rotY]) => {
    const bGroup = new THREE.Group();
    bGroup.position.y = by;
    bGroup.rotation.y = rotY;
    const coverMat = makeMat(col, { surface: 'fabric', roughness: 0.72, flatShading: false });
    const coverTop = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.048, 1.28), coverMat);
    coverTop.position.y = 0.14;
    const coverBot = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.048, 1.28), coverMat);
    coverBot.position.y = -0.14;
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 1.28, 16, 1, false, Math.PI * 0.5, Math.PI), coverMat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(-0.84, 0, 0);
    // Gold foil bands on spine
    [-0.42, 0.42].forEach((fz) => {
      const foil = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.055), goldFoilMat);
      foil.position.set(-0.98, 0, fz);
      bGroup.add(foil);
    });
    const pages = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.24, 1.2), pageMat);
    pages.position.x = 0.02;
    coverTop.castShadow = !isSoftwareGl;
    bGroup.add(coverTop, coverBot, spine, pages);
    g.add(bGroup);
  });

  // Unused natural helpers guarded cleanly
  void naturalPrimary;
  void naturalAccent;

  g.userData.animate = (t: number) => {
    g.rotation.y = Math.sin(t * 0.72) * 0.22;
  };
  return g;
}
