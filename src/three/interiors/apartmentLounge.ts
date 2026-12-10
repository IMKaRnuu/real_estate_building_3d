import * as THREE from 'three';
import type { FlatSpec, RoomRect } from '../../data/buildingSpec';
import { FT } from '../../data/buildingSpec';
import type { MaterialLibrary } from '../materialLibrary';
import {
  addArchedFloorLamp,
  addBox,
  addCylinder,
  addDiningSet,
  addFramedArt,
  addIndoorPlant,
} from './interiorPrimitives';
import { roomWallSpans, type WallSpan } from './roomWalls';
import { scatterCushion, seatCushion } from './upholstery';

function wallGroup(parent: THREE.Object3D, span: WallSpan) {
  const group = new THREE.Group();
  group.position.set(span.x, 0, span.z);
  group.rotation.y = span.angle;
  parent.add(group);
  return group;
}

export function loungeArrangement(flat: FlatSpec, room: RoomRect) {
  const spans = roomWallSpans(flat, room);
  const wall = spans.find((span) => span.kind === 'solid')!;
  const depth = (Math.abs(Math.cos(wall.angle)) > 0.5 ? room.z2 - room.z1 : room.x2 - room.x1) * FT;
  const dining = wall.width >= 4.55 && depth >= 2.8;
  const sofaX = dining ? -wall.width * 0.205 : 0;
  return { spans, wall, depth, dining, sofaX };
}

export function loungeView(flat: FlatSpec, room: RoomRect) {
  const { wall, depth, sofaX } = loungeArrangement(flat, room);
  const point = (x: number, z: number) => ({
    x: (wall.x + Math.cos(wall.angle) * x + Math.sin(wall.angle) * z) / FT,
    z: (wall.z - Math.sin(wall.angle) * x + Math.cos(wall.angle) * z) / FT,
  });
  return {
    eye: point(wall.width / 2 - 0.38, Math.min(depth - 0.48, 3.8)),
    target: point(sofaX - 0.14, 0.62),
  };
}

export function dressWindows(
  group: THREE.Group,
  flat: FlatSpec,
  room: RoomRect,
  mats: MaterialLibrary,
) {
  for (const opening of roomWallSpans(flat, room).filter(
    (s) => s.kind === 'french' || s.kind === 'window',
  )) {
    if (opening.width < 0.92) continue;
    const frame = wallGroup(group, opening);
    const width = Math.min(0.32, opening.width * 0.17);
    addBox(frame, opening.width, 0.038, 0.085, 0, 2.49, 0.18, mats.darkBronze);
    for (const side of [-1, 1]) {
      addBox(
        frame,
        width * 1.45,
        2.42,
        0.072,
        side * (opening.width / 2 - width * 0.73),
        1.255,
        0.18,
        mats.sheerCurtain,
      );
      addBox(
        frame,
        width * 0.64,
        2.43,
        0.095,
        side * (opening.width / 2 - width * 0.32),
        1.25,
        0.23,
        mats.draperyTaupe,
      );
    }
  }
}

export function furnishApartmentLounge(
  group: THREE.Group,
  ceiling: THREE.Object3D,
  flat: FlatSpec,
  room: RoomRect,
  ceilY: number,
  m: MaterialLibrary,
) {
  const { wall, spans, depth, dining, sofaX } = loungeArrangement(flat, room);
  const wallFrame = wallGroup(group, wall);
  const salon = new THREE.Group();
  salon.position.x = sofaX;
  wallFrame.add(salon);
  const width = Math.min(flat.bhk === '3 BHK' ? 2.55 : 2.3, wall.width * (dining ? 0.52 : 0.71));
  const fabric = flat.bhk === '3 BHK' ? m.velvetTeal : m.sofaFabric;
  const accent = flat.bhk === '3 BHK' ? m.sofaFabric : m.velvetTeal;

  // A low walnut dado frames the sofa. The art hangs on the uninterrupted part of the partition.
  addBox(salon, width + 0.24, 1.15, 0.04, 0, 0.59, 0.14, m.flutedOak);
  addBox(salon, width + 0.24, 0.027, 0.067, 0, 1.17, 0.15, m.brassHardware);
  if (flat.bhk === '1 BHK') {
    addFramedArt(salon, 0, 1.71, 0.14, width * 0.69, 0.82, 0, 'landscape', m);
  } else {
    for (const side of [-1, 1]) {
      const print = flat.bhk === '3 BHK' ? (side < 0 ? 'left' : 'right') : side < 0 ? 1 : 2;
      addFramedArt(salon, side * width * 0.195, 1.69, 0.14, width * 0.33, 0.76, 0, print, m);
    }
  }
  addBox(salon, width, 0.12, 0.79, 0, 0.19, 0.7, m.teakWood, true);
  for (const side of [-1, 1]) {
    for (const z of [0.4, 1.0])
      addCylinder(salon, 0.035, 0.026, 0.118, 12, side * (width / 2 - 0.15), 0.071, z, m.darkBronze);
    addBox(salon, 0.14, 0.41, 0.86, side * (width / 2 - 0.07), 0.397, 0.69, fabric, true);
    const cushionW = (width - 0.3) / 2;
    const seat = seatCushion(cushionW - 0.015, 0.7, 0.17, fabric);
    seat.position.set((side * cushionW) / 2, 0.334, 0.745);
    salon.add(seat);
    const back = scatterCushion(cushionW, 0.46, 0.19, fabric);
    back.position.set((side * cushionW) / 2, 0.555, 0.39);
    back.rotation.x = -0.13;
    salon.add(back);
    const pillow = scatterCushion(0.34, 0.32, 0.14, side < 0 ? accent : m.cushionAccent);
    pillow.position.set(side * (width / 2 - 0.36), 0.55, 0.57);
    pillow.rotation.set(-0.18, side * 0.25, side * 0.13);
    salon.add(pillow);
  }

  // Keep the entire media-side passage clear of the tabletop, including its overhang.
  addBox(salon, width + 0.16, 0.016, 1.43, 0, 0.018, 1.24, m.designerRug);
  const tableZ = Math.min(1.61, depth - 0.30 - 0.96 - 0.31);
  addCylinder(salon, 0.15, 0.19, 0.32, 32, 0, 0.186, tableZ, m.flutedOak, true);
  addCylinder(salon, 0.31, 0.30, 0.04, 48, 0, 0.366, tableZ, m.calacattaMarble, true);
  addBox(salon, 0.265, 0.032, 0.185, 0, 0.402, tableZ, m.bedLinen);
  addBox(salon, 0.27, 0.006, 0.19, 0, 0.421, tableZ, m.darkBronze);

  const wing = (wall.width - width) / 2;
  if (wing + sofaX >= 0.43) addArchedFloorLamp(salon, -width / 2 - 0.2, 0.48, 0, m);
  if (dining) {
    const overhead = wallGroup(ceiling, wall);
    addDiningSet(wallFrame, overhead, wall.width * 0.285, 1.32, ceilY, m);
  } else if (wing >= 0.36) {
    addIndoorPlant(salon, width / 2 + 0.23, 0.54, 1.1, m);
  }

  const opposite = spans.find(
    (s) => s.kind === 'solid' && s.width >= 1.55 && Math.cos(s.angle - wall.angle) < -0.99,
  );
  if (opposite) {
    const media = wallGroup(group, opposite);
    const mediaW = Math.min(1.95, opposite.width - 0.24);
    addBox(media, mediaW, 0.26, 0.18, 0, 0.47, 0.20, m.teakWood, true);
    addBox(media, mediaW, 0.026, 0.19, 0, 0.613, 0.20, m.calacattaMarble);
    addBox(media, mediaW * 0.83, mediaW * 0.468, 0.045, 0, 1.31, 0.15, m.darkBronze);
    addBox(media, mediaW * 0.81, mediaW * 0.451, 0.01, 0, 1.31, 0.178, m.tvAmbientScreen);
  }
  dressWindows(group, flat, room, m);
}
