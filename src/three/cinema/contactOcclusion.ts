import * as THREE from 'three';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class ContactOcclusion {
  readonly pass: SSAOPass;
  private readonly size = new THREE.Vector2();
  private readonly overlay: FullScreenQuad;
  private readonly material: THREE.ShaderMaterial;

  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    this.pass = new SSAOPass(scene, camera, 1, 1, 12);
    for (const buffer of [this.pass.ssaoRenderTarget, this.pass.blurRenderTarget]) {
      buffer.texture.type = THREE.UnsignedByteType;
      buffer.depthBuffer = false;
    }
    const uniforms = this.pass.ssaoMaterial.uniforms;
    uniforms.kernelRadius.value = 0.2;
    uniforms.minDistance.value = 0.002 / camera.far;
    uniforms.maxDistance.value = 0.36 / camera.far;
    this.material = new THREE.ShaderMaterial({
      uniforms: { occlusion: { value: this.pass.blurRenderTarget.texture } },
      vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'uniform sampler2D occlusion; varying vec2 v; void main(){float a=texture2D(occlusion,v).r;gl_FragColor=vec4(vec3(mix(1.,clamp(a,0.,1.),0.23)),1.);}',
      transparent: true, blending: THREE.MultiplyBlending, depthTest: false, depthWrite: false,
    });
    this.overlay = new FullScreenQuad(this.material);
  }

  update(renderer: THREE.WebGLRenderer) {
    const { pass, scene, camera } = this;
    renderer.getDrawingBufferSize(this.size);
    if (pass.width !== this.size.x || pass.height !== this.size.y) pass.setSize(this.size.x, this.size.y);
    const uniforms = pass.ssaoMaterial.uniforms;
    uniforms.cameraNear.value = camera.near;
    uniforms.cameraFar.value = camera.far;
    uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
    uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
    const hidden: THREE.Object3D[] = [];
    scene.traverseVisible(obj => {
      if (obj instanceof THREE.Line || obj instanceof THREE.Points ||
          (obj instanceof THREE.Mesh && (Array.isArray(obj.material)
            ? obj.material.every((mat: THREE.Material) => mat.transparent) : obj.material.transparent))) hidden.push(obj);
    });
    const previous = renderer.getRenderTarget();
    const background = scene.background;
    try {
      hidden.forEach(obj => { obj.visible = false; });
      scene.background = null;
      pass.renderOverride(renderer, pass.normalMaterial, pass.normalRenderTarget, 0x7777ff, 1);
      pass.renderPass(renderer, pass.ssaoMaterial, pass.ssaoRenderTarget);
      pass.renderPass(renderer, pass.blurMaterial, pass.blurRenderTarget);
    } finally {
      scene.background = background;
      hidden.forEach(obj => { obj.visible = true; });
      renderer.setRenderTarget(previous);
    }
  }

  composite(renderer: THREE.WebGLRenderer) {
    this.update(renderer);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    try { this.overlay.render(renderer); } finally { renderer.autoClear = clear; }
  }

  dispose() {
    this.overlay.dispose();
    this.material.dispose();
    this.pass.noiseTexture.dispose();
    this.pass.ssaoMaterial.dispose();
    this.pass.dispose();
  }
}
