import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { ContactOcclusion } from './contactOcclusion';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createInteriorPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  target.samples = Math.min(4, renderer.capabilities.maxSamples);
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(1);
  const ao = new ContactOcclusion(scene, camera);
  const contact = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, occlusion: { value: null } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // Bound half-float highlights before the bloom pyramid spreads isolated outliers.
    fragmentShader: `varying vec2 v;
      uniform sampler2D tDiffuse,occlusion;
      float finiteChannel(float x){return x >= 0. ? min(x,24.) : 0.;}
      void main(){
        vec4 c=texture2D(tDiffuse,v);
        vec3 hdr=vec3(finiteChannel(c.r),finiteChannel(c.g),finiteChannel(c.b));
        float a=texture2D(occlusion,v).r;
        gl_FragColor=vec4(hdr*mix(1.,a>=0.?min(a,1.):1.,.32),1.);
      }`,
  });
  contact.uniforms.occlusion.value = ao.pass.blurRenderTarget.texture;
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.23, 0.28, 0.94);
  const detail = new BokehPass(scene, camera, { focus: 1.25, aperture: 0.007, maxblur: 0.004 });
  detail.enabled = false;
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(contact);
  composer.addPass(detail);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // The walls and furniture are static. Recompute their AO only when the view changes.
  const lastView = new THREE.Matrix4(),
    lastProjection = new THREE.Matrix4();
  let dirty = true;
  return {
    detail,
    invalidate() { dirty = true; },
    resize(width: number, height: number) {
      composer.setSize(width, height);
      dirty = true;
    },
    render() {
      camera.updateMatrixWorld();
      if (
        dirty ||
        !lastView.equals(camera.matrixWorld) ||
        !lastProjection.equals(camera.projectionMatrix)
      ) {
        ao.update(renderer);
        lastView.copy(camera.matrixWorld);
        lastProjection.copy(camera.projectionMatrix);
        dirty = false;
      }
      composer.render();
    },
    dispose() {
      ao.dispose();
      bloom.materialHighPassFilter.dispose();
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
    },
  };
}
