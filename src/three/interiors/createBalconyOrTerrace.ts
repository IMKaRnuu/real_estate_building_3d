import * as THREE from 'three';
import { FT, RoomRect } from '../../data/buildingSpec';
import { MaterialLibrary } from '../materialLibrary';
import { addBox, addCylinder, addIndoorPlant } from './interiorPrimitives';

/**
 * Modular Balcony & Attached Terrace (AT 2'6" WIDE & Wider Balconies) Builder:
 * Generates perimeter drip coping trims, outdoor potted planters, and—where balcony width/depth
 * allows (>= 1.28 m clear)—an outdoor teak café bistro table with two woven lounge chairs and mugs.
 */
export function createBalconyOrTerrace(
  spec: RoomRect,
  materials: MaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  g.name = `BalconyTerrace_${spec.id}`;

  const cx = ((spec.x1 + spec.x2) / 2) * FT;
  const cz = ((spec.z1 + spec.z2) / 2) * FT;
  const wM = (spec.x2 - spec.x1) * FT;
  const dM = (spec.z2 - spec.z1) * FT;

  // Perimeter stone coping / threshold trim along open terrace edge
  if (spec.balconyEdge === 'W' || spec.balconyEdge === 'E') {
    const edgeX = spec.balconyEdge === 'W' ? spec.x1 * FT + 0.06 : spec.x2 * FT - 0.06;
    addBox(g, 0.12, 0.06, dM - 0.08, edgeX, 0.03, cz, materials.podiumStone);
  } else if (spec.balconyEdge === 'N' || spec.balconyEdge === 'S') {
    const edgeZ = spec.balconyEdge === 'N' ? spec.z1 * FT + 0.06 : spec.z2 * FT - 0.06;
    addBox(g, wM - 0.08, 0.06, 0.12, cx, 0.03, edgeZ, materials.podiumStone);
  }

  // Potted tropical planters (sized gracefully for both 2'6" AT strips and grand balconies)
  addIndoorPlant(g, spec.x1 * FT + 0.34, spec.z1 * FT + 0.38, 0.82, materials);
  if (Math.max(wM, dM) > 2.8) {
    addIndoorPlant(g, spec.x2 * FT - 0.34, spec.z2 * FT - 0.38, 0.76, materials);
  }

  // Outdoor Teak Café Bistro Table + 2 Woven Lounge Chairs + Ceramic Coffee Mugs on wider balconies
  if (Math.min(wM, dM) >= 1.28) {
    const nook = new THREE.Group();
    const slim = Math.min(wM,dM) < 1.8;
    const radius = slim ? 0.24 : 0.34;
    if (slim) {
      const shift = Math.min(wM,dM)/2 - 0.36;
      if (spec.balconyEdge === 'W') nook.position.x = -shift;
      if (spec.balconyEdge === 'E') nook.position.x = shift;
      if (spec.balconyEdge === 'N') nook.position.z = -shift;
      if (spec.balconyEdge === 'S') nook.position.z = shift;
    }
    g.add(nook);
    addCylinder(nook, radius, radius, 0.04, 14, cx, 0.64, cz, materials.teakWood, true);
    addCylinder(nook, 0.04, 0.13, 0.62, 8, cx, 0.31, cz, materials.darkBronze);
    addCylinder(nook, 0.035, 0.03, 0.08, 8, cx + 0.08, 0.7, cz - 0.05, materials.ceramicWhite);

    const alongX = wM >= dM;
    for (const side of [-1, 1]) {
      const ox = alongX ? cx + side * 0.7 : cx;
      const oz = alongX ? cz : cz + side * 0.7;
      addBox(nook, 0.48, 0.07, 0.46, ox, 0.42, oz, materials.sofaFabric, true);
      addBox(nook, 0.48, 0.44, 0.06, ox, 0.62, oz + (alongX ? 0 : side * 0.21), materials.teakWood);
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.18, 0.18]) {
          addBox(nook, 0.028, 0.4, 0.028, ox + lx, 0.2, oz + lz, materials.darkBronze);
        }
      }
    }
  }

  return g;
}
