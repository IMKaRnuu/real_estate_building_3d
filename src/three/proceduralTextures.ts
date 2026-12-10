import * as THREE from 'three';

/**
 * `w` x `h` is the logical drawing size. `supersample` multiplies the backing resolution
 * while the generator keeps drawing in logical units, so vector-drawn interior surfaces
 * (wood, fabric, marble, rug, art) stay sharp when the camera is close. Only use it for
 * generators that draw with canvas paths/rects, not ones that edit ImageData directly.
 */
function makeCanvas(w: number, h: number, supersample = 1): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w * supersample;
  canvas.height = h * supersample;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(supersample, supersample);
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Seeded pseudo-random for deterministic architectural textures
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stampBlock(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  size: number,
  r: number,
  g: number,
  b: number,
  alpha = 1
) {
  const invA = 1 - alpha;
  for (let dy = 0; dy < size; dy++) {
    const py = y0 + dy;
    if (py < 0 || py >= h) continue;
    for (let dx = 0; dx < size; dx++) {
      const px = x0 + dx;
      if (px < 0 || px >= w) continue;
      const idx = (py * w + px) * 4;
      if (alpha >= 0.999) {
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      } else {
        data[idx] = (data[idx] * invA + r * alpha) | 0;
        data[idx + 1] = (data[idx + 1] * invA + g * alpha) | 0;
        data[idx + 2] = (data[idx + 2] * invA + b * alpha) | 0;
        data[idx + 3] = 255;
      }
    }
  }
}

export interface ProceduralTextureSet {
  stuccoColor: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  vitrifiedTileColor: THREE.CanvasTexture;
  vitrifiedTileRough: THREE.CanvasTexture;
  bathFloorColor: THREE.CanvasTexture;
  bathWallColor: THREE.CanvasTexture;
  graniteColor: THREE.CanvasTexture;
  teakWoodColor: THREE.CanvasTexture;
  teakWoodBump: THREE.CanvasTexture;
  fabricColor: THREE.CanvasTexture;
  paverColor: THREE.CanvasTexture;
  paverBump: THREE.CanvasTexture;
  asphaltColor: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  // Professional Interior Showroom Textures
  calacattaMarbleColor: THREE.CanvasTexture;
  flutedOakColor: THREE.CanvasTexture;
  flutedOakBump: THREE.CanvasTexture;
  designerRugColor: THREE.CanvasTexture;
  artCanvas1: THREE.CanvasTexture;
  artCanvas2: THREE.CanvasTexture;
  tvAmbientColor: THREE.CanvasTexture;
  dispose: () => void;
}

/** `HI` supersamples the close-up interior surfaces (1 on software GL, else 2). */
export function createProceduralTextures(maxAniso: number, HI = 2): ProceduralTextureSet {
  const all: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Authentic Gajvakra Heights Neoclassical Warm Yellow Stucco (#F1D182) + fine plaster micro-bump
  const [stuccoC, sCtx] = makeCanvas(512, 512);
  const [stuccoB, sbCtx] = makeCanvas(512, 512);
  sCtx.fillStyle = '#edcf97';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 512, 512);
  const rand1 = mulberry32(101);
  for (let i = 0; i < 240; i++) {
    const x = rand1() * 512;
    const y = rand1() * 512;
    const r = 14 + rand1() * 48;
    const warm = rand1() > 0.5 ? 'rgba(218, 178, 92, 0.025)' : 'rgba(255, 244, 212, 0.025)';
    sCtx.fillStyle = warm;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  const sbImg = sbCtx.getImageData(0, 0, 512, 512);
  const sbData = sbImg.data;
  for (let i = 0; i < 6500; i++) {
    const x = (rand1() * 512) | 0;
    const y = (rand1() * 512) | 0;
    const v = (110 + rand1() * 36) | 0;
    stampBlock(sbData, 512, 512, x, y, 2, v, v, v);
  }
  sbCtx.putImageData(sbImg, 0, 0);
  const stuccoColor = track(finalizeTexture(stuccoC, true, 4, 4, maxAniso));
  const stuccoBump = track(finalizeTexture(stuccoB, false, 4, 4, maxAniso));

  // 2. Large-format 2x4 ft glossy ivory/alabaster vitrified porcelain tiles with 2mm epoxy grout
  const [tileC, tCtx] = makeCanvas(512, 512);
  const [tileR, trCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#F5F2EC';
  tCtx.fillRect(0, 0, 512, 512);
  trCtx.fillStyle = '#242424';
  trCtx.fillRect(0, 0, 512, 512);
  const rand2 = mulberry32(202);
  for (let i = 0; i < 45; i++) {
    tCtx.strokeStyle = `rgba(176, 172, 165, ${0.06 + rand2() * 0.09})`;
    tCtx.lineWidth = 1 + rand2() * 2.5;
    tCtx.beginPath();
    let x = rand2() * 512;
    let y = rand2() * 512;
    tCtx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand2() - 0.3) * 90;
      y += (rand2() - 0.5) * 65;
      tCtx.lineTo(x, y);
    }
    tCtx.stroke();
  }
  tCtx.strokeStyle = 'rgba(155, 150, 142, 0.48)';
  tCtx.lineWidth = 2;
  trCtx.strokeStyle = '#c8c8c8';
  trCtx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 256) {
    tCtx.beginPath(); tCtx.moveTo(x, 0); tCtx.lineTo(x, 512); tCtx.stroke();
    trCtx.beginPath(); trCtx.moveTo(x, 0); trCtx.lineTo(x, 512); trCtx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    tCtx.beginPath(); tCtx.moveTo(0, y); tCtx.lineTo(512, y); tCtx.stroke();
    trCtx.beginPath(); trCtx.moveTo(0, y); trCtx.lineTo(512, y); trCtx.stroke();
  }
  const vitrifiedTileColor = track(finalizeTexture(tileC, true, 6, 6, maxAniso));
  const vitrifiedTileRough = track(finalizeTexture(tileR, false, 6, 6, maxAniso));

  // 3. Anti-skid matte bathroom floor tiles
  const [bfC, bfCtx] = makeCanvas(256, 256);
  bfCtx.fillStyle = '#c6c2b8';
  bfCtx.fillRect(0, 0, 256, 256);
  const rand3 = mulberry32(303);
  const bfImg = bfCtx.getImageData(0, 0, 256, 256);
  const bfData = bfImg.data;
  for (let i = 0; i < 1600; i++) {
    const shade = (182 + rand3() * 24) | 0;
    stampBlock(bfData, 256, 256, (rand3() * 256) | 0, (rand3() * 256) | 0, 3, shade, shade - 3, shade - 8);
  }
  bfCtx.putImageData(bfImg, 0, 0);
  bfCtx.strokeStyle = '#928e84';
  bfCtx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    bfCtx.beginPath(); bfCtx.moveTo(p, 0); bfCtx.lineTo(p, 256); bfCtx.stroke();
    bfCtx.beginPath(); bfCtx.moveTo(0, p); bfCtx.lineTo(256, p); bfCtx.stroke();
  }
  const bathFloorColor = track(finalizeTexture(bfC, true, 2, 2, maxAniso));

  // 4. Designer bathroom & kitchen backsplash dado tiles
  const [bwC, bwCtx] = makeCanvas(256, 256);
  bwCtx.fillStyle = '#e9e4db';
  bwCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    bwCtx.fillStyle = y % 128 === 0 ? 'rgba(220, 212, 198, 0.25)' : 'rgba(255, 252, 246, 0.22)';
    bwCtx.fillRect(0, y, 256, 64);
    bwCtx.strokeStyle = 'rgba(164, 156, 144, 0.45)';
    bwCtx.lineWidth = 1.5;
    bwCtx.beginPath(); bwCtx.moveTo(0, y); bwCtx.lineTo(256, y); bwCtx.stroke();
  }
  const bathWallColor = track(finalizeTexture(bwC, true, 2, 3, maxAniso));

  // 5. Black Polished Indian Granite
  const [grC, grCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#1b1d20';
  grCtx.fillRect(0, 0, 256, 256);
  const rand4 = mulberry32(404);
  const grImg = grCtx.getImageData(0, 0, 256, 256);
  const grData = grImg.data;
  for (let i = 0; i < 4200; i++) {
    const x = (rand4() * 256) | 0;
    const y = (rand4() * 256) | 0;
    const pick = rand4();
    if (pick > 0.85) stampBlock(grData, 256, 256, x, y, 2, 190, 196, 204, 0.45);
    else if (pick > 0.55) stampBlock(grData, 256, 256, x, y, 2, 72, 76, 84, 0.5);
    else stampBlock(grData, 256, 256, x, y, 2, 14, 15, 18, 0.65);
  }
  grCtx.putImageData(grImg, 0, 0);
  const graniteColor = track(finalizeTexture(grC, true, 3, 2, maxAniso));

  // 6. Rich Indian Teakwood / Warm Wood-Grain Laminate
  const [wdC, wdCtx] = makeCanvas(512, 512, HI);
  const [wdB, wdbCtx] = makeCanvas(512, 512, HI);
  wdCtx.fillStyle = '#7b5233';
  wdCtx.fillRect(0, 0, 512, 512);
  wdbCtx.fillStyle = '#808080';
  wdbCtx.fillRect(0, 0, 512, 512);
  const rand5 = mulberry32(505);
  for (let x = 0; x < 512; x += 2) {
    const wave = Math.sin(x * 0.08) * 14 + Math.sin(x * 0.23) * 6;
    const shade = Math.floor(wave + (rand5() - 0.5) * 18);
    wdCtx.fillStyle = `rgb(${120 + shade}, ${78 + Math.floor(shade * 0.7)}, ${46 + Math.floor(shade * 0.45)})`;
    wdCtx.fillRect(x, 0, 2, 512);
    const bVal = 128 + shade;
    wdbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    wdbCtx.fillRect(x, 0, 2, 512);
  }
  const teakWoodColor = track(finalizeTexture(wdC, true, 1, 1, maxAniso));
  const teakWoodBump = track(finalizeTexture(wdB, false, 1, 1, maxAniso));

  // 7. Woven Upholstered Sofa Linen / Boucle
  const [fbC, fbCtx] = makeCanvas(256, 256, HI);
  fbCtx.fillStyle = '#d9d2c5';
  fbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    fbCtx.fillStyle = y % 8 === 0 ? 'rgba(150, 140, 126, 0.14)' : 'rgba(255, 252, 245, 0.14)';
    fbCtx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    fbCtx.fillStyle = x % 8 === 0 ? 'rgba(130, 122, 110, 0.12)' : 'rgba(250, 246, 238, 0.12)';
    fbCtx.fillRect(x, 0, 2, 256);
  }
  const fabricColor = track(finalizeTexture(fbC, true, 4, 4, maxAniso));

  // 8. Courtyard Interlocking Stone Pavers
  const [pvC, pvCtx] = makeCanvas(512, 512);
  const [pvB, pvbCtx] = makeCanvas(512, 512);
  pvCtx.fillStyle = '#a89f92';
  pvCtx.fillRect(0, 0, 512, 512);
  pvbCtx.fillStyle = '#a0a0a0';
  pvbCtx.fillRect(0, 0, 512, 512);
  const rand6 = mulberry32(606);
  const rows = 8;
  const cols = 4;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset;
      const y = r * cellH;
      const tone = 165 + Math.floor((rand6() - 0.5) * 28);
      pvCtx.fillStyle = `rgb(${tone + 10}, ${tone + 2}, ${tone - 8})`;
      pvCtx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
      pvbCtx.fillStyle = '#d0d0d0';
      pvbCtx.fillRect(x + 3, y + 3, cellW - 6, cellH - 6);
    }
  }
  const paverColor = track(finalizeTexture(pvC, true, 16, 16, maxAniso));
  const paverBump = track(finalizeTexture(pvB, false, 16, 16, maxAniso));

  // 9. Asphalt Road Texture
  const [asC, asCtx] = makeCanvas(256, 256);
  asCtx.fillStyle = '#333538';
  asCtx.fillRect(0, 0, 256, 256);
  const rand7 = mulberry32(707);
  const asImg = asCtx.getImageData(0, 0, 256, 256);
  const asData = asImg.data;
  for (let i = 0; i < 4500; i++) {
    const g = (40 + rand7() * 34) | 0;
    stampBlock(asData, 256, 256, (rand7() * 256) | 0, (rand7() * 256) | 0, 2, g, g, g + 2);
  }
  asCtx.putImageData(asImg, 0, 0);
  const asphaltColor = track(finalizeTexture(asC, true, 14, 4, maxAniso));

  // 10. Konkan Lush Green Terrain Texture
  const [gsC, gsCtx] = makeCanvas(256, 256);
  gsCtx.fillStyle = '#476838';
  gsCtx.fillRect(0, 0, 256, 256);
  const rand8 = mulberry32(808);
  const gsImg = gsCtx.getImageData(0, 0, 256, 256);
  const gsData = gsImg.data;
  for (let i = 0; i < 2400; i++) {
    const x = (rand8() * 256) | 0;
    const y = (rand8() * 256) | 0;
    const pick = rand8();
    if (pick > 0.6) stampBlock(gsData, 256, 256, x, y, 3, 75, 109, 60);
    else if (pick > 0.25) stampBlock(gsData, 256, 256, x, y, 3, 62, 94, 48);
    else stampBlock(gsData, 256, 256, x, y, 3, 78, 110, 59);
  }
  gsCtx.putImageData(gsImg, 0, 0);
  const grassColor = track(finalizeTexture(gsC, true, 24, 24, maxAniso));

  // 11. Italian Calacatta Gold-Veined Marble (TV feature walls, dining & coffee tables, vanities)
  const [cmC, cmCtx] = makeCanvas(512, 512, HI);
  cmCtx.fillStyle = '#faf8f4';
  cmCtx.fillRect(0, 0, 512, 512);
  const rand9 = mulberry32(909);
  for (let i = 0; i < 28; i++) {
    const isGold = i % 3 === 0;
    cmCtx.strokeStyle = isGold
      ? `rgba(194, 158, 96, ${0.14 + rand9() * 0.16})`
      : `rgba(148, 146, 142, ${0.12 + rand9() * 0.14})`;
    cmCtx.lineWidth = isGold ? 1.4 + rand9() * 2.2 : 2.0 + rand9() * 4.5;
    cmCtx.beginPath();
    let x = rand9() * 512;
    let y = rand9() * 512;
    cmCtx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += 35 + rand9() * 65;
      y += (rand9() - 0.35) * 80;
      cmCtx.lineTo(x, y);
    }
    cmCtx.stroke();
  }
  const calacattaMarbleColor = track(finalizeTexture(cmC, true, 1, 1, maxAniso));

  // 12. Architectural Vertical Fluted Oak Wall Slats (Color + Deep Groove Bump)
  const [foC, foCtx] = makeCanvas(512, 256, HI);
  const [foB, fobCtx] = makeCanvas(512, 256, HI);
  const slatCount = 32;
  const slatW = 512 / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const x = i * slatW;
    // Shadow groove
    foCtx.fillStyle = '#4e331e';
    foCtx.fillRect(x, 0, slatW * 0.28, 256);
    fobCtx.fillStyle = '#202020';
    fobCtx.fillRect(x, 0, slatW * 0.28, 256);
    // Warm sunlit oak slat face with subtle wood gradient
    const g = foCtx.createLinearGradient(x + slatW * 0.28, 0, x + slatW, 0);
    g.addColorStop(0, '#9c7149');
    g.addColorStop(0.5, '#b68a5e');
    g.addColorStop(1, '#8c633e');
    foCtx.fillStyle = g;
    foCtx.fillRect(x + slatW * 0.28, 0, slatW * 0.72, 256);
    fobCtx.fillStyle = '#ececec';
    fobCtx.fillRect(x + slatW * 0.28, 0, slatW * 0.72, 256);
  }
  const flutedOakColor = track(finalizeTexture(foC, true, 2, 1, maxAniso));
  const flutedOakBump = track(finalizeTexture(foB, false, 2, 1, maxAniso));

  // 13. Woven Geometric Designer Area Rug (Ivory / Warm Greige Chevron)
  const [rgC, rgCtx] = makeCanvas(512, 512, HI);
  rgCtx.fillStyle = '#e5ded2';
  rgCtx.fillRect(0, 0, 512, 512);
  rgCtx.strokeStyle = 'rgba(130, 120, 108, 0.11)';
  rgCtx.lineWidth = 3;
  for (let y = -64; y < 576; y += 32) {
    rgCtx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const py = y + ((x / 32) % 2 === 0 ? 0 : 14);
      if (x === 0) rgCtx.moveTo(x, py);
      else rgCtx.lineTo(x, py);
    }
    rgCtx.stroke();
  }
  // Subtle woven border frame
  rgCtx.strokeStyle = 'rgba(92, 108, 104, 0.23)';
  rgCtx.lineWidth = 14;
  rgCtx.strokeRect(20, 20, 472, 472);
  const designerRugColor = track(finalizeTexture(rgC, true, 1, 1, maxAniso));

  // 14. Curated Framed Canvas Artwork 1 (Warm Abstract Sahyadri Horizon)
  const [a1C, a1Ctx] = makeCanvas(256, 320, HI);
  a1Ctx.fillStyle = '#f4efe6';
  a1Ctx.fillRect(0, 0, 256, 320);
  a1Ctx.fillStyle = '#d9b583';
  a1Ctx.beginPath();
  a1Ctx.arc(135, 118, 48, 0, Math.PI * 2);
  a1Ctx.fill();
  a1Ctx.fillStyle = '#b46b4b';
  a1Ctx.beginPath();
  a1Ctx.moveTo(18, 285);
  a1Ctx.quadraticCurveTo(95, 165, 238, 240);
  a1Ctx.lineTo(238, 295);
  a1Ctx.lineTo(18, 295);
  a1Ctx.closePath();
  a1Ctx.fill();
  a1Ctx.fillStyle = '#3c5d5b';
  a1Ctx.beginPath();
  a1Ctx.moveTo(18, 295);
  a1Ctx.quadraticCurveTo(140, 200, 238, 275);
  a1Ctx.lineTo(238, 295);
  a1Ctx.closePath();
  a1Ctx.fill();
  const artCanvas1 = track(finalizeTexture(a1C, true, 1, 1, maxAniso));

  // 15. Curated Framed Canvas Artwork 2 (Minimalist Architectural Arches)
  const [a2C, a2Ctx] = makeCanvas(256, 320, HI);
  a2Ctx.fillStyle = '#f2ede3';
  a2Ctx.fillRect(0, 0, 256, 320);
  a2Ctx.fillStyle = '#385756';
  a2Ctx.beginPath();
  a2Ctx.arc(128, 130, 68, Math.PI, 0);
  a2Ctx.lineTo(196, 286);
  a2Ctx.lineTo(60, 286);
  a2Ctx.closePath();
  a2Ctx.fill();
  a2Ctx.fillStyle = '#d9b67d';
  a2Ctx.beginPath();
  a2Ctx.arc(146, 162, 42, Math.PI, 0);
  a2Ctx.lineTo(188, 286);
  a2Ctx.lineTo(104, 286);
  a2Ctx.closePath();
  a2Ctx.fill();
  const artCanvas2 = track(finalizeTexture(a2C, true, 1, 1, maxAniso));

  // 16. Ambient OLED TV Gallery Display (Serene Karjat Sunset Landscape)
  const [tvC, tvCtx] = makeCanvas(512, 288, HI);
  const tvGrad = tvCtx.createLinearGradient(0, 0, 0, 288);
  tvGrad.addColorStop(0, '#1e3550');
  tvGrad.addColorStop(0.55, '#5b7c96');
  tvGrad.addColorStop(0.8, '#e3be8d');
  tvGrad.addColorStop(1, '#26332c');
  tvCtx.fillStyle = tvGrad;
  tvCtx.fillRect(0, 0, 512, 288);
  tvCtx.fillStyle = '#1d2d29';
  tvCtx.beginPath();
  tvCtx.moveTo(0, 288);
  tvCtx.lineTo(0, 200);
  tvCtx.quadraticCurveTo(130, 140, 260, 190);
  tvCtx.quadraticCurveTo(380, 130, 512, 185);
  tvCtx.lineTo(512, 288);
  tvCtx.closePath();
  tvCtx.fill();
  const tvAmbientColor = track(finalizeTexture(tvC, true, 1, 1, maxAniso));

  return {
    stuccoColor,
    stuccoBump,
    vitrifiedTileColor,
    vitrifiedTileRough,
    bathFloorColor,
    bathWallColor,
    graniteColor,
    teakWoodColor,
    teakWoodBump,
    fabricColor,
    paverColor,
    paverBump,
    asphaltColor,
    grassColor,
    calacattaMarbleColor,
    flutedOakColor,
    flutedOakBump,
    designerRugColor,
    artCanvas1,
    artCanvas2,
    tvAmbientColor,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
