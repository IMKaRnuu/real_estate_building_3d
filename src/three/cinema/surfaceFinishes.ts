import * as THREE from 'three';
import type { MaterialLibrary } from '../materialLibrary';

/** Shared, linear-data PBR maps. Red stores occlusion and green stores roughness. */
export function applyInteriorFinishes(m: MaterialLibrary, anisotropy: number) {
  const loader = new THREE.TextureLoader();
  const owned: THREE.Texture[] = [];
  function texture(file: string, repeat: number, color = false) {
    const t = loader.load('/assets/interior/' + file + '.jpg');
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.setScalar(repeat);
    t.anisotropy = anisotropy;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    owned.push(t);
    return t;
  }
  function surface(
    name: string,
    repeat: number,
    strength: number,
    materials: THREE.MeshStandardMaterial[],
  ) {
    const normal = texture(name + '-nor_gl', repeat);
    const packed = texture(name + '-arm', repeat);
    for (const material of materials) {
      material.normalMap = normal;
      material.normalScale.setScalar(strength);
      material.aoMap = packed;
      material.aoMapIntensity = 0.45;
      material.roughnessMap = packed;
    }
  }
  surface('rough_linen', 6, 0.22, [
    m.sofaFabric,
    m.velvetTeal,
    m.cushionAccent,
    m.designerRug,
    m.draperyTaupe,
    m.sheerCurtain,
    m.bedBlanket,
    m.bedLinen,
    m.rugSand,
    m.towelIvory,
  ]);
  m.landscapePrint.map = texture('ghats-etching', 1, true);
  const weave = texture('linen-color', 5, true);
  for (const cloth of [m.sofaFabric, m.cushionAccent, m.velvetTeal, m.bedBlanket, m.draperyTaupe])
    cloth.map = weave;
  surface('painted_plaster_wall', 3, 0.085, [m.gypsumWall, m.ceilingWhite]);
  surface('marble_01', 1, 0.09, [m.vitrifiedFloor]);
  m.vitrifiedFloor.map = texture('marble_01-Diffuse', 1, true);
  m.calacattaMarble.map = texture('slab-color', 1, true);
  m.calacattaMarble.normalMap = texture('slab-normal', 1);
  m.calacattaMarble.normalScale.setScalar(0.13);
  m.calacattaMarble.roughnessMap = texture('slab-roughness', 1);
  m.graniteBlack.roughnessMap = m.calacattaMarble.roughnessMap;
  m.plantLeaf.roughnessMap = m.textures.teakWoodBump;

  // A tileable brushed finish, with very shallow parallel grooves.
  const side = 512;
  const data = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      data[i] = 128;
      data[i + 1] = 128 + Math.round(19 * Math.sin(y * Math.PI * 2 * 183 / side + 0.22 * Math.sin((x / side) * 2 * Math.PI)));
      data[i + 2] = data[i + 3] = 255;
    }
  }
  const brush = new THREE.DataTexture(data, side, side);
  brush.wrapS = brush.wrapT = THREE.RepeatWrapping;
  brush.generateMipmaps = true;
  brush.minFilter = THREE.LinearMipmapLinearFilter;
  brush.magFilter = THREE.LinearFilter;
  brush.anisotropy = anisotropy;
  brush.needsUpdate = true;
  owned.push(brush);
  for (const metal of [m.brassHardware, m.brushedChrome, m.darkBronze, m.liftDoorSteel]) {
    metal.metalness = 1;
    metal.normalMap = brush;
    metal.normalScale.setScalar(0.15);
  }
  for (const fabric of [m.sofaFabric, m.cushionAccent, m.velvetTeal, m.bedLinen, m.bedBlanket]) {
    fabric.userData.edgeRadius = 0.055;
  }
  m.windowGlass.userData.edgeRadius = 0.003;
  m.mirrorGlass.userData.edgeRadius = 0.003;
  m.sheerCurtain.userData.pleats = true;
  m.draperyTaupe.userData.pleats = true;
  return () => owned.forEach((t) => t.dispose());
}
