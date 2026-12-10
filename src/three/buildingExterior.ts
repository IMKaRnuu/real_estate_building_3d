import * as THREE from 'three';
import { BUILDING, FT, ViewMode } from '../data/buildingSpec';
import { mergeStaticMeshesInGroup } from './geometryBatcher';
import { MaterialLibrary } from './materialLibrary';

export interface BuildingExteriorRig {
  root: THREE.Group;
  groundShell: THREE.Group;
  firstShell: THREE.Group;
  typicalShells: THREE.Group[]; // 11 groups: index 0 = Floor 2 ... index 10 = Floor 12
  crownGroup: THREE.Group;
  floorHitTargets: THREE.Mesh[]; // 13 lightweight boxes (floors 0..12) for instant 3D floor picking
  setHoveredFloor: (floorNum: number | null) => void;
  setVisibilityForMode: (mode: ViewMode, activeFloor: number, insideFlat?: boolean) => void;
  dispose: () => void;
}

function createPediment(width: number, height: number, depth: number, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  const triShape = new THREE.Shape();
  triShape.moveTo(-width / 2, 0);
  triShape.lineTo(width / 2, 0);
  triShape.lineTo(0, height);
  triShape.closePath();

  const tympGeo = new THREE.ExtrudeGeometry(triShape, {
    depth: depth * 0.72,
    bevelEnabled: false,
  });
  tympGeo.translate(0, 0, -depth * 0.36);
  const tymp = new THREE.Mesh(tympGeo, mats.stuccoCream);
  tymp.castShadow = true;
  tymp.receiveShadow = true;
  g.add(tymp);

  const baseBeam = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.9, 0.34, depth + 0.45),
    mats.whiteTrim
  );
  baseBeam.position.set(0, 0.14, 0.08);
  baseBeam.castShadow = true;
  baseBeam.receiveShadow = true;
  g.add(baseBeam);

  const slopeLen = Math.hypot(width / 2 + 0.35, height + 0.15);
  const angle = Math.atan2(height, width / 2);

  const rakeGeo = new THREE.BoxGeometry(slopeLen, 0.32, depth + 0.48);
  const leftRake = new THREE.Mesh(rakeGeo, mats.whiteTrim);
  leftRake.position.set(-width / 4, height / 2 + 0.12, 0.1);
  leftRake.rotation.z = angle;
  leftRake.castShadow = true;
  g.add(leftRake);

  const rightRake = new THREE.Mesh(rakeGeo, mats.whiteTrim);
  rightRake.position.set(width / 4, height / 2 + 0.12, 0.1);
  rightRake.rotation.z = -angle;
  rightRake.castShadow = true;
  g.add(rightRake);

  const medRing = new THREE.Mesh(
    new THREE.TorusGeometry(height * 0.24, 0.075, 10, 22),
    mats.whiteTrim
  );
  medRing.position.set(0, height * 0.38, depth * 0.4);
  g.add(medRing);

  const medBoss = new THREE.Mesh(
    new THREE.CylinderGeometry(height * 0.18, height * 0.2, 0.12, 18),
    mats.stuccoAccent
  );
  medBoss.rotation.x = Math.PI / 2;
  medBoss.position.set(0, height * 0.38, depth * 0.38);
  g.add(medBoss);

  const finial = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.32, 0.5),
    mats.whiteTrim
  );
  finial.position.set(0, height + 0.28, 0.08);
  g.add(finial);

  return g;
}

function createClassicalColumn(
  radius: number,
  height: number,
  fluted: boolean,
  mats: MaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const baseH = Math.min(0.42, height * 0.1);
  const capH = Math.min(0.45, height * 0.11);
  const shaftH = Math.max(0.4, height - baseH - capH);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.55, baseH * 0.55, radius * 2.55),
    mats.whiteTrim
  );
  plinth.position.y = baseH * 0.275;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const torus = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.18, radius * 1.28, baseH * 0.45, 14),
    mats.whiteTrim
  );
  torus.position.y = baseH * 0.775;
  g.add(torus);

  const shaftGeometry = new THREE.CylinderGeometry(radius * 0.88, radius, shaftH, fluted ? 64 : 20);
  if (fluted) {
    const pos = shaftGeometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const flute = 0.95 + 0.05 * Math.cos(16 * Math.atan2(x, z));
      pos.setXYZ(i, x * flute, pos.getY(i), z * flute);
    }
    shaftGeometry.computeVertexNormals();
  }
  const shaft = new THREE.Mesh(shaftGeometry, mats.litColumn);
  shaft.position.y = baseH + shaftH / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const echinus = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.24, radius * 0.9, capH * 0.55, 14),
    mats.whiteTrim
  );
  echinus.position.y = baseH + shaftH + capH * 0.275;
  g.add(echinus);

  const abacus = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.6, capH * 0.45, radius * 2.6),
    mats.whiteTrim
  );
  abacus.position.y = height - capH * 0.225;
  abacus.castShadow = true;
  g.add(abacus);

  return g;
}

function createMedallionPanel(w: number, h: number, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const thickness = 0.08;
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, thickness), mats.whiteTrim);
  topBar.position.set(0, h / 2, 0);
  const botBar = topBar.clone();
  botBar.position.set(0, -h / 2, 0);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, thickness), mats.whiteTrim);
  leftBar.position.set(-w / 2, 0, 0);
  const rightBar = leftBar.clone();
  rightBar.position.set(w / 2, 0, 0);
  g.add(topBar, botBar, leftBar, rightBar);

  const r = Math.min(w, h) * 0.34;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.065, 8, 20), mats.whiteTrim);
  ring.position.z = 0.03;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.9, 0.06, 18), mats.stuccoAccent);
  disc.rotation.x = Math.PI / 2;
  disc.position.z = 0.02;
  const innerBoss = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.42, 0.09, 14), mats.whiteTrim);
  innerBoss.rotation.x = Math.PI / 2;
  innerBoss.position.z = 0.04;
  g.add(ring, disc, innerBoss);
  return g;
}

function createBalconyGuard(width: number, depth: number, mats: MaterialLibrary) {
  const guard = createBalconyRailing(width, 1, mats);
  for (const side of [-1, 1]) {
    const end = createBalconyRailing(depth, 1, mats);
    end.rotation.y = Math.PI / 2;
    end.position.set(side * width / 2, 0, -depth / 2);
    guard.add(end);
  }
  return guard;
}

function createBalconyRailing(length: number, height: number, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.055, 0.055), mats.darkBronze);
  topRail.position.y = height;
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.04, 0.04), mats.darkBronze);
  botRail.position.y = 0.08;
  g.add(topRail, botRail);

  const count = Math.max(3, Math.floor(length / 0.28));
  const picketGeo = new THREE.BoxGeometry(0.022, height - 0.1, 0.022);
  for (let i = 0; i <= count; i++) {
    const x = -length / 2 + (i / count) * length;
    const picket = new THREE.Mesh(picketGeo, mats.darkBronze);
    picket.position.set(x, height / 2 + 0.03, 0);
    g.add(picket);
  }
  return g;
}

function createFrenchWindow(width: number, height: number, finish: number, mats: MaterialLibrary) {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.17), mats.darkBronze);
    jamb.position.x = side * (width - 0.08) / 2;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.07, 0.17), mats.darkBronze);
    rail.position.y = side * (height - 0.07) / 2;
    group.add(jamb, rail);
  }
  const interior = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.16, height - 0.14), mats.windowInteriors[finish]);
  interior.position.z = 0.015;
  group.add(interior);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.16, height - 0.14), mats.windowGlass);
  glass.position.z = 0.105;
  group.add(glass);
  const stile = new THREE.Mesh(new THREE.BoxGeometry(0.055, height - 0.10, 0.045), mats.darkBronze);
  stile.position.z = 0.115;
  group.add(stile);
  return group;
}

function createSignCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#201e1c';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.strokeStyle = '#d4b378';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 1004, 140);
  ctx.fillStyle = '#faf6ee';
  ctx.font = '600 60px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GAJVAKRA HEIGHTS', 512, 72);
  ctx.fillStyle = '#d4c3a3';
  ctx.font = '500 20px "Google Sans", sans-serif';
  ctx.fillText('KARJAT  ·  GROUND + 12 STORIES  ·  RERA A51700004111', 512, 124);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBuildingExterior(mats: MaterialLibrary): BuildingExteriorRig {
  const root = new THREE.Group();
  root.name = 'GajvakraHeightsG12Exterior';

  const W = BUILDING.widthFt * FT; // 29.26 m
  const D = BUILDING.depthFt * FT; // 25.60 m
  const halfW = W / 2;
  const halfD = D / 2;
  const podiumW = W + 2.4;
  const podiumD = D + 2.4;

  const extraDisposables: Array<{ dispose: () => void }> = [];

  // =========================================================================
  // 1. GROUND FLOOR SHELL (Retail Shops 1–6, Colonnade, East Entrance Canopy)
  // =========================================================================
  const groundShell = new THREE.Group();
  groundShell.name = 'GroundFloorShell';

  // Granite stepped plinth
  const plinthBase = new THREE.Mesh(
    new THREE.BoxGeometry(podiumW + 1.0, 0.34, podiumD + 1.0),
    mats.podiumStone
  );
  plinthBase.position.y = 0.17;
  plinthBase.receiveShadow = true;
  groundShell.add(plinthBase);

  // Ground Floor Retail & Core Massing (Front South retail + Rear open stilt columns)
  const retailBoxD = D * 0.62;
  const retailCore = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.8, BUILDING.groundH - 0.34, retailBoxD),
    mats.stuccoCream
  );
  retailCore.position.set(0, 0.34 + (BUILDING.groundH - 0.34) / 2, halfD - retailBoxD / 2 - 0.4);
  retailCore.castShadow = true;
  retailCore.receiveShadow = true;
  groundShell.add(retailCore);

  // 6 Street-facing Retail Shopfronts along South (+Z) facade (Shop-1 to Shop-6)
  const shopCount = 6;
  const shopSpan = (W - 2.4) / shopCount;
  for (let i = 0; i < shopCount; i++) {
    const bx = -((shopCount - 1) / 2) * shopSpan + i * shopSpan;
    const winW = shopSpan - 0.55;
    const winH = BUILDING.groundH - 1.15;
    const zPos = halfD - 0.32;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(winW + 0.16, winH + 0.16, 0.22),
      mats.darkBronze
    );
    frame.position.set(bx, 0.34 + winH / 2 + 0.08, zPos);
    groundShell.add(frame);

    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(winW, winH, 0.08),
      mats.retailGlow
    );
    pane.position.set(bx, 0.34 + winH / 2 + 0.08, zPos + 0.08);
    groundShell.add(pane);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(winW, winH, 0.04),
      mats.windowGlass
    );
    glass.position.set(bx, 0.34 + winH / 2 + 0.08, zPos + 0.14);
    groundShell.add(glass);
    for (const offset of [-0.48, 0.48]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.065, winH, 0.08), mats.darkBronze);
      jamb.position.set(bx + offset, glass.position.y, zPos + 0.17);
      groundShell.add(jamb);
    }
    const transom = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.075, 0.08), mats.darkBronze);
    transom.position.set(bx, 2.8, zPos + 0.17);
    groundShell.add(transom);

  }

  // East Side Grand Entrance Canopy (over 25'11" x 10'5" Entrance Lobby!)
  const canopyRoof = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.34, 6.2),
    mats.whiteTrim
  );
  canopyRoof.position.set(halfW + 1.9, BUILDING.groundH - 0.25, 0.9);
  canopyRoof.castShadow = true;
  groundShell.add(canopyRoof);

  for (const cz of [-1.8, 3.6]) {
    const cCol = createClassicalColumn(0.24, BUILDING.groundH - 0.55, false, mats);
    cCol.position.set(halfW + 3.2, 0.34, cz);
    groundShell.add(cCol);
  }

  // Ground-floor Doric/Tuscan Colonnade encircling the podium
  const colY = 0.34;
  const colH = BUILDING.groundH - 0.34;
  const colHalfW = podiumW / 2 - 0.35;
  const colHalfD = podiumD / 2 - 0.35;

  const numColsX = 9;
  for (let i = 0; i < numColsX; i++) {
    const x = -colHalfW + (i / (numColsX - 1)) * (colHalfW * 2);
    for (const side of [-1, 1]) {
      const col = createClassicalColumn(0.26, colH, false, mats);
      col.position.set(x, colY, side * colHalfD);
      groundShell.add(col);
    }
  }
  const numColsZ = 7;
  for (let i = 1; i < numColsZ - 1; i++) {
    const z = -colHalfD + (i / (numColsZ - 1)) * (colHalfD * 2);
    for (const side of [-1, 1]) {
      const col = createClassicalColumn(0.26, colH, false, mats);
      col.position.set(side * colHalfW, colY, z);
      groundShell.add(col);
    }
  }

  // Ground Podium Architrave Slab (Y = 4.2m)
  const podiumEntablature = new THREE.Mesh(
    new THREE.BoxGeometry(podiumW + 0.5, 0.46, podiumD + 0.5),
    mats.whiteTrim
  );
  podiumEntablature.position.y = BUILDING.groundH;
  podiumEntablature.castShadow = true;
  podiumEntablature.receiveShadow = true;
  groundShell.add(podiumEntablature);

  // Grand Signboard over South Facade
  const signTex = createSignCanvasTexture();
  extraDisposables.push(signTex);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.34,
    metalness: 0.22,
  });
  extraDisposables.push(signMat);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.05, 0.18), signMat);
  signBoard.position.set(0, BUILDING.groundH + 0.14, podiumD / 2 + 0.32);
  groundShell.add(signBoard);

  mergeStaticMeshesInGroup(groundShell);
  root.add(groundShell);

  // =========================================================================
  // 2. FIRST FLOOR SHELL (Green Glass Commercial Offices South + Flats 101-106 North + Classical Balustrade)
  // =========================================================================
  const firstShell = new THREE.Group();
  firstShell.name = 'FirstFloorShell';

  const f1Y = BUILDING.firstBaseY + 0.22;
  const f1H = BUILDING.firstH - 0.22;

  // Rear Residential Volume (North half of 1st floor)
  const f1ResCore = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.8, f1H, D * 0.62),
    mats.stuccoCream
  );
  f1ResCore.position.set(0, f1Y + f1H / 2, -halfD + (D * 0.62) / 2 + 0.4);
  f1ResCore.castShadow = true;
  f1ResCore.receiveShadow = true;
  firstShell.add(f1ResCore);

  // Front Commercial Office Wing (Green-tinted reflective curtain wall, South half)
  const offGlassW = W + 0.7;
  const offGlassD = D * 0.38 + 0.4;
  const offCore = new THREE.Mesh(
    new THREE.BoxGeometry(offGlassW - 0.7, f1H - 0.1, offGlassD - 0.5),
    mats.stuccoCream
  );
  offCore.position.set(0, f1Y + f1H / 2, halfD - offGlassD / 2 + 0.15);
  firstShell.add(offCore);

  const offGlass = new THREE.Mesh(
    new THREE.BoxGeometry(offGlassW, f1H, offGlassD),
    mats.mezzanineGreenGlass
  );
  offGlass.position.set(0, f1Y + f1H / 2, halfD - offGlassD / 2 + 0.28);
  firstShell.add(offGlass);

  // Mullions along South Commercial Glass Facade (10 offices)
  for (let i = 0; i <= 10; i++) {
    const x = -offGlassW / 2 + (i / 10) * offGlassW;
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(i === 0 || i === 10 ? 0.52 : 0.08, f1H + 0.06, 0.16),
      i === 0 || i === 10 ? mats.whiteTrim : mats.darkBronze
    );
    mullion.position.set(x, f1Y + f1H / 2, halfD + 0.3);
    firstShell.add(mullion);
  }

  // First-Floor Cornice & Classical Stone Balustrade at Y = 7.5m (Matches Brochure Pages 1 & 2)
  const balBaseY = BUILDING.typicalBaseY;
  const f1Cornice = new THREE.Mesh(
    new THREE.BoxGeometry(podiumW + 0.65, 0.42, podiumD + 0.65),
    mats.whiteTrim
  );
  f1Cornice.position.y = balBaseY - 0.14;
  f1Cornice.castShadow = true;
  f1Cornice.receiveShadow = true;
  firstShell.add(f1Cornice);

  const balW = podiumW + 0.08;
  const balD = podiumD + 0.08;
  const balH = 0.88;
  const balTopY = balBaseY + balH;

  const railNS = new THREE.BoxGeometry(balW + 0.18, 0.12, 0.2);
  const railN = new THREE.Mesh(railNS, mats.whiteTrim);
  railN.position.set(0, balTopY, -balD / 2);
  const railS = railN.clone();
  railS.position.set(0, balTopY, balD / 2);
  const railEW = new THREE.BoxGeometry(0.2, 0.12, balD + 0.18);
  const railE = new THREE.Mesh(railEW, mats.whiteTrim);
  railE.position.set(balW / 2, balTopY, 0);
  const railW = railE.clone();
  railW.position.set(-balW / 2, balTopY, 0);
  firstShell.add(railN, railS, railE, railW);

  const balPositions: Array<[number, number]> = [];
  const stepBal = 0.58;
  for (let x = -balW / 2 + 0.45; x <= balW / 2 - 0.45; x += stepBal) {
    balPositions.push([x, -balD / 2], [x, balD / 2]);
  }
  for (let z = -balD / 2 + 0.45; z <= balD / 2 - 0.45; z += stepBal) {
    balPositions.push([-balW / 2, z], [balW / 2, z]);
  }
  const balGeo = new THREE.CylinderGeometry(0.052, 0.08, balH - 0.1, 8);
  const balInst = new THREE.InstancedMesh(balGeo, mats.whiteColumn, balPositions.length);
  const dummy = new THREE.Object3D();
  balPositions.forEach(([x, z], idx) => {
    dummy.position.set(x, balBaseY + balH * 0.46, z);
    dummy.updateMatrix();
    balInst.setMatrixAt(idx, dummy.matrix);
  });
  balInst.instanceMatrix.needsUpdate = true;
  balInst.computeBoundingSphere();
  firstShell.add(balInst);

  mergeStaticMeshesInGroup(firstShell);
  root.add(firstShell);

  // =========================================================================
  // 3. ELEVEN TYPICAL RESIDENTIAL FLOORS (Floors 2 through 12 — Ground + 12 Tower)
  // Grouped multi-story white fluted columns with classical stringcourses (Brochure Pages 1 & 2)
  // =========================================================================
  const typicalShells: THREE.Group[] = [];
  const fh = BUILDING.floorH;

  for (let f = 0; f < BUILDING.numTypicalFloors; f++) {
    const fg = new THREE.Group();
    const y0 = BUILDING.typicalBaseY + f * fh;
    fg.position.y = y0;
    fg.name = `ExteriorFloor_${f + 2}`;

    // Projecting classical cornice stringcourse every 3–4 floors (Floors 2, 5, 9, 12)
    const isCorniceFloor = f === 0 || f === 3 || f === 7 || f === 10;
    const slabTrim = new THREE.Mesh(
      new THREE.BoxGeometry(
        W + (isCorniceFloor ? 0.62 : 0.24),
        isCorniceFloor ? 0.28 : 0.16,
        D + (isCorniceFloor ? 0.62 : 0.24)
      ),
      mats.whiteTrim
    );
    slabTrim.position.y = 0.08;
    slabTrim.castShadow = true;
    slabTrim.receiveShadow = true;
    fg.add(slabTrim);

    // Main warm-ivory limestone stucco volume
    const wallBox = new THREE.Mesh(
      new THREE.BoxGeometry(W - 1.1, fh - 0.14, D - 1.1),
      mats.stuccoCream
    );
    wallBox.position.y = fh / 2;
    wallBox.castShadow = true;
    wallBox.receiveShadow = true;
    fg.add(wallBox);

    // Corner Sheer Wall Pavilions with Circular Plaster Medallions (every 2nd floor)
    const cornerW = 3.2;
    const cornerD = 3.0;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cornerBlock = new THREE.Mesh(
          new THREE.BoxGeometry(cornerW, fh, cornerD),
          mats.stuccoCream
        );
        cornerBlock.position.set(
          sx * (halfW - cornerW / 2 - 0.12),
          fh / 2,
          sz * (halfD - cornerD / 2 - 0.12)
        );
        cornerBlock.castShadow = true;
        cornerBlock.receiveShadow = true;
        fg.add(cornerBlock);

        if (f % 2 === 1) {
          const medFront = createMedallionPanel(1.75, 1.85, mats);
          medFront.position.set(
            sx * (halfW - cornerW / 2 - 0.12),
            fh * 0.52,
            sz * (halfD - 0.1)
          );
          if (sz === -1) medFront.rotation.y = Math.PI;
          fg.add(medFront);

          const medSide = createMedallionPanel(1.65, 1.85, mats);
          medSide.position.set(
            sx * (halfW - 0.1),
            fh * 0.52,
            sz * (halfD - cornerD / 2 - 0.12)
          );
          medSide.rotation.y = sx === 1 ? Math.PI / 2 : -Math.PI / 2;
          fg.add(medSide);
        }
      }
    }

    // Crisp White Multi-Story Fluted Columns on North & South Facades
    const colXs = [-11.4, -7.2, -3.2, 3.2, 7.2, 11.4];
    for (const cx of colXs) {
      for (const sz of [-1, 1]) {
        const colSeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, fh, 12),
          mats.whiteColumn
        );
        colSeg.position.set(cx, fh / 2, sz * (halfD - 0.1));
        colSeg.castShadow = true;
        colSeg.receiveShadow = true;
        fg.add(colSeg);

        if (isCorniceFloor || f === BUILDING.numTypicalFloors - 1) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 0.66), mats.whiteTrim);
          cap.position.set(cx, f === 0 ? 0.24 : fh - 0.15, sz * (halfD - 0.1));
          fg.add(cap);
        }
      }
    }

    // Multi-Story Fluted Columns on East & West Facades
    const colZs = [-9.2, -4.6, 0.0, 4.6, 9.2];
    for (const cz of colZs) {
      for (const sx of [-1, 1]) {
        const colSeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, fh, 12),
          mats.whiteColumn
        );
        colSeg.position.set(sx * (halfW - 0.1), fh / 2, cz);
        colSeg.castShadow = true;
        fg.add(colSeg);
      }
    }

    // Decorative Vertical Jali / Lattice Ventilation Strips along core shafts
    for (const sz of [-1, 1]) {
      for (const jx of [-1.45, 1.45]) {
        const jaliFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, fh, 0.18), mats.whiteTrim);
        jaliFrame.position.set(jx, fh / 2, sz * (halfD - 0.42));
        fg.add(jaliFrame);
        for (let r = 0; r < 5; r++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.075, 0.22), mats.jaliStone);
          slat.position.set(jx, 0.35 + (r * (fh - 0.6)) / 4, sz * (halfD - 0.36));
          fg.add(slat);
        }
      }
    }

    // Recessed Sliding French Windows & Projecting Balconies (North & South)
    const nsBays: Array<[number, number, number]> = [
      [-9.3, 3.4, 1.15],
      [-5.2, 3.2, 1.25], // 6'7" Grand Balcony bay on South
      [5.2, 3.2, 1.25],
      [9.3, 3.4, 1.15],
    ];
    for (const [bx, bw, balDepth] of nsBays) {
      for (const sz of [-1, 1]) {
        const zFace = sz * (halfD - 0.52);
        const finish = (f * 7 + Math.round(bx + 12) + sz + 1) % 3;
        const window = createFrenchWindow(bw, fh - 0.62, finish, mats);
        window.position.set(bx, fh * 0.5 - 0.05, zFace);
        window.rotation.y = sz === 1 ? 0 : Math.PI;
        fg.add(window);

        const dDepth = sz === 1 ? balDepth : 0.88;
        const balSlab = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.28, 0.17, dDepth), mats.whiteTrim);
        balSlab.position.set(bx, 0.085, sz * (halfD - 0.5 + dDepth / 2));
        balSlab.castShadow = true;
        balSlab.receiveShadow = true;
        fg.add(balSlab);

        const railing = createBalconyGuard(bw + 0.12, dDepth - 0.06, mats);
        railing.rotation.y = sz === 1 ? 0 : Math.PI;
        railing.position.set(bx, 0.15, sz * (halfD - 0.5 + dDepth - 0.06));
        fg.add(railing);
      }
    }

    // Recessed Sliding Windows & Projecting Balconies (East & West)
    const ewBays: Array<[number, number, number]> = [
      [-6.9, 3.6, 0.95],
      [-2.3, 3.6, 1.15], // Unit 1 4'11" West Balcony & Unit 6 4'9" East Balcony
      [2.3, 3.6, 0.95],
      [6.9, 3.6, 1.15], // Unit 9 5'5" West Balcony
    ];
    for (const [bz, bw, balDepth] of ewBays) {
      for (const sx of [-1, 1]) {
        const xFace = sx * (halfW - 0.52);
        const finish = (f * 7 + Math.round(bz + 10) + sx + 1) % 3;
        const window = createFrenchWindow(bw, fh - 0.62, finish, mats);
        window.position.set(xFace, fh * 0.5 - 0.05, bz);
        window.rotation.y = sx * Math.PI / 2;
        fg.add(window);

        const balSlab = new THREE.Mesh(new THREE.BoxGeometry(balDepth, 0.17, bw + 0.3), mats.whiteTrim);
        balSlab.position.set(sx * (halfW - 0.5 + balDepth / 2), 0.085, bz);
        balSlab.castShadow = true;
        balSlab.receiveShadow = true;
        fg.add(balSlab);

        const railing = createBalconyGuard(bw + 0.16, balDepth - 0.06, mats);
        railing.rotation.y = sx * Math.PI / 2;
        railing.position.set(sx * (halfW - 0.5 + balDepth - 0.06), 0.15, bz);
        fg.add(railing);
      }
    }

    mergeStaticMeshesInGroup(fg);
    typicalShells.push(fg);
    root.add(fg);
  }

  // =========================================================================
  // 4. ROOFTOP COLONNADE CROWN, DUAL PEDIMENTS & SOLAR PANEL ARRAYS (Y = 39.4m)
  // =========================================================================
  const crownGroup = new THREE.Group();
  crownGroup.name = 'RooftopColonnadeCrown';
  crownGroup.position.y = BUILDING.crownBaseY;

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.48, D + 1.2), mats.whiteTrim);
  roofDeck.position.y = 0.24;
  roofDeck.castShadow = true;
  roofDeck.receiveShadow = true;
  crownGroup.add(roofDeck);

  const roofFloor = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 0.14, D - 0.8), mats.podiumStone);
  roofFloor.position.y = 0.52;
  roofFloor.receiveShadow = true;
  crownGroup.add(roofFloor);

  const crownColH = 2.95;
  const crownColHalfW = halfW - 0.4;
  const crownColHalfD = halfD - 0.4;

  for (let i = 0; i < 9; i++) {
    const x = -crownColHalfW + (i / 8) * (crownColHalfW * 2);
    for (const sz of [-1, 1]) {
      const c = createClassicalColumn(0.22, crownColH, true, mats);
      c.position.set(x, 0.48, sz * crownColHalfD);
      crownGroup.add(c);
    }
  }
  for (let i = 1; i < 7; i++) {
    const z = -crownColHalfD + (i / 7) * (crownColHalfD * 2);
    for (const sx of [-1, 1]) {
      const c = createClassicalColumn(0.22, crownColH, true, mats);
      c.position.set(sx * crownColHalfW, 0.48, z);
      crownGroup.add(c);
    }
  }

  const beamY = 0.48 + crownColH + 0.2;
  const bN = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.42, 0.72), mats.whiteTrim);
  bN.position.set(0, beamY, -crownColHalfD);
  const bS = bN.clone();
  bS.position.set(0, beamY, crownColHalfD);
  const bE = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, D + 0.4), mats.whiteTrim);
  bE.position.set(crownColHalfW, beamY, 0);
  const bW = bE.clone();
  bW.position.set(-crownColHalfW, beamY, 0);
  crownGroup.add(bN, bS, bE, bW);

  // Parapet walls
  const pN = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.85, 0.24), mats.stuccoCream);
  pN.position.set(0, 0.9, -crownColHalfD);
  const pS = pN.clone();
  pS.position.set(0, 0.9, crownColHalfD);
  const pE = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, D - 0.6), mats.stuccoCream);
  pE.position.set(crownColHalfW, 0.9, 0);
  const pW = pE.clone();
  pW.position.set(-crownColHalfW, 0.9, 0);
  crownGroup.add(pN, pS, pE, pW);

  // Triangular Classical Pediments on ALL FOUR FACADES (Dual flanking pediments on front/rear + central on sides)
  const pedY = beamY + 0.16;
  for (const sx of [-6.8, 6.8]) {
    const pedS = createPediment(10.6, 2.25, 0.76, mats);
    pedS.position.set(sx, pedY, crownColHalfD);
    crownGroup.add(pedS);

    const pedN = createPediment(10.6, 2.25, 0.76, mats);
    pedN.position.set(sx, pedY, -crownColHalfD);
    pedN.rotation.y = Math.PI;
    crownGroup.add(pedN);
  }

  const pedEast = createPediment(12.2, 2.4, 0.78, mats);
  pedEast.position.set(crownColHalfW, pedY, 0);
  pedEast.rotation.y = Math.PI / 2;
  crownGroup.add(pedEast);

  const pedWest = createPediment(12.2, 2.4, 0.78, mats);
  pedWest.position.set(-crownColHalfW, pedY, 0);
  pedWest.rotation.y = -Math.PI / 2;
  crownGroup.add(pedWest);

  // Central Lift Machine Room & Rainwater Harvesting Tank Pavilion
  const roofPav = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.2, 7.2), mats.stuccoCream);
  roofPav.position.set(0, 0.5 + 1.6, 0);
  roofPav.castShadow = true;
  crownGroup.add(roofPav);
  const roofPavCap = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.34, 7.8), mats.whiteTrim);
  roofPavCap.position.set(0, 3.82, 0);
  crownGroup.add(roofPavCap);

  // Brochure-specified Rooftop Solar Panel Arrays (for water heating & common LED lighting!)
  for (const sx of [-8.8, 8.8]) {
    for (const sz of [-6.5, -1.8, 2.9, 7.6]) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 2.1), mats.solarPanelBlue);
      rack.position.set(sx, 1.35, sz);
      rack.rotation.x = 0.24; // Tilted south for optimal Karjat solar yield
      rack.castShadow = true;
      crownGroup.add(rack);

      const frameBorder = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.06, 2.2), mats.brushedChrome);
      frameBorder.position.set(sx, 1.31, sz);
      frameBorder.rotation.x = 0.24;
      crownGroup.add(frameBorder);

      // Galvanized steel support legs
      for (const lx of [-1.8, 1.8]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.08), mats.brushedChrome);
        leg.position.set(sx + lx, 0.92, sz);
        crownGroup.add(leg);
      }
    }
  }

  mergeStaticMeshesInGroup(crownGroup);
  root.add(crownGroup);

  // =========================================================================
  // 5. CLICKABLE 3D FLOOR PICKING TARGETS (ALL 13 FLOORS: G, 1..12) + HOVER BAND
  // =========================================================================
  const floorHitTargets: THREE.Mesh[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  extraDisposables.push(hitMat);

  const registerFloorHit = (floorNum: number, yCenter: number, height: number, wBox: number, dBox: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wBox, height, dBox), hitMat);
    m.position.set(0, yCenter, 0);
    m.userData.floorNum = floorNum;
    root.add(m);
    floorHitTargets.push(m);
  };

  registerFloorHit(0, BUILDING.groundH / 2, BUILDING.groundH, podiumW + 0.6, podiumD + 0.6);
  registerFloorHit(1, BUILDING.firstBaseY + BUILDING.firstH / 2, BUILDING.firstH, podiumW + 0.4, podiumD + 0.4);
  for (let f = 0; f < BUILDING.numTypicalFloors; f++) {
    const flNum = f + 2;
    const y0 = BUILDING.typicalBaseY + f * fh;
    registerFloorHit(flNum, y0 + fh / 2, fh, W + 1.8, D + 1.8);
  }

  // Crisp 3D Hover Selection Band around whichever floor is hovered on the building
  const hoverBandGroup = new THREE.Group();
  hoverBandGroup.visible = false;
  const hoverFillMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats.floorHighlight);
  const hoverEdgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const hoverEdgesMat = new THREE.LineBasicMaterial({ color: 0xffe4a0 });
  const hoverOutline = new THREE.LineSegments(hoverEdgesGeo, hoverEdgesMat);
  extraDisposables.push(hoverEdgesGeo, hoverEdgesMat);
  hoverBandGroup.add(hoverFillMesh, hoverOutline);
  root.add(hoverBandGroup);

  function setHoveredFloor(floorNum: number | null) {
    if (floorNum === null) {
      hoverBandGroup.visible = false;
      return;
    }
    const target = floorHitTargets.find((m) => m.userData.floorNum === floorNum);
    if (!target || !target.visible) {
      hoverBandGroup.visible = false;
      return;
    }
    const params = (target.geometry as THREE.BoxGeometry).parameters;
    hoverBandGroup.position.copy(target.position);
    hoverBandGroup.scale.set(params.width + 0.25, params.height - 0.05, params.depth + 0.25);
    hoverBandGroup.visible = true;
  }

  function setVisibilityForMode(mode: ViewMode, activeFloor: number, insideFlat = false) {
    if (mode === 'isometric') {
      // Single-Flat Isometric Cutaway: cleanly hide exterior tower so isolated flat shines like brochure render!
      groundShell.visible = false;
      firstShell.visible = false;
      typicalShells.forEach((fg) => (fg.visible = false));
      crownGroup.visible = false;
      floorHitTargets.forEach((m) => (m.visible = false));
      hoverBandGroup.visible = false;
      return;
    }

    if (mode === 'exterior') {
      groundShell.visible = true;
      firstShell.visible = true;
      typicalShells.forEach((fg) => (fg.visible = true));
      crownGroup.visible = true;
      floorHitTargets.forEach((m) => (m.visible = true));
      return;
    }

    if (mode === 'cutaway') {
      crownGroup.visible = false;
      groundShell.visible = activeFloor > 0;
      firstShell.visible = activeFloor > 1;
      const typIdx = activeFloor - 2;
      typicalShells.forEach((fg, idx) => {
        fg.visible = activeFloor >= 2 && idx < typIdx;
      });
      // Allow clicking any lower visible floor right in Cutaway mode too!
      floorHitTargets.forEach((m) => {
        m.visible = (m.userData.floorNum as number) < activeFloor;
      });
      hoverBandGroup.visible = false;
      return;
    }

    // The neighbouring storeys frame a window. Restore the full facade when
    // the camera steps onto a balcony or out of the furnished apartment.
    const visibleStorey = (floor: number) => floor !== activeFloor && (!insideFlat || Math.abs(floor - activeFloor) === 1);
    crownGroup.visible = !insideFlat || activeFloor >= BUILDING.maxFloor - 1;
    groundShell.visible = visibleStorey(0);
    firstShell.visible = visibleStorey(1);
    typicalShells.forEach((group, i) => { group.visible = visibleStorey(i + 2); });
    floorHitTargets.forEach((m) => (m.visible = false));
    hoverBandGroup.visible = false;
  }

  return {
    root,
    groundShell,
    firstShell,
    typicalShells,
    crownGroup,
    floorHitTargets,
    setHoveredFloor,
    setVisibilityForMode,
    dispose() {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      extraDisposables.forEach((d) => d.dispose());
    },
  };
}
