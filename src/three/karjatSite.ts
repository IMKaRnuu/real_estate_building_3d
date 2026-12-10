import * as THREE from 'three';
import { BUILDING, FT } from '../data/buildingSpec';
import { mergeStaticMeshesInGroup } from './geometryBatcher';
import { MaterialLibrary } from './materialLibrary';

export interface KarjatSiteRig {
  root: THREE.Group;
  groundGroup: THREE.Group;
  setInteriorVista: (active: boolean) => void;
  setIsometricStudioMode: (isIso: boolean) => void;
  dispose: () => void;
}

function createPalmTree(height: number, seed: number, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const segs = 6;
  const segH = height / segs;
  const leanX = Math.sin(seed * 7.3) * 0.5;
  const leanZ = Math.cos(seed * 5.1) * 0.5;

  let curX = 0;
  let curZ = 0;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const rBot = 0.24 * (1 - t0 * 0.48);
    const rTop = 0.24 * (1 - t1 * 0.48);
    const segMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 7),
      mats.palmTrunk
    );
    const nx = leanX * t1 * t1;
    const nz = leanZ * t1 * t1;
    segMesh.position.set((curX + nx) / 2, i * segH + segH / 2, (curZ + nz) / 2);
    segMesh.rotation.z = -(nx - curX) / segH;
    segMesh.rotation.x = (nz - curZ) / segH;
    segMesh.castShadow = true;
    g.add(segMesh);
    curX = nx;
    curZ = nz;
  }

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.7, 7), mats.hedgeGreen);
  crown.position.set(curX, height + 0.2, curZ);
  g.add(crown);

  // A curved central rib with paired, drooping leaflets leaves gaps for sky and light.
  const vertices: number[] = [];
  const triangle = (a: number[], b: number[], c: number[]) => vertices.push(...a, ...b, ...c);
  const spine = (t: number) => [0, 2.7 * t - 3.7 * t * t, 3.65 * t];
  for (let j = 0; j < 20; j++) {
    const t = j / 20;
    const [x, y, z] = spine(t);
    const next = spine((j + 1) / 20);
    const rib = 0.055 * (1 - t);
    triangle([x - rib, y, z], [x + rib, y, z], next);
    triangle([x + rib, y, z], [next[0] + rib, next[1], next[2]], next);
    const span = 0.17 + 0.62 * Math.sin(Math.PI * t);
    for (const side of [-1, 1]) {
      const tip = [side * span, y - 0.24 - span * 0.46, z + 0.32];
      const fold = [side * span * 0.4, y + 0.04, z + 0.16];
      triangle([0, y, z], fold, tip);
      triangle(fold, [0, y, z + 0.13], tip);
    }
  }
  const frondGeo = new THREE.BufferGeometry();
  frondGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  frondGeo.computeVertexNormals();
  for (let i = 0; i < 13; i++) {
    const frond = new THREE.Mesh(frondGeo, mats.palmFrond);
    frond.position.set(curX, height + 0.45, curZ);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = i * 2.39996 + seed;
    frond.rotation.x = -0.16 - (i % 3) * 0.25;
    frond.scale.setScalar(0.85 + (i % 4) * 0.08);
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function createBougainvilleaHedge(length: number, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(length, 1.0, 0.9), mats.hedgeGreen);
  base.position.y = 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const numClusters = Math.max(3, Math.floor(length / 1.25));
  const bushGeo = new THREE.DodecahedronGeometry(0.52, 1);
  const bloomGeo = new THREE.DodecahedronGeometry(0.26, 0);

  for (let i = 0; i < numClusters; i++) {
    const x = -length / 2 + 0.6 + (i / Math.max(1, numClusters - 1)) * (length - 1.2);
    const bush = new THREE.Mesh(bushGeo, mats.hedgeGreen);
    bush.position.set(x, 0.92 + (i % 2) * 0.12, ((i % 3) - 1) * 0.12);
    bush.scale.set(1.2, 0.84, 1.0);
    g.add(bush);

    for (let b = 0; b < 2; b++) {
      const bloom = new THREE.Mesh(bloomGeo, mats.bougainvilleaPink);
      bloom.position.set(
        x + (b === 0 ? -0.24 : 0.26),
        1.12 + ((i + b) % 2) * 0.16,
        b === 0 ? 0.3 : -0.24
      );
      bloom.scale.set(1.1, 0.74, 1.0);
      g.add(bloom);
    }
  }
  return g;
}

function createStreetLamp(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.85, 8), mats.darkBronze);
  base.position.y = 0.425;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.6, 8), mats.darkBronze);
  post.position.y = 2.65;
  post.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, 0.22, 8), mats.darkBronze);
  collar.position.y = 4.45;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.45, 8), mats.streetLampGlow);
  lantern.position.y = 4.78;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.28, 8), mats.darkBronze);
  cap.position.y = 5.14;
  g.add(base, post, collar, lantern, cap);
  return g;
}

function createParkedSedan(mats: MaterialLibrary, variant: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat =
    variant % 3 === 0 ? mats.carBodyPearl : variant % 3 === 1 ? mats.carBodySilver : mats.carBodySlate;

  // Lower chassis (4.2m x 1.72m)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 4.15), bodyMat);
  lower.position.y = 0.52;
  lower.castShadow = true;
  g.add(lower);

  // Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 2.05), mats.darkBronze);
  cabin.position.set(0, 1.05, -0.1);
  cabin.castShadow = true;
  g.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 1.65), bodyMat);
  roof.position.set(0, 1.32, -0.12);
  g.add(roof);

  // 4 wheels
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.84, 0.84]) {
    for (const wz of [-1.28, 1.28]) {
      const wheel = new THREE.Mesh(wheelGeo, mats.darkBronze);
      wheel.position.set(wx, 0.3, wz);
      g.add(wheel);
    }
  }
  return g;
}

function createSahyadriRange(
  radius: number,
  baseHeight: number,
  peakAmp: number,
  seed: number,
  material: THREE.MeshStandardMaterial
): THREE.Mesh {
  // Multiple contour rings give the foothills sloping faces and ridgelines.
  const geo = new THREE.PlaneGeometry(1, 1, 192, 7);
  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const angle = (pos.getX(i) + 0.5) * Math.PI * 2;
    const t = pos.getY(i) + 0.5;
    const ridge = 0.55 + 0.22 * Math.sin(angle * 3 + seed)
      + 0.16 * Math.sin(angle * 7 + seed * 2) + 0.09 * Math.cos(angle * 15 + seed)
      + 0.045 * Math.sin(angle * 33) + 0.018 * Math.cos(angle * 71);
    const spur = Math.sin(angle * 18 + seed + t * 2) * Math.sin(t * Math.PI);
    const r = radius - (1 - t) * 72 + 9 * spur;
    const elevation = -3 + Math.pow(t, 1.45) * (baseHeight + ridge * peakAmp) + 3 * spur;
    pos.setXYZ(i, Math.cos(angle) * r, elevation, Math.sin(angle) * r);
    const shade = 0.53 + 0.22 * t + 0.15 * spur + 0.10 * Math.cos(angle * 31 + t * 4);
    colors.push(shade, shade, shade);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.noMerge = true;
  mesh.userData.interiorVista = true;
  material.vertexColors = true;
  material.side = THREE.DoubleSide;
  return mesh;
}

// Distant foliage uses cutout silhouettes so the individual leaf clusters
// survive at balcony height without adding thousands of shadow casters.
function createValleyGroves() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  let seed = 843;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const branches: Array<{ x: number; y: number; radius: number }> = [];
  function branch(x: number, y: number, length: number, angle: number, depth: number) {
    const endX = x + Math.sin(angle) * length;
    const endY = y - Math.cos(angle) * length;
    ctx.strokeStyle = '#594b3b';
    ctx.lineWidth = 1.2 + depth * 1.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    if (depth === 0) {
      branches.push({ x: endX, y: endY, radius: 14 + random() * 17 });
      return;
    }
    branch(endX, endY, length * (0.61 + random() * 0.15), angle - 0.30 - random() * 0.48, depth - 1);
    branch(endX, endY, length * (0.63 + random() * 0.14), angle + 0.30 + random() * 0.48, depth - 1);
  }
  for (let i = -1; i <= 1; i++) branch(192, 379, 86, i * 0.26, 5);
  for (const clump of branches.sort((a, b) => b.y - a.y)) {
    for (let j = 0; j < 220; j++) {
      const angle = random() * 2 * Math.PI;
      const r = Math.sqrt(random()) * clump.radius;
      const dx = Math.cos(angle) * r, dy = Math.sin(angle) * r;
      const light = Math.round(20 + 12 * random() - 7 * dy / clump.radius);
      ctx.fillStyle = 'hsl(' + (82 + random() * 18) + ' 24% ' + light + '%)';
      ctx.beginPath();
      ctx.ellipse(clump.x + dx, clump.y + dy, 2 + random() * 3, 1.5 + random() * 2, angle, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const foliage = new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide, alphaTest: 0.35 });
  const ringCount = 5, perRing = 119;
  const grove = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), foliage, ringCount * perRing);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let count = 0;
  for (let ring = 0; ring < ringCount; ring++) {
    for (let i = 0; i < perRing; i++) {
      const angle = i * 2.39996 + ring * 0.8;
      const radius = 115 + ring * 14 + random() * 16;
      const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
      if (Math.abs(x) < 122 && Math.abs(z - 28) < 12) continue;
      const h = 7 + random() * 7;
      dummy.position.set(x, h / 2, z);
      dummy.rotation.y = Math.atan2(x, z);
      dummy.scale.set(h * (0.93 + random() * 0.55), h, 1);
      dummy.updateMatrix();
      grove.setMatrixAt(count, dummy.matrix);
      tint.setScalar(0.70 + random() * 0.30);
      grove.setColorAt(count++, tint);
    }
  }
  grove.count = count;
  return grove;
}

export function createKarjatSite(mats: MaterialLibrary): KarjatSiteRig {
  const root = new THREE.Group();
  root.name = 'KarjatSiteEnvironment';

  const W = BUILDING.widthFt * FT; // 29.26 m
  const D = BUILDING.depthFt * FT; // 25.60 m
  const drivewayW = 15.83 * FT; // 15'10" = 4.82 m perimeter vehicular driveway

  const groundGroup = new THREE.Group();
  const groves = createValleyGroves();
  groves.userData.interiorVista = true;
  groundGroup.add(groves);
  root.add(groundGroup);

  // 2. Karjat Green Valley Ground Plane
  const groundPlane = new THREE.Mesh(new THREE.CircleGeometry(290, 48), mats.grassGround);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.06;
  groundPlane.receiveShadow = true;
  groundPlane.userData.interiorVista = true;
  groundGroup.add(groundPlane);

  // Subtle Ulhas River glint in the distant Karjat valley (North-West)
  const riverBed = new THREE.PlaneGeometry(1, 1, 64, 1);
  const bank = riverBed.attributes.position;
  for (let i = 0; i < bank.count; i++) {
    const t = bank.getX(i);
    const z = -102 + 11 * Math.sin(t * 6) - 7 * Math.cos(t * 12);
    bank.setXYZ(i, t * 290, -0.035, z - bank.getY(i) * (9 + 3 * Math.cos(t * 13)));
  }
  riverBed.computeVertexNormals();
  const river = new THREE.Mesh(riverBed, mats.waterBlue);
  river.userData.interiorVista = true;
  river.userData.noMerge = true;
  groundGroup.add(river);

  // 3. Compound Paved Yard + 15'10" Perimeter Vehicular Driveways (Brochure Page 4)
  const compoundW = W + drivewayW * 2 + 7.5;
  const compoundD = D + drivewayW * 2 + 8.0;
  const pavedYard = new THREE.Mesh(
    new THREE.BoxGeometry(compoundW, 0.1, compoundD),
    mats.paverSidewalk
  );
  pavedYard.position.set(0, -0.02, 0.5);
  pavedYard.receiveShadow = true;
  groundGroup.add(pavedYard);

  // Dedicated 24 Parking Slots (10 North perimeter + 7 West + 7 East bays with crisp striping & subtle cars)
  const slotW = 2.45;
  const slotL = 4.85;
  const slotLineGeoH = new THREE.BoxGeometry(0.08, 0.02, slotL);
  const slotLineGeoV = new THREE.BoxGeometry(slotL, 0.02, 0.08);

  // North perimeter parking bays (Slots 1-10)
  const northParkZ = -D / 2 - drivewayW - 1.2;
  for (let i = 0; i <= 10; i++) {
    const sx = -12.25 + i * slotW;
    const line = new THREE.Mesh(slotLineGeoH, mats.parkingStripe);
    line.position.set(sx, 0.04, northParkZ);
    groundGroup.add(line);
    if (i < 10 && i % 2 === 0) {
      const car = createParkedSedan(mats, i);
      car.position.set(sx + slotW / 2, 0.03, northParkZ);
      groundGroup.add(car);
    }
  }

  // West perimeter parking bays (Slots 11-17)
  const westParkX = -W / 2 - drivewayW - 1.0;
  for (let i = 0; i <= 7; i++) {
    const sz = -10.5 + i * slotW;
    const line = new THREE.Mesh(slotLineGeoV, mats.parkingStripe);
    line.position.set(westParkX, 0.04, sz);
    groundGroup.add(line);
    if (i < 7 && i % 2 === 1) {
      const car = createParkedSedan(mats, i + 2);
      car.rotation.y = Math.PI / 2;
      car.position.set(westParkX, 0.03, sz + slotW / 2);
      groundGroup.add(car);
    }
  }

  // East perimeter parking bays (Slots 18-24)
  const eastParkX = W / 2 + drivewayW + 1.0;
  for (let i = 0; i <= 7; i++) {
    const sz = -10.5 + i * slotW;
    const line = new THREE.Mesh(slotLineGeoV, mats.parkingStripe);
    line.position.set(eastParkX, 0.04, sz);
    groundGroup.add(line);
    if (i < 7 && i % 3 === 0) {
      const car = createParkedSedan(mats, i + 5);
      car.rotation.y = -Math.PI / 2;
      car.position.set(eastParkX, 0.03, sz + slotW / 2);
      groundGroup.add(car);
    }
  }

  // Front Avenue Road (South side, +Z, gently angled like Brochure Page 4)
  const roadZ = compoundD / 2 + 6.4;
  const road = new THREE.Mesh(new THREE.BoxGeometry(230, 0.06, 10.5), mats.asphaltRoad);
  road.position.set(0, -0.03, roadZ);
  road.receiveShadow = true;
  groundGroup.add(road);

  const curbN = new THREE.Mesh(new THREE.BoxGeometry(230, 0.16, 0.32), mats.podiumStone);
  curbN.position.set(0, 0.05, roadZ - 5.35);
  const curbS = curbN.clone();
  curbS.position.set(0, 0.05, roadZ + 5.35);
  groundGroup.add(curbN, curbS);

  for (let dx = -92; dx <= 92; dx += 8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.02, 0.18), mats.whiteTrim);
    dash.position.set(dx, 0.015, roadZ);
    groundGroup.add(dash);
  }

  const southWalk = new THREE.Mesh(new THREE.BoxGeometry(230, 0.1, 3.2), mats.paverSidewalk);
  southWalk.position.set(0, 0.0, roadZ + 7.1);
  southWalk.receiveShadow = true;
  groundGroup.add(southWalk);

  // 4. Perimeter Low Compound Wall & Dual Entry/Exit Gates (East ENTRY, West EXIT per Page 4)
  const wallHalfW = compoundW / 2;
  const wallHalfD = compoundD / 2;

  // Front South low wall with dual vehicular entry/exit gaps
  const southSeg = new THREE.Mesh(new THREE.BoxGeometry(compoundW * 0.42, 0.95, 0.34), mats.stuccoCream);
  southSeg.position.set(0, 0.48, wallHalfD + 0.4);
  southSeg.castShadow = true;
  groundGroup.add(southSeg);
  const southCap = new THREE.Mesh(new THREE.BoxGeometry(compoundW * 0.42 + 0.1, 0.12, 0.44), mats.whiteTrim);
  southCap.position.set(0, 1.0, wallHalfD + 0.4);
  groundGroup.add(southCap);

  for (const gx of [-wallHalfW + 5.8, -compoundW * 0.21, compoundW * 0.21, wallHalfW - 5.8]) {
    const gatePier = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.75, 0.88), mats.whiteColumn);
    gatePier.position.set(gx, 1.38, wallHalfD + 0.4);
    gatePier.castShadow = true;
    groundGroup.add(gatePier);

    const pierCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 1.12), mats.whiteTrim);
    pierCap.position.set(gx, 2.86, wallHalfD + 0.4);
    groundGroup.add(pierCap);

    const pierLamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mats.streetLampGlow);
    pierLamp.position.set(gx, 3.16, wallHalfD + 0.4);
    groundGroup.add(pierLamp);
  }

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(compoundW, 1.4, 0.34), mats.stuccoCream);
  backWall.position.set(0, 0.7, -wallHalfD + 0.4);
  groundGroup.add(backWall);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.4, compoundD), mats.stuccoCream);
    sideWall.position.set(side * wallHalfW, 0.7, 0.5);
    groundGroup.add(sideWall);
  }

  // 5. Flowering Bougainvillea Hedges
  const hedgeSpecs: Array<[number, number, number, number]> = [
    [0, wallHalfD - 0.55, 16.0, 0],
    [-wallHalfW + 1.1, 0.5, 32.0, Math.PI / 2],
    [wallHalfW - 1.1, 0.5, 32.0, Math.PI / 2],
    [-14.0, -wallHalfD + 1.3, 18.0, 0],
    [14.0, -wallHalfD + 1.3, 18.0, 0],
  ];
  for (const [hx, hz, hLen, hRot] of hedgeSpecs) {
    const hedge = createBougainvilleaHedge(hLen, mats);
    hedge.position.set(hx, 0.02, hz);
    hedge.rotation.y = hRot;
    groundGroup.add(hedge);
  }

  // 6. Lush Tropical Palm Trees
  const palmPositions: Array<[number, number, number]> = [
    [-28, 26, 11.2],
    [-10, 26.5, 10.2],
    [10, 26.5, 10.6],
    [28, 26, 11.5],
    [-31, 10, 12.6],
    [-32, -4, 11.8],
    [-31, -18, 13.0],
    [-40, -9, 11.4],
    [-42, 8, 13.2],
    [31, 10, 12.0],
    [32, -4, 12.8],
    [31, -18, 11.5],
    [40, -10, 12.6],
    [42, 9, 11.8],
    [-20, -27, 12.2],
    [-5, -28, 11.0],
    [8, -28, 12.4],
    [21, -27, 11.6],
    [-34, 38, 12.4],
    [-12, 38.5, 11.2],
    [14, 38.5, 11.8],
    [36, 38, 12.8],
  ];
  palmPositions.forEach(([px, pz, ph], idx) => {
    const palm = createPalmTree(ph, idx * 1.7 + 0.4, mats);
    palm.position.set(px, 0, pz);
    groundGroup.add(palm);
  });

  // 7. Street Lamps
  const lampCoords: Array<[number, number]> = [
    [-24, roadZ - 5.9],
    [-9, roadZ - 5.9],
    [9, roadZ - 5.9],
    [24, roadZ - 5.9],
    [-24, -wallHalfD + 2.2],
    [24, -wallHalfD + 2.2],
    [-wallHalfW + 2.0, 2],
    [wallHalfW - 2.0, 2],
  ];
  for (const [lx, lz] of lampCoords) {
    const lamp = createStreetLamp(mats);
    lamp.position.set(lx, 0.02, lz);
    groundGroup.add(lamp);
  }

  // 8. Distant Sahyadri Mountain Silhouettes
  const nearHills = createSahyadriRange(213, 6, 28, 1.3, mats.sahyadriNear);
  const farPeaks = createSahyadriRange(290, 15, 49, 4.1, mats.sahyadriFar);
  groundGroup.add(nearHills, farPeaks);

  // Batch all static site geometry (palms, hedges, cars, lamps, striping) by material
  mergeStaticMeshesInGroup(groundGroup);

  // Subtle architectural studio backdrop pedestal (only visible in Isometric Single-Flat mode)
  const isoStudioPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({
      color: 0xece9e4,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  isoStudioPlane.rotation.x = -Math.PI / 2;
  isoStudioPlane.position.y = -0.15;
  isoStudioPlane.receiveShadow = true;
  isoStudioPlane.visible = false;
  root.add(isoStudioPlane);

  const siteDetails = groundGroup.children.filter(child => !child.userData.interiorVista);
  function setInteriorVista(active: boolean) {
    for (const detail of siteDetails) detail.visible = !active;
  }

  function setIsometricStudioMode(isIso: boolean) {
    groundGroup.visible = !isIso;
    isoStudioPlane.visible = isIso;
  }

  return {
    root,
    groundGroup,
    setIsometricStudioMode,
    setInteriorVista,
    dispose() {
      groves.dispose();
      groves.material.map?.dispose();
      groves.material.dispose();
      (isoStudioPlane.material as THREE.Material).dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    },
  };
}
