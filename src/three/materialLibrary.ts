import * as THREE from 'three';
import { createProceduralTextures, ProceduralTextureSet } from './proceduralTextures';

export interface MaterialLibrary {
  textures: ProceduralTextureSet;

  // Exterior neoclassical architecture
  stuccoCream: THREE.MeshStandardMaterial;
  stuccoAccent: THREE.MeshStandardMaterial;
  whiteColumn: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  mezzanineGreenGlass: THREE.MeshPhysicalMaterial;
  windowGlass: THREE.MeshPhysicalMaterial;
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
  artFrame1: THREE.MeshStandardMaterial;
  artFrame2: THREE.MeshStandardMaterial;
  tvAmbientScreen: THREE.MeshStandardMaterial;
  draperyTaupe: THREE.MeshStandardMaterial;
  towelIvory: THREE.MeshStandardMaterial;

  setGlowLevels: (interiorGlow: number, streetLampGlow: number) => void;
  dispose: () => void;
}

export function createMaterialLibrary(maxAniso: number, isSoftwareGl: boolean): MaterialLibrary {
  const textures = createProceduralTextures(maxAniso);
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
    color: 0xd4eaf0,
    roughness: 0.05,
    metalness: 0.14,
    reflectivity: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.38,
    depthWrite: false,
    envMapIntensity: 1.65,
  }));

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
  const vitrifiedFloor = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.vitrifiedTileColor,
    roughnessMap: textures.vitrifiedTileRough,
    roughness: 0.20,
    metalness: 0.05,
    envMapIntensity: 1.0,
  }));

  const balconyTile = reg(new THREE.MeshStandardMaterial({
    color: 0xc2bcb2,
    map: textures.bathFloorColor,
    roughness: 0.74,
    metalness: 0.02,
  }));

  const gypsumWall = reg(new THREE.MeshStandardMaterial({
    color: 0xfbfaf7, // Crisp eggshell white
    roughness: 0.74,
    metalness: 0.01,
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

  const teakWood = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.teakWoodColor,
    bumpMap: textures.teakWoodBump,
    bumpScale: 0.008,
    roughness: 0.42,
    metalness: 0.06,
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

  const graniteBlack = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.graniteColor,
    roughness: 0.16,
    metalness: 0.12,
    envMapIntensity: 1.15,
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

  const sofaFabric = reg(new THREE.MeshStandardMaterial({
    color: 0xe2dbd0,
    map: textures.fabricColor,
    roughness: 0.9,
    metalness: 0.0,
  }));

  const cushionAccent = reg(new THREE.MeshStandardMaterial({
    color: 0x8f5b3c,
    map: textures.fabricColor,
    roughness: 0.88,
    metalness: 0.0,
  }));

  const bedLinen = reg(new THREE.MeshStandardMaterial({
    color: 0xf8f6f2,
    roughness: 0.86,
    metalness: 0.0,
  }));

  const bedBlanket = reg(new THREE.MeshStandardMaterial({
    color: 0x6f7f78,
    map: textures.fabricColor,
    roughness: 0.88,
    metalness: 0.0,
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

  const mirrorGlass = reg(new THREE.MeshStandardMaterial({
    color: 0xdce4ea,
    roughness: 0.04,
    metalness: 0.96,
    envMapIntensity: 1.5,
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
    color: 0xffffff,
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
    color: 0xc9286e,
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
  const rugSand = reg(new THREE.MeshStandardMaterial({
    color: 0xd9cfc0,
    map: textures.fabricColor,
    roughness: 0.94,
    metalness: 0.0,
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

  const velvetTeal = reg(new THREE.MeshStandardMaterial({
    color: 0x385e5c,
    map: textures.fabricColor,
    roughness: 0.86,
    metalness: 0.0,
  }));

  const warmLampGlow = reg(new THREE.MeshStandardMaterial({
    color: 0xfff4dd,
    emissive: 0xffd592,
    emissiveIntensity: 1.15,
    roughness: 0.25,
    metalness: 0.0,
  }));

  const sheerCurtain = reg(new THREE.MeshStandardMaterial({
    color: 0xfaf7f0,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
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
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 0.85,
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

  const designerRug = reg(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.designerRugColor,
    roughness: 0.95,
    metalness: 0.0,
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
    roughness: 0.12,
    metalness: 0.18,
  }));

  const draperyTaupe = reg(new THREE.MeshStandardMaterial({
    color: 0x9b9081,
    map: textures.fabricColor,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }));

  const towelIvory = reg(new THREE.MeshStandardMaterial({
    color: 0xf4efe7,
    roughness: 0.94,
    metalness: 0.0,
  }));

  return {
    textures,
    stuccoCream,
    stuccoAccent,
    whiteColumn,
    whiteTrim,
    mezzanineGreenGlass,
    windowGlass,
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
    artFrame1,
    artFrame2,
    tvAmbientScreen,
    draperyTaupe,
    towelIvory,
    setGlowLevels(interiorGlow: number, lampGlow: number) {
      coveLedWarm.emissiveIntensity = 0.75 + interiorGlow * 0.65;
      warmLampGlow.emissiveIntensity = 0.95 + interiorGlow * 0.65;
      retailGlow.emissiveIntensity = 0.35 + interiorGlow * 0.7;
      streetLampGlow.emissiveIntensity = 0.2 + lampGlow;
    },
    dispose() {
      for (const m of allMats) m.dispose();
      textures.dispose();
    },
  };
}
