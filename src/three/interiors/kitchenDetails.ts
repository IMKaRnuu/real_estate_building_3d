import * as THREE from 'three';
import type { MaterialLibrary } from '../materialLibrary';
import { addBox, addCylinder } from './interiorPrimitives';

/** Countertop and joinery details use the counter's front and finished top as their datums. */
export function finishCounter(
  g: THREE.Group,
  m: MaterialLibrary,
  x: number,
  z: number,
  length: number,
  front: number,
  hobX: number,
  sinkX: number,
  sinkW: number,
) {
  const bays = Math.max(2, Math.round(length / 0.55));
  for (let i = 0; i < bays; i++) {
    const bx = x - length / 2 + ((i + 0.5) * length) / bays;
    addBox(g, length / bays - 0.012, 0.705, 0.018, bx, 0.459, front + 0.009, m.wardrobeWood);
    addBox(g, length / bays - 0.065, 0.015, 0.023, bx, 0.715, front + 0.023, m.brassHardware);
  }
  // The stone stops at the sink cutout. A continuous steel rim turns down to a recessed bowl.
  const leftEdge = x - length / 2 - 0.015;
  const rightEdge = x + length / 2 + 0.015;
  const counterDepth = (front - z) * 2 + 0.06;
  const holeW = sinkW - 0.035,
    holeD = 0.39;
  const sinkLeft = sinkX - holeW / 2,
    sinkRight = sinkX + holeW / 2;
  addBox(
    g,
    sinkLeft - leftEdge,
    0.05,
    counterDepth,
    (sinkLeft + leftEdge) / 2,
    0.865,
    z,
    m.graniteBlack,
  );
  addBox(
    g,
    rightEdge - sinkRight,
    0.05,
    counterDepth,
    (sinkRight + rightEdge) / 2,
    0.865,
    z,
    m.graniteBlack,
  );
  for (const side of [-1, 1]) {
    addBox(
      g,
      holeW,
      0.05,
      (counterDepth - holeD) / 2,
      sinkX,
      0.865,
      z + (side * (holeD + counterDepth)) / 4,
      m.graniteBlack,
    );
  }
  const bowl = new THREE.BufferGeometry();
  const vertices: number[] = [],
    indices: number[] = [];
  for (const [w, d, h] of [
    [sinkW, 0.425, 0.896],
    [holeW - 0.012, holeD - 0.012, 0.896],
    [holeW - 0.095, holeD - 0.085, 0.847],
  ]) {
    for (const [sx, sz] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ])
      vertices.push((sx * w) / 2, h, (sz * d) / 2);
  }
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 4; i++) {
      const a = ring * 4 + i,
        b = ring * 4 + ((i + 1) % 4);
      indices.push(a, b, b + 4, a, b + 4, a + 4);
    }
  }
  indices.push(8, 9, 10, 8, 10, 11);
  bowl.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  bowl.setIndex(indices);
  const facets = bowl.toNonIndexed();
  facets.computeVertexNormals();
  bowl.dispose();
  const basin = new THREE.Mesh(facets, m.brushedChrome);
  basin.position.set(sinkX, 0, z);
  g.add(basin);
  addCylinder(g, 0.027, 0.027, 0.003, 20, sinkX + 0.07, 0.849, z, m.darkBronze);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.23, 0),
    new THREE.Vector3(0, 0.29, 0.065),
    new THREE.Vector3(0, 0.25, 0.15),
    new THREE.Vector3(0, 0.2, 0.16),
  ]);
  const tap = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.012, 8, false), m.brushedChrome);
  tap.position.set(sinkX, 0.908, z - 0.195);
  g.add(tap);

  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(side < 0 ? 0.075 : 0.062, 0.007, 6, 28),
        m.brushedChrome,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(hobX + side * 0.15, 0.924, z + end * 0.1);
      g.add(ring);
    }
  // Put the board and two stoneware canisters on an uninterrupted stretch of the worktop.
  const left = sinkX + sinkW / 2 + 0.025;
  const right = hobX - 0.36;
  if (right - left >= 0.25) {
    const mid = (left + right) / 2;
    addBox(g, 0.23, 0.022, 0.19, mid, 0.901, z + 0.095, m.teakWood);
    for (const side of [-1, 1]) {
      const h = side < 0 ? 0.14 : 0.1;
      addCylinder(g, 0.046, 0.045, h, 22, mid + side * 0.062, 0.89 + h / 2, z - 0.12, m.ceramicWhite);
      addCylinder(g, 0.047, 0.047, 0.012, 22, mid + side * 0.062, 0.896 + h, z - 0.12, m.teakWood);
    }
  }
}
