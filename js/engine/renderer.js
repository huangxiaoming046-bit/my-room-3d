import * as THREE from 'three';
import { getTargetPixelRatio } from './quality.js';

export function createRenderer(canvas, { quality, isMobile }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  applyRendererQuality(renderer, quality, isMobile);
  return renderer;
}

export function applyRendererQuality(renderer, quality, isMobile) {
  renderer.setPixelRatio(getTargetPixelRatio(quality, isMobile));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.needsUpdate = true;
}

export function resizeViewport(renderer, camera, container, lighting) {
  const width = Math.max(1, container.clientWidth || window.innerWidth || 1);
  const height = Math.max(1, container.clientHeight || window.innerHeight || 1);

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height, false);
  if (lighting && typeof lighting.setSize === 'function') {
    lighting.setSize(width, height);
  }
  return { width, height };
}
