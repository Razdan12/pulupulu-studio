import * as THREE from 'three';

export type RealisticSurfaceType =
  | 'wood'
  | 'bark'
  | 'foliage'
  | 'soil'
  | 'grass'
  | 'stone'
  | 'metal'
  | 'fabric'
  | 'asphalt'
  | 'roof'
  | 'skin'
  | 'glass'
  | 'carpaint'
  | 'ceramic'
  | 'fur'
  | 'matte';

export interface RealisticTextureLibrary {
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  foliageMap: THREE.CanvasTexture;
  foliageBump: THREE.CanvasTexture;
  soilMap: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  subtleGrainBump: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 2,
  repeatY = 2,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-detail procedural PBR albedo + bump textures in memory.
 * Neutral-white base albedo maps multiply cleanly with any material color so
 * every surface has rich organic grain, depth, and real-world light response
 * instead of flat plastic/template solid hex fills.
 */
export function createRealisticTextureLibrary(maxAnisotropy = 4): RealisticTextureLibrary {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Wood grain (warm layered longitudinal fibers + subtle knots)
  const [woodC, woodCtx] = makeCanvas(256);
  const [woodBC, woodBCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#EAE2D6';
  woodCtx.fillRect(0, 0, 256, 256);
  woodBCtx.fillStyle = '#808080';
  woodBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.09) * 14 + Math.sin(y * 0.27) * 5;
    const tone = 212 + Math.round(wave + (hash2(y) - 0.5) * 20);
    const bTone = 128 + Math.round(wave * 1.4 + (hash2(y + 99) - 0.5) * 18);
    woodCtx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.94)}, ${Math.round(tone * 0.86)})`;
    woodCtx.fillRect(0, y, 256, 2);
    woodBCtx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
    woodBCtx.fillRect(0, y, 256, 2);
  }
  // Fine dark grain streaks
  for (let i = 0; i < 65; i++) {
    const y = hash2(i * 3.1) * 256;
    const h = 1 + hash2(i * 7.3) * 2.5;
    woodCtx.fillStyle = `rgba(95, 72, 50, ${0.08 + hash2(i * 11.7) * 0.14})`;
    woodCtx.fillRect(0, y, 256, h);
    woodBCtx.fillStyle = `rgba(60, 60, 60, ${0.15 + hash2(i * 5.9) * 0.2})`;
    woodBCtx.fillRect(0, y, 256, h);
  }
  const woodMap = finalizeTex(woodC, true, 2, 2, aniso);
  const woodBump = finalizeTex(woodBC, false, 2, 2, aniso);

  // 2. Tree bark (deep vertical furrowed fissures & lichen flecks)
  const [barkC, barkCtx] = makeCanvas(256);
  const [barkBC, barkBCtx] = makeCanvas(256);
  barkCtx.fillStyle = '#D4C8BA';
  barkCtx.fillRect(0, 0, 256, 256);
  barkBCtx.fillStyle = '#888888';
  barkBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const x = hash2(i * 5.3) * 256;
    const y = hash2(i * 9.7) * 256;
    const w = 2 + hash2(i * 2.1) * 7;
    const h = 24 + hash2(i * 6.4) * 72;
    const dark = i % 3 !== 0;
    barkCtx.fillStyle = dark ? 'rgba(68, 52, 38, 0.28)' : 'rgba(245, 238, 224, 0.22)';
    barkCtx.fillRect(x, y, w, h);
    barkBCtx.fillStyle = dark ? 'rgba(28, 28, 28, 0.45)' : 'rgba(220, 220, 220, 0.35)';
    barkBCtx.fillRect(x, y, w, h);
  }
  const barkMap = finalizeTex(barkC, true, 2, 3, aniso);
  const barkBump = finalizeTex(barkBC, false, 2, 3, aniso);

  // 3. Foliage / Leaf (organic mottled sunlit & shaded chlorophyll + micro-veins)
  const [folC, folCtx] = makeCanvas(256);
  const [folBC, folBCtx] = makeCanvas(256);
  folCtx.fillStyle = '#E6F0DF';
  folCtx.fillRect(0, 0, 256, 256);
  folBCtx.fillStyle = '#808080';
  folBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const x = hash2(i * 4.7) * 256;
    const y = hash2(i * 8.3) * 256;
    const r = 4 + hash2(i * 13.1) * 14;
    const light = i % 2 === 0;
    const grad = folCtx.createRadialGradient(x, y, 0.5, x, y, r);
    grad.addColorStop(0, light ? 'rgba(255, 255, 232, 0.24)' : 'rgba(42, 74, 34, 0.22)');
    grad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    folCtx.fillStyle = grad;
    folCtx.beginPath();
    folCtx.arc(x, y, r, 0, Math.PI * 2);
    folCtx.fill();

    folBCtx.fillStyle = light ? 'rgba(195, 195, 195, 0.28)' : 'rgba(65, 65, 65, 0.28)';
    folBCtx.beginPath();
    folBCtx.arc(x, y, r * 0.75, 0, Math.PI * 2);
    folBCtx.fill();
  }
  // Fine leaf veins
  folCtx.strokeStyle = 'rgba(255, 255, 230, 0.16)';
  folCtx.lineWidth = 1.2;
  for (let v = 0; v < 24; v++) {
    const y = (v / 24) * 256;
    folCtx.beginPath();
    folCtx.moveTo(0, y);
    folCtx.quadraticCurveTo(128, y + (hash2(v) - 0.5) * 26, 256, y);
    folCtx.stroke();
  }
  const foliageMap = finalizeTex(folC, true, 2, 2, aniso);
  const foliageBump = finalizeTex(folBC, false, 2, 2, aniso);

  // 4. Soil / Earth (rich loam clumps, mineral grit, warm clay mottling)
  const [soilC, soilCtx] = makeCanvas(256);
  const [soilBC, soilBCtx] = makeCanvas(256);
  soilCtx.fillStyle = '#D8C4AE';
  soilCtx.fillRect(0, 0, 256, 256);
  soilBCtx.fillStyle = '#808080';
  soilBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = hash2(i * 11.3) * 256;
    const y = hash2(i * 17.9) * 256;
    const r = 1.5 + hash2(i * 23.1) * 9;
    const pick = i % 4;
    soilCtx.fillStyle =
      pick === 0
        ? 'rgba(72, 46, 28, 0.3)'
        : pick === 1
          ? 'rgba(136, 94, 58, 0.25)'
          : pick === 2
            ? 'rgba(224, 198, 168, 0.24)'
            : 'rgba(92, 82, 72, 0.28)';
    soilCtx.beginPath();
    soilCtx.arc(x, y, r, 0, Math.PI * 2);
    soilCtx.fill();

    soilBCtx.fillStyle = pick === 0 ? 'rgba(35,35,35,0.4)' : 'rgba(210,210,210,0.32)';
    soilBCtx.beginPath();
    soilBCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    soilBCtx.fill();
  }
  const soilMap = finalizeTex(soilC, true, 6, 6, aniso);
  const soilBump = finalizeTex(soilBC, false, 6, 6, aniso);

  // 5. Grass Meadow (layered sunlit blades + dappled earth undertones)
  const [grC, grCtx] = makeCanvas(256);
  const [grBC, grBCtx] = makeCanvas(256);
  grCtx.fillStyle = '#C9DCBA';
  grCtx.fillRect(0, 0, 256, 256);
  grBCtx.fillStyle = '#7A7A7A';
  grBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = hash2(i * 3.7) * 256;
    const y = hash2(i * 6.9) * 256;
    const r = 8 + hash2(i * 12.3) * 22;
    grCtx.fillStyle = i % 2 === 0 ? 'rgba(168, 206, 118, 0.18)' : 'rgba(64, 108, 52, 0.18)';
    grCtx.beginPath();
    grCtx.arc(x, y, r, 0, Math.PI * 2);
    grCtx.fill();
  }
  for (let i = 0; i < 520; i++) {
    const x = hash2(i * 19.3) * 256;
    const y = hash2(i * 29.7) * 256;
    const len = 5 + hash2(i * 7.1) * 11;
    const ang = -Math.PI / 2 + (hash2(i * 13.7) - 0.5) * 0.8;
    grCtx.strokeStyle =
      i % 3 === 0 ? 'rgba(235, 248, 196, 0.34)' : i % 3 === 1 ? 'rgba(82, 138, 62, 0.34)' : 'rgba(128, 174, 86, 0.3)';
    grCtx.lineWidth = 1.4;
    grCtx.beginPath();
    grCtx.moveTo(x, y);
    grCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    grCtx.stroke();

    grBCtx.strokeStyle = i % 2 === 0 ? 'rgba(215,215,215,0.4)' : 'rgba(55,55,55,0.35)';
    grBCtx.lineWidth = 1.2;
    grBCtx.beginPath();
    grBCtx.moveTo(x, y);
    grBCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    grBCtx.stroke();
  }
  const grassMap = finalizeTex(grC, true, 7, 7, aniso);
  const grassBump = finalizeTex(grBC, false, 7, 7, aniso);

  // 6. Stone / Concrete / Stucco (mineral speckles + plaster troweling)
  const [stC, stCtx] = makeCanvas(256);
  const [stBC, stBCtx] = makeCanvas(256);
  stCtx.fillStyle = '#EAEAEA';
  stCtx.fillRect(0, 0, 256, 256);
  stBCtx.fillStyle = '#808080';
  stBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i++) {
    const x = hash2(i * 8.1) * 256;
    const y = hash2(i * 14.3) * 256;
    const r = 1 + hash2(i * 21.7) * 7;
    const v = i % 2 === 0 ? 248 : 178;
    stCtx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 5}, 0.16)`;
    stCtx.beginPath();
    stCtx.arc(x, y, r, 0, Math.PI * 2);
    stCtx.fill();

    const bv = i % 2 === 0 ? 175 : 85;
    stBCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.28)`;
    stBCtx.beginPath();
    stBCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    stBCtx.fill();
  }
  const stoneMap = finalizeTex(stC, true, 3, 3, aniso);
  const stoneBump = finalizeTex(stBC, false, 3, 3, aniso);

  // 7. Brushed Metal bump (fine anisotropic horizontal streaks)
  const [mtBC, mtBCtx] = makeCanvas(256);
  mtBCtx.fillStyle = '#808080';
  mtBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 112 + Math.round(hash2(y * 17.3) * 32);
    mtBCtx.fillStyle = `rgb(${v}, ${v}, ${v})`;
    mtBCtx.fillRect(0, y, 256, 1);
  }
  const metalBump = finalizeTex(mtBC, false, 2, 2, aniso);

  // 8. Woven Fabric bump (subtle linen/cotton cross-hatch)
  const [fbBC, fbBCtx] = makeCanvas(128);
  fbBCtx.fillStyle = '#7A7A7A';
  fbBCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      fbBCtx.fillStyle = alt ? '#A8A8A8' : '#585858';
      fbBCtx.fillRect(x, y, 3, 2);
      fbBCtx.fillStyle = alt ? '#5E5E5E' : '#9E9E9E';
      fbBCtx.fillRect(x + 1, y + 2, 2, 2);
    }
  }
  const fabricBump = finalizeTex(fbBC, false, 6, 6, aniso);

  // 9. Asphalt Road (mineral aggregate grit + subtle wear tracks)
  const [asC, asCtx] = makeCanvas(256);
  const [asBC, asBCtx] = makeCanvas(256);
  asCtx.fillStyle = '#C8CDD4';
  asCtx.fillRect(0, 0, 256, 256);
  asBCtx.fillStyle = '#808080';
  asBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = hash2(i * 15.7) * 256;
    const y = hash2(i * 27.3) * 256;
    const sz = 1 + hash2(i * 5.1) * 2.4;
    const v = 145 + Math.round(hash2(i * 33.9) * 85);
    asCtx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.32)`;
    asCtx.fillRect(x, y, sz, sz);
    asBCtx.fillStyle = i % 2 === 0 ? 'rgba(210,210,210,0.4)' : 'rgba(42,42,42,0.4)';
    asBCtx.fillRect(x, y, sz, sz);
  }
  const asphaltMap = finalizeTex(asC, true, 6, 6, aniso);
  const asphaltBump = finalizeTex(asBC, false, 6, 6, aniso);

  // 10. Roof Shingle / Terracotta Tile courses
  const [rfC, rfCtx] = makeCanvas(256);
  const [rfBC, rfBCtx] = makeCanvas(256);
  rfCtx.fillStyle = '#E5D8CE';
  rfCtx.fillRect(0, 0, 256, 256);
  rfBCtx.fillStyle = '#888888';
  rfBCtx.fillRect(0, 0, 256, 256);
  const rowH = 32;
  for (let row = 0; row < 8; row++) {
    const y = row * rowH;
    const offset = (row % 2) * 24;
    for (let x = -24; x < 280; x += 48) {
      const shade = 212 + Math.round((hash2(row * 31 + x) - 0.5) * 34);
      rfCtx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.94)}, ${Math.round(shade * 0.9)})`;
      rfCtx.fillRect(x + offset, y + 1, 46, rowH - 2);
      rfCtx.fillStyle = 'rgba(52, 34, 24, 0.25)';
      rfCtx.fillRect(x + offset, y + rowH - 3, 48, 3);

      rfBCtx.fillStyle = '#B8B8B8';
      rfBCtx.fillRect(x + offset + 1, y + 2, 44, rowH - 5);
      rfBCtx.fillStyle = '#383838';
      rfBCtx.fillRect(x + offset, y + rowH - 3, 48, 3);
    }
  }
  const roofMap = finalizeTex(rfC, true, 3, 3, aniso);
  const roofBump = finalizeTex(rfBC, false, 3, 3, aniso);

  // 11. Organic Fur / Hair directional micro-bump
  const [frBC, frBCtx] = makeCanvas(128);
  frBCtx.fillStyle = '#7E7E7E';
  frBCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    const x = hash2(i * 11.1) * 128;
    const y = hash2(i * 19.7) * 128;
    const len = 6 + hash2(i * 7.7) * 9;
    frBCtx.strokeStyle = i % 2 === 0 ? 'rgba(205,205,205,0.42)' : 'rgba(55,55,55,0.38)';
    frBCtx.lineWidth = 1.1;
    frBCtx.beginPath();
    frBCtx.moveTo(x, y);
    frBCtx.lineTo(x + (hash2(i * 3.3) - 0.5) * 2.5, y + len);
    frBCtx.stroke();
  }
  const furBump = finalizeTex(frBC, false, 4, 4, aniso);

  // 12. Subtle universal micro-grain bump (breaks sterile CG plastic flatness)
  const [grnBC, grnBCtx] = makeCanvas(128);
  grnBCtx.fillStyle = '#808080';
  grnBCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 500; i++) {
    const x = hash2(i * 23.7) * 128;
    const y = hash2(i * 41.3) * 128;
    const r = 1 + hash2(i * 13.9) * 3;
    grnBCtx.fillStyle = i % 2 === 0 ? 'rgba(160,160,160,0.22)' : 'rgba(98,98,98,0.22)';
    grnBCtx.beginPath();
    grnBCtx.arc(x, y, r, 0, Math.PI * 2);
    grnBCtx.fill();
  }
  const subtleGrainBump = finalizeTex(grnBC, false, 3, 3, aniso);

  return {
    woodMap,
    woodBump,
    barkMap,
    barkBump,
    foliageMap,
    foliageBump,
    soilMap,
    soilBump,
    grassMap,
    grassBump,
    stoneMap,
    stoneBump,
    metalBump,
    fabricBump,
    asphaltMap,
    asphaltBump,
    roofMap,
    roofBump,
    furBump,
    subtleGrainBump,
    dispose: () => {
      woodMap.dispose();
      woodBump.dispose();
      barkMap.dispose();
      barkBump.dispose();
      foliageMap.dispose();
      foliageBump.dispose();
      soilMap.dispose();
      soilBump.dispose();
      grassMap.dispose();
      grassBump.dispose();
      stoneMap.dispose();
      stoneBump.dispose();
      metalBump.dispose();
      fabricBump.dispose();
      asphaltMap.dispose();
      asphaltBump.dispose();
      roofMap.dispose();
      roofBump.dispose();
      furBump.dispose();
      subtleGrainBump.dispose();
    },
  };
}

/**
 * Calibrates overly saturated "CSS template" hex colors into natural, cinema-graded PBR albedo values
 * (prevents neon-plastic look while preserving authentic color identity).
 */
export function calibrateRealisticColor(input: THREE.Color): THREE.Color {
  const out = input.clone();
  const hsl = { h: 0, s: 0, l: 0 };
  out.getHSL(hsl);

  // Pull back unnatural hyper-saturated CSS/template primaries into realistic cinema-graded PBR pigments
  if (hsl.s > 0.46) {
    hsl.s = 0.46 + (hsl.s - 0.46) * 0.36;
  }
  // Slightly soften overly bright neon greens/cyans/oranges so foliage, skies & props read like real photography
  if (hsl.h > 0.22 && hsl.h < 0.42 && hsl.l > 0.44) {
    hsl.l = 0.44 + (hsl.l - 0.44) * 0.45;
  }
  // Prevent blown-out pure white or crushed black so PBR shadows & specular highlights read naturally
  if (hsl.l > 0.89) {
    hsl.l = 0.89;
  } else if (hsl.l < 0.055) {
    hsl.l = 0.055;
  }
  out.setHSL(hsl.h, hsl.s, hsl.l);
  return out;
}

/**
 * Creates a rich atmospheric procedural Sky Dome sphere with zenith-to-horizon gradient
 * and soft sunlit glow so 3D scenes never sit in front of a flat single-color template wall.
 */
export function createSkyDomeMesh(
  zenithHex: string,
  midHex: string,
  horizonHex: string,
  sunGlowHex?: string
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, zenithHex);
    grad.addColorStop(0.42, midHex);
    grad.addColorStop(0.68, horizonHex);
    grad.addColorStop(1.0, horizonHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    if (sunGlowHex) {
      const sunGrad = ctx.createRadialGradient(340, 108, 6, 340, 108, 128);
      sunGrad.addColorStop(0, sunGlowHex);
      sunGrad.addColorStop(0.35, 'rgba(255, 245, 220, 0.34)');
      sunGrad.addColorStop(1, 'rgba(255, 245, 220, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, 512, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const skyMat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyGeo = new THREE.SphereGeometry(62, 32, 20);
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.renderOrder = -10;
  return mesh;
}
