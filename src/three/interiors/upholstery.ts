import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function scatterCushion(width: number, height: number, depth: number, material: THREE.Material) {
  const geometry = new THREE.SphereGeometry(1, 24, 16);
  const pos = geometry.attributes.position;
  const rounded = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.6);
  for (let i = 0; i < pos.count; i++) {
    const x = rounded(pos.getX(i)),
      y = rounded(pos.getY(i)),
      z = rounded(pos.getZ(i));
    const crease = 0.009 * Math.sin(12 * y + 2 * x) * Math.pow(Math.abs(x), 5);
    pos.setXYZ(i, (x * width) / 2, (y * height) / 2, z * (depth / 2 + crease));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A stitched, slightly crowned cushion with a welt just below its top edge. */
export function seatCushion(width: number, depth: number, height: number, material: THREE.Material) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, 0.058), material);
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  const path = new THREE.CurvePath<THREE.Vector3>();
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  const radius = 0.063;
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < corners.length; i++) {
    const [sx, sz] = corners[i];
    for (let j = 0; j <= 4; j++) {
      const angle = (i * Math.PI) / 2 + (j * Math.PI) / 8;
      points.push(
        new THREE.Vector3(
          sx * (width / 2 - radius) + radius * Math.cos(angle),
          height * 0.24,
          sz * (depth / 2 - radius) + radius * Math.sin(angle),
        ),
      );
    }
  }
  points.forEach((p, i) => path.add(new THREE.LineCurve3(p, points[(i + 1) % points.length])));
  const seam = new THREE.Mesh(new THREE.TubeGeometry(path, 40, 0.003, 4, true), material);
  group.add(seam);
  return group;
}

/** A folded throw runs across the seat, over its edge and down the front. */
export function foldedThrow(material: THREE.Material) {
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 18);
  const pos = geometry.attributes.position,
    uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = (uv.getX(i) - 0.5) * 0.53,
      t = uv.getY(i);
    const edge = Math.max(0, (t - 0.68) / 0.32);
    const fold = 0.012 * Math.sin(x * 37 + t * 3) + 0.006 * Math.sin(x * 70 - t * 4);
    const y = 0.012 + fold * (1 - edge) - 0.25 * edge;
    const z = 0.21 - Math.min(t, 0.68) * 1.1 - 0.05 * Math.sin((edge * Math.PI) / 2) + fold * edge;
    pos.setXYZ(i, x, y, z);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A woven runner folds over both mattress edges. Its side drops follow the width of this bed. */
export function bedRunner(width: number, depth: number, material: THREE.Material) {
  const geometry = new THREE.PlaneGeometry(1, 1, 40, 6);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const length = (uv.getX(i) - 0.5) * (width + 0.4);
    const t = uv.getY(i);
    const overhang = Math.max(0, Math.abs(length) - width / 2);
    const curl = Math.min(overhang / 0.05, Math.PI / 2);
    const pleat = 0.003 * Math.cos(length * 19 + t * 3.5) + 0.002 * Math.sin(length * 29 - t * 2);
    const x = Math.sign(length) * (Math.min(Math.abs(length), width / 2) + Math.sin(curl) * 0.05);
    const y = 0.016 + pleat - (1 - Math.cos(curl)) * 0.05 - Math.max(0, overhang - Math.PI * 0.025);
    position.setXYZ(i, x, y, depth * (0.5 - t) + 0.008 * Math.sin(length * 13));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
