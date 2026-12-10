import * as THREE from 'three';
import { applyInteriorFinishes } from './cinema/surfaceFinishes';
import { createProceduralTextures, ProceduralTextureSet } from './proceduralTextures';

export interface MaterialLibrary {
  textures: ProceduralTextureSet;

  // Exterior neoclassical architecture
  stuccoCream: THREE.MeshStandardMaterial;
  stuccoAccent: THREE.MeshStandardMaterial;
  whiteColumn: THREE.MeshStandardMaterial;
  litColumn: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  mezzanineGreenGlass: THREE.MeshPhysicalMaterial;
  windowGlass: THREE.MeshPhysicalMaterial;
  windowInteriors: THREE.MeshStandardMaterial[];
  darkBronze: THREE.MeshStandardMaterial;
  jaliStone: THREE.MeshStandardMaterial;
  retailGlow: THREE.MeshStandardMaterial;
  podiumStone: THREE.MeshStandardMaterial;

  // Interior finishes
  vitrifiedFloor: THREE.MeshStandardMaterial;
  balconyTile: THREE.MeshStandardMaterial;
  gypsumWall: THREE.MeshStandardMaterial;
  ceilingWhite: THREE.MeshStandardMaterial;
  coveLedWarm: THREE.MeshStandardMaterial;
  teakWood: THREE.MeshStandardMaterial;
  wardrobeWood: THREE.MeshStandardMaterial;
  glossyCabinetWhite: THREE.MeshPhysicalMaterial;
  graniteBlack: THREE.MeshStandardMaterial;
  brushedChrome: THREE.MeshStandardMaterial;
  brassHardware: THREE.MeshStandardMaterial;
  oledScreen: THREE.MeshStandardMaterial;
  sofaFabric: THREE.MeshStandardMaterial;
  cushionAccent: THREE.MeshStandardMaterial;
  bedLinen: THREE.MeshStandardMaterial;
  bedBlanket: THREE.MeshStandardMaterial;
  bathFloor: THREE.MeshStandardMaterial;
  bathWall: THREE.MeshStandardMaterial;
  ceramicWhite: THREE.MeshPhysicalMaterial;
  mirrorGlass: THREE.MeshStandardMaterial;
  fireCabinetRed: THREE.MeshStandardMaterial;
  liftDoorSteel: THREE.MeshStandardMaterial;
  stairTile: THREE.MeshStandardMaterial;
  frostedGlass: THREE.MeshStandardMaterial;

  // Site & landscape
  paverSidewalk: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  grassGround: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  hedgeGreen: THREE.MeshStandardMaterial;
  bougainvilleaPink: THREE.MeshStandardMaterial;
  streetLampGlow: THREE.MeshStandardMaterial;
  sahyadriNear: THREE.MeshStandardMaterial;
  sahyadriFar: THREE.MeshStandardMaterial;

  // Brochure Ground+12 & Isometric Cutaway extras
  cutWallCap: THREE.MeshStandardMaterial;
  solarPanelBlue: THREE.MeshStandardMaterial;
  officeFloor: THREE.MeshStandardMaterial;
  glassPartition: THREE.MeshPhysicalMaterial;
  applianceWhite: THREE.MeshStandardMaterial;
  parkingStripe: THREE.MeshStandardMaterial;
  carBodySilver: THREE.MeshStandardMaterial;
  carBodySlate: THREE.MeshStandardMaterial;
  carBodyPearl: THREE.MeshStandardMaterial;
  waterBlue: THREE.MeshStandardMaterial;

  // Designer Interior & 3D Floor Selection Highlight
  rugSand: THREE.MeshStandardMaterial;
  accentWallWood: THREE.MeshStandardMaterial;
  terracottaPot: THREE.MeshStandardMaterial;
  plantLeaf: THREE.MeshStandardMaterial;
  velvetTeal: THREE.MeshStandardMaterial;
  warmLampGlow: THREE.MeshStandardMaterial;
  sheerCurtain: THREE.MeshStandardMaterial;
  floorHighlight: THREE.MeshBasicMaterial;
  calacattaMarble: THREE.MeshPhysicalMaterial;
  flutedOak: THREE.MeshStandardMaterial;
  designerRug: THREE.MeshStandardMaterial;
  landscapePrint: THREE.MeshStandardMaterial;
  artFrame1: THREE.MeshStandardMaterial;
  artFrame2: THREE.MeshStandardMaterial;
  tvAmbientScreen: THREE.MeshStandardMaterial;
  draperyTaupe: THREE.MeshStandardMaterial;
  towelIvory: THREE.MeshStandardMaterial;

  setGlowLevels: (interiorGlow: number, streetLampGlow: number) => void;
  dispose: () => void;
}

export function createMaterialLibrary(maxAniso: number, isSoftwareGl: boolean): MaterialLibrary {
  const textures = createProceduralTextures(maxAniso, isSoftwareGl ? 1 : 2);
  const allMats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    allMats.push(m);
    return m;
  };

  // Exterior
  const stuccoCream = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stuccoColor,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.015,
    roughness: 0.84,
    metalness: 0.02,
  }));

  const stuccoAccent = reg(new THREE.MeshStandardMaterial({
    color: 0xe6bf68,
    bumpMap: textures.stuccoBump,
    bumpScale: 0.012,
    roughness: 0.78,
    metalness: 0.02,
  }));

  const whiteColumn = reg(new THREE.MeshStandardMaterial({
    color: 0xfbfaf7,
    roughness: 0.48,
    metalness: 0.04,
  }));

  // Baked vertical falloff for the presentation uplights on the podium and crown.
  const washCanvas = document.createElement('canvas');
  washCanvas.width = 8;
  washCanvas.height = 128;
  const washContext = washCanvas.getContext('2d')!;
  const wash = washContext.createLinearGradient(0, 128, 0, 0);
  wash.addColorStop(0, '#ffffff');
  wash.addColorStop(0.25, '#afafaf');
  wash.addColorStop(1, '#171717');
  washContext.fillStyle = wash;
  washContext.fillRect(0, 0, 8, 128);
  const washMap = new THREE.CanvasTexture(washCanvas);
  washMap.colorSpace = THREE.SRGBColorSpace;
  const litColumn = reg(whiteColumn.clone());
  litColumn.emissive.setHex(0xffbf7b);
  litColumn.emissiveMap = washMap;

  const whiteTrim = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.04,
  }));

  // First-floor green-tinted reflective commercial mezzanine glass
  const mezzanineGreenGlass = reg(new THREE.MeshPhysicalMaterial({
    color: 0x357564,
    roughness: 0.07,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.96,
    transparent: true,
    opacity: isSoftwareGl ? 0.74 : 0.80,
    envMapIntensity: 1.5,
  }));

  // Clear reflective residential sliding glass windows
  // Uses physical clearcoat + studio IBL reflection instead of multi-pass transmission
  // to avoid a second full-scene render pass every frame while keeping crisp architectural glass!
  const windowGlass = reg(new THREE.MeshPhysicalMaterial({
    ior: 1.5,
    color: 0x8daab1,
    roughness: 0.05,
    metalness: 0.14,
    reflectivity: 0.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: isSoftwareGl ? 0.24 : 0.27,
    depthWrite: false,
    envMapIntensity: 1.65,
  }));

  // Repeated facade bays share three baked room finishes. The same luminance
  // pattern drives the warm interior illumination when the sun goes down.
  const roomTextures = [0, 1, 2].map(variant => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;
    const room = ctx.createLinearGradient(0, 0, 238, 130);
    room.addColorStop(0, '#282b29');
    room.addColorStop(0.64, ['#8c806c', '#565f5a', '#afa28c'][variant]);
    room.addColorStop(1, '#49463d');
    ctx.fillStyle = room;
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = 'rgba(26,26,25,0.49)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(210, 39);
    ctx.lineTo(46, 39);
    ctx.fill();
    ctx.fillStyle = '#4a453d';
    ctx.fillRect(0, 155, 256, 37);
    // Soft pleats with different draws along the track.
    const curtainEdges = [46 + variant * 13, 226 - variant * 25];
    for (let x = 0; x < 256; x++) {
      if (x > curtainEdges[0] && x < curtainEdges[1]) continue;
      const v = 132 + Math.round(44 * Math.cos(x * 0.48) + 12 * Math.cos(x * 0.94));
      ctx.fillStyle = 'rgb(' + v + ',' + (v - 7) + ',' + (v - 19) + ')';
      ctx.fillRect(x, 0, 1, 184 + 2 * Math.sin(x * 0.48));
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAniso;
    return texture;
  });
  const windowInteriors = roomTextures.map(texture => reg(new THREE.MeshStandardMaterial({
    map: texture, emissiveMap: texture, emissive: 0xffbc76, roughness: 0.94
  })));

  const darkBronze = reg(new THREE.MeshStandardMaterial({
    color: 0x262422,
    roughness: 0.34,
    metalness: 0.78,
  }));

  const jaliStone = reg(new THREE.MeshStandardMaterial({
    color: 0xeeebe4,
    roughness: 0.72,
    metalness: 0.04,
  }));

  const retailGlow = reg(new THREE.MeshStandardMaterial({
    color: 0xf8f0e2,
    emissive: 0xffe4bc,
    emissiveIntensity: 0.38,
    roughness: 0.22,
    metalness: 0.1,
  }));

  const podiumStone = reg(new THREE.MeshStandardMaterial({
    color: 0xd8d5ce,
    roughness: 0.62,
    metalness: 0.05,
  }));

  // Interior finishes
  const vitrifiedFloor = reg(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.vitrifiedTileColor,
    roughnessMap: textures.vitrifiedTileRough,
    roughness: 0.20,
    metalness: 0.05,
    envMapIntensity: 1.0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.29,
  }));

  const balconyTile = reg(new THREE.MeshStandardMaterial({
    color: 0xc2bcb2,
    map: textures.bathFloorColor,
    roughness: 0.74,
    metalness: 0.02,
  }));

  const gypsumWall = reg(new THREE.MeshStandardMaterial({
    color: 0xfbfaf7, // Crisp eggshell white
    roughness: 0.92,
    metalness: 0,
  }));

  const ceilingWhite = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.0,
  }));

  const coveLedWarm = reg(new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    emissive: 0xffe8c2,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.0,
  }));

  const teakWood = reg(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.teakWoodColor,
    bumpMap: textures.teakWoodBump,
    bumpScale: 0.008,
    roughness: 0.42,
    metalness: 0.06,
    clearcoat: 0.24,
    clearcoatRoughness: 0.29,
  }));

  const wardrobeWood = reg(new THREE.MeshStandardMaterial({
    color: 0xd8b896,
    map: textures.teakWoodColor,
    roughness: 0.34,
    metalness: 0.05,
  }));

  const glossyCabinetWhite = reg(new THREE.MeshPhysicalMaterial({
    color: 0xf6f4ee,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  }));

  const graniteBlack = reg(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.graniteColor,
    roughness: 0.16,
    metalness: 0.12,
    envMapIntensity: 1.15,
    clearcoat: 0.24,
    clearcoatRoughness: 0.29,
  }));

  const brushedChrome = reg(new THREE.MeshStandardMaterial({
    color: 0xdce1e6,
    roughness: 0.22,
    metalness: 0.92,
    envMapIntensity: 1.25,
  }));

  const brassHardware = reg(new THREE.MeshStandardMaterial({
    color: 0xd2a85b,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.2,
  }));

  const oledScreen = reg(new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.08,
    metalness: 0.2,
    envMapIntensity: 1.4,
  }));

  const sofaFabric = reg(new THREE.MeshPhysicalMaterial({
    color: 0xe2dbd0,
    map: textures.fabricColor,
    roughness: 0.9,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const cushionAccent = reg(new THREE.MeshPhysicalMaterial({
    color: 0x8f5b3c,
    map: textures.fabricColor,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const bedLinen = reg(new THREE.MeshPhysicalMaterial({
    color: 0xf8f6f2,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const bedBlanket = reg(new THREE.MeshPhysicalMaterial({
    color: 0x6f7f78,
    map: textures.fabricColor,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const bathFloor = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.bathFloorColor,
    roughness: 0.82,
    metalness: 0.02,
  }));

  const bathWall = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.bathWallColor,
    roughness: 0.36,
    metalness: 0.04,
  }));

  const ceramicWhite = reg(new THREE.MeshPhysicalMaterial({
    color: 0xfafaf8,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  }));

  const mirrorGlass = reg(new THREE.MeshPhysicalMaterial({
    color: 0xdce4ea,
    roughness: 0.04,
    metalness: 0.96,
    envMapIntensity: 1.5,
    ior: 1.5,
  }));

  const fireCabinetRed = reg(new THREE.MeshStandardMaterial({
    color: 0xb62822,
    roughness: 0.32,
    metalness: 0.45,
  }));

  const liftDoorSteel = reg(new THREE.MeshStandardMaterial({
    color: 0xb8bec4,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 1.2,
  }));

  const stairTile = reg(new THREE.MeshStandardMaterial({
    color: 0xbab4a8,
    map: textures.bathFloorColor,
    roughness: 0.72,
    metalness: 0.03,
  }));

  const frostedGlass = reg(new THREE.MeshStandardMaterial({
    color: 0xdce8e6,
    roughness: 0.55,
    metalness: 0.05,
    transparent: true,
    opacity: 0.65,
  }));

  // Site & landscape
  const paverSidewalk = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.paverColor,
    bumpMap: textures.paverBump,
    bumpScale: 0.02,
    roughness: 0.84,
    metalness: 0.02,
  }));

  const asphaltRoad = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltColor,
    roughness: 0.88,
    metalness: 0.02,
  }));

  const grassGround = reg(new THREE.MeshStandardMaterial({
    color: 0xa5ab87,
    map: textures.grassColor,
    roughness: 0.94,
    metalness: 0.0,
  }));

  const palmTrunk = reg(new THREE.MeshStandardMaterial({
    color: 0x765f4b,
    roughness: 0.9,
    metalness: 0.0,
  }));

  const palmFrond = reg(new THREE.MeshStandardMaterial({
    color: 0x3b6e2d,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  }));

  const hedgeGreen = reg(new THREE.MeshStandardMaterial({
    color: 0x2c5624,
    roughness: 0.86,
    metalness: 0.0,
  }));

  const bougainvilleaPink = reg(new THREE.MeshStandardMaterial({
    color: 0x9a496a,
    roughness: 0.76,
    metalness: 0.0,
  }));

  const streetLampGlow = reg(new THREE.MeshStandardMaterial({
    color: 0xfff2d2,
    emissive: 0xffc970,
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.0,
  }));

  const sahyadriNear = reg(new THREE.MeshStandardMaterial({
    color: 0x4b634b,
    roughness: 0.96,
    metalness: 0.0,
  }));

  const sahyadriFar = reg(new THREE.MeshStandardMaterial({
    color: 0x6f7f8c,
    roughness: 0.98,
    metalness: 0.0,
  }));

  // Brochure Ground+12 & Isometric Cutaway extras
  const cutWallCap = reg(new THREE.MeshStandardMaterial({
    color: 0x242629, // Crisp dark charcoal architectural cut-wall cap (matches Isometric reference!)
    roughness: 0.55,
    metalness: 0.12,
  }));

  const solarPanelBlue = reg(new THREE.MeshStandardMaterial({
    color: 0x162944,
    roughness: 0.18,
    metalness: 0.65,
    envMapIntensity: 1.4,
  }));

  const officeFloor = reg(new THREE.MeshStandardMaterial({
    color: 0xe6e2da,
    map: textures.vitrifiedTileColor,
    roughness: 0.34,
    metalness: 0.04,
  }));

  const glassPartition = reg(new THREE.MeshPhysicalMaterial({
    color: 0xd4ebe8,
    roughness: 0.05,
    metalness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 0.34,
    depthWrite: false,
    envMapIntensity: 1.35,
  }));

  const applianceWhite = reg(new THREE.MeshStandardMaterial({
    color: 0xf4f5f7,
    roughness: 0.22,
    metalness: 0.12,
  }));

  const parkingStripe = reg(new THREE.MeshStandardMaterial({
    color: 0xf2f0eb,
    roughness: 0.8,
    metalness: 0.0,
  }));

  const carBodySilver = reg(new THREE.MeshStandardMaterial({
    color: 0xbac2ca,
    roughness: 0.24,
    metalness: 0.68,
  }));

  const carBodySlate = reg(new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.26,
    metalness: 0.62,
  }));

  const carBodyPearl = reg(new THREE.MeshStandardMaterial({
    color: 0xeae8e3,
    roughness: 0.22,
    metalness: 0.45,
  }));

  const waterBlue = reg(new THREE.MeshStandardMaterial({
    color: 0x4b87a8,
    roughness: 0.16,
    metalness: 0.35,
    envMapIntensity: 1.4,
  }));

  // Designer Interior & 3D Floor Selection Highlight
  const rugSand = reg(new THREE.MeshPhysicalMaterial({
    color: 0xd9cfc0,
    map: textures.fabricColor,
    roughness: 0.94,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const accentWallWood = reg(new THREE.MeshStandardMaterial({
    color: 0x9b704b,
    map: textures.teakWoodColor,
    roughness: 0.48,
    metalness: 0.04,
  }));

  const terracottaPot = reg(new THREE.MeshStandardMaterial({
    color: 0xb66547,
    roughness: 0.78,
    metalness: 0.02,
  }));

  const plantLeaf = reg(new THREE.MeshStandardMaterial({
    color: 0x356433,
    roughness: 0.65,
    metalness: 0.02,
    side: THREE.DoubleSide,
  }));

  const velvetTeal = reg(new THREE.MeshPhysicalMaterial({
    color: 0x385e5c,
    map: textures.fabricColor,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const warmLampGlow = reg(new THREE.MeshStandardMaterial({
    color: 0xfff4dd,
    emissive: 0xffd592,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.0,
  }));

  const sheerCurtain = reg(new THREE.MeshPhysicalMaterial({
    color: 0xfaf7f0,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const floorHighlight = reg(new THREE.MeshBasicMaterial({
    color: 0xffd37a,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  }));

  const calacattaMarble = reg(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.calacattaMarbleColor,
    roughness: 0.36,
    metalness: 0.04,
    clearcoat: 0.30,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.15,
  }));

  const flutedOak = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.flutedOakColor,
    bumpMap: textures.flutedOakBump,
    bumpScale: 0.032,
    roughness: 0.48,
    metalness: 0.04,
  }));

  const designerRug = reg(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.designerRugColor,
    roughness: 0.95,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const artFrame1 = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.artCanvas1,
    roughness: 0.72,
    metalness: 0.0,
  }));

  const artFrame2 = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.artCanvas2,
    roughness: 0.72,
    metalness: 0.0,
  }));

  const tvAmbientScreen = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.tvAmbientColor,
    emissive: 0x2a3d4d,
    emissiveMap: textures.tvAmbientColor,
    emissiveIntensity: 0.45,
    roughness: 0.30,
    metalness: 0.02,
  }));

  const draperyTaupe = reg(new THREE.MeshPhysicalMaterial({
    color: 0x9b9081,
    map: textures.fabricColor,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const towelIvory = reg(new THREE.MeshPhysicalMaterial({
    color: 0xf4efe7,
    roughness: 0.94,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.79,
    sheenColor: 0xc9bdaf,
  }));

  const library: MaterialLibrary = {
    textures,
    stuccoCream,
    stuccoAccent,
    whiteColumn,
    litColumn,
    whiteTrim,
    mezzanineGreenGlass,
    windowGlass,
    windowInteriors,
    darkBronze,
    jaliStone,
    retailGlow,
    podiumStone,
    vitrifiedFloor,
    balconyTile,
    gypsumWall,
    ceilingWhite,
    coveLedWarm,
    teakWood,
    wardrobeWood,
    glossyCabinetWhite,
    graniteBlack,
    brushedChrome,
    brassHardware,
    oledScreen,
    sofaFabric,
    cushionAccent,
    bedLinen,
    bedBlanket,
    bathFloor,
    bathWall,
    ceramicWhite,
    mirrorGlass,
    fireCabinetRed,
    liftDoorSteel,
    stairTile,
    frostedGlass,
    paverSidewalk,
    asphaltRoad,
    grassGround,
    palmTrunk,
    palmFrond,
    hedgeGreen,
    bougainvilleaPink,
    streetLampGlow,
    sahyadriNear,
    sahyadriFar,
    cutWallCap,
    solarPanelBlue,
    officeFloor,
    glassPartition,
    applianceWhite,
    parkingStripe,
    carBodySilver,
    carBodySlate,
    carBodyPearl,
    waterBlue,
    rugSand,
    accentWallWood,
    terracottaPot,
    plantLeaf,
    velvetTeal,
    warmLampGlow,
    sheerCurtain,
    floorHighlight,
    calacattaMarble,
    flutedOak,
    designerRug,
    landscapePrint: reg(new THREE.MeshStandardMaterial({ roughness: 0.91 })),
    artFrame1,
    artFrame2,
    tvAmbientScreen,
    draperyTaupe,
    towelIvory,
    setGlowLevels(interiorGlow: number, lampGlow: number) {
      litColumn.emissiveIntensity = Math.max(0, lampGlow - 0.2) * 1.3;
      windowInteriors.forEach((material, index) => {
        material.emissiveIntensity = Math.max(0, interiorGlow - 0.55) * [1.45, 0.12, 0.75][index];
      });
      coveLedWarm.emissiveIntensity = 0.75 + interiorGlow * 0.65;
      warmLampGlow.emissiveIntensity = 0.95 + interiorGlow * 0.65;
      retailGlow.emissiveIntensity = 0.04 + interiorGlow * 0.27;
      streetLampGlow.emissiveIntensity = 0.2 + lampGlow;
    },
    dispose() {
      for (const m of allMats) m.dispose();
      roomTextures.forEach(texture => texture.dispose());
      disposeFinishes();
      washMap.dispose();
      textures.dispose();
    },
  };
  const disposeFinishes = applyInteriorFinishes(library, maxAniso);
  return library;
}
